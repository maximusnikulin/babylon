FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json nest-cli.json tsconfig.json ./
RUN npm ci

COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---

FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY manage-passwords.mjs ./

RUN mkdir -p /data

EXPOSE 8080
CMD ["node", "dist/main"]
