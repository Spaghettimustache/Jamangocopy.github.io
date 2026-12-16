# Push-Up Gardens game server (multiplayer + leaderboard, no dependencies). Fly.io, Railway or any Docker host.
#   docker build -t pug-server . && docker run -p 8787:8787 -v pug-data:/data pug-server
FROM node:20-alpine
WORKDIR /app
COPY tools/server.mjs ./
ENV PORT=8787 DATA_FILE=/data/leaderboard.json
RUN mkdir -p /data
EXPOSE 8787
CMD ["node", "server.mjs"]
