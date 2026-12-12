FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates fontconfig fonts-dejavu-core fonts-liberation fonts-noto-color-emoji \
  && fc-cache -f \
  && ffmpeg -hide_banner -decoders | grep -q librsvg \
  && ffprobe -version >/dev/null \
  && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --include=dev
RUN npx playwright install --with-deps chromium
COPY . .
ENV NODE_ENV=production
ENV CHROMIUM_RENDERER_PORT=8090
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.CHROMIUM_RENDERER_PORT || 8090) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
RUN chown -R node:node /app
USER node
CMD ["node", "--import", "tsx", "renderer/server.ts"]
