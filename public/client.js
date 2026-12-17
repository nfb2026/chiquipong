import { SoundEngine } from './audio.js';
import { Arena3D } from './scene3d.js';
import { TableTennisEngine, TABLE } from './engine.js';
import { P2PNetwork } from './p2p.js';
import { PlayoffsTournament } from './tournament.js';

// =========================================================
// DOM ELEMENTS — Connection & Menu
// =========================================================
const connDot = document.getElementById('connDot');
const connStatus = document.getElementById('connStatus');
const pingBadge = document.getElementById('pingBadge');

const lobbyView = document.getElementById('lobbyView');
const gameView = document.getElementById('gameView');
const lobbyError = document.getElementById('lobbyError');

const menuItems = Array.from(document.querySelectorAll('.menu-item'));
const menuPanels = {
  bot: document.getElementById('panelBot'),
  create: document.getElementById('panelCreate'),
  tournament: document.getElementById('panelTournament'),
  join: document.getElementById('panelJoin'),
  options: document.getElementById('panelOptions'),
};
const menuControlsBtn = document.getElementById('menuControlsBtn');

const playerNameInputs = Array.from(document.querySelectorAll('.js-player-name'));
const createRoomBtn = document.getElementById('createRoomBtn');
const createTourneyBtn = document.getElementById('createTourneyBtn');
const roomCodeInput = document.getElementById('roomCodeInput');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const playBotBtn = document.getElementById('playBotBtn');
const tourneyDiffField = document.getElementById('tourneyDiffField');

// Manual Serverless P2P Controls
const manualHostBtn = document.getElementById('manualHostBtn');
const manualJoinBtn = document.getElementById('manualJoinBtn');
const manualSdpOut = document.getElementById('manualSdpOut');
const manualSdpIn = document.getElementById('manualSdpIn');
const manualApplyBtn = document.getElementById('manualApplyBtn');

const sfxToggles = Array.from(document.querySelectorAll('.js-sfx-toggle'));
const trainerToggles = Array.from(document.querySelectorAll('.js-trainer-toggle'));

// DOM Elements — In-Game HUD
const nameLeft = document.getElementById('nameLeft');
const nameRight = document.getElementById('nameRight');
const setsLeft = document.getElementById('setsLeft');
const setsRight = document.getElementById('setsRight');
const scoreLeft = document.getElementById('scoreLeft');
const scoreRight = document.getElementById('scoreRight');
const youLeft = document.getElementById('youLeft');
const youRight = document.getElementById('youRight');
const serve0 = document.getElementById('serve0');
const serve1 = document.getElementById('serve1');
const speedLabel = document.getElementById('speedLabel');
const rallyLabel = document.getElementById('rallyLabel');
const roomInfo = document.getElementById('roomInfo');
const p2pBadge = document.getElementById('p2pBadge');
const roomCodeLabel = document.getElementById('roomCodeLabel');
const copyLinkBtn = document.getElementById('copyLinkBtn');
const tourneyHudChip = document.getElementById('tourneyHudChip');
const spectatorTag = document.getElementById('spectatorTag');
const openBracketBtn = document.getElementById('openBracketBtn');
const pauseBtn = document.getElementById('pauseBtn');

const threeMount = document.getElementById('threeMount');
const calloutBadge = document.getElementById('calloutBadge');
const statusBanner = document.getElementById('statusBanner');
const timingToast = document.getElementById('timingToast');
const hudBottom = document.querySelector('.hud-bottom');
const focusBox = document.querySelector('.focus-panel');
const swingBox = document.querySelector('.swing-panel');
const focusFill = document.getElementById('focusFill');
const chargeFill = document.getElementById('chargeFill');
const shotChips = Array.from(document.querySelectorAll('.shot-chip'));
const fifaTrainer = document.getElementById('fifaTrainer');
const trainerBadge = document.getElementById('trainerBadge');
const trainerTiming = document.getElementById('trainerTiming');
const trainerBarFill = document.getElementById('trainerBarFill');

// DOM Elements — Modals
const waitingOverlay = document.getElementById('waitingOverlay');
const waitingTitle = document.getElementById('waitingTitle');
const waitingCode = document.getElementById('waitingCode');
const waitingCopyBtn = document.getElementById('waitingCopyBtn');
const waitingLeaveBtn = document.getElementById('waitingLeaveBtn');

const pauseOverlay = document.getElementById('pauseOverlay');
const resumeBtn = document.getElementById('resumeBtn');
const pauseControlsBtn = document.getElementById('pauseControlsBtn');
const leaveBtn = document.getElementById('leaveBtn');

const endOverlay = document.getElementById('endOverlay');
const endTitle = document.getElementById('endTitle');
const endSets = document.getElementById('endSets');
const endLastSet = document.getElementById('endLastSet');
const endStats = document.getElementById('endStats');
const rematchHint = document.getElementById('rematchHint');
const rematchBtn = document.getElementById('rematchBtn');
const backLobbyBtn = document.getElementById('backLobbyBtn');

const helpOverlay = document.getElementById('helpOverlay');
const closeHelpBtn = document.getElementById('closeHelpBtn');

// DOM Elements — Tournament Overlay
const tournamentOverlay = document.getElementById('tournamentOverlay');
const tourneyNetBadge = document.getElementById('tourneyNetBadge');
const tourneyCodeLabel = document.getElementById('tourneyCodeLabel');
const tourneySubtitle = document.getElementById('tourneySubtitle');
const tourneyCopyBtn = document.getElementById('tourneyCopyBtn');
const tourneyClosePeekBtn = document.getElementById('tourneyClosePeekBtn');
const tourneyLeaveBtn = document.getElementById('tourneyLeaveBtn');
const tourneyLobbyBody = document.getElementById('tourneyLobbyBody');
const tourneyCount = document.getElementById('tourneyCount');
const tourneyMax = document.getElementById('tourneyMax');
const tourneyRulesLabel = document.getElementById('tourneyRulesLabel');
const tourneyRoster = document.getElementById('tourneyRoster');
const tourneyWaitHint = document.getElementById('tourneyWaitHint');
const startTourneyBtn = document.getElementById('startTourneyBtn');
const tourneyBracketBody = document.getElementById('tourneyBracketBody');
const tourneyChampionBanner = document.getElementById('tourneyChampionBanner');
const tourneyNextBanner = document.getElementById('tourneyNextBanner');
const tourneyBracketGrid = document.getElementById('tourneyBracketGrid');
const tourneyRestartBtn = document.getElementById('tourneyRestartBtn');

// =========================================================
// MENU STATE (Segmented controls + synced player name)
// =========================================================
const menuConfig = {
  botDifficulty: 'medium',
  botBestOf: 3,
  pvpBestOf: 3,
  tourneySize: 4,
  tourneyBestOf: 1,
  tourneyFillBots: true,
  tourneyBotDiff: 'medium',
};

function bindSegmentedGroup(groupId, onChange) {
  const group = document.getElementById(groupId);
  if (!group) return;
  const buttons = Array.from(group.querySelectorAll('.seg-btn'));
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(btn.dataset.val);
    });
  });
}

bindSegmentedGroup('botDiffGroup', (val) => {
  menuConfig.botDifficulty = val;
});
bindSegmentedGroup('botSetsGroup', (val) => {
  menuConfig.botBestOf = Number(val);
});
bindSegmentedGroup('pvpSetsGroup', (val) => {
  menuConfig.pvpBestOf = Number(val);
});
bindSegmentedGroup('tourneySizeGroup', (val) => {
  menuConfig.tourneySize = Number(val);
});
bindSegmentedGroup('tourneySetsGroup', (val) => {
  menuConfig.tourneyBestOf = Number(val);
});
bindSegmentedGroup('tourneyBotsGroup', (val) => {
  menuConfig.tourneyFillBots = val === 'on';
  if (tourneyDiffField) tourneyDiffField.classList.toggle('hidden', !menuConfig.tourneyFillBots);
});
bindSegmentedGroup('tourneyDiffGroup', (val) => {
  menuConfig.tourneyBotDiff = val;
});

