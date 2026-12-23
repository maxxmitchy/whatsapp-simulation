"""
Headless Blender inspection and 12-shot preview extraction script for
"The Last Broadcast" (hosted revision 10, Blender 5.2.5 LTS).

Usage:
  blender -b scene.blend --python scripts/inspect-last-broadcast-blend.py -- \
    --manifest-out /path/to/manifest.json \
    --previews-dir /path/to/previews \
    [--render-previews] \
    [--preview-width 960] \
    [--preview-height 540]
"""

import argparse
import hashlib
import json
import math
import os
import sys
from datetime import datetime, timezone

import bpy


CANONICAL_SHOTS = [
    {"id": "01_CITY_DAWN", "index": 1, "camera": "CAM_01_CITY_DAWN", "startFrame": 1, "endFrame": 432},
    {"id": "02_RAILWAY", "index": 2, "camera": "CAM_02_RAILWAY", "startFrame": 433, "endFrame": 816},
    {"id": "03_STREET", "index": 3, "camera": "CAM_03_STREET", "startFrame": 817, "endFrame": 1200},
    {"id": "04_HOME_REVEAL", "index": 4, "camera": "CAM_04_HOME_REVEAL", "startFrame": 1201, "endFrame": 1608},
    {"id": "05_KENE_FOOTBALL", "index": 5, "camera": "CAM_05_KENE_FOOTBALL", "startFrame": 1609, "endFrame": 1992},
    {"id": "06_NNEKA_SKETCH", "index": 6, "camera": "CAM_06_NNEKA_SKETCH", "startFrame": 1993, "endFrame": 2376},
    {"id": "07_RADIO_INSERT", "index": 7, "camera": "CAM_07_RADIO_INSERT", "startFrame": 2377, "endFrame": 2808},
    {"id": "08_NNAMDI_ENTERS", "index": 8, "camera": "CAM_08_NNAMDI_ENTERS", "startFrame": 2809, "endFrame": 3216},
    {"id": "09_NOTEBOOK", "index": 9, "camera": "CAM_09_NOTEBOOK", "startFrame": 3217, "endFrame": 3600},
    {"id": "10_STREET_FRIENDS", "index": 10, "camera": "CAM_10_STREET_FRIENDS", "startFrame": 3601, "endFrame": 4008},
    {"id": "11_COURTYARD_RETURN", "index": 11, "camera": "CAM_11_COURTYARD_RETURN", "startFrame": 4009, "endFrame": 4224},
    {"id": "12_FINAL_HOME_HOLD", "index": 12, "camera": "CAM_12_FINAL_HOME_HOLD", "startFrame": 4225, "endFrame": 4320},
]

CANONICAL_ARMATURES = [
    "ARM_NNAMDI",
    "ARM_ADAEZE",
    "ARM_KENE",
    "ARM_NNEKA",
    "ARM_CHIKA",
    "ARM_MAMA_UGO",
]


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Inspect The Last Broadcast .blend scene")
    parser.add_argument("--manifest-out", required=True)
    parser.add_argument("--previews-dir", required=False, default="")
    parser.add_argument("--render-previews", action="store_true")
    parser.add_argument("--preview-width", type=int, default=960)
    parser.add_argument("--preview-height", type=int, default=540)
    parser.add_argument("--source-sha256", required=False, default="")
    return parser.parse_args(argv)


def round_vec(vec):
    return [round(float(v), 4) for v in vec]


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def count_action_keyframes(action):
    if action is None:
        return 0
    total = 0
    fcurves = getattr(action, "fcurves", None)
    if fcurves is not None:
        for fc in fcurves:
            total += len(fc.keyframe_points)
    return total


