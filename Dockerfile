# TaskFlow — Node backend (accounts, sync, realtime, API) that also serves the static app.
FROM node:20-alpine
WORKDIR /app

# Install server deps first (better layer caching)
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# Server code. No task data is baked into the image (the repo is public); see BACKEND.md → "First-run data".
COPY server/server.js server/storage.js server/importer.js server/backup.js ./

# Static app, served from /app/public
COPY index.html manifest.webmanifest sw.js robots.txt ./public/
COPY fonts ./public/fonts/

ENV PUBLIC_DIR=/app/public
ENV DATA_DIR=/data
# Railway injects PORT; default for local runs:
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.js"]
