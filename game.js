'use strict';

// Official ITTF Table Tennis dimensions (meters) with snappy, responsive ARCADE gameplay!
const TABLE = {
  width: 1.525,        // X: -0.7625 .. +0.7625
  length: 2.74,        // Z: -1.37 .. +1.37 (Player 0 at +Z, Player 1 at -Z)
  netHeight: 0.1525,
  netOverhang: 0.14,
  ballRadius: 0.024,
  paddleRadius: 0.105,
  gravity: -9.4,
  tableRestitution: 0.84,
  floorY: -0.76,
  baseZ: 1.48,
};

const BOT_PROFILES = {
  easy: {
    label: 'Bot (Fácil)',
    moveSpeed: 2.75,       // +25% (was 2.2)
    zSpeed: 2.5,           // +25% (was 2.0)
    flightBase: 0.58,      // 25% snappier (was 0.72)
    aimSpread: 0.60,       // +25% (was 0.48)
    missChance: 0.105,     // -25% (was 0.14)
    edgeMissChance: 0.26,  // -25% (was 0.35)
    chargeMin: 0.44,       // +25% (was 0.35)
    chargeMax: 0.88,
    perfectChance: 0.14,
    focusChance: 0.18,
    spinRead: 0.38,
    smartAimWeight: 0.18,
    serveDelay: 0.52,
  },
  medium: {
    label: 'Bot (Medio)',
    moveSpeed: 4.25,       // +25% (was 3.4)
    zSpeed: 2.85,          // +25%
    flightBase: 0.46,      // 25% snappier (was 0.58)
    aimSpread: 0.90,       // +25% (was 0.72)
    missChance: 0.0375,    // -25% (was 0.05)
    edgeMissChance: 0.20,
    chargeMin: 0.54,
    chargeMax: 0.96,
    perfectChance: 0.30,
    focusChance: 0.42,
    spinRead: 0.70,
    smartAimWeight: 0.42,
    serveDelay: 0.48,
  },
  hard: {
    label: 'Bot (Difícil)',
    moveSpeed: 6.0,        // +25% (was 4.8)
    zSpeed: 3.4,           // +25%
    flightBase: 0.37,      // 25% snappier (was 0.46)
    aimSpread: 0.98,       // tight corner sniper (was 0.90)
    missChance: 0.0,
    edgeMissChance: 0.12,
    chargeMin: 0.68,
    chargeMax: 1.0,
    perfectChance: 0.52,
    focusChance: 0.72,
    spinRead: 0.95,
    smartAimWeight: 0.75,
    serveDelay: 0.40,
  },
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sanitizeName(raw, fallback) {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 16);
  return trimmed || fallback;
}

const VALID_SHOT_MODES = new Set(['topspin', 'backspin', 'left', 'right', 'drop']);

function createPlayerState(slot) {
  const zSign = slot === 0 ? 1 : -1;
  return {
    x: 0,
    z: zSign * TABLE.baseZ,
    vx: 0,
    vz: 0,
    moveX: 0,
    moveZ: 0,
    aimX: 0,             // -1..+1 left/right target on opponent table
    aimY: 0.55,          // 0..1 short/deep target on opponent table
    shotMode: 'topspin', // 'topspin' | 'backspin' | 'left' | 'right' | 'drop'
    charging: false,
    charge: 0,
    overload: 0,         // 0..1 red-zone overload when held too long
    focus: 0,
    focusArmed: false,
    swingTimer: 0,
    swingDuration: 0.38,
    shotType: 'fh_drive',
    hitX: 0,
    hitY: 0.26,
    hitZ: zSign * (TABLE.baseZ - 0.24),
    hitSeq: 0,
    mood: '',            // '' | 'net_stun' | 'celebrate' | 'frustrated'
    moodTimer: 0,
    stance: 'forehand',
    padX: 0.22 * zSign,
    padY: 0.26,
    padZ: zSign * (TABLE.baseZ - 0.24),
    pitch: 0.25,
    yaw: 0,
    releaseWindow: 0,
    releaseAge: 0,
    releaseCharge: 0,
    releaseOverload: 0,
    releaseMode: 'topspin',
    releaseAimX: 0,
    releaseAimY: 0.55,
    releaseFocus: false,
  };
}

class TableTennisRoom {
  constructor(code, options = {}) {
    this.code = code;
    this.isBot = Boolean(options.isBot);
    this.botBoth = Boolean(options.botBoth);
    this.botDifficulty = BOT_PROFILES[options.botDifficulty] ? options.botDifficulty : 'medium';
    this.bestOf = [1, 3, 5].includes(Number(options.bestOf)) ? Number(options.bestOf) : 3;
    this.setsToWin = Math.ceil(this.bestOf / 2);
    this.winScore = 11;

    this.players = [null, null];
    this.names = [
      this.botBoth ? 'Bot 1' : 'Jugador 1',
      this.isBot || this.botBoth ? BOT_PROFILES[this.botDifficulty].label : 'Esperando...',
    ];
    this.rematchVotes = [false, false];

    this.pState = [createPlayerState(0), createPlayerState(1)];

    this.ball = {
      x: 0,
      y: 0.25,
      z: TABLE.length / 2 - 0.04,
      vx: 0,
      vy: 0,
      vz: 0,
      wx: 0,
      wy: 0,
      spinType: 'topspin',
      isFocus: false,
    };

    this.status = 'waiting'; // 'waiting' | 'serving' | 'serve_toss' | 'playing' | 'point_pause' | 'set_pause' | 'finished'
    this.sets = [0, 0];
    this.scores = [0, 0];
    this.serverSlot = 0;
    this.setStarter = 0;
    this.lastHitter = null;
    this.isServeFlight = false;
    this.bouncesOnSide = [0, 0];

    this.rally = 0;
    this.bestRally = 0;
    this.lastSpeedKmh = 0;
    this.maxSpeedKmh = 0;
    this.perfectHits = [0, 0];
    this.focusShots = [0, 0];

    this.hitCooldown = 0;
    this.pauseTimer = 0;
    this.tossTimer = 0;
    this.pendingServe = null;
    this.botServeTimer = 0;
    this.edgeBallActive = false;
    this.netCordTriggered = false;

    this.winner = null;
    this.banner = '';
    this.timingFeedback = null;
    this.frameEvents = [];
  }

