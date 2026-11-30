ARG NODE_IMAGE=node:24.22.3-bookworm-slim
FROM ${NODE_IMAGE} AS dependencies

RUN npm install --global pnpm@10.11.0

WORKDIR /app
COPY worker/package.json worker/pnpm-lock.yaml ./

FROM dependencies AS build
RUN pnpm install --frozen-lockfile --ignore-scripts

COPY worker/tsconfig.json ./
COPY worker/src ./src
RUN pnpm build

FROM dependencies AS production-dependencies
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

FROM ${NODE_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY public/fonts ./public/fonts

ENV NODE_ENV=production
ENV FFMPEG_PATH=/usr/bin/ffmpeg
ENV FFPROBE_PATH=/usr/bin/ffprobe

USER node

CMD ["node", "dist/index.js"]