def inspect_scene(args):
    scene = bpy.context.scene
    object_counts = {}
    for obj in bpy.data.objects:
        object_counts[obj.type] = object_counts.get(obj.type, 0) + 1

    collections = [
        {
            "name": col.name,
            "objectCount": len(col.objects),
            "hideRender": bool(col.hide_render),
        }
        for col in bpy.data.collections
    ]

    # Inspect rigs / armatures and bound mesh counts
    armatures = []
    for obj in bpy.data.objects:
        if obj.type != "ARMATURE":
            continue
        bound_meshes = []
        shape_key_count = 0
        for candidate in bpy.data.objects:
            if candidate.type != "MESH":
                continue
            is_bound = candidate.parent == obj or any(
                mod.type == "ARMATURE" and mod.object == obj for mod in candidate.modifiers
            )
            if is_bound:
                bound_meshes.append(candidate.name)
                if candidate.data and getattr(candidate.data, "shape_keys", None):
                    shape_key_count += len(candidate.data.shape_keys.key_blocks)
        action = obj.animation_data.action if obj.animation_data else None
        armatures.append(
            {
                "name": obj.name,
                "canonical": obj.name in CANONICAL_ARMATURES,
                "boneCount": len(obj.data.bones) if obj.data else 0,
                "poseBoneCount": len(obj.pose.bones) if obj.pose else 0,
                "boundMeshCount": len(bound_meshes),
                "shapeKeyCount": shape_key_count,
                "actionName": action.name if action else None,
                "keyframeCount": count_action_keyframes(action),
            }
        )

    # Inspect lights
    lights = []
    for obj in bpy.data.objects:
        if obj.type != "LIGHT":
            continue
        light_data = obj.data
        lights.append(
            {
                "name": obj.name,
                "lightType": getattr(light_data, "type", "UNKNOWN"),
                "energy": round(float(getattr(light_data, "energy", 0.0)), 3),
                "color": round_vec(getattr(light_data, "color", (1.0, 1.0, 1.0))),
                "location": round_vec(obj.matrix_world.translation),
            }
        )

    # Inspect materials and image texture dependencies
    materials = [
        {
            "name": mat.name,
            "useNodes": bool(mat.use_nodes),
            "nodeCount": len(mat.node_tree.nodes) if mat.use_nodes and mat.node_tree else 0,
        }
        for mat in bpy.data.materials
    ]

    textures = []
    missing_textures = []
    for img in bpy.data.images:
        is_packed = img.packed_file is not None
        raw_path = img.filepath or ""
        abs_path = bpy.path.abspath(raw_path) if raw_path else ""
        exists_on_disk = bool(abs_path and os.path.exists(abs_path))
        if not is_packed and raw_path and not exists_on_disk:
            missing_textures.append(raw_path)
        textures.append(
            {
                "name": img.name,
                "filepath": raw_path,
                "packed": is_packed,
                "size": [int(img.size[0]), int(img.size[1])],
                "existsOnDisk": exists_on_disk,
            }
        )

    # Inspect world / environment
    world = scene.world
    world_info = {
        "name": world.name if world else None,
        "useNodes": bool(world.use_nodes) if world else False,
        "nodeTypes": [n.type for n in world.node_tree.nodes] if world and world.use_nodes and world.node_tree else [],
    }

    # Inspect animations
    actions = [
        {
            "name": act.name,
            "frameRange": [round(float(act.frame_range[0]), 2), round(float(act.frame_range[1]), 2)],
            "keyframeCount": count_action_keyframes(act),
        }
        for act in bpy.data.actions
    ]

    # Inspect 12 canonical shot cameras & optionally render representative preview frames
    shots_out = []
    render_engine_used = None
    if args.render_previews and args.previews_dir:
        os.makedirs(args.previews_dir, exist_ok=True)

    original_engine = scene.render.engine
    original_res_x = scene.render.resolution_x
    original_res_y = scene.render.resolution_y
    original_res_pct = scene.render.resolution_percentage

    for shot in CANONICAL_SHOTS:
        cam_obj = bpy.data.objects.get(shot["camera"])
        mid_frame = int((shot["startFrame"] + shot["endFrame"]) // 2)
        shot_entry = {
            "shotId": shot["id"],
            "index": shot["index"],
            "camera": shot["camera"],
            "cameraFound": bool(cam_obj is not None and cam_obj.type == "CAMERA"),
            "startFrame": shot["startFrame"],
            "endFrame": shot["endFrame"],
            "frameCount": shot["endFrame"] - shot["startFrame"] + 1,
            "previewFrame": mid_frame,
            "durationSec": round((shot["endFrame"] - shot["startFrame"] + 1) / 24.0, 3),
            "focalLengthMm": None,
            "sensorWidthMm": None,
            "clipStart": None,
            "clipEnd": None,
            "dofEnabled": False,
            "dofFocusDistance": None,
            "location": None,
            "rotationEulerDeg": None,
            "animatedKeyframes": 0,
            "previewFileName": None,
            "previewSha256": None,
            "previewByteLength": None,
            "previewRenderEngine": None,
            "previewError": None,
        }

        if cam_obj is not None and cam_obj.type == "CAMERA":
            scene.frame_set(mid_frame)
            cam_data = cam_obj.data
            euler = cam_obj.matrix_world.to_euler()
            action = cam_obj.animation_data.action if cam_obj.animation_data else None
            shot_entry.update(
                {
                    "focalLengthMm": round(float(cam_data.lens), 2),
                    "sensorWidthMm": round(float(cam_data.sensor_width), 2),
                    "clipStart": round(float(cam_data.clip_start), 4),
                    "clipEnd": round(float(cam_data.clip_end), 2),
                    "dofEnabled": bool(cam_data.dof.use_dof),
                    "dofFocusDistance": round(float(cam_data.dof.focus_distance), 3) if cam_data.dof.use_dof else None,
                    "location": round_vec(cam_obj.matrix_world.translation),
                    "rotationEulerDeg": [round(math.degrees(v), 2) for v in euler],
                    "animatedKeyframes": count_action_keyframes(action),
                }
            )

            if args.render_previews and args.previews_dir:
                preview_name = f"{shot['id']}.png"
                preview_path = os.path.join(args.previews_dir, preview_name)
                receipt_path = preview_path + ".receipt.json"
                expected_receipt = {
                    "sourceSha256": args.source_sha256,
                    "shotId": shot["id"],
                    "camera": shot["camera"],
                    "frame": mid_frame,
                    "width": args.preview_width,
                    "height": args.preview_height,
                    "blenderVersion": bpy.app.version_string,
                }
                try:
                    with open(receipt_path, "r", encoding="utf-8") as receipt_file:
                        receipt = json.load(receipt_file)
                    if all(receipt.get(key) == value for key, value in expected_receipt.items()) and os.path.exists(preview_path) and os.path.getsize(preview_path) > 512:
                        existing_sha = sha256_file(preview_path)
                        if existing_sha == receipt.get("previewSha256"):
                            shot_entry["previewFileName"] = preview_name
                            shot_entry["previewSha256"] = existing_sha
                            shot_entry["previewByteLength"] = os.path.getsize(preview_path)
                            shot_entry["previewRenderEngine"] = receipt.get("renderEngine")
                            print(f"LAST_BROADCAST_SHOT_RESUMED:{shot['index']}/12:{shot['id']}", flush=True)
                            shots_out.append(shot_entry)
                            continue
                except (OSError, ValueError, TypeError):
                    pass
                print(f"LAST_BROADCAST_SHOT_START:{shot['index']}/12:{shot['id']}:frame={mid_frame}", flush=True)
                scene.camera = cam_obj
                scene.render.resolution_x = args.preview_width
                scene.render.resolution_y = args.preview_height
                scene.render.resolution_percentage = 100
                scene.render.image_settings.file_format = "PNG"
                scene.render.image_settings.color_mode = "RGB"
                scene.render.filepath = preview_path

                rendered = False
                for engine_candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
                    try:
                        scene.render.engine = engine_candidate
                        bpy.ops.render.render(write_still=True)
                        if os.path.exists(preview_path) and os.path.getsize(preview_path) > 512:
                            render_engine_used = engine_candidate
                            shot_entry["previewFileName"] = preview_name
                            shot_entry["previewSha256"] = sha256_file(preview_path)
                            shot_entry["previewByteLength"] = os.path.getsize(preview_path)
                            shot_entry["previewRenderEngine"] = engine_candidate
                            with open(receipt_path, "w", encoding="utf-8") as receipt_file:
                                json.dump({**expected_receipt, "previewSha256": shot_entry["previewSha256"], "renderEngine": engine_candidate}, receipt_file, indent=2)
                            rendered = True
                            print(f"LAST_BROADCAST_SHOT_DONE:{shot['index']}/12:{shot['id']}:bytes={shot_entry['previewByteLength']}", flush=True)
                            break
                    except Exception as exc:
                        shot_entry["previewError"] = f"{engine_candidate}: {exc}"
                if rendered:
                    shot_entry["previewError"] = None

        shots_out.append(shot_entry)

    scene.render.engine = original_engine
    scene.render.resolution_x = original_res_x
    scene.render.resolution_y = original_res_y
    scene.render.resolution_percentage = original_res_pct

    manifest = {
        "schemaVersion": "1.0.0",
        "inspectedAt": datetime.now(timezone.utc).isoformat(),
        "blenderVersion": bpy.app.version_string,
        "sceneName": scene.name,
        "renderSettings": {
            "engine": str(original_engine),
            "resolutionX": int(original_res_x),
            "resolutionY": int(original_res_y),
            "resolutionPercentage": int(original_res_pct),
            "fps": int(scene.render.fps),
            "frameStart": int(scene.frame_start),
            "frameEnd": int(scene.frame_end),
            "viewTransform": str(scene.view_settings.view_transform),
        },
        "previewRenderEngine": render_engine_used,
        "objectCounts": object_counts,
        "totalObjects": len(bpy.data.objects),
        "collections": collections,
        "armatures": armatures,
        "lights": lights,
        "materialCount": len(materials),
        "materials": materials[:120],
        "textureCount": len(textures),
        "missingTextures": missing_textures,
        "world": world_info,
        "actionCount": len(actions),
        "actions": actions[:80],
        "shots": shots_out,
        "all12CamerasPresent": all(s["cameraFound"] for s in shots_out),
        "all6CanonicalRigsPresent": all(
            any(arm["name"] == expected for arm in armatures) for expected in CANONICAL_ARMATURES
        ),
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.manifest_out)), exist_ok=True)
    with open(args.manifest_out, "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2)
    print(f"LAST_BROADCAST_INSPECTION_OK:{args.manifest_out}", flush=True)


if __name__ == "__main__":
    inspect_scene(parse_args())
