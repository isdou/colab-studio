FROM node:20-slim

WORKDIR /app

COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --force

COPY plugin.json mcp_config.json ./
COPY src ./src
COPY scripts/build-ui.mjs ./scripts/build-ui.mjs
COPY scripts/run-mcp.sh ./scripts/run-mcp.sh
COPY assets/logo.svg ./assets/logo.svg
COPY rules ./rules
COPY skills ./skills
COPY bin ./bin

RUN npm run build && npm prune --omit=dev

ENV COLAB_STUDIO_NO_TELEMETRY=1
ENV COLAB_STUDIO_APP_HTML=/app/dist/app.html

CMD ["node", "dist/server.mjs"]
