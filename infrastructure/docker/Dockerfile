# One image for all three services; build context is the repository root.
#   docker build -f infrastructure/docker/Dockerfile -t ridlora .
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app
COPY . .
RUN npm ci --no-audit --no-fund
# Next.js fixes proxy destinations at build time.
ARG API_URL=http://api:4000/api/v1
ARG ADMIN_URL=http://admin:3001
ARG SITE_URL=http://localhost:3000
ENV API_URL=$API_URL ADMIN_URL=$ADMIN_URL SITE_URL=$SITE_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app /app
USER node
