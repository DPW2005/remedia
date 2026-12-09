# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
  NODE_OPTIONS="--dns-result-order=ipv4first" \
  npm ci --no-audit --no-fund --prefer-offline \
    --fetch-retries=8 \
    --fetch-retry-mintimeout=20000 \
    --fetch-retry-maxtimeout=120000 \
    --fetch-timeout=600000 \
    --maxsockets=3

FROM base AS tools
WORKDIR /tools
RUN --mount=type=cache,target=/root/.npm \
  NODE_OPTIONS="--dns-result-order=ipv4first" \
  npm init -y >/dev/null 2>&1 \
  && npm install --no-save --no-audit --no-fund --prefer-offline \
    --fetch-retries=8 \
    --fetch-retry-mintimeout=20000 \
    --fetch-retry-maxtimeout=120000 \
    --fetch-timeout=600000 \
    --maxsockets=3 \
    prisma@6.19.3 tsx@4.19.4 bcryptjs@3.0.2 exceljs@4.4.0

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL="postgresql://remedia:build@localhost:5432/remedia?schema=public"
ENV DIRECT_URL="postgresql://remedia:build@localhost:5432/remedia?schema=public"
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

RUN apk add --no-cache postgresql17-client rclone curl bash tzdata dcron \
  && cp /usr/share/zoneinfo/Africa/Douala /etc/localtime \
  && echo "Africa/Douala" > /etc/timezone

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV TZ=Africa/Douala
ENV BACKUP_DIR=/backups

RUN mkdir -p /app/public /backups /var/log/remedia

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src/lib ./src/lib
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=tools /tools/node_modules /opt/remedia-tools/node_modules
COPY --from=builder /app/node_modules/.prisma /opt/remedia-tools/node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma /opt/remedia-tools/node_modules/@prisma
COPY scripts ./scripts

RUN sed -i 's/\r$//' /app/scripts/*.sh && chmod +x /app/scripts/*.sh

EXPOSE 3000

ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