  addPlayer(ws, name) {
    const slot = this.players[0] === null ? 0 : !this.isBot && this.players[1] === null ? 1 : -1;
    if (slot === -1) return -1;

    this.players[slot] = ws;
    this.names[slot] = sanitizeName(name, `Jugador ${slot + 1}`);

    ws.send({
      type: 'joined',
      code: this.code,
      slot,
      isBot: this.isBot,
      botDifficulty: this.botDifficulty,
      bestOf: this.bestOf,
      winScore: this.winScore,
      table: TABLE,
      names: this.names,
    });

    if (this.isBot || (this.players[0] && this.players[1])) {
      this.startMatch();
    } else {
      this.status = 'waiting';
      this.broadcastState();
    }
    return slot;
  }

  removePlayer(slot) {
    if (slot !== 0 && slot !== 1) return;
    this.players[slot] = null;
    this.rematchVotes = [false, false];

    if (this.isBot) {
      this.status = 'finished';
      return;
    }

    const otherSlot = slot === 0 ? 1 : 0;
    const other = this.players[otherSlot];
    this.names[slot] = 'Esperando...';

    if (other) {
      this.status = 'waiting';
      this.scores = [0, 0];
      this.sets = [0, 0];
      this.winner = null;
      other.send({
        type: 'opponent_left',
        message: 'El otro jugador salió de la sala. Esperando a un nuevo oponente...',
      });
      this.broadcastState();
    }
  }

  isEmpty() {
    return this.players[0] === null && this.players[1] === null;
  }

  setInput(slot, msg) {
    if (slot !== 0 && slot !== 1) return;
    const ps = this.pState[slot];

    if (typeof msg.moveX === 'number' && Number.isFinite(msg.moveX)) {
      ps.moveX = clamp(msg.moveX, -1, 1);
    }
    if (typeof msg.moveZ === 'number' && Number.isFinite(msg.moveZ)) {
      ps.moveZ = clamp(msg.moveZ, -1, 1);
    }
    if (typeof msg.aimX === 'number' && Number.isFinite(msg.aimX)) {
      ps.aimX = clamp(msg.aimX, -1, 1);
    }
    if (typeof msg.aimY === 'number' && Number.isFinite(msg.aimY)) {
      ps.aimY = clamp(msg.aimY, 0, 1);
    }
    if (msg.focusToggle && ps.focus >= 50) {
      ps.focusArmed = !ps.focusArmed;
    }

    if (msg.swingStart) {
      ps.charging = true;
      ps.shotMode = VALID_SHOT_MODES.has(msg.mode) ? msg.mode : 'topspin';
      ps.charge = Math.max(ps.charge, 0.18);
      ps.overload = 0;
      ps.releaseWindow = 0;
    }

    if (msg.swingRelease) {
      const chargeVal = clamp(ps.charge, 0.2, 1.0);
      const overloadVal = clamp(ps.overload, 0, 1.0);
      const modeVal = ps.shotMode;
      const aimXVal = ps.aimX;
      const aimYVal = ps.aimY;
      const focusVal = ps.focusArmed && ps.focus >= 50;

      ps.charging = false;
      ps.charge = 0;
      ps.overload = 0;

      if (this.status === 'serving' && this.serverSlot === slot) {
        const zSign = slot === 0 ? 1 : -1;
        const serveAimX =
          ps.moveX !== 0
            ? clamp(ps.moveX * 0.72, -0.82, 0.82)
            : clamp(-(ps.x * zSign) * 0.75, -0.68, 0.68);
        this._beginServeToss(slot, chargeVal, modeVal, serveAimX);
      } else if (this.status === 'playing') {
        const prefix = ps.stance === 'backhand' ? 'bh' : 'fh';
        const isSmash = focusVal || (modeVal === 'topspin' && chargeVal >= 0.72);
        if (overloadVal > 0.75) {
          ps.shotType = 'mishit';
          ps.swingDuration = 0.42;
        } else if (isSmash) {
          ps.shotType = `${prefix}_smash`;
          ps.swingDuration = 0.42;
        } else if (modeVal === 'drop') {
          ps.shotType = `${prefix}_drop`;
          ps.swingDuration = 0.30;
        } else if (modeVal === 'left') {
          ps.shotType = `${prefix}_side_l`;
          ps.swingDuration = 0.38;
        } else if (modeVal === 'right') {
          ps.shotType = `${prefix}_side_r`;
          ps.swingDuration = 0.38;
        } else if (modeVal === 'backspin') {
          ps.shotType = `${prefix}_chop`;
          ps.swingDuration = 0.36;
        } else {
          ps.shotType = `${prefix}_drive`;
          ps.swingDuration = 0.38;
        }
        ps.releaseWindow = 0.22;
        ps.releaseAge = 0;
        ps.releaseCharge = chargeVal;
        ps.releaseOverload = overloadVal;
        ps.releaseMode = modeVal;
        ps.releaseAimX = aimXVal;
        ps.releaseAimY = aimYVal;
        ps.releaseFocus = focusVal;
        ps.swingTimer = ps.swingDuration;
      }
    }
  }

  requestRematch(slot) {
    if (this.status !== 'finished') return;
    if (this.isBot) {
      this.startMatch();
      return;
    }
    this.rematchVotes[slot] = true;
    this.broadcast({ type: 'rematch_status', votes: this.rematchVotes });
    if (this.rematchVotes[0] && this.rematchVotes[1]) {
      this.startMatch();
    }
  }

