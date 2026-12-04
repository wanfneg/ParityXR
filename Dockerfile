FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json server.json README.md ./
COPY knowledge/mcp-server.mjs knowledge/lib.mjs knowledge/http-server.mjs ./knowledge/
ENV PARITYXR_HOST=0.0.0.0
ENV PARITYXR_PORT=8093
ENV PARITYXR_INDEX=/data/index.sqlite
EXPOSE 8093
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:8093/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "knowledge/http-server.mjs"]