function selectMenuPanel(key) {
  menuItems.forEach((item) => {
    item.classList.toggle('active', item.dataset.panel === key);
  });
  Object.entries(menuPanels).forEach(([name, el]) => {
    if (el) el.classList.toggle('hidden', name !== key);
  });
  clearError();
  if (key === 'join') {
    roomCodeInput.focus();
  }
}

menuItems.forEach((item) => {
  item.addEventListener('click', () => selectMenuPanel(item.dataset.panel));
});

function getPlayerName() {
  return (playerNameInputs[0]?.value || '').trim() || 'Jugador';
}

function setAllPlayerNames(val) {
  playerNameInputs.forEach((inp) => {
    if (inp.value !== val) inp.value = val;
  });
}

const savedName = localStorage.getItem('pingpong_name') || '';
if (savedName) setAllPlayerNames(savedName);
playerNameInputs.forEach((inp) => {
  inp.addEventListener('input', () => {
    setAllPlayerNames(inp.value);
    localStorage.setItem('pingpong_name', inp.value.trim());
  });
});

// URL room auto-join (?room=XXXX or ?tourney=XXXX)
const urlParams = new URLSearchParams(window.location.search);
const initialRoomCode = (urlParams.get('room') || urlParams.get('tourney') || '')
  .trim()
  .toUpperCase()
  .slice(0, 4);
if (initialRoomCode) {
  roomCodeInput.value = initialRoomCode;
  selectMenuPanel('join');
}

// =========================================================
// AUDIO & LIVE 3D ARENA
// =========================================================
const sound = new SoundEngine();
let arena3d = null;
try {
  arena3d = new Arena3D(threeMount, TABLE);
  window.addEventListener('resize', () => arena3d && arena3d.resize());
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => arena3d && arena3d.resize());
    ro.observe(threeMount);
  }
} catch (err) {
  console.error('WebGL init error:', err);
  lobbyError.textContent = `ERROR WEBGL 3D: ${err.message || err}`;
  lobbyError.classList.remove('hidden');
}

// =========================================================
// SESSION, ENGINE & P2P STATE
// =========================================================
// sessionMode: 'idle' | 'local_bot' | 'ws_legacy' | 'p2p_1v1' | 'p2p_tourney'
let sessionMode = 'idle';
let isP2PHost = false;
let myPeerId = null;
let currentCode = null;
let mySlot = -1; // -1 = menu, 0 = P1, 1 = P2, -2 = spectator
let isBotRoom = false;
let latestState = null;
let toastTimer = null;

// Local / Host physics simulation
let localEngine = null;
let engineLastTime = 0;
let engineRaf = null;
let hostGuestPeerId = null; // In 1v1 P2P, peerId of slot 1

// Tournament state
let hostTournament = null; // PlayoffsTournament instance (host only)
let tourneySnapshot = null; // Latest bracket snapshot (host & guests)
let activeTourneyMatch = null; // { id, p0Id, p1Id }
let tourneyTimer = null;
let peekingBracket = false;

// WebSocket signaling state
let ws = null;
let wsConnected = false;
let reconnectTimer = null;
let pingTimer = null;
let autoJoinPending = Boolean(initialRoomCode);

// Input State
const inputState = {
  moveX: 0,
  moveZ: 0,
  cockMode: 'topspin',
  cocking: false,
};
const keys = { left: false, right: false, up: false, down: false };

// =========================================================
// P2P NETWORK MANAGER
// =========================================================
const p2p = new P2PNetwork({
  sendSignal(targetId, signal) {
    wsSend({ type: 'p2p_signal', targetId, signal });
  },
  sendRelay(targetId, payload) {
    wsSend({ type: 'p2p_relay', targetId, payload });
  },
  onTransportChange() {
    updateTransportBadges();
  },
  onPeerReady(peerId, peerName) {
    updateTransportBadges();
    if (isP2PHost) {
      if (sessionMode === 'p2p_1v1') {
        hostGuestPeerId = peerId;
        startP2P1v1Match(peerId, peerName);
      } else if (sessionMode === 'p2p_tourney' && hostTournament) {
        hostTournament.addParticipant(peerId, peerName, false);
        broadcastTourneySnapshot();
        // Send current match info if someone joins late
        if (activeTourneyMatch && localEngine) {
          p2p.sendTo(peerId, {
            type: 'tourney_match_start',
            matchId: activeTourneyMatch.id,
            roundName: activeTourneyMatch.roundName,
            p0Id: activeTourneyMatch.p0Id,
            p1Id: activeTourneyMatch.p1Id,
            names: localEngine.names,
            bestOf: localEngine.bestOf,
          });
        }
      }
    } else {
      // Guest announces own player name right away
      p2p.sendTo(p2p.hostId, { type: 'p2p_hello', name: getPlayerName() });
    }
  },
  onPeerClose(peerId) {
    updateTransportBadges();
    if (isP2PHost) {
      if (sessionMode === 'p2p_1v1' && peerId === hostGuestPeerId) {
        hostGuestPeerId = null;
        stopLocalEngine();
        endOverlay.classList.add('hidden');
        pauseOverlay.classList.add('hidden');
        waitingTitle.textContent = 'El oponente se desconectó. Esperando...';
        waitingOverlay.classList.remove('hidden');
        updateViewportCursor();
      } else if (sessionMode === 'p2p_tourney' && hostTournament) {
        hostTournament.handlePlayerDisconnect(peerId);
        // If they were currently playing in localEngine, hand their slot to Bot!
        if (activeTourneyMatch && localEngine) {
          if (activeTourneyMatch.p0Id === peerId) {
            localEngine.botSlots[0] = true;
            localEngine.names[0] = `${localEngine.names[0]} (BOT)`;
          } else if (activeTourneyMatch.p1Id === peerId) {
            localEngine.botSlots[1] = true;
            localEngine.names[1] = `${localEngine.names[1]} (BOT)`;
          }
        }
        broadcastTourneySnapshot();
      }
    } else {
      // Guest lost connection to Host
      if (sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney') {
        showError('El anfitrión cerró la sala P2P.');
        returnToLobby();
      }
    }
  },
  onMessage(fromId, msg) {
    handleP2PMessage(fromId, msg);
  },
});

function updateTransportBadges() {
  const label = p2p.getTransportLabel();
  const isRelay = label === 'RELAY';
  const rtt = p2p.getAverageRtt();
  const text = rtt ? `${label} ${rtt}ms` : label;

  if (p2pBadge) {
    const show = sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney';
    p2pBadge.classList.toggle('hidden', !show);
    p2pBadge.textContent = text;
    p2pBadge.classList.toggle('relay', isRelay);
  }
  if (tourneyNetBadge) {
    tourneyNetBadge.textContent = sessionMode === 'p2p_tourney' && !wsConnected ? 'LOCAL' : text;
    tourneyNetBadge.classList.toggle('relay', isRelay);
  }
}

setInterval(() => {
  if (sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney') {
    updateTransportBadges();
  }
}, 2000);

// =========================================================
// LOCAL / HOST 60HZ ENGINE LOOP
// =========================================================
function startLocalEngineLoop() {
  stopLocalEngineLoop();
  engineLastTime = performance.now();
  const step = (now) => {
    engineRaf = requestAnimationFrame(step);
    if (!localEngine) return;
    const dt = Math.min((now - engineLastTime) / 1000, 0.05);
    engineLastTime = now;
    localEngine.update(dt);
  };
  engineRaf = requestAnimationFrame(step);
}

function stopLocalEngineLoop() {
  if (engineRaf) {
    cancelAnimationFrame(engineRaf);
    engineRaf = null;
  }
}

function stopLocalEngine() {
  stopLocalEngineLoop();
  localEngine = null;
}

// =========================================================
// MODAL & CURSOR HELPERS
// =========================================================
function isAnyModalOpen() {
  return (
    !pauseOverlay.classList.contains('hidden') ||
    !helpOverlay.classList.contains('hidden') ||
    !waitingOverlay.classList.contains('hidden') ||
    !endOverlay.classList.contains('hidden') ||
    !tournamentOverlay.classList.contains('hidden')
  );
}

