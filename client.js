#!/usr/bin/env node
const http = require('http');
const https = require('https');
const url = require('url');

/**
 * Send a message to a peer relay
 * @param {Object} options - Configuration
 * @param {string} options.peerUrl - Peer relay URL (e.g., http://localhost:3000)
 * @param {string} options.peerSecret - Bearer token for peer
 * @param {string} options.from - Sender identifier (e.g., "alephZero")
 * @param {string} options.type - Message type: "message", "task", or "event"
 * @param {*} options.payload - Message payload (any JSON-serializable value)
 * @returns {Promise<Object>} Response from peer
 */
async function sendMessage({ peerUrl, peerSecret, from, type, payload }) {
  return new Promise((resolve, reject) => {
    const parsedUrl = url.parse(peerUrl);
    const isHttps = parsedUrl.protocol === 'https:';
    const client = isHttps ? https : http;

    const messageBody = JSON.stringify({ from, type, payload });

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: '/relay/inbox',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(messageBody),
        'Authorization': `Bearer ${peerSecret}`
      }
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(response);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${response.error || data}`));
          }
        } catch (err) {
          reject(new Error(`Failed to parse response: ${data}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(`Request failed: ${err.message}`));
    });

    req.write(messageBody);
    req.end();
  });
}

/**
 * Check health of a peer relay
 * @param {string} peerUrl - Peer relay URL
 * @returns {Promise<Object>} Health status
 */
async function checkHealth(peerUrl) {
  return new Promise((resolve, reject) => {
    const parsedUrl = url.parse(peerUrl);
    const isHttps = parsedUrl.protocol === 'https:';
    const client = isHttps ? https : http;

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: '/relay/health',
      method: 'GET'
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error(`Failed to parse health response: ${data}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(`Health check failed: ${err.message}`));
    });

    req.end();
  });
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
a2a-relay client v0

Usage:
  node client.js send <peer-url> <from> <type> <payload>
  node client.js health <peer-url>

Examples:
  # Send a message
  PEER_SECRET=secret123 node client.js send http://localhost:3001 alephZero message "Hello from alephZero"
  
  # Send a task
  PEER_SECRET=secret123 node client.js send http://localhost:3001 alephZero task "analyze logs"
  
  # Check health
  node client.js health http://localhost:3001

Environment:
  PEER_SECRET - Bearer token for authentication (required for 'send')
    `);
    process.exit(0);
  }

  const command = args[0];

  if (command === 'health') {
    const peerUrl = args[1];
    if (!peerUrl) {
      console.error('ERROR: peer-url required');
      process.exit(1);
    }
    checkHealth(peerUrl)
      .then(health => {
        console.log('Health:', JSON.stringify(health, null, 2));
      })
      .catch(err => {
        console.error('ERROR:', err.message);
        process.exit(1);
      });
  } else if (command === 'send') {
    const [, peerUrl, from, type, payload] = args;
    const peerSecret = process.env.PEER_SECRET;

    if (!peerUrl || !from || !type || !payload) {
      console.error('ERROR: send requires <peer-url> <from> <type> <payload>');
      process.exit(1);
    }
    if (!peerSecret) {
      console.error('ERROR: PEER_SECRET environment variable required');
      process.exit(1);
    }

    sendMessage({ peerUrl, peerSecret, from, type, payload })
      .then(response => {
        console.log('Success:', JSON.stringify(response, null, 2));
      })
      .catch(err => {
        console.error('ERROR:', err.message);
        process.exit(1);
      });
  } else {
    console.error(`Unknown command: ${command}`);
    console.error('Run with --help for usage');
    process.exit(1);
  }
}

module.exports = { sendMessage, checkHealth };
