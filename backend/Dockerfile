FROM node:20-alpine

# PostgreSQL embutido (dados no volume /data) + su-exec para rodar o banco
# como usuário "postgres". Isso mantém o deploy gratuito e sem banco externo.
RUN apk add --no-cache postgresql postgresql-client su-exec

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    PGDATA=/data/pgdata

COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/src ./src
COPY schema.sql ./
COPY backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

CMD ["/usr/local/bin/docker-entrypoint.sh"]
