'use strict';

const crypto = require('crypto');
const EventEmitter = require('events');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD_BYTES = 64 * 1024; // 64 KB limit per message (plenty for game inputs)

/**
 * Lightweight RFC 6455 WebSocket connection wrapper using only Node.js built-ins.
 */
class WebSocketClient extends EventEmitter {
  constructor(socket) {
    super();
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = null;
    this.readyState = 1; // 1 = OPEN, 2 = CLOSING, 3 = CLOSED
    this.isAlive = true;

    socket.setNoDelay(true);

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => {
      if (this.readyState !== 3) {
        this.readyState = 3;
        this.emit('close');
      }
    });
    socket.on('error', (err) => {
      this.emit('error', err);
      this.terminate();
    });
  }

  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const byte1 = this.buffer[0];
      const byte2 = this.buffer[1];

      const fin = (byte1 & 0x80) !== 0;
      const opcode = byte1 & 0x0f;
      const masked = (byte2 & 0x80) !== 0;
      let payloadLen = byte2 & 0x7f;
      let offset = 2;

      if (!masked) {
        // RFC 6455 requires client-to-server frames to be masked
        this.close(1002, 'Protocol error: unmasked frame');
        return;
      }

      if (payloadLen === 126) {
        if (this.buffer.length < offset + 2) return;
        payloadLen = this.buffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (this.buffer.length < offset + 8) return;
        const high = this.buffer.readUInt32BE(offset);
        const low = this.buffer.readUInt32BE(offset + 4);
        payloadLen = high * 0x100000000 + low;
        offset += 8;
      }

      if (payloadLen > MAX_PAYLOAD_BYTES) {
        this.close(1009, 'Message too large');
        return;
      }

      const frameTotalLen = offset + 4 + payloadLen;
      if (this.buffer.length < frameTotalLen) return;

      const maskKey = this.buffer.subarray(offset, offset + 4);
      offset += 4;

      const payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = this.buffer[offset + i] ^ maskKey[i & 3];
      }

      this.buffer = this.buffer.subarray(frameTotalLen);
      this._handleFrame(fin, opcode, payload);
    }
  }

  _handleFrame(fin, opcode, payload) {
    // Control frames (0x8 = close, 0x9 = ping, 0xA = pong)
    if (opcode === 0x8) {
      this.close(1000);
      return;
    }
    if (opcode === 0x9) {
      this._sendFrame(0xA, payload); // Reply with Pong
      return;
    }
    if (opcode === 0xA) {
      this.isAlive = true;
      this.emit('pong');
      return;
    }

    // Data frames (0x0 = continuation, 0x1 = text, 0x2 = binary)
    if (opcode === 0x1 || opcode === 0x2) {
      this.fragmentOpcode = opcode;
      this.fragments = [payload];
    } else if (opcode === 0x0 && this.fragmentOpcode !== null) {
      this.fragments.push(payload);
    } else {
      this.close(1002, 'Unexpected opcode');
      return;
    }

    if (fin) {
      const fullPayload =
        this.fragments.length === 1 ? this.fragments[0] : Buffer.concat(this.fragments);
      const msgOpcode = this.fragmentOpcode;
      this.fragments = [];
      this.fragmentOpcode = null;

      if (msgOpcode === 0x1) {
        this.emit('message', fullPayload.toString('utf8'));
      } else {
        this.emit('message', fullPayload);
      }
    }
  }

  _sendFrame(opcode, data) {
    if (this.readyState !== 1 || this.socket.destroyed) return;
    const payload = Buffer.isBuffer(data) ? data : Buffer.from(data || '', 'utf8');
    const len = payload.length;

    let header;
    if (len < 126) {
      header = Buffer.allocUnsafe(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.allocUnsafe(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.allocUnsafe(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }

    try {
      this.socket.write(Buffer.concat([header, payload]));
    } catch (_) {
      this.terminate();
    }
  }

  send(data) {
    if (typeof data !== 'string' && !Buffer.isBuffer(data)) {
      data = JSON.stringify(data);
    }
    this._sendFrame(0x1, data);
  }

  ping() {
    this._sendFrame(0x9, Buffer.alloc(0));
  }

  close(code = 1000, reason = '') {
    if (this.readyState >= 2) return;
    this.readyState = 2;
    const reasonBuf = Buffer.from(reason, 'utf8');
    const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
    payload.writeUInt16BE(code, 0);
    reasonBuf.copy(payload, 2);
    try {
      this._sendFrame(0x8, payload);
    } catch (_) {
      // Ignore write errors during close
    }
    this.socket.end();
    this.readyState = 3;
    this.emit('close');
  }

  terminate() {
    this.readyState = 3;
    if (!this.socket.destroyed) {
      this.socket.destroy();
    }
  }
}

/**
 * Attaches RFC 6455 WebSocket upgrade handling to a Node.js http.Server.
 */
function attachWebSocketServer(httpServer, onConnection) {
  const clients = new Set();

  httpServer.on('upgrade', (req, socket) => {
    const upgradeHeader = (req.headers['upgrade'] || '').toLowerCase();
    const key = req.headers['sec-websocket-key'];

    if (upgradeHeader !== 'websocket' || !key) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(key + WS_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n',
    ];

    socket.write(headers.join('\r\n'));

    const client = new WebSocketClient(socket);
    clients.add(client);
    client.on('close', () => clients.delete(client));

    onConnection(client, req);
  });

  // Periodic heartbeat to keep NAT / reverse proxies alive & reap dead connections
  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.terminate();
        clients.delete(client);
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 25000);

  heartbeat.unref();

  return { clients };
}

module.exports = { attachWebSocketServer };
