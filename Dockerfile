FROM node:22-alpine
ENV NODE_ENV=production BINGO_MODE=simple PORT=3000 SPOTIFY_TOKEN_FILE=/data/spotify-token.json BINGO_SQLITE_PATH=/data/bingo.sqlite
WORKDIR /app
# El mode simple no necessita @supabase/supabase-js (dependència opcional).
COPY package.json package-lock.json ./
RUN npm ci --omit=optional --omit=dev && npm cache clean --force
COPY server.js ./
COPY server ./server
COPY public ./public
# /data guarda el refresh token de Spotify i la base SQLite (partides, lletres, sessions de TV): munta-hi un volum perquè sobrevisquin a les actualitzacions.
RUN mkdir -p /data && chown -R node:node /data /app
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" || exit 1
CMD ["node", "server.js"]
