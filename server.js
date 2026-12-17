'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { attachWebSocketServer } = require('./ws-server');
const { RoomManager } = require('./game');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

const roomManager = new RoomManager();

// Lightweight WebRTC P2P Signaling Registry (for 1v1 P2P & Playoffs Tournaments)
const P2P_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const p2pRooms = new Map(); // code -> { code, mode, maxPeers, hostId, hostWs, peers: Map<peerId, { ws, name }> }
let nextPeerSeq = 1;

function generateP2PCode() {
  for (let attempt = 0; attempt < 60; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += P2P_CODE_CHARS[Math.floor(Math.random() * P2P_CODE_CHARS.length)];
    }
    if (!p2pRooms.has(code) && !roomManager.getRoom(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    const stats = roomManager.getStats();
    let p2pPlayers = 0;
    for (const r of p2pRooms.values()) p2pPlayers += r.peers.size;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, ...stats, p2pRooms: p2pRooms.size, p2pPlayers }));
    return;
  }

  const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(PUBLIC_DIR, relativePath);

  // Prevent directory traversal outside public/
  if (!fullPath.startsWith(PUBLIC_DIR + path.sep) && fullPath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

const server = http.createServer(serveStatic);

attachWebSocketServer(server, (ws) => {
  const peerId = `p${nextPeerSeq++}`;
  let currentRoom = null;
  let currentSlot = -1;
  let currentP2PRoom = null;

  function leaveCurrentRoom() {
    if (currentRoom && currentSlot !== -1) {
      const code = currentRoom.code;
      currentRoom.removePlayer(currentSlot);
      roomManager.cleanupRoom(code);
    }
    currentRoom = null;
    currentSlot = -1;
  }

  function leaveCurrentP2PRoom() {
    if (!currentP2PRoom) return;
    const room = currentP2PRoom;
    currentP2PRoom = null;

    if (room.hostId === peerId) {
      for (const [pid, info] of room.peers.entries()) {
        if (pid !== peerId && info.ws.readyState === 1) {
          info.ws.send({ type: 'p2p_host_left', code: room.code });
        }
      }
      p2pRooms.delete(room.code);
    } else {
      room.peers.delete(peerId);
      if (room.hostWs && room.hostWs.readyState === 1) {
        room.hostWs.send({ type: 'p2p_peer_left', code: room.code, peerId });
      }
    }
  }

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (_) {
      return;
    }

    switch (msg.type) {
      case 'ping': {
        ws.send({ type: 'pong', ts: msg.ts });
        break;
      }

      // --- WebRTC P2P Signaling ---
      case 'p2p_host': {
        leaveCurrentRoom();
        leaveCurrentP2PRoom();
        const mode = msg.mode === 'tournament' ? 'tournament' : '1v1';
        const maxPeers = mode === 'tournament' ? Math.max(2, Math.min(8, Number(msg.maxPeers) || 4)) : 2;
        const code = generateP2PCode();
        const name = typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim().slice(0, 16) : 'Host';
        const room = {
          code,
          mode,
          maxPeers,
          hostId: peerId,
          hostWs: ws,
          peers: new Map([[peerId, { ws, name }]]),
        };
        p2pRooms.set(code, room);
        currentP2PRoom = room;
        ws.send({ type: 'p2p_hosted', code, peerId, mode, maxPeers });
        break;
      }

      case 'p2p_join': {
        leaveCurrentRoom();
        leaveCurrentP2PRoom();
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const p2pRoom = p2pRooms.get(code);
        if (p2pRoom) {
          if (p2pRoom.peers.size >= p2pRoom.maxPeers) {
            ws.send({
              type: 'error',
              message: `La sala está llena (${p2pRoom.peers.size}/${p2pRoom.maxPeers} jugadores).`,
            });
            return;
          }
          const name =
            typeof msg.name === 'string' && msg.name.trim()
              ? msg.name.trim().slice(0, 16)
              : `Jugador ${p2pRoom.peers.size + 1}`;
          p2pRoom.peers.set(peerId, { ws, name });
          currentP2PRoom = p2pRoom;

          ws.send({
            type: 'p2p_joined',
            code: p2pRoom.code,
            peerId,
            hostId: p2pRoom.hostId,
            mode: p2pRoom.mode,
            maxPeers: p2pRoom.maxPeers,
          });
          if (p2pRoom.hostWs && p2pRoom.hostWs.readyState === 1) {
            p2pRoom.hostWs.send({
              type: 'p2p_peer_joined',
              code: p2pRoom.code,
              peerId,
              name,
            });
          }
          return;
        }

        // Fallback to legacy WebSocket room if code belongs to RoomManager
        const legacyRoom = roomManager.getRoom(code);
        if (!legacyRoom) {
          ws.send({ type: 'error', message: 'No se encontró ninguna sala o torneo con ese código.' });
          return;
        }
        if (legacyRoom.isBot) {
          ws.send({ type: 'error', message: 'Esa sala es una partida privada contra un bot.' });
          return;
        }
        const slot = legacyRoom.addPlayer(ws, msg.name);
        if (slot === -1) {
          ws.send({ type: 'error', message: 'La sala ya está llena (2/2 jugadores).' });
          return;
        }
        currentSlot = slot;
        currentRoom = legacyRoom;
        break;
      }

      case 'p2p_signal': {
        if (!currentP2PRoom || !msg.targetId) return;
        const target = currentP2PRoom.peers.get(msg.targetId);
        if (target && target.ws.readyState === 1) {
          target.ws.send({
            type: 'p2p_signal',
            fromId: peerId,
            signal: msg.signal,
          });
        }
        break;
      }

      case 'p2p_relay': {
        if (!currentP2PRoom || !msg.targetId) return;
        const target = currentP2PRoom.peers.get(msg.targetId);
        if (target && target.ws.readyState === 1) {
          target.ws.send({
            type: 'p2p_relay',
            fromId: peerId,
            payload: msg.payload,
          });
        }
        break;
      }

      case 'p2p_leave': {
        leaveCurrentP2PRoom();
        ws.send({ type: 'left' });
        break;
      }

      case 'create_room': {
        leaveCurrentP2PRoom();
        leaveCurrentRoom();
        const room = roomManager.createRoom({
          isBot: Boolean(msg.isBot),
          botDifficulty: msg.botDifficulty,
          bestOf: msg.bestOf,
        });
        currentSlot = room.addPlayer(ws, msg.name);
        currentRoom = room;
        break;
      }

      case 'join_room': {
        leaveCurrentRoom();
        const room = roomManager.getRoom(msg.code);
        if (!room) {
          ws.send({ type: 'error', message: 'No se encontró ninguna sala con ese código.' });
          return;
        }
        if (room.isBot) {
          ws.send({ type: 'error', message: 'Esa sala es una partida privada contra un bot.' });
          return;
        }
        const slot = room.addPlayer(ws, msg.name);
        if (slot === -1) {
          ws.send({ type: 'error', message: 'La sala ya está llena (2/2 jugadores).' });
          return;
        }
        currentSlot = slot;
        currentRoom = room;
        break;
      }

      case 'input': {
        if (currentRoom && currentSlot !== -1) {
          currentRoom.setInput(currentSlot, msg);
        }
        break;
      }

      case 'rematch': {
        if (currentRoom && currentSlot !== -1) {
          currentRoom.requestRematch(currentSlot);
        }
        break;
      }

      case 'leave_room': {
        leaveCurrentRoom();
        leaveCurrentP2PRoom();
        ws.send({ type: 'left' });
        break;
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom();
    leaveCurrentP2PRoom();
  });
});

function getLocalIPv4s() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

server.listen(PORT, HOST, () => {
  console.log('\n🏓 Servidor de Chiquipong iniciado');
  console.log(`   Local:   http://localhost:${PORT}`);
  for (const ip of getLocalIPv4s()) {
    console.log(`   Red LAN: http://${ip}:${PORT}`);
  }
  console.log('   Salud:   /health\n');
});