function updateViewportCursor() {
  const activeGameplay = (mySlot === 0 || mySlot === 1) && !isAnyModalOpen();
  threeMount.classList.toggle('in-game-aim', activeGameplay);
  threeMount.classList.toggle('in-game-free', false);
}

// =========================================================
// PURE-VISUAL FLOATING PLAYER TRAINER
// =========================================================
const TRAINER_STORAGE_KEY = 'pingpong_fifa_trainer';
let trainerEnabled = localStorage.getItem(TRAINER_STORAGE_KEY) !== 'off';
let trainerSmoothX = null;
let trainerSmoothY = null;

function hideFifaTrainer() {
  fifaTrainer.classList.add('hidden');
  trainerSmoothX = null;
  trainerSmoothY = null;
}

function updateFifaTrainer(s) {
  if (
    !trainerEnabled ||
    !s ||
    (mySlot !== 0 && mySlot !== 1) ||
    isAnyModalOpen() ||
    s.status === 'waiting' ||
    s.status === 'finished'
  ) {
    hideFifaTrainer();
    return;
  }

  const myPs = s.players[mySlot];
  if (!myPs || !arena3d) {
    hideFifaTrainer();
    return;
  }

  const pos = arena3d.getPlayerScreenPos(mySlot);
  if (!pos) {
    hideFifaTrainer();
    return;
  }

  const targetX = Math.max(14, Math.min(window.innerWidth - 104, pos.x));
  const targetY = Math.max(68, Math.min(window.innerHeight - 86, pos.y - 22));
  if (trainerSmoothX === null) {
    trainerSmoothX = targetX;
    trainerSmoothY = targetY;
  } else {
    trainerSmoothX += (targetX - trainerSmoothX) * 0.28;
    trainerSmoothY += (targetY - trainerSmoothY) * 0.28;
  }

  if (myPs.cocking && (myPs.cockAmount || 0) > 0.03) {
    const chPct = Math.round((myPs.cockAmount || 0) * 100);
    const isOver = (myPs.overload || 0) > 0.05;
    const isSweet = !isOver && (myPs.cockAmount || 0) >= 0.72;

    fifaTrainer.classList.remove('hidden');
    fifaTrainer.style.transform = `translate3d(${Math.round(trainerSmoothX)}px, ${Math.round(trainerSmoothY)}px, 0)`;

    trainerBadge.classList.add('hidden');
    trainerTiming.classList.remove('hidden');
    trainerTiming.classList.toggle('sweet', isSweet);
    trainerTiming.classList.toggle('overload', isOver);
    trainerBarFill.style.width = `${chPct}%`;
    trainerBarFill.style.background = isOver ? '#d9383a' : isSweet ? '#34c759' : '#f0a500';
    return;
  }

  trainerTiming.classList.add('hidden');

  if (s.status === 'serving' && s.serverSlot === mySlot) {
    fifaTrainer.classList.remove('hidden');
    fifaTrainer.style.transform = `translate3d(${Math.round(trainerSmoothX)}px, ${Math.round(trainerSmoothY)}px, 0)`;
    trainerBadge.className = 'ft-badge';
    trainerBadge.textContent = 'CLIC';
    return;
  }

  if (s.status === 'playing' && (myPs.focus || 0) >= 50 && !myPs.focusArmed) {
    fifaTrainer.classList.remove('hidden');
    fifaTrainer.style.transform = `translate3d(${Math.round(trainerSmoothX)}px, ${Math.round(trainerSmoothY)}px, 0)`;
    trainerBadge.className = 'ft-badge is-focus';
    trainerBadge.textContent = 'SHIFT';
    return;
  }

  fifaTrainer.classList.add('hidden');
}

function syncOptionLabels() {
  const sfxOn = sound.enabled;

  sfxToggles.forEach((btn) => {
    btn.textContent = sfxOn ? 'ON' : 'OFF';
    btn.classList.toggle('is-off', !sfxOn);
  });
  trainerToggles.forEach((btn) => {
    btn.textContent = trainerEnabled ? 'ON' : 'OFF';
    btn.classList.toggle('is-off', !trainerEnabled);
  });
  updateViewportCursor();
}

function showError(msg) {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
}

function clearError() {
  lobbyError.textContent = '';
  lobbyError.classList.add('hidden');
}

