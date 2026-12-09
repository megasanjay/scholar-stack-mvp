# Build stage
FROM node:26.14.0-alpine AS builder

# Use alpine-based image and install only necessary dependencies
RUN apk add --no-cache openssl

# Node 25+ no longer ships corepack, so install pnpm directly
RUN npm install -g pnpm@12.6.0

WORKDIR /app

# No DATABASE_URL is needed at build time: `prisma generate` never connects and
# prisma.config.ts tolerates it being unset. Don't add one as an ARG/ENV, or
# real credentials could end up in the image config or build cache.

# Copy only necessary files for dependency installation
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc prisma.config.ts ./
COPY prisma ./prisma/

RUN pnpm install --frozen-lockfile \
  && pnpm prisma:generate \
  && pnpm store prune

# Copy source files and build (.dockerignore keeps .env and host artifacts out)
COPY . .
RUN pnpm run build

# Migration tooling stage: installs only the Prisma CLI (pinned to the
# project's version) so `prisma migrate deploy` can run in the final image
FROM node:26.14.0-alpine AS migrator

RUN apk add --no-cache openssl

WORKDIR /migrator

COPY package.json /tmp/package.json

RUN PRISMA_VERSION=$(node -p "require('/tmp/package.json').devDependencies.prisma") \
  && DOTENV_VERSION=$(node -p "require('/tmp/package.json').dependencies.dotenv") \
  && echo '{"private":true}' > package.json \
  && npm install --no-audit --no-fund --omit=dev \
    "prisma@${PRISMA_VERSION}" "dotenv@${DOTENV_VERSION}" \
  && npm cache clean --force

# Production stage
FROM node:26.14.0-alpine

LABEL maintainer="FAIR Data Innovations Hub <contact@fairdataihub.org>" \
  description="Reimagining the links between scientific research outputs and the people who need them. "

RUN apk add --no-cache openssl

ENV NODE_ENV=production

WORKDIR /app

# Nuxt server output (server/, public/, nitro.json)
COPY --from=builder --chown=node:node /app/.output ./
# Prisma CLI for running migrations at startup
COPY --from=migrator --chown=node:node /migrator/node_modules ./node_modules
# Prisma schema, migrations and config so `prisma migrate deploy` can find them
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts

# Copy our startup script and make it executable
COPY --chown=node:node --chmod=755 scripts/start.sh /app/scripts/start.sh

USER node

EXPOSE 3000

# Run startup script that runs migrations before starting the app
CMD ["/app/scripts/start.sh"]
