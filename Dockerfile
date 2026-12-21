# Runs the LightRail MCP server over stdio (a thin bridge to the hosted endpoint).
FROM node:22-alpine
WORKDIR /app
COPY tsconfig.base.json ./
COPY packages/mcp packages/mcp
RUN cd packages/mcp \
 && npm i --no-save --no-audit --no-fund typescript@5.9 @types/node@22 \
 && npx tsc -p tsconfig.json
ENV LIGHTRAIL_MCP_URL=https://www.lightrail.exchange/api/agent/mcp
ENTRYPOINT ["node", "packages/mcp/dist/index.js"]
