FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# No dependencies to install for v0, but keep for future
RUN npm install --production || true

# Copy application files
COPY server.js client.js ./

# Expose default port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/relay/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); }).on('error', () => process.exit(1));"

# Run server
CMD ["node", "server.js"]
