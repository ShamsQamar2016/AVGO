# syntax=docker/dockerfile:1
# Garago API. Build from the repository root:  docker build -f apps/api/Dockerfile .

FROM node:22-bookworm-slim AS build
WORKDIR /app
# Every workspace manifest, so npm ci sees the same tree as package-lock.json.
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci -w @garago/api
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @garago/api

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
# Production dependencies only (sharp's native binary comes for this platform).
RUN npm ci -w @garago/api --omit=dev && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/drizzle apps/api/drizzle
RUN mkdir -p /data/uploads && chown -R node:node /data
ENV UPLOAD_DIR=/data/uploads PORT=4000 HOST=0.0.0.0
WORKDIR /app/apps/api
USER node
EXPOSE 4000
# Migrations run on start (MIGRATE_ON_START=false turns that off).
CMD ["node", "dist/server.js"]
