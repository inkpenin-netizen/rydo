FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY scripts ./scripts
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
COPY src ./src
RUN DATABASE_URL=postgresql://unused:unused@localhost:5432/unused npm run db:generate && npm run build

FROM node:22-bookworm-slim
WORKDIR /app
# Includes Prisma migration tooling for separate deployment jobs.
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 4100
CMD ["node", "dist/index.js"]
