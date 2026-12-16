FROM node:22-alpine
WORKDIR /app
ENV PORT=4173 HOST=0.0.0.0 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs social.mjs rooms.mjs game.mjs life.mjs cards.mjs decks.mjs exchange.mjs ./
COPY public/ ./public/
USER node
EXPOSE 4173
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1))"
CMD ["node", "server.mjs"]
