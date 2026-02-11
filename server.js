#!/usr/bin/env node
const http = require('http');
const url = require('url');

// Config from environment
const PORT = process.env.PORT || 3000;
const RELAY_SECRET = process.env.RELAY_SECRET;

if (!RELAY_SECRET) {
  console.error('ERROR: RELAY_SECRET environment variable is required');
  process.exit(1);
}

// Simple message queue (in-memory for v0)
const messageQueue = [];

// Auth middleware
function authenticate(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.substring(7);
  return token === RELAY_SECRET;
}

// Request handler
const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;
  const method = req.method;

  // CORS headers (allow cross-origin for dev/testing)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Health check
  if (method === 'GET' && path === '/relay/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      uptime: process.uptime(),
      queueSize: messageQueue.length
    }));
    return;
  }

  // Inbox endpoint
  if (method === 'POST' && path === '/relay/inbox') {
    if (!authenticate(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', () => {
      try {
        const message = JSON.parse(body);
        
        // Validate message structure
        if (!message.from || !message.type || message.payload === undefined) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'Invalid message format. Required: from, type, payload'
          }));
          return;
        }

        // Validate message type
        const validTypes = ['message', 'task', 'event'];
        if (!validTypes.includes(message.type)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: `Invalid message type. Must be one of: ${validTypes.join(', ')}`
          }));
          return;
        }

        // Add timestamp and ID
        const enrichedMessage = {
          ...message,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          receivedAt: new Date().toISOString()
        };

        // Queue the message
        messageQueue.push(enrichedMessage);
        
        // Log receipt
        console.log(`[${enrichedMessage.receivedAt}] Received ${message.type} from ${message.from}`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          messageId: enrichedMessage.id
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });

    return;
  }

  // 404 for everything else
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`🔗 a2a-relay v0 listening on port ${PORT}`);
  console.log(`📬 POST /relay/inbox - receive messages`);
  console.log(`💚 GET /relay/health - health check`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