  startMatch() {
    this.sets = [0, 0];
    this.scores = [0, 0];
    this.winner = null;
    this.rematchVotes = [false, false];
    this.rally = 0;
    this.bestRally = 0;
    this.lastSpeedKmh = 0;
    this.maxSpeedKmh = 0;
    this.perfectHits = [0, 0];
    this.focusShots = [0, 0];

    this.pState[0] = createPlayerState(0);
    this.pState[1] = createPlayerState(1);

    this.setStarter = this.isBot ? 0 : Math.random() < 0.5 ? 0 : 1;
    this.serverSlot = this.setStarter;

    this.broadcast({
      type: 'match_start',
      names: this.names,
      bestOf: this.bestOf,
      winScore: this.winScore,
    });
    this.prepareServe();
  }

  prepareServe() {
    this.status = 'serving';
    this.lastHitter = null;
    this.isServeFlight = true;
    this.bouncesOnSide = [0, 0];
    this.hitCooldown = 0;
    this.rally = 0;
    this.banner = '';
    this.timingFeedback = null;
    this.botServeTimer = BOT_PROFILES[this.botDifficulty].serveDelay || 0.50;

    this.edgeBallActive = false;
    this.netCordTriggered = false;
    for (const ps of this.pState) {
      ps.charging = false;
      ps.autoStep = false;
      ps.charge = 0;
      ps.overload = 0;
      ps.releaseWindow = 0;
      ps.swingTimer = 0;
      ps.mood = '';
      ps.moodTimer = 0;
    }

    const zSign = this.serverSlot === 0 ? 1 : -1;
    const ps = this.pState[this.serverSlot];
    this.ball.x = clamp(ps.x, -TABLE.width * 0.42, TABLE.width * 0.42);
    this.ball.y = 0.25;
    this.ball.z = zSign * (TABLE.length / 2 - 0.04);
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.wx = 0;
    this.ball.wy = 0;
    this.ball.spinType = 'topspin';
    this.ball.isFocus = false;
    this.broadcastState();
  }

  _beginServeToss(slot, charge, mode, aimX) {
    this.status = 'serve_toss';
    this.tossTimer = 0.26;
    this.pendingServe = { slot, charge, mode, aimX };
    this.ball.vx = 0;
    this.ball.vy = 1.45;
    this.ball.vz = 0;
    this.frameEvents.push('toss');
  }

  _executeArcadeServe() {
    const data = this.pendingServe;
    this.pendingServe = null;
    if (!data) {
      this.prepareServe();
      return;
    }

    const { slot, charge, mode, aimX } = data;
    const ps = this.pState[slot];
    const zSign = slot === 0 ? 1 : -1;
    const worldAimX = slot === 0 ? aimX : -aimX;

    ps.shotType = 'serve';
    ps.swingDuration = 0.42;
    ps.swingTimer = 0.42;

    // Guaranteed crisp arcade serve: bounces own side -> clears net -> lands right where you aimed!
    const targetX = clamp(worldAimX * (TABLE.width * 0.40), -TABLE.width * 0.42, TABLE.width * 0.42);
    const speedZ = 3.1 + charge * 0.55;
    const totalTime = 0.62;

    this.ball.x = clamp(ps.x, -TABLE.width * 0.42, TABLE.width * 0.42);
    this.ball.y = 0.28;
    this.ball.z = zSign * (TABLE.length / 2 - 0.08);
    ps.hitX = this.ball.x;
    ps.hitY = this.ball.y;
    ps.hitZ = this.ball.z;
    ps.hitSeq = (ps.hitSeq || 0) + 1;
    this.ball.vx = (targetX - this.ball.x) / totalTime;
    this.ball.vy = -1.85;
    this.ball.vz = -zSign * speedZ;

    this.ball.wx = mode === 'backspin' ? -12 * zSign : 12 * zSign;
    this.ball.wy = clamp(worldAimX * 14, -18, 18);
    this.ball.spinType = mode === 'backspin' ? 'backspin' : 'topspin';
    this.ball.isFocus = false;

    this.status = 'playing';
    this.lastHitter = slot;
    this.isServeFlight = true;
    this.bouncesOnSide = [0, 0];
    this.hitCooldown = 0.20;
    this.rally = 1;
    this._recordBallSpeed();
    this.frameEvents.push('paddle');
  }

  _recordBallSpeed() {
    const speedMs = Math.hypot(this.ball.vx, this.ball.vy, this.ball.vz);
    const kmh = Math.round(speedMs * 11.5);
    this.lastSpeedKmh = kmh;
    if (kmh > this.maxSpeedKmh) this.maxSpeedKmh = kmh;
  }

  update(dt) {
    if (this.status === 'waiting' || this.status === 'finished') return;

    this.frameEvents = [];
    this.timingFeedback = null;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    this._stepPlayers(dt);

    if (this.status === 'point_pause' || this.status === 'set_pause') {
      this.pauseTimer -= dt;
      if (this.pauseTimer <= 0) {
        this.prepareServe();
      } else {
        this.broadcastState();
      }
      return;
    }

    if (this.status === 'serving') {
      const zSign = this.serverSlot === 0 ? 1 : -1;
      const ps = this.pState[this.serverSlot];
      this.ball.x = clamp(ps.x, -TABLE.width * 0.42, TABLE.width * 0.42);
      this.ball.y = 0.25 + Math.sin(Date.now() * 0.007) * 0.012;
      this.ball.z = zSign * (TABLE.length / 2 - 0.04);

      const serverIsBot =
        (this.serverSlot === 1 && (this.isBot || this.botBoth)) ||
        (this.serverSlot === 0 && this.botBoth);
      if (serverIsBot) {
        const profile = BOT_PROFILES[this.botDifficulty];
        this.botServeTimer -= dt;
        if (this.botServeTimer <= 0) {
          const serveCharge = profile.chargeMin + Math.random() * (profile.chargeMax - profile.chargeMin);
          const serveAim = (Math.random() * 2 - 1) * clamp(profile.aimSpread * 0.85, 0.45, 0.92);
          this._beginServeToss(
            this.serverSlot,
            serveCharge,
            Math.random() < 0.35 ? 'backspin' : 'topspin',
            serveAim
          );
        }
      }
      this.broadcastState();
      return;
    }

    if (this.status === 'serve_toss') {
      this.tossTimer -= dt;
      this.ball.vy += TABLE.gravity * dt;
      this.ball.y += this.ball.vy * dt;
      if (this.tossTimer <= 0) {
        this._executeArcadeServe();
      }
      this.broadcastState();
      return;
    }

    // 4 sub-steps for smooth, crisp bounce & strike detection
    const subSteps = 4;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      if (this.status !== 'playing') break;
      this._stepBall(subDt);
    }

