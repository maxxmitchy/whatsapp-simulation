"""
Profiled, resumable, frame-by-frame Blender 5.2.5 LTS render driver for
Motion Studio ("The Last Broadcast").

Key guarantees:
1. Never assumes a static frame-time baseline; measures cold-start session init,
   per-frame wall-clock time, process CPU time (user + sys), and RSS memory.
2. Atomic frame writes: renders to frame_XXXX.png.part, validates non-empty
   PNG signature + IHDR dimensions + IEND trailer, then atomically renames to
   frame_XXXX.png so a crash or SIGTERM never leaves a corrupt completed frame.
3. Skips frames already marked verified in --skip-frames-file (or renders only
   explicit --frames for isolated benchmarks or distributed frame partitions).
4. Inspects and reports Eevee bottleneck metadata (samples, shadows, ray/step
   counts, volumetrics, textures, shaders, transparent materials, compositor
   nodes, thread allocation, and verified GPU vs Mesa llvmpipe rasterizer).
5. Graceful SIGTERM/SIGINT handling: cleans up any partial .part file and exits
   cleanly (code 143) without touching previously verified frames.
"""

import argparse
import hashlib
import json
import os
import resource
import signal
import struct
import sys
import time

import bpy

STOP_REQUESTED = False


def handle_sigterm(_signum, _frame):
    global STOP_REQUESTED
    STOP_REQUESTED = True
    print(
        "MOTION_STUDIO_SIGNAL:" + json.dumps({"signal": "SIGTERM", "tsMs": int(time.time() * 1000)}),
        flush=True,
    )


signal.signal(signal.SIGTERM, handle_sigterm)
signal.signal(signal.SIGINT, handle_sigterm)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Motion Studio resumable Blender render driver")
    parser.add_argument("--camera", required=True)
    parser.add_argument("--start-frame", type=int, required=True)
    parser.add_argument("--end-frame", type=int, required=True)
    parser.add_argument("--frames", default="", help="Comma-separated explicit frame numbers (overrides start/end range)")
    parser.add_argument("--skip-frames-file", default="", help="JSON file containing integer list of verified frames to skip")
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--frame-prefix", default="frame_")
    parser.add_argument("--profile-json", required=True)
    return parser.parse_args(argv)


def get_rss_mb():
    try:
        with open("/proc/self/status", "r", encoding="utf-8") as handle:
            for line in handle:
                if line.startswith("VmRSS:"):
                    parts = line.split()
                    if len(parts) >= 2:
                        return round(int(parts[1]) / 1024.0, 2)
    except OSError:
        pass
    try:
        ru = resource.getrusage(resource.RUSAGE_SELF)
        return round(float(ru.ru_maxrss) / 1024.0, 2)
    except Exception:
        return None


def get_cpu_time_ms():
    ru = resource.getrusage(resource.RUSAGE_SELF)
    return (float(ru.ru_utime) + float(ru.ru_stime)) * 1000.0


