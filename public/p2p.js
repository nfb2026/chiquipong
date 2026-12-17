// WebRTC P2P DataChannel manager for Ping Pong 3D
// Supports:
//   1. Star-topology WebRTC P2P (1v1 & Playoffs Tournaments) via lightweight WS signaling
//   2. Automatic WebSocket relay fallback if strict NAT/firewall blocks WebRTC ICE
//   3. Serverless Manual Offer/Answer P2P (copy-paste invite code with zero server!)

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

const FALLBACK_TIMEOUT_MS = 5500;

export class P2PNetwork {
  constructor(options = {}) {
    this.sendSignal = options.sendSignal || (() => {});
    this.sendRelay = options.sendRelay || (() => {});
    this.onPeerReady = options.onPeerReady || (() => {});
    this.onPeerClose = options.onPeerClose || (() => {});
    this.onMessage = options.onMessage || (() => {});
    this.onTransportChange = options.onTransportChange || (() => {});

    this.role = null; // 'host' | 'guest'
    this.myPeerId = null;
    this.hostId = null;
    this.peers = new Map(); // peerId -> { pc, dc, relayFallback, ready, name, rttMs, fallbackTimer }
    this.pingInterval = null;
  }

  reset() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    for (const entry of this.peers.values()) {
      if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
      try {
        if (entry.dc) entry.dc.close();
      } catch (_) {}
      try {
        if (entry.pc) entry.pc.close();
      } catch (_) {}
    }
    this.peers.clear();
    this.role = null;
    this.myPeerId = null;
    this.hostId = null;
  }

  startAsHost(myPeerId) {
    this.reset();
    this.role = 'host';
    this.myPeerId = myPeerId;
    this.hostId = myPeerId;
    this._startPingLoop();
  }

  startAsGuest(myPeerId, hostId) {
    this.reset();
    this.role = 'guest';
    this.myPeerId = myPeerId;
    this.hostId = hostId;
    this._createPeerConnection(hostId, false, 'Host');
    this._startPingLoop();
  }

  // Host initiates WebRTC offer to a newly joined peer
  connectToPeer(peerId, name = 'Jugador') {
    if (this.role !== 'host') return;
    if (this.peers.has(peerId)) return;
    this._createPeerConnection(peerId, true, name);
  }

  disconnectPeer(peerId) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
    try {
      if (entry.dc) entry.dc.close();
    } catch (_) {}
    try {
      if (entry.pc) entry.pc.close();
    } catch (_) {}
    this.peers.delete(peerId);
    this.onPeerClose(peerId);
  }

  _createPeerConnection(peerId, isInitiator, name) {
    const entry = {
      peerId,
      name,
      pc: null,
      dc: null,
      relayFallback: false,
      ready: false,
      rttMs: null,
      fallbackTimer: null,
    };
    this.peers.set(peerId, entry);

    if (typeof RTCPeerConnection === 'undefined') {
      this._activateFallback(peerId);
      return;
    }

    const pc = new RTCPeerConnection(ICE_CONFIG);
    entry.pc = pc;

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal(peerId, { type: 'ice', candidate: ev.candidate });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      if (st === 'failed') {
        this._activateFallback(peerId);
      } else if (st === 'disconnected') {
        // Give it a brief moment before falling back
        setTimeout(() => {
          const cur = this.peers.get(peerId);
          if (cur && cur.pc && (cur.pc.iceConnectionState === 'disconnected' || cur.pc.iceConnectionState === 'failed')) {
            this._activateFallback(peerId);
          }
        }, 2500);
      }
    };

    const bindDataChannel = (dc) => {
      entry.dc = dc;
      dc.onopen = () => {
        if (entry.fallbackTimer) {
          clearTimeout(entry.fallbackTimer);
          entry.fallbackTimer = null;
        }
        entry.relayFallback = false;
        const wasReady = entry.ready;
        entry.ready = true;
        this.onTransportChange(peerId, 'p2p');
        if (!wasReady) {
          this.onPeerReady(peerId, entry.name, 'p2p');
        }
      };
      dc.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (_) {
          return;
        }
        this._handleIncoming(peerId, msg);
      };
      dc.onclose = () => {
        if (!entry.relayFallback && this.peers.has(peerId)) {
          this.disconnectPeer(peerId);
        }
      };
    };

    if (isInitiator) {
      const dc = pc.createDataChannel('pong-p2p', { ordered: true });
      bindDataChannel(dc);
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          this.sendSignal(peerId, { type: 'sdp', sdp: pc.localDescription });
        })
        .catch(() => this._activateFallback(peerId));
    } else {
      pc.ondatachannel = (ev) => {
        bindDataChannel(ev.channel);
      };
    }

    // If WebRTC doesn't open within timeout, seamlessly activate WS relay fallback
    entry.fallbackTimer = setTimeout(() => {
      const cur = this.peers.get(peerId);
      if (cur && !cur.ready) {
        this._activateFallback(peerId);
      }
    }, FALLBACK_TIMEOUT_MS);
  }

  _activateFallback(peerId) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    if (entry.fallbackTimer) {
      clearTimeout(entry.fallbackTimer);
      entry.fallbackTimer = null;
    }
    entry.relayFallback = true;
    const wasReady = entry.ready;
    entry.ready = true;
    this.onTransportChange(peerId, 'relay');
    if (!wasReady) {
      this.onPeerReady(peerId, entry.name, 'relay');
    }
  }

  async handleSignal(fromId, signal) {
    let entry = this.peers.get(fromId);
    if (!entry && this.role === 'guest') {
      this._createPeerConnection(fromId, false, 'Host');
      entry = this.peers.get(fromId);
    }
    if (!entry || !entry.pc || !signal) return;

    try {
      if (signal.type === 'sdp' && signal.sdp) {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        if (signal.sdp.type === 'offer') {
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          this.sendSignal(fromId, { type: 'sdp', sdp: entry.pc.localDescription });
        }
      } else if (signal.type === 'ice' && signal.candidate) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch (_) {
      // Ignore transient ICE/SDP races; fallback timer covers failures
    }
  }

  handleRelay(fromId, payload) {
    const entry = this.peers.get(fromId);
    if (entry && !entry.ready) {
      this._activateFallback(fromId);
    }
    this._handleIncoming(fromId, payload);
  }

  _handleIncoming(fromId, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === '_p2p_ping') {
      this.sendTo(fromId, { type: '_p2p_pong', ts: msg.ts });
      return;
    }
    if (msg.type === '_p2p_pong') {
      const entry = this.peers.get(fromId);
      if (entry && typeof msg.ts === 'number') {
        entry.rttMs = Math.max(1, Math.round(performance.now() - msg.ts));
      }
      return;
    }
    this.onMessage(fromId, msg);
  }

  sendTo(peerId, payload) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    if (entry.dc && entry.dc.readyState === 'open') {
      try {
        entry.dc.send(JSON.stringify(payload));
        return;
      } catch (_) {}
    }
    if (entry.relayFallback) {
      this.sendRelay(peerId, payload);
    }
  }

  broadcast(payload) {
    const raw = JSON.stringify(payload);
    for (const [peerId, entry] of this.peers.entries()) {
      if (entry.dc && entry.dc.readyState === 'open') {
        try {
          entry.dc.send(raw);
          continue;
        } catch (_) {}
      }
      if (entry.relayFallback) {
        this.sendRelay(peerId, payload);
      }
    }
  }

  getTransportLabel() {
    if (this.peers.size === 0) return 'P2P';
    let anyP2P = false;
    let anyRelay = false;
    for (const entry of this.peers.values()) {
      if (entry.dc && entry.dc.readyState === 'open') anyP2P = true;
      else if (entry.relayFallback) anyRelay = true;
    }
    if (anyP2P && !anyRelay) return 'P2P';
    if (anyP2P && anyRelay) return 'P2P+';
    if (anyRelay) return 'RELAY';
    return 'P2P...';
  }

  getAverageRtt() {
    let sum = 0;
    let count = 0;
    for (const entry of this.peers.values()) {
      if (typeof entry.rttMs === 'number') {
        sum += entry.rttMs;
        count++;
      }
    }
    return count > 0 ? Math.round(sum / count) : null;
  }

  _startPingLoop() {
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.pingInterval = setInterval(() => {
      const now = performance.now();
      for (const [peerId, entry] of this.peers.entries()) {
        if (entry.ready) {
          this.sendTo(peerId, { type: '_p2p_ping', ts: now });
        }
      }
    }, 2500);
  }

  // =========================================================
  // SERVERLESS MANUAL P2P (Copy-Paste SDP, zero server needed)
  // =========================================================
  async createManualOffer() {
    this.reset();
    this.role = 'host';
    this.myPeerId = 'manual_host';
    this.hostId = 'manual_host';

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const dc = pc.createDataChannel('pong-p2p', { ordered: true });
    const entry = {
      peerId: 'manual_guest',
      name: 'Amigo',
      pc,
      dc,
      relayFallback: false,
      ready: false,
      rttMs: null,
      fallbackTimer: null,
    };
    this.peers.set('manual_guest', entry);

    dc.onopen = () => {
      entry.ready = true;
      this.onTransportChange('manual_guest', 'p2p');
      this.onPeerReady('manual_guest', entry.name, 'p2p');
      this._startPingLoop();
    };
    dc.onmessage = (ev) => {
      try {
        this._handleIncoming('manual_guest', JSON.parse(ev.data));
      } catch (_) {}
    };
    dc.onclose = () => this.disconnectPeer('manual_guest');

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc, 2800);
    return encodeSDP(pc.localDescription);
  }

  async acceptManualOffer(offerCode) {
    this.reset();
    this.role = 'guest';
    this.myPeerId = 'manual_guest';
    this.hostId = 'manual_host';

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const entry = {
      peerId: 'manual_host',
      name: 'Host',
      pc,
      dc: null,
      relayFallback: false,
      ready: false,
      rttMs: null,
      fallbackTimer: null,
    };
    this.peers.set('manual_host', entry);

    pc.ondatachannel = (ev) => {
      entry.dc = ev.channel;
      ev.channel.onopen = () => {
        entry.ready = true;
        this.onTransportChange('manual_host', 'p2p');
        this.onPeerReady('manual_host', 'Host', 'p2p');
        this._startPingLoop();
      };
      ev.channel.onmessage = (mev) => {
        try {
          this._handleIncoming('manual_host', JSON.parse(mev.data));
        } catch (_) {}
      };
      ev.channel.onclose = () => this.disconnectPeer('manual_host');
    };

    const offerDesc = decodeSDP(offerCode);
    await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceGathering(pc, 2800);
    return encodeSDP(pc.localDescription);
  }

  async applyManualAnswer(answerCode) {
    const entry = this.peers.get('manual_guest');
    if (!entry || !entry.pc) throw new Error('No hay oferta P2P activa.');
    const answerDesc = decodeSDP(answerCode);
    await entry.pc.setRemoteDescription(new RTCSessionDescription(answerDesc));
  }
}

function waitForIceGathering(pc, timeoutMs = 2500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') finish();
    });
  });
}

function encodeSDP(desc) {
  return btoa(unescape(encodeURIComponent(JSON.stringify({ t: desc.type, s: desc.sdp }))));
}

function decodeSDP(code) {
  const cleaned = String(code || '').trim();
  const parsed = JSON.parse(decodeURIComponent(escape(atob(cleaned))));
  if (!parsed || !parsed.t || !parsed.s) throw new Error('Código P2P inválido.');
  return { type: parsed.t, sdp: parsed.s };
}
