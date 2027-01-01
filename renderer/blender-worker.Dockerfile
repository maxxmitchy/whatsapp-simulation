FROM node:22-bookworm-slim
WORKDIR /app
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils ffmpeg libx11-6 libxxf86vm1 libxfixes3 libxrender1 libxi6 libxkbcommon0 libsm6 libgl1 libegl1 libgomp1 libwayland-client0 libdecor-0-0 libdbus-1-3 libfontconfig1 libfreetype6 libxshmfence1 libxrandr2 libxinerama1 libxcursor1 libxcomposite1 libasound2 libpulse0 && rm -rf /var/lib/apt/lists/*
ARG BLENDER_VERSION=5.2.5
RUN set -eux; cd /tmp; archive="blender-${BLENDER_VERSION}-linux-x64.tar.xz"; checksum="blender-${BLENDER_VERSION}.sha256"; curl --retry 5 --retry-all-errors --retry-delay 2 -fsSLo "$archive" "https://mirror.blender.org/release/Blender5.2/$archive"; curl --retry 5 --retry-all-errors --retry-delay 2 -fsSLo "$checksum" "https://mirror.blender.org/release/Blender5.2/$checksum"; grep "$archive" "$checksum" | sha256sum -c -; mkdir -p /opt/blender; tar -xJf "$archive" --strip-components=1 -C /opt/blender; ln -s /opt/blender/blender /usr/local/bin/blender; blender --background --factory-startup --python-expr "import bpy; assert bpy.app.version_string.startswith('${BLENDER_VERSION}'), bpy.app.version_string"; rm -f "$archive" "$checksum"
ENV BLENDER_BINARY=/usr/local/bin/blender
COPY package*.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run typecheck
ENV NODE_ENV=production
ENV PRODUCTION_SCENE_WORKER_CONCURRENCY=1
ENV PRODUCTION_WORKER_ENABLED=true
ENV OMP_NUM_THREADS=4
ENV LP_NUM_THREADS=4
ENV LAST_BROADCAST_FRAME_CACHE_DIR=/tmp/last-broadcast-frame-cache
ENV PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
USER node
CMD ["node", "--import", "tsx", "server/productionWorker.ts"]