    this.broadcastState();
  }

  _stepPlayers(dt) {
    if (this.botBoth) {
      this._updateBotPlayer(0, dt);
      this._updateBotPlayer(1, dt);
    } else {
      this._updateHumanPlayer(0, dt);
      if (this.isBot) this._updateBotPlayer(1, dt);
      else this._updateHumanPlayer(1, dt);
    }
  }

  _updateHumanPlayer(slot, dt) {
    const ps = this.pState[slot];
    const zSign = slot === 0 ? 1 : -1;
    const prevX = ps.x;
    const prevZ = ps.z;

    const worldMoveX = slot === 0 ? ps.moveX : -ps.moveX;
    const worldMoveZ = slot === 0 ? ps.moveZ : -ps.moveZ;

    ps.x = clamp(ps.x + worldMoveX * 5.2 * dt, -2.25, 2.25);

    const clearOfTable = Math.abs(ps.x) > TABLE.width / 2 + 0.16;
    const minZ = clearOfTable ? TABLE.length / 2 - 0.25 : TABLE.length / 2 + 0.04;
    const maxZ = TABLE.length / 2 + 1.15;
    if (slot === 0) {
      ps.z = clamp(ps.z + worldMoveZ * 3.4 * dt, minZ, maxZ);
    } else {
      ps.z = clamp(ps.z + worldMoveZ * 3.4 * dt, -maxZ, -minZ);
    }
    ps.aimX += (ps.moveX * 0.55 - ps.aimX) * Math.min(1, dt * 10);
    ps.vx = (ps.x - prevX) / Math.max(dt, 1e-4);
    ps.vz = (ps.z - prevZ) / Math.max(dt, 1e-4);

    if (ps.charging) {
      if (ps.charge < 1.0) {
        ps.charge = clamp(ps.charge + dt * 1.9, 0, 1.0);
      } else {
        // Rockstar red-zone overload when held past peak!
        ps.overload = clamp(ps.overload + dt * 1.35, 0, 1.0);
      }
    } else {
      ps.overload = 0;
    }

    if (ps.releaseWindow > 0) {
      ps.releaseWindow = Math.max(0, ps.releaseWindow - dt);
      ps.releaseAge += dt;
    }
    if (ps.swingTimer > 0) ps.swingTimer = Math.max(0, ps.swingTimer - dt);
    if (ps.moodTimer > 0) {
      ps.moodTimer = Math.max(0, ps.moodTimer - dt);
      if (ps.moodTimer === 0) ps.mood = '';
    }

    this._updateArcadePaddlePose(slot, ps, zSign, dt);
  }

  _updateBotPlayer(slot, dt) {
    const profile = BOT_PROFILES[this.botDifficulty];
    const ps = this.pState[slot];
    const zSign = slot === 0 ? 1 : -1;
    const prevX = ps.x;
    const prevZ = ps.z;

    let desiredX = 0;
    let desiredZ = zSign * TABLE.baseZ;
    const ballComing = (slot === 0 && this.ball.vz > 0.2) || (slot === 1 && this.ball.vz < -0.2);

    if (this.status === 'playing' && ballComing) {
      const distZ = ps.z - this.ball.z;
      const t = distZ / this.ball.vz;
      if (t > 0 && t < 1.5) {
        const spinDrift = 0.5 * this.ball.wy * 0.055 * t * t * (profile.spinRead || 0);
        desiredX = clamp(this.ball.x + this.ball.vx * t + spinDrift, -1.65, 1.65);

        const speedAbsZ = Math.abs(this.ball.vz);
        if (speedAbsZ < 2.6) {
          desiredZ = zSign * (TABLE.length / 2 + 0.08);
        } else if (speedAbsZ > 4.8) {
          desiredZ = zSign * (TABLE.baseZ + 0.14);
        }

        if (t < 0.44 && this.bouncesOnSide[slot] >= 1) {
          ps.charging = true;
          ps.charge = clamp(ps.charge + dt * 2.2, 0, profile.chargeMax || 0.92);
        }
      } else {
        desiredX = clamp(this.ball.x, -1.18, 1.18);
      }
    } else {
      desiredX = clamp(this.ball.x * 0.22, -0.35, 0.35);
      ps.charging = false;
      ps.charge = 0;
    }

    const stepX = profile.moveSpeed * dt;
    const stepZ = (profile.zSpeed || 2.5) * dt;
    ps.x += clamp(desiredX - ps.x, -stepX, stepX);
    ps.z += clamp(desiredZ - ps.z, -stepZ, stepZ);
    ps.vx = (ps.x - prevX) / Math.max(dt, 1e-4);
    ps.vz = (ps.z - prevZ) / Math.max(dt, 1e-4);

    if (ps.swingTimer > 0) ps.swingTimer = Math.max(0, ps.swingTimer - dt);
    if (ps.moodTimer > 0) {
      ps.moodTimer = Math.max(0, ps.moodTimer - dt);
      if (ps.moodTimer === 0) ps.mood = '';
    }

    this._updateArcadePaddlePose(slot, ps, zSign, dt);
  }

  _updateArcadePaddlePose(slot, ps, zSign, dt) {
    // Smooth athletic paddle position so our procedural 2-bone arm IK looks natural & snappy!
    const ballComing = (slot === 0 && this.ball.vz > 0) || (slot === 1 && this.ball.vz < 0);
    const relBallX = (this.ball.x - ps.x) * zSign;
    ps.stance = relBallX >= -0.05 ? 'forehand' : 'backhand';

    const swingDur = ps.swingDuration || 0.30;
    const swingArc = ps.swingTimer > 0 ? Math.sin((ps.swingTimer / swingDur) * Math.PI) : 0;
    const chargeBack = ps.charging ? ps.charge * 0.16 : 0;

    let targetPadX = ps.x + (ps.stance === 'forehand' ? 0.24 : -0.22) * zSign;
    let targetPadY = 0.26;
    if (this.status === 'playing' && ballComing) {
      targetPadX = clamp(this.ball.x, ps.x - 0.52, ps.x + 0.52);
      targetPadY = clamp(this.ball.y, 0.14, 0.58);
    }
    const targetPadZ = ps.z - zSign * (0.22 + swingArc * 0.28 - chargeBack);

    const k = Math.min(1, dt * 20);
    ps.padX += (targetPadX - ps.padX) * k;
    ps.padY += (targetPadY - ps.padY) * k;
    ps.padZ += (targetPadZ - ps.padZ) * k;
    ps.pitch = 0.28 - swingArc * 0.45;
    ps.yaw = clamp(-ps.aimX * 0.35 * zSign, -0.4, 0.4);
  }

  _stepBall(dt) {
    const b = this.ball;
    const prevY = b.y;
    const prevZ = b.z;

    // Crisp Rockstar curve (sidespin curves X strongly, topspin dips Y, backspin floats!)
    b.vx += b.wy * 0.055 * dt;
    b.vy += (TABLE.gravity - Math.abs(b.wx) * (b.spinType === 'backspin' ? -0.055 : 0.052)) * dt;

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    // 0. Net collision & dramatic Net-Cord clip!
    if ((prevZ < 0 && b.z >= 0) || (prevZ > 0 && b.z <= 0)) {
      const netHalfW = TABLE.width / 2 + TABLE.netOverhang;
      if (Math.abs(b.x) <= netHalfW) {
        if (b.y < TABLE.netHeight - 0.012) {
          // Clean hit into net -> drops dead on hitter's side
          b.z = prevZ;
          b.vz = -b.vz * 0.16;
          b.vx *= 0.3;
          b.vy = -0.35;
          this.frameEvents.push('net');
        } else if (b.y <= TABLE.netHeight + 0.036 && !this.netCordTriggered) {
          // Dramatic Net-Cord clip! Ball slows down & drops short/unpredictably
          this.netCordTriggered = true;
          b.vz *= 0.44;
          b.vy = Math.max(0.55, Math.abs(b.vy) * 0.32 + 0.45);
          b.vx += (Math.random() - 0.5) * 0.55;
          this.frameEvents.push('net');
          const receiver = b.vz > 0 ? 0 : 1;
          const recPs = this.pState[receiver];
          if (Math.abs(recPs.z) > 1.24) {
            recPs.mood = 'net_stun';
            recPs.moodTimer = 0.65;
          }
          this.timingFeedback = { slot: receiver, text: '¡RED!', kind: 'net' };
        }
      }
    }

    // 1. Table bounce + Edge-Ball deflection!
    const halfW = TABLE.width / 2;
    const halfL = TABLE.length / 2;
    const overTable =
      Math.abs(b.x) <= halfW + TABLE.ballRadius && Math.abs(b.z) <= halfL + TABLE.ballRadius;

    if (overTable && prevY >= TABLE.ballRadius && b.y <= TABLE.ballRadius && b.vy < 0) {
      b.y = TABLE.ballRadius;
      b.vy = -b.vy * TABLE.tableRestitution;
      b.wx *= 0.72;
      b.wy *= 0.72;

      const side = b.z >= 0 ? 0 : 1;
      this.bouncesOnSide[side] += 1;

      const isEdge =
        !this.isServeFlight &&
        (Math.abs(b.x) >= halfW - 0.042 || Math.abs(b.z) >= halfL - 0.042);

      if (isEdge) {
        // Dramatic Edge Ball! Sharp sideways kick & low bounce forces desperate sprint!
        b.vx += (b.x >= 0 ? 1 : -1) * 1.35;
        b.vy *= 0.62;
        this.edgeBallActive = true;
        this.frameEvents.push('edge');
        this.timingFeedback = { slot: side, text: '¡BORDE!', kind: 'edge' };
      } else {
        this.frameEvents.push(side === 0 ? 'table_0' : 'table_1');
      }

      if (this.isServeFlight) {
        if (side === this.lastHitter) {
          if (b.vy < 2.3) b.vy = 2.3; // Clean arc over net on serve!
        } else {
          this.isServeFlight = false;
        }
      } else {
        if (this.lastHitter !== null && side === this.lastHitter) {
          this._awardPoint(1 - this.lastHitter, 'Bote propio');
          return;
        }
        if (this.bouncesOnSide[side] >= 2) {
          this._awardPoint(1 - side, 'Doble bote');
          return;
        }
      }
    }

    // 2. Arcade strike checks (generous, responsive reach around player's WASD position!)
    if (this.hitCooldown <= 0) {
      if (b.vz > 0 && this.bouncesOnSide[0] >= 1) this._checkArcadeStrike(0);
      if (this.status === 'playing' && b.vz < 0 && this.bouncesOnSide[1] >= 1) this._checkArcadeStrike(1);
    }

    // 3. Out of bounds / missed ball
    if (b.y < TABLE.floorY || Math.abs(b.z) > TABLE.length * 1.45 || Math.abs(b.x) > TABLE.width * 2.2) {
      if (this.lastHitter === null) {
        this._awardPoint(1 - this.serverSlot, 'Fuera');
        return;
      }
      const opponent = 1 - this.lastHitter;
      if (!this.isServeFlight && this.bouncesOnSide[opponent] >= 1) {
        this._awardPoint(this.lastHitter, '¡Punto!');
      } else {
        this._awardPoint(opponent, 'Pelota fuera');
      }
    }
  }

  _checkArcadeStrike(slot) {
    const b = this.ball;
    const ps = this.pState[slot];
    const zSign = slot === 0 ? 1 : -1;

    // Must be near player's Z plane & within manual reach
    if (Math.abs(b.z - ps.z) > 0.44) return;
    const dx = Math.abs(b.x - ps.x);
    if (dx > 0.64) return;
    if (b.y < -0.20 || b.y > 1.05) return;

    const isBotSlot = (slot === 1 && (this.isBot || this.botBoth)) || (slot === 0 && this.botBoth);
    if (isBotSlot) {
      const profile = BOT_PROFILES[this.botDifficulty];
      const missBoost = this.edgeBallActive ? (profile.edgeMissChance ?? 0.25) : 0;
      if (Math.random() < profile.missChance + missBoost) {
        this.hitCooldown = 0.35;
        return;
      }
      const rMode = Math.random();
      const mode =
        rMode < 0.20
          ? 'backspin'
          : rMode < 0.34
            ? 'left'
            : rMode < 0.48
              ? 'right'
              : rMode < 0.58
                ? 'drop'
                : 'topspin';
      const charge =
        profile.chargeMin + Math.random() * Math.max(0.05, profile.chargeMax - profile.chargeMin);

      const oppX = this.pState[1 - slot].x;
      const openSideWorld = oppX >= 0 ? -1 : 1;
      const openSideLocal = openSideWorld * zSign;
      const randAim = (Math.random() * 2 - 1) * profile.aimSpread;
      const smartAim = openSideLocal * profile.aimSpread * (0.68 + Math.random() * 0.32);
      const w = profile.smartAimWeight || 0;
      const aimX = clamp(randAim * (1 - w) + smartAim * w, -0.98, 0.98);
      const aimY = 0.40 + Math.random() * 0.55;

      const timing = Math.random() < (profile.perfectChance || 0) ? 'perfect' : 'good';
      const useFocus = ps.focus >= 50 && Math.random() < (profile.focusChance || 0);

      ps.charging = false;
      ps.autoStep = false;
      ps.charge = 0;
      ps.overload = 0;
      this._executeArcadeReturn(slot, charge, mode, aimX, aimY, useFocus, timing, 0, dx);
      return;
    }

    // Human manual strike: requires explicit swing release with timing (no auto-block or auto-release)
    if (ps.releaseWindow > 0) {
      const timing = ps.releaseAge <= 0.10 ? 'perfect' : 'good';
      const { releaseCharge, releaseOverload, releaseMode, releaseFocus } = ps;
      const { aimX, aimY } = this._computeArcadeShotAim(slot, releaseCharge, releaseMode);
      ps.aimX = aimX;
      ps.aimY = aimY;
      ps.releaseWindow = 0;
      this._executeArcadeReturn(
        slot,
        releaseCharge,
        releaseMode,
        aimX,
        aimY,
        releaseFocus,
        timing,
        releaseOverload || 0,
        dx
      );
    }
  }

  _computeArcadeShotAim(slot, charge, mode) {
    const b = this.ball;
    const ps = this.pState[slot];
    const zSign = slot === 0 ? 1 : -1;

    const moveBias = ps.moveX * 0.62;
    const relX = (b.x - ps.x) * zSign;
    const contactBias = clamp(relX * 0.65, -0.35, 0.35);
    const relZ = (ps.z - b.z) * zSign;
    const sideSign = ps.x * zSign >= 0 ? 1 : -1;
    const timingBias = clamp(relZ * 0.45, -0.18, 0.18) * -sideSign;
    const spinBias = mode === 'left' ? -0.26 : mode === 'right' ? 0.26 : 0;

    const aimX = clamp(moveBias + contactBias + timingBias + spinBias, -0.94, 0.94);
    const aimY = clamp(0.54 + (charge - 0.5) * 0.36 - ps.moveZ * 0.22, 0.12, 0.96);

    return { aimX, aimY };
  }

  _executeArcadeReturn(slot, charge, mode, aimX, aimY, useFocus, timing, overload = 0, reachDx = 0) {
    const b = this.ball;
    const ps = this.pState[slot];
    const zDir = slot === 0 ? -1 : 1;
    const zSign = slot === 0 ? 1 : -1;
    const worldAimX = slot === 0 ? aimX : -aimX;
    const incomingKmh = this.lastSpeedKmh || 0;
    const isDeepBehind = Math.abs(ps.z) > 1.62;
    const wasEdge = this.edgeBallActive;
    this.edgeBallActive = false;
    this.netCordTriggered = false;
    ps.mood = '';
    ps.moodTimer = 0;

    let isFocus = false;
    if (useFocus && ps.focus >= 50) {
      isFocus = true;
      ps.focus = Math.max(0, ps.focus - 50);
      ps.focusArmed = false;
      this.focusShots[slot] += 1;
    }

    const prefix = ps.stance === 'backhand' ? 'bh' : 'fh';

    // 1. Check Rockstar Red-Zone Overload Mishit (risk-reward!)
    const edgeRisk = Math.abs(aimX) > 0.78 ? 0.18 : 0;
    const isMishit = !isFocus && overload > 0.45 && (overload > 0.82 || Math.random() < overload * 0.75 + edgeRisk);

    // 2. Contextual stroke selection (offensive, defensive, desperate, dive, lob, drop, sidespin!)
    const isDive = !isMishit && (wasEdge || reachDx > 0.44);
    const isDesperate =
      !isMishit && !isDive && incomingKmh >= 72 && (isDeepBehind || timing === 'block' || reachDx > 0.30);
    const isLob =
      !isMishit && !isDive && !isDesperate && mode === 'backspin' && isDeepBehind && incomingKmh >= 60;
    const isLunge = !isMishit && !isDive && !isDesperate && !isLob && reachDx > 0.36;
    const isDrop = !isMishit && !isDive && !isDesperate && mode === 'drop';
    const isSmash =
      !isMishit &&
      !isDive &&
      !isDesperate &&
      !isDrop &&
      (isFocus || (mode === 'topspin' && (charge >= 0.72 || b.y >= 0.38)));

    if (isMishit) {
      ps.shotType = 'mishit';
      ps.swingDuration = 0.42;
      this.timingFeedback = { slot, text: '¡SOBRECARGA!', kind: 'error' };
    } else if (isDive) {
      ps.shotType = `${prefix}_dive`;
      ps.swingDuration = 0.44;
      this.timingFeedback = { slot, text: '¡ESTIRADA!', kind: 'good' };
    } else if (isDesperate) {
      ps.shotType = `${prefix}_desperate`;
      ps.swingDuration = 0.42;
      this.timingFeedback = { slot, text: '¡FORZADA!', kind: 'good' };
    } else if (isLob) {
      ps.shotType = `${prefix}_lob`;
      ps.swingDuration = 0.44;
      this.timingFeedback = { slot, text: '¡GLOBO!', kind: 'good' };
    } else if (isLunge) {
      ps.shotType = `${prefix}_lunge`;
      ps.swingDuration = 0.40;
    } else if (timing === 'block') {
      ps.shotType = `${prefix}_block`;
      ps.swingDuration = 0.26;
    } else if (isDrop) {
      ps.shotType = `${prefix}_drop`;
      ps.swingDuration = 0.30;
      this.timingFeedback = { slot, text: '¡DEJADA!', kind: 'good' };
    } else if (isSmash) {
      ps.shotType = `${prefix}_smash`;
      ps.swingDuration = 0.42;
    } else if (mode === 'left') {
      ps.shotType = `${prefix}_side_l`;
      ps.swingDuration = 0.38;
    } else if (mode === 'right') {
      ps.shotType = `${prefix}_side_r`;
      ps.swingDuration = 0.38;
    } else if (mode === 'backspin') {
      ps.shotType = `${prefix}_chop`;
      ps.swingDuration = 0.36;
    } else {
      ps.shotType = `${prefix}_drive`;
      ps.swingDuration = 0.38;
    }
    ps.swingTimer = ps.swingDuration;

    if (!isMishit) {
      if (timing === 'perfect' && !isDesperate && !isDive) {
        this.perfectHits[slot] += 1;
        ps.focus = clamp(ps.focus + 20, 0, 100);
        this.timingFeedback = {
          slot,
          text: isFocus ? '¡FOCUS PERFECTO!' : '¡PERFECTO!',
          kind: isFocus ? 'focus' : 'perfect',
        };
      } else if (isFocus) {
        this.timingFeedback = { slot, text: '¡FOCUS SHOT!', kind: 'focus' };
      } else {
        ps.focus = clamp(ps.focus + 10, 0, 100);
      }
    }

    // Target landing spot on opponent's table (or error spray on mishit!)
    const maxCornerX = TABLE.width * (isFocus ? 0.495 : 0.485);
    let targetX = clamp(worldAimX * maxCornerX, -maxCornerX, maxCornerX);
    let depthRatio = 0.14 + clamp(aimY, 0, 1) * 0.34;

    if (isDrop) {
      depthRatio = 0.09 + clamp(aimY, 0, 1) * 0.09;
    } else if (mode === 'backspin') {
      depthRatio -= 0.05;
    } else if (isFocus) {
      depthRatio = Math.max(depthRatio, 0.44);
    }

    let targetZ = zDir * clamp(TABLE.length * depthRatio, 0.18, TABLE.length * 0.485);

    if (isMishit) {
      targetX += (Math.random() < 0.5 ? -1 : 1) * (0.28 + overload * 0.25);
      targetZ = zDir * (TABLE.length * 0.56 + overload * 0.25);
    } else if (isDesperate || isDive) {
      targetX *= 0.55;
      targetZ = zDir * TABLE.length * 0.28;
    }

    const timingSpeed = timing === 'perfect' ? 1.15 : timing === 'block' ? 0.86 : 1.0;
    const focusSpeed = isFocus ? 1.25 : 1.0;
    let baseFlight = 0.66 - charge * 0.22;
    if (mode === 'backspin') baseFlight += 0.12;
    if (isDrop) baseFlight = 0.62;
    if (isLob) baseFlight = 0.96;
    if (isDesperate || isDive) baseFlight = 0.78;
    const flightTime = clamp(baseFlight / (timingSpeed * focusSpeed), 0.28, 1.02);

    let sideSpin = clamp(worldAimX * (11 + charge * 13), -26, 26);
    if (mode === 'left') sideSpin = -zSign * (20 + charge * 11);
    if (mode === 'right') sideSpin = zSign * (20 + charge * 11);

    let topSpin = 14 + charge * 12;
    if (mode === 'backspin' || isDrop) topSpin = -16;
    if (isLob) topSpin = 8;
    const effectiveG = TABLE.gravity - Math.abs(topSpin) * (topSpin < 0 ? -0.055 : 0.052);

    const contactZ = ps.z + zDir * 0.24;
    b.z = contactZ;
    ps.hitX = b.x;
    ps.hitY = b.y;
    ps.hitZ = contactZ;
    ps.hitSeq = (ps.hitSeq || 0) + 1;

    b.vx = (targetX - b.x - 0.5 * sideSpin * 0.055 * flightTime * flightTime) / flightTime;
    b.vz = (targetZ - b.z) / flightTime;
    b.vy = (TABLE.ballRadius - b.y - 0.5 * effectiveG * flightTime * flightTime) / flightTime;
    if (isLob) b.vy = Math.max(b.vy, 3.6);
    else if (isDesperate || isDive) b.vy = Math.max(b.vy, 2.25);
    else if (b.vy < 1.32) b.vy = 1.32;

    b.wx = topSpin * zSign;
    b.wy = sideSpin;
    b.spinType =
      mode === 'left' || mode === 'right'
        ? mode
        : mode === 'backspin' || isDrop
          ? 'backspin'
          : 'topspin';
    b.isFocus = isFocus;

    this.lastHitter = slot;
    this.bouncesOnSide = [0, 0];
    this.hitCooldown = 0.18;
    this.rally += 1;
    if (this.rally > this.bestRally) this.bestRally = this.rally;
    this._recordBallSpeed();
    this.frameEvents.push(isFocus || isSmash ? 'smash' : 'paddle');
  }

  _awardPoint(winnerSlot, reason) {
    this.scores[winnerSlot] += 1;
    this.frameEvents.push('point');
    this.pState[winnerSlot].mood = 'celebrate';
    this.pState[winnerSlot].moodTimer = 1.3;
    this.pState[1 - winnerSlot].mood = 'frustrated';
    this.pState[1 - winnerSlot].moodTimer = 1.3;

    const s0 = this.scores[0];
    const s1 = this.scores[1];
    const maxS = Math.max(s0, s1);
    const diff = Math.abs(s0 - s1);

    if (maxS >= this.winScore && diff >= 2) {
      this.sets[winnerSlot] += 1;
      if (this.sets[winnerSlot] >= this.setsToWin) {
        this.status = 'finished';
        this.winner = winnerSlot;
        this.banner = `¡${this.names[winnerSlot]} gana el partido!`;
        this.broadcast({
          type: 'match_end',
          winner: winnerSlot,
          winnerName: this.names[winnerSlot],
          sets: this.sets,
          scores: this.scores,
          stats: {
            bestRally: this.bestRally,
            maxSpeedKmh: this.maxSpeedKmh,
            perfectHits: this.perfectHits,
            focusShots: this.focusShots,
          },
        });
        this.broadcastState();
        return;
      }

      this.scores = [0, 0];
      this.setStarter = 1 - this.setStarter;
      this.serverSlot = this.setStarter;
      this.status = 'set_pause';
      this.pauseTimer = 2.0;
      this.banner = `Set para ${this.names[winnerSlot]} (${this.sets[0]} - ${this.sets[1]})`;
      this.broadcastState();
      return;
    }

    const totalPoints = s0 + s1;
    if (s0 >= this.winScore - 1 && s1 >= this.winScore - 1) {
      this.serverSlot = 1 - this.serverSlot;
    } else if (totalPoints % 2 === 0) {
      this.serverSlot = 1 - this.serverSlot;
    }

    this.banner = `${this.names[winnerSlot]}: ${reason}`;
    this.status = 'point_pause';
    this.pauseTimer = 1.15;
    this.broadcastState();
  }

  _computeCallout() {
    const s0 = this.scores[0];
    const s1 = this.scores[1];
    if (s0 >= this.winScore - 1 && s1 >= this.winScore - 1 && s0 === s1) return 'DEUCE';
    if (s0 >= this.winScore - 1 && s0 > s1) {
      return this.sets[0] === this.setsToWin - 1 ? 'PUNTO DE PARTIDO' : 'PUNTO DE SET';
    }
    if (s1 >= this.winScore - 1 && s1 > s0) {
      return this.sets[1] === this.setsToWin - 1 ? 'PUNTO DE PARTIDO' : 'PUNTO DE SET';
    }
    return '';
  }

  broadcast(payload) {
    const raw = JSON.stringify(payload);
    for (const player of this.players) {
      if (player && player.readyState === 1) {
        player.send(raw);
      }
    }
  }

  broadcastState() {
    const r = (n) => Math.round(n * 1000) / 1000;
    this.broadcast({
      type: 'state',
      status: this.status,
      sets: this.sets,
      bestOf: this.bestOf,
      scores: this.scores,
      names: this.names,
      serverSlot: this.serverSlot,
      banner: this.banner,
      callout: this._computeCallout(),
      rally: this.rally,
      bestRally: this.bestRally,
      speedKmh: this.lastSpeedKmh,
      timingFeedback: this.timingFeedback,
      players: this.pState.map((p) => ({
        x: r(p.x),
        z: r(p.z),
        vx: r(p.vx),
        vz: r(p.vz),
        padX: r(p.padX),
        padY: r(p.padY),
        padZ: r(p.padZ),
        pitch: r(p.pitch),
        yaw: r(p.yaw),
        stance: p.stance,
        cocking: p.charging,
        cockMode: p.shotMode,
        cockAmount: r(p.charge),
        overload: r(p.overload || 0),
        aimX: r(p.aimX),
        aimY: r(p.aimY),
        focus: Math.round(p.focus),
        focusArmed: p.focusArmed,
        swing: r(p.swingTimer / (p.swingDuration || 0.38)),
        shotType: p.shotType || 'fh_drive',
        hitX: r(p.hitX || 0),
        hitY: r(p.hitY || 0.26),
        hitZ: r(p.hitZ || 0),
        hitSeq: p.hitSeq || 0,
        mood: p.mood || '',
      })),
      ball: {
        x: r(this.ball.x),
        y: r(this.ball.y),
        z: r(this.ball.z),
        vx: r(this.ball.vx),
        vy: r(this.ball.vy),
        vz: r(this.ball.vz),
        wx: r(this.ball.wx),
        wy: r(this.ball.wy),
        spinType: this.ball.spinType,
        isFocus: this.ball.isFocus,
      },
      events: this.frameEvents,
    });
  }
}

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.lastTick = process.hrtime.bigint();
    this.loop = setInterval(() => this._tick(), 1000 / 60);
    this.loop.unref();
  }

  _generateCode() {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-4);
  }

  createRoom(options = {}) {
    const code = this._generateCode();
    const room = new TableTennisRoom(code, options);
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code) {
    if (typeof code !== 'string') return null;
    return this.rooms.get(code.trim().toUpperCase()) || null;
  }

  cleanupRoom(code) {
    const room = this.rooms.get(code);
    if (room && room.isEmpty()) {
      this.rooms.delete(code);
    }
  }

  _tick() {
    const now = process.hrtime.bigint();
    const dt = Math.min(Number(now - this.lastTick) / 1e9, 0.05);
    this.lastTick = now;

    for (const room of this.rooms.values()) {
      room.update(dt);
    }
  }

  getStats() {
    let players = 0;
    for (const room of this.rooms.values()) {
      if (room.players[0]) players++;
      if (room.players[1]) players++;
    }
    return { rooms: this.rooms.size, players };
  }
}

module.exports = { RoomManager, TableTennisRoom, TABLE };