function wsSend(payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

// Unified input dispatcher (works for local bot, P2P host, P2P guest, or legacy WS)
function dispatchInput(inputPayload) {
  if (mySlot !== 0 && mySlot !== 1) return;

  if (sessionMode === 'local_bot') {
    if (localEngine) localEngine.setInput(mySlot, inputPayload);
    return;
  }
  if (sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney') {
    if (isP2PHost) {
      if (localEngine) localEngine.setInput(mySlot, inputPayload);
    } else {
      p2p.sendTo(p2p.hostId, { type: 'input', ...inputPayload });
    }
    return;
  }
  if (sessionMode === 'ws_legacy') {
    wsSend({ type: 'input', ...inputPayload });
  }
}

function showTimingToast() {
  // Disabled: keep top viewport clean without floating PERFECTO / RED / BORDE callout texts
  if (toastTimer) clearTimeout(toastTimer);
  timingToast.classList.add('hidden');
}

function openPauseMenu() {
  if (mySlot === -1) return;
  pauseOverlay.classList.remove('hidden');
  updateViewportCursor();
}

function closePauseMenu() {
  pauseOverlay.classList.add('hidden');
  updateViewportCursor();
}

function togglePauseMenu() {
  if (mySlot === -1) return;
  if (!helpOverlay.classList.contains('hidden')) {
    helpOverlay.classList.add('hidden');
    updateViewportCursor();
    return;
  }
  if (
    !waitingOverlay.classList.contains('hidden') ||
    !endOverlay.classList.contains('hidden') ||
    !tournamentOverlay.classList.contains('hidden')
  ) {
    return;
  }
  pauseOverlay.classList.toggle('hidden');
  updateViewportCursor();
}

// =========================================================
// WEBSOCKET SIGNALING CONNECTION
// =========================================================
function connect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}`;

  connStatus.textContent = 'CONECTANDO';
  connDot.className = 'conn-dot';

  try {
    ws = new WebSocket(wsUrl);
  } catch (_) {
    setOfflineStatus();
    return;
  }

  ws.addEventListener('open', () => {
    wsConnected = true;
    connStatus.textContent = 'ONLINE · P2P';
    connDot.className = 'conn-dot online';
    pingBadge.classList.remove('hidden');
    startPingLoop();

    if (autoJoinPending && initialRoomCode) {
      autoJoinPending = false;
      wsSend({
        type: 'p2p_join',
        code: initialRoomCode,
        name: getPlayerName(),
      });
    }
  });

  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch (_) {
      return;
    }
    handleServerMessage(msg);
  });

  ws.addEventListener('close', () => {
    stopPingLoop();
    setOfflineStatus();
    reconnectTimer = setTimeout(connect, 2200);
  });

  ws.addEventListener('error', () => {
    try {
      ws.close();
    } catch (_) {}
  });
}

function setOfflineStatus() {
  wsConnected = false;
  connStatus.textContent = 'LOCAL / OFFLINE';
  connDot.className = 'conn-dot offline';
  pingBadge.classList.add('hidden');
}

function startPingLoop() {
  stopPingLoop();
  const sendPing = () => wsSend({ type: 'ping', ts: performance.now() });
  sendPing();
  pingTimer = setInterval(sendPing, 3000);
}

function stopPingLoop() {
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
}

// =========================================================
// SERVER SIGNALING & LEGACY MESSAGE HANDLER
// =========================================================
function handleServerMessage(msg) {
  switch (msg.type) {
    case 'pong': {
      const rtt = Math.max(1, Math.round(performance.now() - msg.ts));
      pingBadge.textContent = `${rtt}ms`;
      break;
    }

    case 'error': {
      showError(msg.message || 'ERROR DE SERVIDOR');
      break;
    }

    // --- WebRTC P2P Signaling ---
    case 'p2p_hosted': {
      clearError();
      myPeerId = msg.peerId;
      currentCode = msg.code;
      isP2PHost = true;
      p2p.startAsHost(myPeerId);

      const nextUrl = `${window.location.pathname}?room=${currentCode}`;
      window.history.replaceState(null, '', nextUrl);

      if (msg.mode === 'tournament') {
        initHostTournament(currentCode);
      } else {
        sessionMode = 'p2p_1v1';
        isBotRoom = false;
        enterGameScreen(0, currentCode, false);
        waitingTitle.textContent = 'Esperando oponente (P2P)';
        waitingOverlay.classList.remove('hidden');
        updateTransportBadges();
        updateViewportCursor();
      }
      break;
    }

    case 'p2p_joined': {
      clearError();
      myPeerId = msg.peerId;
      currentCode = msg.code;
      isP2PHost = false;
      p2p.startAsGuest(myPeerId, msg.hostId);

      const nextUrl = `${window.location.pathname}?room=${currentCode}`;
      window.history.replaceState(null, '', nextUrl);

      if (msg.mode === 'tournament') {
        sessionMode = 'p2p_tourney';
        lobbyView.classList.add('hidden');
        gameView.classList.remove('hidden');
        tourneyHudChip.classList.remove('hidden');
        openTournamentOverlay(false);
        tourneyCodeLabel.textContent = currentCode;
        tourneySubtitle.textContent = 'Conectando por P2P al anfitrión...';
        updateTransportBadges();
      } else {
        sessionMode = 'p2p_1v1';
        isBotRoom = false;
        enterGameScreen(1, currentCode, false);
        waitingTitle.textContent = 'Estableciendo conexión P2P...';
        waitingOverlay.classList.remove('hidden');
        updateTransportBadges();
      }
      break;
    }

    case 'p2p_peer_joined': {
      if (isP2PHost) {
        p2p.connectToPeer(msg.peerId, msg.name);
      }
      break;
    }

    case 'p2p_peer_left': {
      if (isP2PHost) {
        p2p.disconnectPeer(msg.peerId);
      }
      break;
    }

    case 'p2p_host_left': {
      showError('El anfitrión cerró la sala.');
      returnToLobby();
      break;
    }

    case 'p2p_signal': {
      p2p.handleSignal(msg.fromId, msg.signal);
      break;
    }

    case 'p2p_relay': {
      p2p.handleRelay(msg.fromId, msg.payload);
      break;
    }

    // --- Legacy WS Room Fallback ---
    case 'joined': {
      clearError();
      sessionMode = 'ws_legacy';
      isP2PHost = false;
      isBotRoom = Boolean(msg.isBot);
      enterGameScreen(msg.slot, msg.code, isBotRoom);
      break;
    }

    case 'match_start':
    case 'state':
    case 'match_end':
    case 'rematch_status':
    case 'opponent_left': {
      handleGameEvent(msg);
      break;
    }

    case 'left': {
      returnToLobby();
      break;
    }
  }
}

// =========================================================
// P2P DATACHANNEL MESSAGE HANDLER
// =========================================================
function handleP2PMessage(fromId, msg) {
  if (isP2PHost) {
    // Host receives commands from peers
    if (msg.type === 'p2p_hello') {
      const cleanName = (msg.name || 'Jugador').trim().slice(0, 16);
      if (sessionMode === 'p2p_1v1' && localEngine && fromId === hostGuestPeerId) {
        localEngine.setPlayerName(1, cleanName);
      } else if (sessionMode === 'p2p_tourney' && hostTournament) {
        hostTournament.addParticipant(fromId, cleanName, false);
        broadcastTourneySnapshot();
      }
      return;
    }

    if (msg.type === 'input' && localEngine) {
      if (sessionMode === 'p2p_1v1' && fromId === hostGuestPeerId) {
        localEngine.setInput(1, msg);
      } else if (sessionMode === 'p2p_tourney' && activeTourneyMatch) {
        if (fromId === activeTourneyMatch.p0Id) localEngine.setInput(0, msg);
        else if (fromId === activeTourneyMatch.p1Id) localEngine.setInput(1, msg);
      }
      return;
    }

    if (msg.type === 'rematch' && sessionMode === 'p2p_1v1' && localEngine && fromId === hostGuestPeerId) {
      localEngine.requestRematch(1);
    }
    return;
  }

  // Guest receives game & tournament updates from Host
  switch (msg.type) {
    case 'tourney_snapshot': {
      tourneySnapshot = msg.snapshot;
      renderTournamentUI(tourneySnapshot);
      break;
    }

    case 'tourney_next': {
      tourneyNextBanner.textContent = `SIGUIENTE (${msg.roundName}): ${msg.p0Name} vs ${msg.p1Name}`;
      tourneyNextBanner.classList.remove('hidden');
      openTournamentOverlay(false);
      break;
    }

    case 'tourney_match_start': {
      activeTourneyMatch = {
        id: msg.matchId,
        roundName: msg.roundName,
        p0Id: msg.p0Id,
        p1Id: msg.p1Id,
      };
      const slot = myPeerId === msg.p0Id ? 0 : myPeerId === msg.p1Id ? 1 : -2;
      peekingBracket = false;
      tournamentOverlay.classList.add('hidden');
      enterGameScreen(slot, currentCode, false, true);
      handleGameEvent({ type: 'match_start', names: msg.names, bestOf: msg.bestOf });
      break;
    }

    case 'match_start':
    case 'state':
    case 'match_end':
    case 'rematch_status':
    case 'opponent_left': {
      handleGameEvent(msg);
      break;
    }
  }
}

// =========================================================
// MODE STARTERS (Local Bot, P2P 1v1, P2P Playoffs Tournament)
// =========================================================
function enterGameScreen(slot, code, isBot, isTourney = false) {
  mySlot = slot;
  currentCode = code;
  isBotRoom = Boolean(isBot);

  lobbyView.classList.add('hidden');
  gameView.classList.remove('hidden');
  endOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  helpOverlay.classList.add('hidden');

  if (arena3d) {
    arena3d.setLocalSlot(mySlot);
    arena3d.resize();
  }

  roomCodeLabel.textContent = currentCode || '----';
  waitingCode.textContent = currentCode || '----';
  roomInfo.classList.toggle('hidden', isBotRoom || !currentCode);
  tourneyHudChip.classList.toggle('hidden', !isTourney && mySlot !== -2);
  if (openBracketBtn) openBracketBtn.classList.toggle('hidden', !isTourney);
  spectatorTag.classList.toggle('hidden', mySlot !== -2);
  if (hudBottom) hudBottom.classList.toggle('hidden', mySlot === -2);

  youLeft.classList.toggle('hidden', mySlot !== 0);
  youRight.classList.toggle('hidden', mySlot !== 1);
  updateTransportBadges();
  updateViewportCursor();
}

function startLocalBotMatch() {
  stopLocalEngine();
  sessionMode = 'local_bot';
  isP2PHost = true;
  isBotRoom = true;
  enterGameScreen(0, null, true, false);

  localEngine = new TableTennisEngine(
    'BOT',
    {
      isBot: true,
      botDifficulty: menuConfig.botDifficulty,
      bestOf: menuConfig.botBestOf,
      name0: getPlayerName(),
    },
    {
      onBroadcast: (payload) => handleGameEvent(payload),
    }
  );

  startLocalEngineLoop();
  localEngine.startMatch();
}

function startBotVsBotSpectator() {
  if (tourneyTimer) {
    clearTimeout(tourneyTimer);
    tourneyTimer = null;
  }
  stopLocalEngine();
  p2p.reset();
  if (wsConnected && (sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney')) {
    wsSend({ type: 'p2p_leave' });
  } else if (wsConnected && sessionMode === 'ws_legacy') {
    wsSend({ type: 'leave_room' });
  }

  hostTournament = null;
  tourneySnapshot = null;
  activeTourneyMatch = null;
  tournamentOverlay.classList.add('hidden');
  waitingOverlay.classList.add('hidden');

  sessionMode = 'local_bot';
  isP2PHost = true;
  isBotRoom = true;
  enterGameScreen(-2, null, true, false);

  const diffLabels = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil' };
  const diffName = diffLabels[menuConfig.botDifficulty] || 'Medio';

  localEngine = new TableTennisEngine(
    'SPEC',
    {
      botBoth: true,
      botDifficulty: menuConfig.botDifficulty,
      bestOf: menuConfig.botBestOf,
      name0: `Bot 1 (${diffName})`,
      name1: `Bot 2 (${diffName})`,
    },
    {
      onBroadcast: (payload) => handleGameEvent(payload),
    }
  );

  startLocalEngineLoop();
  localEngine.startMatch();
}

function startP2P1v1Match(guestPeerId, guestName) {
  stopLocalEngine();
  localEngine = new TableTennisEngine(
    currentCode || 'P2P',
    {
      isBot: false,
      bestOf: menuConfig.pvpBestOf,
      name0: getPlayerName(),
      name1: guestName || 'Amigo',
    },
    {
      onBroadcast: (payload) => {
        handleGameEvent(payload);
        p2p.sendTo(guestPeerId, payload);
      },
    }
  );
  waitingOverlay.classList.add('hidden');
  startLocalEngineLoop();
  localEngine.startMatch();
}

// =========================================================
// PLAYOFFS TOURNAMENT HOST LOGIC
// =========================================================
function initHostTournament(code) {
  sessionMode = 'p2p_tourney';
  isP2PHost = true;
  currentCode = code;
  if (!myPeerId) myPeerId = 'local_host';

  hostTournament = new PlayoffsTournament({
    code,
    size: menuConfig.tourneySize,
    bestOf: menuConfig.tourneyBestOf,
    fillBots: menuConfig.tourneyFillBots,
    botDifficulty: menuConfig.tourneyBotDiff,
  });
  hostTournament.addParticipant(myPeerId, getPlayerName(), true);

  lobbyView.classList.add('hidden');
  gameView.classList.remove('hidden');
  tourneyHudChip.classList.remove('hidden');
  openTournamentOverlay(false);
  broadcastTourneySnapshot();
  updateTransportBadges();
}

function broadcastTourneySnapshot() {
  if (!hostTournament) return;
  tourneySnapshot = hostTournament.getSnapshot();
  renderTournamentUI(tourneySnapshot);
  p2p.broadcast({ type: 'tourney_snapshot', snapshot: tourneySnapshot });
}

function scheduleNextTourneyMatch() {
  if (!isP2PHost || !hostTournament) return;
  if (tourneyTimer) clearTimeout(tourneyTimer);

  const nextMatch = hostTournament.getNextPlayableMatch();
  broadcastTourneySnapshot();

  if (!nextMatch) {
    // Tournament finished! Show champion on bracket
    stopLocalEngine();
    activeTourneyMatch = null;
    openTournamentOverlay(false);
    return;
  }

  const announce = {
    type: 'tourney_next',
    matchId: nextMatch.id,
    roundName: nextMatch.roundName,
    p0Name: nextMatch.p0.name,
    p1Name: nextMatch.p1.name,
  };
  tourneyNextBanner.textContent = `SIGUIENTE (${announce.roundName}): ${announce.p0Name} vs ${announce.p1Name}`;
  tourneyNextBanner.classList.remove('hidden');
  openTournamentOverlay(false);
  p2p.broadcast(announce);

  tourneyTimer = setTimeout(() => {
    launchTourneyMatch(nextMatch);
  }, 2600);
}

function launchTourneyMatch(match) {
  if (!isP2PHost || !hostTournament) return;
  hostTournament.markMatchPlaying(match.id);
  activeTourneyMatch = {
    id: match.id,
    roundName: match.roundName,
    p0Id: match.p0.id,
    p1Id: match.p1.id,
  };

  broadcastTourneySnapshot();
  tourneyNextBanner.classList.add('hidden');
  peekingBracket = false;
  tournamentOverlay.classList.add('hidden');

  const hostSlot = myPeerId === match.p0.id ? 0 : myPeerId === match.p1.id ? 1 : -2;
  enterGameScreen(hostSlot, currentCode, false, true);

  const startPayload = {
    type: 'tourney_match_start',
    matchId: match.id,
    roundName: match.roundName,
    p0Id: match.p0.id,
    p1Id: match.p1.id,
    names: [match.p0.name, match.p1.name],
    bestOf: hostTournament.bestOf,
  };
  p2p.broadcast(startPayload);

  stopLocalEngine();
  localEngine = new TableTennisEngine(
    `${currentCode}-${match.id}`,
    {
      botSlot0: Boolean(match.p0.isBot),
      botSlot1: Boolean(match.p1.isBot),
      botDifficulty: hostTournament.botDifficulty,
      bestOf: hostTournament.bestOf,
      name0: match.p0.name,
      name1: match.p1.name,
    },
    {
      onBroadcast: (payload) => {
        handleGameEvent(payload);
        p2p.broadcast(payload);
      },
      onMatchEnd: (endPayload) => {
        stopLocalEngine();
        hostTournament.recordMatchResult(match.id, endPayload.winner, endPayload.sets);
        activeTourneyMatch = null;
        tourneyTimer = setTimeout(() => {
          endOverlay.classList.add('hidden');
          scheduleNextTourneyMatch();
        }, 2800);
      },
    }
  );

  startLocalEngineLoop();
  localEngine.startMatch();
}

// =========================================================
// TOURNAMENT UI RENDERING
// =========================================================
function openTournamentOverlay(asPeek) {
  peekingBracket = Boolean(asPeek);
  tournamentOverlay.classList.remove('hidden');
  tourneyClosePeekBtn.classList.toggle('hidden', !peekingBracket);
  updateViewportCursor();
}

function renderTournamentUI(snap) {
  if (!snap) return;
  tourneyCodeLabel.textContent = snap.code || 'PLAY';
  tourneyCount.textContent = snap.participants.length;
  tourneyMax.textContent = snap.size;

  const diffLabels = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil' };
  tourneyRulesLabel.textContent = snap.fillBots
    ? `Bo${snap.bestOf} · Bots: ${diffLabels[snap.botDifficulty] || snap.botDifficulty}`
    : `Bo${snap.bestOf} · Sin Bots (BYE)`;

  tourneyCopyBtn.classList.toggle('hidden', !wsConnected);

  if (snap.phase === 'lobby') {
    tourneySubtitle.textContent = 'Sala de espera — Invitá amigos o iniciá con bots';
    tourneyLobbyBody.classList.remove('hidden');
    tourneyBracketBody.classList.add('hidden');
    startTourneyBtn.classList.toggle('hidden', !isP2PHost);
    tourneyWaitHint.textContent = isP2PHost
      ? 'Compartí el código o enlace con tus amigos. Podés iniciar en cualquier momento.'
      : 'Esperando a que el anfitrión inicie los Playoffs...';

    let html = '';
    for (let i = 0; i < snap.size; i++) {
      const p = snap.participants[i];
      if (p) {
        const tag = p.isHost ? '<span class="roster-tag">HOST</span>' : '<span class="roster-tag">P2P</span>';
        html += `<div class="roster-card"><span>${escapeHtml(p.name)}</span>${tag}</div>`;
      } else {
        const emptyLabel = snap.fillBots ? 'Espacio libre (Bot)' : 'Espacio libre (BYE)';
        html += `<div class="roster-card is-empty"><span>${emptyLabel}</span><span class="roster-tag bot">${snap.fillBots ? 'CPU' : 'BYE'}</span></div>`;
      }
    }
    tourneyRoster.innerHTML = html;
    return;
  }

  // Active or Finished Bracket
  tourneyLobbyBody.classList.add('hidden');
  tourneyBracketBody.classList.remove('hidden');
  tourneySubtitle.textContent =
    snap.phase === 'finished' ? 'Playoffs finalizados' : 'Playoffs en curso — Cuadro eliminatorio';

  if (snap.champion) {
    tourneyChampionBanner.textContent = `🏆 CAMPEÓN DEL TORNEO: ${snap.champion.name.toUpperCase()} 🏆`;
    tourneyChampionBanner.classList.remove('hidden');
    tourneyNextBanner.classList.add('hidden');
    tourneyRestartBtn.classList.toggle('hidden', !isP2PHost);
  } else {
    tourneyChampionBanner.classList.add('hidden');
    tourneyRestartBtn.classList.add('hidden');
  }

  let gridHtml = '';
  for (const round of snap.rounds) {
    const title = round[0]?.roundName || 'Ronda';
    let cardsHtml = '';
    for (const m of round) {
      const cardClass =
        m.status === 'playing' ? 'is-playing' : m.status === 'done' ? 'is-done' : '';
      const p0Win = m.winner && m.p0 && m.winner.id === m.p0.id;
      const p1Win = m.winner && m.p1 && m.winner.id === m.p1.id;
      const p0Text = m.p0 ? escapeHtml(m.p0.name) : m.status === 'done' ? 'BYE' : 'Por definir';
      const p1Text = m.p1 ? escapeHtml(m.p1.name) : m.status === 'done' ? 'BYE' : 'Por definir';
      const statusText =
        m.status === 'playing'
          ? 'EN JUEGO'
          : m.status === 'done'
            ? m.autoSimulated
              ? 'SIMULADO'
              : 'FINALIZADO'
            : 'PENDIENTE';

      cardsHtml += `
        <div class="bracket-card ${cardClass}">
          <div class="bracket-row ${p0Win ? 'is-winner' : !m.p0 ? 'is-tbd' : ''}">
            <span>${p0Text}</span>
            <span class="bracket-score">${m.status === 'pending' ? '-' : m.sets[0]}</span>
          </div>
          <div class="bracket-row ${p1Win ? 'is-winner' : !m.p1 ? 'is-tbd' : ''}">
            <span>${p1Text}</span>
            <span class="bracket-score">${m.status === 'pending' ? '-' : m.sets[1]}</span>
          </div>
          <div class="bracket-meta">
            <span>${m.id}</span>
            <span>${statusText}</span>
          </div>
        </div>
      `;
    }
    gridHtml += `
      <div class="bracket-round">
        <div class="bracket-round-title">${escapeHtml(title)}</div>
        <div class="bracket-matches">${cardsHtml}</div>
      </div>
    `;
  }
  tourneyBracketGrid.innerHTML = gridHtml;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =========================================================
// SHARED GAME EVENT HANDLER (State, Audio, FX, End Modal)
// =========================================================
function handleGameEvent(msg) {
  switch (msg.type) {
    case 'match_start': {
      endOverlay.classList.add('hidden');
      waitingOverlay.classList.add('hidden');
      pauseOverlay.classList.add('hidden');
      rematchBtn.disabled = false;
      rematchHint.textContent = '';
      rematchHint.classList.add('hidden');
      updateViewportCursor();
      break;
    }

    case 'opponent_left': {
      endOverlay.classList.add('hidden');
      pauseOverlay.classList.add('hidden');
      waitingTitle.textContent = msg.message || 'Oponente desconectado';
      waitingOverlay.classList.remove('hidden');
      updateViewportCursor();
      break;
    }

    case 'state': {
      latestState = msg;
      updateHud(msg);

      for (const ev of msg.events || []) {
        if (ev === 'table_0' || ev === 'table_1') {
          sound.play('table', (msg.speedKmh || 40) / 50);
          if (arena3d) arena3d.triggerBounceEffect(msg.ball.x, msg.ball.z);
        } else if (ev === 'paddle') {
          sound.play('paddle');
          if (arena3d) arena3d.triggerPaddleHitEffect(msg.ball.x, msg.ball.y, msg.ball.z, 0xffe600);
        } else if (ev === 'smash') {
          sound.play('smash');
          if (arena3d) arena3d.triggerSmashEffect(msg.ball.x, msg.ball.y, msg.ball.z, msg.ball.isFocus);
        } else if (ev === 'edge') {
          sound.play('table', 1.35);
          if (arena3d) {
            arena3d.triggerBounceEffect(msg.ball.x, msg.ball.z, 0xff2244);
            arena3d.spawnBurst(msg.ball.x, msg.ball.y, msg.ball.z, 0xff2244, 14, 2.8);
          }
        } else if (ev === 'net') {
          sound.play('net');
          if (arena3d) arena3d.spawnBurst(msg.ball.x, msg.ball.y, 0, 0xffffff, 10, 1.8);
        } else if (ev === 'toss') {
          sound.play('toss');
        } else if (ev === 'let') {
          sound.play('let');
        } else if (ev === 'point') {
          sound.play('point');
          if (arena3d) arena3d.triggerCrowdFlash();
        }
      }

      if (msg.timingFeedback && msg.timingFeedback.slot === mySlot) {
        showTimingToast(msg.timingFeedback.text, msg.timingFeedback.kind);
      }
      break;
    }

    case 'match_end': {
      const iWon = msg.winner === mySlot;
      endTitle.textContent =
        mySlot === -2 ? `Ganó ${msg.winnerName}` : iWon ? 'Victoria' : `Ganó ${msg.winnerName}`;
      endSets.textContent = `${msg.sets[0]} - ${msg.sets[1]}`;
      endLastSet.textContent = `Último set: ${msg.scores[0]} - ${msg.scores[1]}`;

      const st = msg.stats || {};
      const statSlot = mySlot === 0 || mySlot === 1 ? mySlot : msg.winner;
      endStats.innerHTML = `
        <div>MEJOR RACHA: <strong>${st.bestRally || 0}</strong></div>
        <div>VEL MAX: <strong>${st.maxSpeedKmh || 0} KM/H</strong></div>
        <div>PERFECTOS: <strong>${(st.perfectHits && st.perfectHits[statSlot]) || 0}</strong></div>
        <div>FOCUS SHOTS: <strong>${(st.focusShots && st.focusShots[statSlot]) || 0}</strong></div>
      `;

      const isTourney = sessionMode === 'p2p_tourney';
      rematchBtn.classList.toggle('hidden', isTourney);
      backLobbyBtn.classList.toggle('hidden', isTourney);
      if (isTourney) {
        rematchHint.textContent = 'Actualizando cuadro de Playoffs...';
        rematchHint.classList.remove('hidden');
      } else {
        rematchHint.textContent = '';
        rematchHint.classList.add('hidden');
        rematchBtn.disabled = false;
      }

      pauseOverlay.classList.add('hidden');
      endOverlay.classList.remove('hidden');
      updateViewportCursor();
      break;
    }

    case 'rematch_status': {
      const count = (msg.votes[0] ? 1 : 0) + (msg.votes[1] ? 1 : 0);
      rematchHint.textContent = `Esperando rival (${count}/2)`;
      rematchHint.classList.remove('hidden');
      break;
    }
  }
}

function highlightShotChip(mode) {
  const activeKey = mode === 'left' || mode === 'right' ? 'side' : mode || 'topspin';
  shotChips.forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.shot === activeKey);
  });
}

function updateHud(s) {
  nameLeft.textContent = s.names[0];
  nameRight.textContent = s.names[1];
  setsLeft.textContent = s.sets[0];
  setsRight.textContent = s.sets[1];
  scoreLeft.textContent = String(s.scores[0]).padStart(2, '0');
  scoreRight.textContent = String(s.scores[1]).padStart(2, '0');
  speedLabel.textContent = s.speedKmh || 0;
  rallyLabel.textContent = s.rally || 0;

  serve0.classList.toggle('hidden', s.serverSlot !== 0);
  serve1.classList.toggle('hidden', s.serverSlot !== 1);

  if (sessionMode === 'ws_legacy') {
    const wasWaiting = !waitingOverlay.classList.contains('hidden');
    const nowWaiting = s.status === 'waiting';
    if (wasWaiting !== nowWaiting) {
      waitingOverlay.classList.toggle('hidden', !nowWaiting);
      updateViewportCursor();
    }
  }

  if (s.callout) {
    calloutBadge.textContent = s.callout;
    calloutBadge.classList.remove('hidden');
  } else {
    calloutBadge.classList.add('hidden');
  }

  if (s.status === 'serving') {
    statusBanner.textContent =
      s.serverSlot === mySlot
        ? 'TU SAQUE'
        : `SAQUE DE ${s.names[s.serverSlot].toUpperCase()}`;
    statusBanner.classList.remove('hidden');
  } else if ((s.status === 'point_pause' || s.status === 'set_pause') && s.banner) {
    statusBanner.textContent = s.banner.toUpperCase();
    statusBanner.classList.remove('hidden');
  } else {
    statusBanner.classList.add('hidden');
  }

  const myPs = mySlot === 0 || mySlot === 1 ? s.players[mySlot] : null;
  if (myPs) {
    const f = Math.round(myPs.focus || 0);
    focusFill.style.width = `${f}%`;
    focusBox.classList.toggle('ready', f >= 50);
    focusBox.classList.toggle('armed', Boolean(myPs.focusArmed));

    const chPct = Math.round((myPs.cockAmount || 0) * 100);
    const isOver = (myPs.overload || 0) > 0.05;
    chargeFill.style.width = `${chPct}%`;
    chargeFill.style.background = isOver
      ? '#d9383a'
      : myPs.cockMode === 'backspin'
        ? '#60a5fa'
        : myPs.cockMode === 'left'
          ? '#6ee7b7'
          : myPs.cockMode === 'right'
            ? '#fcd34d'
            : myPs.cockMode === 'drop'
              ? '#cbd5e1'
              : '#f0a500';
    swingBox.classList.toggle('overload', isOver);
    highlightShotChip(myPs.cockMode || inputState.cockMode);
  }
}

function returnToLobby() {
  if (tourneyTimer) {
    clearTimeout(tourneyTimer);
    tourneyTimer = null;
  }
  stopLocalEngine();
  p2p.reset();

  sessionMode = 'idle';
  isP2PHost = false;
  myPeerId = null;
  hostGuestPeerId = null;
  hostTournament = null;
  tourneySnapshot = null;
  activeTourneyMatch = null;
  peekingBracket = false;

  mySlot = -1;
  currentCode = null;
  isBotRoom = false;
  latestState = null;
  inputState.cocking = false;

  gameView.classList.add('hidden');
  lobbyView.classList.remove('hidden');
  waitingOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  helpOverlay.classList.add('hidden');
  tournamentOverlay.classList.add('hidden');
  tourneyHudChip.classList.add('hidden');
  spectatorTag.classList.add('hidden');
  statusBanner.classList.add('hidden');
  calloutBadge.classList.add('hidden');
  if (hudBottom) hudBottom.classList.remove('hidden');
  hideFifaTrainer();
  window.history.replaceState(null, '', window.location.pathname);
  updateViewportCursor();
}

function copyInviteLink(btn) {
  if (!currentCode) return;
  const link = `${window.location.origin}${window.location.pathname}?room=${currentCode}`;
  const originalText = btn.textContent;
  const done = () => {
    btn.textContent = 'COPIADO';
    setTimeout(() => {
      btn.textContent = originalText;
    }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(done).catch(() => {});
  }
}

// =========================================================
// OPTION TOGGLES
// =========================================================
sfxToggles.forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.setEnabled(!sound.enabled);
    syncOptionLabels();
  });
});

trainerToggles.forEach((btn) => {
  btn.addEventListener('click', () => {
    trainerEnabled = !trainerEnabled;
    localStorage.setItem(TRAINER_STORAGE_KEY, trainerEnabled ? 'on' : 'off');
    if (!trainerEnabled) hideFifaTrainer();
    syncOptionLabels();
  });
});

// =========================================================
// UI BUTTON EVENTS
// =========================================================
menuControlsBtn.addEventListener('click', () => {
  helpOverlay.classList.remove('hidden');
  updateViewportCursor();
});

pauseBtn.addEventListener('click', openPauseMenu);
resumeBtn.addEventListener('click', closePauseMenu);

pauseControlsBtn.addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  helpOverlay.classList.remove('hidden');
  updateViewportCursor();
});

closeHelpBtn.addEventListener('click', () => {
  helpOverlay.classList.add('hidden');
  updateViewportCursor();
});

// 1. Play vs Bot (100% local 0ms engine with 25% upgraded bots!)
playBotBtn.addEventListener('click', () => {
  sound.ensure();
  clearError();
  startLocalBotMatch();
});

// 2. Create 1v1 P2P Room
createRoomBtn.addEventListener('click', () => {
  sound.ensure();
  clearError();
  if (!wsConnected) {
    showError('Sin servidor de señalización. Usá "P2P directo sin servidor (manual)" abajo.');
    return;
  }
  wsSend({
    type: 'p2p_host',
    mode: '1v1',
    maxPeers: 2,
    name: getPlayerName(),
  });
});

// 3. Create P2P Playoffs Tournament (works online P2P OR offline local vs bots!)
createTourneyBtn.addEventListener('click', () => {
  sound.ensure();
  clearError();
  if (wsConnected) {
    wsSend({
      type: 'p2p_host',
      mode: 'tournament',
      maxPeers: menuConfig.tourneySize,
      name: getPlayerName(),
    });
  } else {
    initHostTournament('LOCAL');
  }
});

// 4. Join any 1v1 P2P room, P2P Tournament, or legacy room by 4-char code
function doJoinRoom() {
  sound.ensure();
  clearError();
  const code = roomCodeInput.value.trim().toUpperCase();
  if (code.length < 4) {
    showError('Ingresá un código de 4 caracteres.');
    return;
  }
  if (!wsConnected) {
    showError('Sin conexión al servidor de señalización.');
    return;
  }
  wsSend({
    type: 'p2p_join',
    code,
    name: getPlayerName(),
  });
}

joinRoomBtn.addEventListener('click', doJoinRoom);
roomCodeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doJoinRoom();
});

// 5. Manual Serverless P2P (copy-paste SDP, zero server needed)
let manualMode = null; // 'host' | 'guest'

manualHostBtn.addEventListener('click', async () => {
  sound.ensure();
  clearError();
  manualMode = 'host';
  manualSdpOut.classList.remove('hidden');
  manualSdpIn.classList.remove('hidden');
  manualApplyBtn.classList.remove('hidden');
  manualSdpOut.value = 'Generando código de oferta P2P...';
  manualSdpIn.placeholder = 'Pegá aquí el código de RESPUESTA que te mande tu amigo...';
  manualApplyBtn.textContent = 'Aplicar respuesta y jugar';

  try {
    sessionMode = 'p2p_1v1';
    isP2PHost = true;
    currentCode = 'P2P';
    const offerCode = await p2p.createManualOffer();
    manualSdpOut.value = offerCode;
    manualSdpOut.select();
  } catch (err) {
    showError(`Error WebRTC: ${err.message || err}`);
  }
});

manualJoinBtn.addEventListener('click', () => {
  sound.ensure();
  clearError();
  manualMode = 'guest';
  manualSdpOut.classList.add('hidden');
  manualSdpIn.classList.remove('hidden');
  manualApplyBtn.classList.remove('hidden');
  manualSdpIn.value = '';
  manualSdpIn.placeholder = 'Pegá aquí el código de OFERTA de tu amigo...';
  manualApplyBtn.textContent = 'Generar código respuesta';
});

manualApplyBtn.addEventListener('click', async () => {
  clearError();
  const inputCode = manualSdpIn.value.trim();
  if (!inputCode) {
    showError('Pegá primero el código P2P de tu amigo.');
    return;
  }
  try {
    if (manualMode === 'host') {
      enterGameScreen(0, 'P2P', false, false);
      waitingTitle.textContent = 'Conectando P2P directo...';
      waitingOverlay.classList.remove('hidden');
      await p2p.applyManualAnswer(inputCode);
    } else if (manualMode === 'guest') {
      sessionMode = 'p2p_1v1';
      isP2PHost = false;
      currentCode = 'P2P';
      const answerCode = await p2p.acceptManualOffer(inputCode);
      manualSdpOut.classList.remove('hidden');
      manualSdpOut.value = answerCode;
      manualSdpOut.select();
      enterGameScreen(1, 'P2P', false, false);
      waitingTitle.textContent = 'Mandale este código respuesta a tu amigo y esperá...';
      waitingCode.textContent = 'P2P';
      waitingOverlay.classList.remove('hidden');
    }
  } catch (err) {
    showError(`Error P2P manual: ${err.message || err}`);
  }
});

// Tournament Overlay Buttons
startTourneyBtn.addEventListener('click', () => {
  if (!isP2PHost || !hostTournament) return;
  sound.ensure();
  hostTournament.startBracket();
  scheduleNextTourneyMatch();
});

tourneyRestartBtn.addEventListener('click', () => {
  if (!isP2PHost || !hostTournament) return;
  sound.ensure();
  hostTournament.startBracket();
  scheduleNextTourneyMatch();
});

openBracketBtn.addEventListener('click', () => {
  if (sessionMode === 'p2p_tourney') {
    openTournamentOverlay(true);
  }
});

tourneyClosePeekBtn.addEventListener('click', () => {
  peekingBracket = false;
  tournamentOverlay.classList.add('hidden');
  updateViewportCursor();
});

copyLinkBtn.addEventListener('click', () => copyInviteLink(copyLinkBtn));
waitingCopyBtn.addEventListener('click', () => copyInviteLink(waitingCopyBtn));
tourneyCopyBtn.addEventListener('click', () => copyInviteLink(tourneyCopyBtn));

function leaveMatch() {
  if (wsConnected) {
    if (sessionMode === 'ws_legacy') wsSend({ type: 'leave_room' });
    else if (sessionMode === 'p2p_1v1' || sessionMode === 'p2p_tourney') wsSend({ type: 'p2p_leave' });
  }
  returnToLobby();
}

leaveBtn.addEventListener('click', leaveMatch);
waitingLeaveBtn.addEventListener('click', leaveMatch);
backLobbyBtn.addEventListener('click', leaveMatch);
tourneyLeaveBtn.addEventListener('click', leaveMatch);

rematchBtn.addEventListener('click', () => {
  rematchBtn.disabled = true;
  if (sessionMode === 'local_bot' && localEngine) {
    localEngine.requestRematch(0);
  } else if (sessionMode === 'p2p_1v1') {
    if (isP2PHost && localEngine) {
      localEngine.requestRematch(0);
    } else {
      p2p.sendTo(p2p.hostId, { type: 'rematch' });
    }
  } else if (sessionMode === 'ws_legacy') {
    wsSend({ type: 'rematch' });
  }
});

// =========================================================
// ARCADE CONTROLS (WASD = MOVE & DIRECTIONAL STEER, CLICK/SPACE = HIT)
// =========================================================
threeMount.addEventListener('contextmenu', (e) => e.preventDefault());

function beginSwingCharge(mode) {
  sound.ensure();
  inputState.cockMode = mode;
  inputState.cocking = true;
  highlightShotChip(mode);
  dispatchInput({
    mode,
    swingStart: true,
  });
}

function releaseSwingCharge() {
  if (!inputState.cocking) return;
  inputState.cocking = false;
  dispatchInput({
    swingRelease: true,
  });
}

threeMount.addEventListener('pointerdown', (e) => {
  if ((mySlot !== 0 && mySlot !== 1) || isAnyModalOpen()) return;
  beginSwingCharge(e.button === 2 ? 'backspin' : 'topspin');
});

window.addEventListener('pointerup', () => {
  if ((mySlot !== 0 && mySlot !== 1) || !inputState.cocking) return;
  releaseSwingCharge();
});

function syncKeyboardMove() {
  if (mySlot !== 0 && mySlot !== 1) return;
  const moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const moveZ = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (moveX !== inputState.moveX || moveZ !== inputState.moveZ) {
    inputState.moveX = moveX;
    inputState.moveZ = moveZ;
    dispatchInput({ moveX, moveZ });
  }
}

window.addEventListener('keydown', (e) => {
  // Shift + . -> Launch Bot vs Bot Spectator Demo from anywhere (outside text inputs)
  const tag = (e.target && e.target.tagName) || '';
  if (
    tag !== 'INPUT' &&
    tag !== 'TEXTAREA' &&
    e.shiftKey &&
    (e.code === 'Period' || e.key === '.' || e.key === ':' || e.key === '>')
  ) {
    e.preventDefault();
    sound.ensure();
    startBotVsBotSpectator();
    return;
  }

  if (e.code === 'Tab' && sessionMode === 'p2p_tourney' && mySlot !== -1) {
    e.preventDefault();
    if (tournamentOverlay.classList.contains('hidden')) {
      openTournamentOverlay(true);
    } else if (peekingBracket) {
      peekingBracket = false;
      tournamentOverlay.classList.add('hidden');
      updateViewportCursor();
    }
    return;
  }

  if (e.code === 'Escape') {
    if (!helpOverlay.classList.contains('hidden')) {
      helpOverlay.classList.add('hidden');
      updateViewportCursor();
      return;
    }
    if (peekingBracket && !tournamentOverlay.classList.contains('hidden')) {
      peekingBracket = false;
      tournamentOverlay.classList.add('hidden');
      updateViewportCursor();
      return;
    }
    if (mySlot !== -1) {
      togglePauseMenu();
    }
    return;
  }

  if ((mySlot !== 0 && mySlot !== 1) || isAnyModalOpen()) return;
  if (e.repeat && e.code !== 'Space') return;

  switch (e.code) {
    case 'KeyA':
    case 'ArrowLeft':
      keys.left = true;
      syncKeyboardMove();
      break;
    case 'KeyD':
    case 'ArrowRight':
      keys.right = true;
      syncKeyboardMove();
      break;
    case 'KeyW':
    case 'ArrowUp':
      keys.up = true;
      syncKeyboardMove();
      break;
    case 'KeyS':
    case 'ArrowDown':
      keys.down = true;
      syncKeyboardMove();
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
    case 'KeyF':
      dispatchInput({ focusToggle: true });
      break;
    case 'KeyT':
      trainerEnabled = !trainerEnabled;
      localStorage.setItem(TRAINER_STORAGE_KEY, trainerEnabled ? 'on' : 'off');
      if (!trainerEnabled) hideFifaTrainer();
      syncOptionLabels();
      showTimingToast(trainerEnabled ? 'TRAINER: ON' : 'TRAINER: OFF', 'good');
      break;
    case 'KeyH':
      helpOverlay.classList.toggle('hidden');
      updateViewportCursor();
      break;
    case 'KeyQ':
    case 'KeyE':
    case 'KeyC':
    case 'ControlLeft':
    case 'ControlRight':
    case 'Space': {
      e.preventDefault();
      const keyMode =
        e.code === 'KeyQ'
          ? 'left'
          : e.code === 'KeyE'
            ? 'right'
            : e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight'
              ? 'drop'
              : 'topspin';
      if (!inputState.cocking) {
        beginSwingCharge(keyMode);
      }
      break;
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (mySlot !== 0 && mySlot !== 1) return;
  switch (e.code) {
    case 'KeyA':
    case 'ArrowLeft':
      keys.left = false;
      syncKeyboardMove();
      break;
    case 'KeyD':
    case 'ArrowRight':
      keys.right = false;
      syncKeyboardMove();
      break;
    case 'KeyW':
    case 'ArrowUp':
      keys.up = false;
      syncKeyboardMove();
      break;
    case 'KeyS':
    case 'ArrowDown':
      keys.down = false;
      syncKeyboardMove();
      break;
    case 'KeyQ':
    case 'KeyE':
    case 'KeyC':
    case 'ControlLeft':
    case 'ControlRight':
    case 'Space':
      if (inputState.cocking) {
        releaseSwingCharge();
      }
      break;
  }
});

// =========================================================
// RENDER LOOP
// =========================================================
function loop() {
  requestAnimationFrame(loop);
  if (!arena3d) return;
  if (mySlot === -1 || !latestState) {
    arena3d.renderMenuBackdrop();
    hideFifaTrainer();
  } else {
    arena3d.render(latestState, mySlot, inputState.cockMode);
    updateFifaTrainer(latestState);
  }
}

syncOptionLabels();
connect();
loop();
