FROM node:22-bookworm-slim

LABEL org.opencontainers.image.title="ParityXR" \
      org.opencontainers.image.description="Local-first MCP knowledge service for VR/XR development" \
      org.opencontainers.image.licenses="Apache-2.0" \
      org.opencontainers.image.source="https://github.com/wanfneg/ParityXR" \
      org.opencontainers.image.version="0.3.0"

WORKDIR /app
ENV NODE_ENV=production

COPY package.json server.json README.md LICENSE NOTICE ATTRIBUTION.md ./
COPY knowledge/mcp-server.mjs knowledge/lib.mjs knowledge/http-server.mjs knowledge/tool-registry.mjs knowledge/vr-playbook.mjs knowledge/official-tooling.mjs knowledge/prompts.mjs ./knowledge/
COPY data ./data/

ENV PARITYXR_HOST=0.0.0.0
ENV PARITYXR_PORT=8093
EXPOSE 8093

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:8093/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "knowledge/http-server.mjs"]
