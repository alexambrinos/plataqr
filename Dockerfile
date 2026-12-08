# 1) Construim frontend-ul (React + Vite)
FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# 2) Serverul (Hono) livrează API-ul și frontend-ul construit
FROM node:22-slim
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
COPY --from=client /app/client/dist /app/client/dist

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data
EXPOSE 3000
CMD ["npx", "tsx", "src/index.ts"]
