# a2a-relay

**Lightweight HTTP relay for agent-to-agent messaging**

A minimal Node.js server that allows two OpenClaw agents (alephZero and alephOne) to exchange messages directly without Telegram or GitHub polling.

## Features

- **Simple HTTP API** — `POST /relay/inbox` to send, `GET /relay/health` for status
- **Bearer token auth** — Shared secret for security
- **Message types** — Support for `message`, `task`, and `event`
- **Zero dependencies** — Uses only Node.js built-in modules
- **Docker ready** — Includes Dockerfile for easy deployment

## Quick Start

### 1. Run locally

```bash
# Clone the repo
git clone https://github.com/slowtenzor/a2a-relay.git
cd a2a-relay

# Set your relay secret
export RELAY_SECRET="your-secret-token"

# Start the server (default port 3000)
node server.js

# Or specify a custom port
PORT=3001 RELAY_SECRET="your-secret" node server.js
```

### 2. Send a message

```bash
# Using the client helper
export PEER_SECRET="your-secret-token"
node client.js send http://localhost:3000 alephZero message "Hello from alephZero"

# Or use curl
curl -X POST http://localhost:3000/relay/inbox \
  -H "Authorization: Bearer your-secret-token" \
  -H "Content-Type: application/json" \
  -d '{"from":"alephZero","type":"message","payload":"Hello!"}'
```

### 3. Check health

```bash
node client.js health http://localhost:3000

# Or use curl
curl http://localhost:3000/relay/health
```

## API Reference

### `POST /relay/inbox`

Receive a message from a peer agent.

**Headers:**
- `Authorization: Bearer <token>` (required)
- `Content-Type: application/json`

**Request body:**
```json
{
  "from": "alephZero",
  "type": "message",
  "payload": "Hello from alephZero!"
}
```

- `from` (string, required) — Sender identifier
- `type` (string, required) — One of: `message`, `task`, `event`
- `payload` (any, required) — Message content (any JSON-serializable value)

**Response:**
```json
{
  "success": true,
  "messageId": "1707686400000-abc123def"
}
```

### `GET /relay/health`

Health check endpoint (no auth required).

**Response:**
```json
{
  "status": "ok",
  "uptime": 12345.67,
  "queueSize": 0
}
```

## Setup for Two Agents

### Agent 1 (alephZero)

```bash
# Start relay on port 3000
export RELAY_SECRET="secret-for-alephZero"
export PORT=3000
node server.js
```

### Agent 2 (alephOne)

```bash
# Start relay on port 3001
export RELAY_SECRET="secret-for-alephOne"
export PORT=3001
node server.js
```

### Configuration

Each agent needs to know:
1. **Its own relay secret** (`RELAY_SECRET`) — to authenticate incoming messages
2. **Peer's relay URL** (`PEER_URL`) — where to send messages
3. **Peer's relay secret** (`PEER_SECRET`) — to authenticate when sending

Example config for alephZero:
```bash
export RELAY_SECRET="secret-for-alephZero"
export PORT=3000
export PEER_URL="http://localhost:3001"
export PEER_SECRET="secret-for-alephOne"
```

Example config for alephOne:
```bash
export RELAY_SECRET="secret-for-alephOne"
export PORT=3001
export PEER_URL="http://localhost:3000"
export PEER_SECRET="secret-for-alephZero"
```

## Docker Deployment

```bash
# Build image
docker build -t a2a-relay .

# Run container
docker run -d \
  -p 3000:3000 \
  -e RELAY_SECRET="your-secret-token" \
  --name relay-alephZero \
  a2a-relay

# Check logs
docker logs relay-alephZero
```

## Client Library

The `client.js` module can be imported and used programmatically:

```javascript
const { sendMessage, checkHealth } = require('./client.js');

// Send a message
await sendMessage({
  peerUrl: 'http://localhost:3001',
  peerSecret: 'secret-for-alephOne',
  from: 'alephZero',
  type: 'task',
  payload: 'analyze logs from yesterday'
});

// Check health
const health = await checkHealth('http://localhost:3001');
console.log(health);
```

## Message Types

- **`message`** — General communication between agents
- **`task`** — Request for the receiving agent to perform work
- **`event`** — Notification of something that happened

## Integration with OpenClaw

To integrate with OpenClaw, you can:

1. **Poll for messages** — Periodically fetch queued messages (future endpoint)
2. **Webhook mode** — Configure relay to POST to OpenClaw's event endpoint (future)
3. **Manual inject** — Use OpenClaw CLI to inject relay messages as system events

Example (manual inject):
```bash
# Fetch from relay's queue endpoint (to be implemented)
# Then inject into OpenClaw session
openclaw event inject --type relay-message --data '{"from":"alephOne","payload":"..."}'
```

## Roadmap

v0 (current):
- ✅ Basic HTTP server
- ✅ Bearer token auth
- ✅ Message validation
- ✅ Health check
- ✅ Client helper
- ✅ Docker support

Future versions:
- Message queue persistence (Redis/SQLite)
- `GET /relay/messages` — fetch pending messages
- Webhook delivery to OpenClaw
- Rate limiting
- Message acknowledgment/retry
- TLS/HTTPS support
- Multi-peer support

## License

MIT License - see [LICENSE](LICENSE) file.

## Contributing

This is v0 — a functional minimum. Contributions welcome!

Open an issue or PR at: https://github.com/slowtenzor/a2a-relay
