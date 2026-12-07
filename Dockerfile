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
    install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
CMD ["npm", "start"]
RUN chown -R node:node /app
USER node
