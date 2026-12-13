# RERA Saathi MCP server image. Build context is the REPO ROOT (the server
# imports pure modules from js/ and peer/js/):
#   docker build -f mcp/Dockerfile -t rera-saathi-mcp .
#   docker run --rm -p 8787:8787 rera-saathi-mcp
FROM node:22-alpine

WORKDIR /app
ENV HOST=0.0.0.0 PORT=8787

# Only the modules mcp/server.mjs imports (zero npm dependencies).
COPY js/registry-data.js js/check-engine.js ./js/
COPY js/receipt.js ./js/
COPY peer/js/clause-data.js ./peer/js/
COPY mcp/server.mjs ./mcp/

EXPOSE 8787
USER node
CMD ["node", "mcp/server.mjs"]
