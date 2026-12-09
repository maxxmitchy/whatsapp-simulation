FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates fonts-liberation fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --include=dev
RUN npx playwright install --with-deps chromium
COPY . .
ENV NODE_ENV=production
ENV CHROMIUM_RENDERER_PORT=8090
EXPOSE 8090
CMD ["node", "--import", "tsx", "renderer/server.ts"]
