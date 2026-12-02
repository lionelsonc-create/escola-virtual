# ============================================================================
# Dockerfile — Backend (Node.js + Express + PostgreSQL)
# ============================================================================
FROM node:20-alpine

WORKDIR /app

# Instalar dependências do sistema para pg (native)
RUN apk add --no-cache python3 make g++

# Copiar package.json e package-lock.json e instalar dependências
COPY package*.json ./
RUN npm ci --omit=dev

# Copiar código fonte
COPY src ./src

# Variáveis de ambiente (serão injetadas em runtime via .env ou Docker)
ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# Comando de inicialização
CMD ["node", "src/server.js"]
