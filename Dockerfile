FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN apt-get \
  -o Acquire::Retries=2 \
  -o Acquire::http::Timeout=20 \
  -o Acquire::https::Timeout=20 \
  update \
  && apt-get \
    -o Acquire::Retries=2 \
    -o Acquire::http::Timeout=20 \
    -o Acquire::https::Timeout=20 \
    install -y --no-install-recommends ffmpeg fontconfig fonts-dejavu-core fonts-liberation ca-certificates \
  && fc-cache -f \
  && ffmpeg -hide_banner -decoders | grep -q librsvg \
  && ffprobe -version >/dev/null \
  && rm -rf /var/lib/apt/lists/*
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["npm", "start"]
RUN chown -R node:node /app
USER node
