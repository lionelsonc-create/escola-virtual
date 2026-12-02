# ============================================================================
# Dockerfile - Frontend (Next.js)
# ============================================================================
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build

# Imagem de producao (Next.js static export)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_PUBLIC_API_URL=http://localhost:3000
RUN npm install serve
COPY --from=builder /app/out ./out
EXPOSE 3001
CMD ["node_modules/.bin/serve", "-s", "out", "-l", "3001"]
