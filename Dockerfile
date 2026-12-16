# Optional online leaderboard server (no dependencies). Works on Fly.io, Railway, or any Docker host.
#   docker build -t pug-leaderboard . && docker run -p 8787:8787 -v pug-data:/data pug-leaderboard
FROM node:20-alpine
WORKDIR /app
COPY tools/leaderboard-server.mjs ./
ENV PORT=8787 DATA_FILE=/data/leaderboard.json
RUN mkdir -p /data
EXPOSE 8787
CMD ["node", "leaderboard-server.mjs"]