def validate_png(path, expected_width, expected_height):
    if not os.path.exists(path):
        raise RuntimeError("PNG_VALIDATION_FAILED: file missing")
    size = os.path.getsize(path)
    if size < 64:
        raise RuntimeError(f"PNG_VALIDATION_FAILED: file too small ({size} bytes)")
    with open(path, "rb") as handle:
        data = handle.read()
    if len(data) < 64 or data[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError("PNG_VALIDATION_FAILED: invalid PNG signature")
    if data[12:16] != b"IHDR":
        raise RuntimeError("PNG_VALIDATION_FAILED: missing IHDR chunk")
    width, height = struct.unpack(">II", data[16:24])
    if width != expected_width or height != expected_height:
        raise RuntimeError(
            f"PNG_VALIDATION_FAILED: dimension mismatch expected {expected_width}x{expected_height}, got {width}x{height}"
        )
    if b"IEND" not in data[-16:]:
        raise RuntimeError("PNG_VALIDATION_FAILED: truncated PNG (missing IEND)")
    sha256 = hashlib.sha256(data).hexdigest()
    return size, sha256


def probe_gpu_backend():
    """Verify whether Blender is actually using hardware GPU or CPU software rasterization."""
    info = {
        "renderer": "unknown",
        "vendor": "unknown",
        "version": "unknown",
        "softwareRasterizer": True,
        "hardwareGpuVerified": False,
    }
    try:
        import gpu
        renderer = str(gpu.platform.renderer_get() or "")
        vendor = str(gpu.platform.vendor_get() or "")
        version = str(gpu.platform.version_get() or "")
        info["renderer"] = renderer
        info["vendor"] = vendor
        info["version"] = version
        lowered = f"{renderer} {vendor}".lower()
        is_software = (
            not renderer
            or "llvmpipe" in lowered
            or "softpipe" in lowered
            or "swrast" in lowered
            or "swiftshader" in lowered
            or "lavapipe" in lowered
            or "mesa offscreen" in lowered
        )
        info["softwareRasterizer"] = is_software
        info["hardwareGpuVerified"] = not is_software
    except Exception as exc:
        info["probeError"] = str(exc)[:200]
    return info


def inspect_eevee_and_scene_profile(scene):
    eevee = getattr(scene, "eevee", None)
    mesh_count = 0
    total_polys = 0
    hidden_render_count = 0
    subsurf_render_levels = 0
    light_types = {}
    shadow_casting_lights = 0

    for obj in bpy.data.objects:
        if obj.hide_render:
            hidden_render_count += 1
        if obj.type == "MESH" and obj.data is not None:
            mesh_count += 1
            total_polys += len(obj.data.polygons)
            for mod in obj.modifiers:
                if mod.type == "SUBSURF" and getattr(mod, "show_render", True):
                    subsurf_render_levels += int(getattr(mod, "render_levels", 0))
        elif obj.type == "LIGHT" and obj.data is not None:
            ltype = str(getattr(obj.data, "type", "UNKNOWN"))
            light_types[ltype] = light_types.get(ltype, 0) + 1
            if getattr(obj.data, "use_shadow", True):
                shadow_casting_lights += 1

    texture_count = 0
    texture_pixels = 0
    for img in bpy.data.images:
        w, h = getattr(img, "size", (0, 0))
        if w > 0 and h > 0:
            texture_count += 1
            texture_pixels += int(w) * int(h)

    shader_node_count = 0
    transparent_materials = 0
    for mat in bpy.data.materials:
        if getattr(mat, "use_nodes", False) and getattr(mat, "node_tree", None):
            shader_node_count += len(mat.node_tree.nodes)
        blend_method = str(getattr(mat, "blend_method", "")).upper()
        surface_render_method = str(getattr(mat, "surface_render_method", "")).upper()
        if blend_method in ("BLEND", "HASHED", "CLIP") or surface_render_method == "BLENDED":
            transparent_materials += 1

    compositor_nodes = 0
    compositor_node_types = []
    if scene.use_nodes and getattr(scene, "node_tree", None):
        compositor_nodes = len(scene.node_tree.nodes)
        compositor_node_types = sorted({str(node.type) for node in scene.node_tree.nodes})

    return {
        "blenderVersion": bpy.app.version_string,
        "engine": str(scene.render.engine),
        "gpuBackend": probe_gpu_backend(),
        "resolutionX": int(scene.render.resolution_x),
        "resolutionY": int(scene.render.resolution_y),
        "resolutionPercentage": int(scene.render.resolution_percentage),
        "fps": int(scene.render.fps),
        "threadsMode": str(scene.render.threads_mode),
        "threads": int(scene.render.threads),
        "usePersistentData": bool(getattr(scene.render, "use_persistent_data", False)),
        "objectCount": len(bpy.data.objects),
        "meshCount": mesh_count,
        "polygonCount": total_polys,
        "hiddenRenderObjects": hidden_render_count,
        "subsurfRenderLevelsSum": subsurf_render_levels,
        "lightCount": sum(light_types.values()),
        "lightTypes": light_types,
        "shadowCastingLights": shadow_casting_lights,
        "materialCount": len(bpy.data.materials),
        "shaderNodeCount": shader_node_count,
        "transparentMaterials": transparent_materials,
        "textureCount": texture_count,
        "textureEstimatedRgbaMb": round((texture_pixels * 4) / (1024.0 * 1024.0), 2),
        "compositingEnabled": bool(scene.render.use_compositing),
        "compositorNodeCount": compositor_nodes,
        "compositorNodeTypes": compositor_node_types,
        "useMotionBlur": bool(scene.render.use_motion_blur),
        "eeveeSamples": int(getattr(eevee, "taa_render_samples", 0)) if eevee else None,
        "eeveeUseRaytracing": bool(getattr(eevee, "use_raytracing", False)) if eevee else None,
        "eeveeShadowPoolSize": str(getattr(eevee, "shadow_pool_size", "")) if eevee else None,
        "eeveeShadowResolutionScale": float(getattr(eevee, "shadow_resolution_scale", 1.0)) if eevee else None,
        "eeveeShadowRayCount": int(getattr(eevee, "shadow_ray_count", 0)) if (eevee and hasattr(eevee, "shadow_ray_count")) else None,
        "eeveeShadowStepCount": int(getattr(eevee, "shadow_step_count", 0)) if (eevee and hasattr(eevee, "shadow_step_count")) else None,
        "eeveeVolumetricTileSize": str(getattr(eevee, "volumetric_tile_size", "")) if eevee else None,
        "eeveeVolumetricSamples": int(getattr(eevee, "volumetric_samples", 0)) if eevee else None,
        "eeveeUseVolumetricShadows": bool(getattr(eevee, "use_volumetric_shadows", False)) if (eevee and hasattr(eevee, "use_volumetric_shadows")) else None,
        "pngCompression": int(scene.render.image_settings.compression),
    }


def apply_render_profile(scene, profile):
    scene.render.resolution_x = int(profile["width"])
    scene.render.resolution_y = int(profile["height"])
    scene.render.resolution_percentage = int(profile.get("resolutionPercentage", 100))
    scene.render.fps = int(profile.get("fps", 24))
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.use_file_extension = False

    env_threads = os.environ.get("OMP_NUM_THREADS", "").strip()
    if env_threads.isdigit() and int(env_threads) >= 1:
        scene.render.threads_mode = "FIXED"
        scene.render.threads = int(env_threads)

    eevee_policy = profile.get("eevee", {})
    png_compression = eevee_policy.get("pngCompression")
    if isinstance(png_compression, int) and 0 <= png_compression <= 100:
        scene.render.image_settings.compression = png_compression

    if eevee_policy.get("usePersistentData", False) and hasattr(scene.render, "use_persistent_data"):
        scene.render.use_persistent_data = True

    if eevee_policy.get("preserveCompositing", True):
        # Preserve scene compositing & color grading as authored.
        pass

    eevee = getattr(scene, "eevee", None)
    if eevee is not None:
        samples = eevee_policy.get("eeveeSamples")
        if isinstance(samples, int) and samples > 0 and hasattr(eevee, "taa_render_samples"):
            eevee.taa_render_samples = samples

        shadow_scale = eevee_policy.get("shadowResolutionScale")
        if isinstance(shadow_scale, (int, float)) and 0.1 <= float(shadow_scale) <= 1.0 and hasattr(eevee, "shadow_resolution_scale"):
            eevee.shadow_resolution_scale = float(shadow_scale)

        shadow_pool_mb = eevee_policy.get("shadowPoolSizeMb")
        if isinstance(shadow_pool_mb, int) and hasattr(eevee, "shadow_pool_size"):
            try:
                eevee.shadow_pool_size = str(shadow_pool_mb)
            except Exception:
                pass

        shadow_rays = eevee_policy.get("shadowRayCount")
        if isinstance(shadow_rays, int) and shadow_rays >= 1 and hasattr(eevee, "shadow_ray_count"):
            try:
                eevee.shadow_ray_count = shadow_rays
            except Exception:
                pass

        shadow_steps = eevee_policy.get("shadowStepCount")
        if isinstance(shadow_steps, int) and shadow_steps >= 1 and hasattr(eevee, "shadow_step_count"):
            try:
                eevee.shadow_step_count = shadow_steps
            except Exception:
                pass

        vol_tile = eevee_policy.get("volumetricTileSize")
        if isinstance(vol_tile, int) and hasattr(eevee, "volumetric_tile_size"):
            try:
                eevee.volumetric_tile_size = str(vol_tile)
            except Exception:
                pass

        vol_samples = eevee_policy.get("volumetricSamples")
        if isinstance(vol_samples, int) and vol_samples > 0 and hasattr(eevee, "volumetric_samples"):
            eevee.volumetric_samples = vol_samples

        vol_shadows = eevee_policy.get("useVolumetricShadows")
        if isinstance(vol_shadows, bool) and hasattr(eevee, "use_volumetric_shadows"):
            try:
                eevee.use_volumetric_shadows = vol_shadows
            except Exception:
                pass

        use_rt = eevee_policy.get("useRaytracing")
        if isinstance(use_rt, bool) and hasattr(eevee, "use_raytracing"):
            eevee.use_raytracing = use_rt

    if eevee_policy.get("pruneHiddenRenderOverhead", False):
        # Disable modifier evaluation on objects already hidden from render (zero visual impact).
        for obj in bpy.data.objects:
            if obj.hide_render:
                for mod in getattr(obj, "modifiers", []):
                    if hasattr(mod, "show_render"):
                        mod.show_render = False


def main():
    session_start_mono = time.monotonic()
    args = parse_args()
    profile = json.loads(args.profile_json)
    os.makedirs(args.output_dir, exist_ok=True)

    scene = bpy.context.scene
    camera = bpy.data.objects.get(args.camera)
    if camera is None or camera.type != "CAMERA":
        raise RuntimeError(f"BLENDER_CAMERA_NOT_FOUND: {args.camera}")
    scene.camera = camera
    scene.frame_start = args.start_frame
    scene.frame_end = args.end_frame

    before_profile = inspect_eevee_and_scene_profile(scene)
    apply_render_profile(scene, profile)
    after_profile = inspect_eevee_and_scene_profile(scene)
    session_init_ms = max(0, int(round((time.monotonic() - session_start_mono) * 1000.0)))

    print(
        "MOTION_STUDIO_SCENE_PROFILE:" + json.dumps({
            "profileId": profile["id"],
            "profileHash": profile.get("configHash", ""),
            "sessionInitMs": session_init_ms,
            "before": before_profile,
            "after": after_profile,
        }),
        flush=True,
    )

    skip_frames = set()
    if args.skip_frames_file and os.path.exists(args.skip_frames_file):
        with open(args.skip_frames_file, "r", encoding="utf-8") as handle:
            loaded = json.load(handle)
            if isinstance(loaded, list):
                skip_frames = {int(f) for f in loaded}

    if args.frames.strip():
        target_frames = [int(item.strip()) for item in args.frames.split(",") if item.strip()]
    else:
        target_frames = list(range(args.start_frame, args.end_frame + 1))

    expected_w = int(profile["width"])
    expected_h = int(profile["height"])
    rendered_in_session = 0

    for frame_num in target_frames:
        if STOP_REQUESTED:
            print(
                "MOTION_STUDIO_ABORTED:" + json.dumps({"reason": "SIGTERM", "nextFrame": frame_num}),
                flush=True,
            )
            sys.exit(143)

        if frame_num in skip_frames:
            continue

        final_name = f"{args.frame_prefix}{frame_num:04d}.png"
        final_path = os.path.join(args.output_dir, final_name)
        part_path = final_path + ".part"

        if os.path.exists(part_path):
            try:
                os.remove(part_path)
            except OSError:
                pass

        started_ms = int(time.time() * 1000)
        wall_t0 = time.monotonic()
        cpu_t0 = get_cpu_time_ms()

        print(
            "MOTION_STUDIO_FRAME_START:" + json.dumps({
                "frame": frame_num,
                "startedAtMs": started_ms,
                "rssMb": get_rss_mb(),
                "isColdStartFrame": rendered_in_session == 0,
            }),
            flush=True,
        )

        scene.frame_set(frame_num)
        scene.render.filepath = part_path
        try:
            bpy.ops.render.render(write_still=True)
            validate_t0 = time.monotonic()
            byte_length, sha256 = validate_png(part_path, expected_w, expected_h)
            os.replace(part_path, final_path)
            validate_ms = max(0, int(round((time.monotonic() - validate_t0) * 1000.0)))
        except Exception as exc:
            if os.path.exists(part_path):
                try:
                    os.remove(part_path)
                except OSError:
                    pass
            raise RuntimeError(f"CORRUPT_FRAME:{frame_num}: {exc}") from exc

        wall_ms = max(1, int(round((time.monotonic() - wall_t0) * 1000.0)))
        cpu_ms = max(0, int(round(get_cpu_time_ms() - cpu_t0)))
        cpu_util = round((cpu_ms / float(wall_ms)) * 100.0, 2) if wall_ms > 0 else 0.0
        finished_ms = int(time.time() * 1000)
        is_cold_start = rendered_in_session == 0
        rendered_in_session += 1

        print(
            "MOTION_STUDIO_FRAME_DONE:" + json.dumps({
                "frame": frame_num,
                "fileName": final_name,
                "sha256": sha256,
                "byteLength": byte_length,
                "width": expected_w,
                "height": expected_h,
                "startedAtMs": started_ms,
                "finishedAtMs": finished_ms,
                "wallDurationMs": wall_ms,
                "cpuDurationMs": cpu_ms,
                "validateDurationMs": validate_ms,
                "cpuUtilizationPercent": cpu_util,
                "rssMb": get_rss_mb(),
                "isColdStartFrame": is_cold_start,
                "engine": str(scene.render.engine),
                "eeveeSamples": after_profile.get("eeveeSamples"),
                "compositingEnabled": bool(scene.render.use_compositing),
            }),
            flush=True,
        )

    print("MOTION_STUDIO_RENDER_COMPLETE:" + json.dumps({"frames": len(target_frames)}), flush=True)


if __name__ == "__main__":
    main()
