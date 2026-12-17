// Playoffs Tournament Manager (4 or 8 players, P2P Host-coordinated)
// Supports any number of human friends (1..8) with optional Bot fill or BYEs.

const BOT_NAMES = [
  'CPU Kaito',
  'CPU Elena',
  'CPU Novak',
  'CPU Sora',
  'CPU Viktor',
  'CPU Mei',
  'CPU Lucas',
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class PlayoffsTournament {
  constructor(options = {}) {
    this.code = options.code || 'PLAY';
    this.size = Number(options.size) === 8 ? 8 : 4;
    this.bestOf = [1, 3, 5].includes(Number(options.bestOf)) ? Number(options.bestOf) : 1;
    this.fillBots = options.fillBots !== false;
    this.botDifficulty = ['easy', 'medium', 'hard'].includes(options.botDifficulty)
      ? options.botDifficulty
      : 'medium';

    this.phase = 'lobby'; // 'lobby' | 'active' | 'finished'
    this.participants = []; // [{ id, name, isBot, isHost }]
    this.rounds = []; // [[match, ...], [match, ...], ...]
    this.activeMatchId = null;
    this.champion = null;
  }

  addParticipant(id, name, isHost = false) {
    const existing = this.participants.find((p) => p.id === id);
    if (existing) {
      existing.name = name || existing.name;
      return existing;
    }
    if (this.participants.length >= this.size) return null;
    const entry = {
      id,
      name: (name || `Jugador ${this.participants.length + 1}`).trim().slice(0, 16),
      isBot: false,
      isHost: Boolean(isHost),
    };
    this.participants.push(entry);
    return entry;
  }

  removeParticipant(id) {
    this.participants = this.participants.filter((p) => p.id !== id);
  }

  startBracket() {
    const humans = this.participants.filter((p) => !p.isBot).slice(0, this.size);
    const entrants = [...humans];

    if (this.fillBots) {
      let botIdx = 0;
      while (entrants.length < this.size) {
        const botName = BOT_NAMES[botIdx % BOT_NAMES.length];
        entrants.push({
          id: `bot_${botIdx + 1}`,
          name: botName,
          isBot: true,
          isHost: false,
        });
        botIdx++;
      }
    } else {
      while (entrants.length < this.size) {
        entrants.push(null); // BYE
      }
    }

    // Shuffle entrants while trying to avoid human-vs-human in round 1 if bots exist
    const seeded = this._seedEntrants(entrants);

    this.rounds = [];
    const totalRounds = Math.log2(this.size); // 2 for 4p, 3 for 8p
    const roundNames =
      this.size === 8
        ? ['Cuartos de Final', 'Semifinales', 'Gran Final']
        : ['Semifinales', 'Gran Final'];

    for (let r = 0; r < totalRounds; r++) {
      const matchCount = this.size / Math.pow(2, r + 1);
      const roundMatches = [];
      for (let m = 0; m < matchCount; m++) {
        roundMatches.push({
          id: `R${r}M${m}`,
          roundIndex: r,
          matchIndex: m,
          roundName: roundNames[r] || `Ronda ${r + 1}`,
          p0: r === 0 ? seeded[m * 2] : null,
          p1: r === 0 ? seeded[m * 2 + 1] : null,
          sets: [0, 0],
          winner: null,
          status: 'pending', // 'pending' | 'playing' | 'done'
          autoSimulated: false,
        });
      }
      this.rounds.push(roundMatches);
    }

    this.phase = 'active';
    this.activeMatchId = null;
    this.champion = null;

    // Resolve any initial BYEs
    this._resolveByesAndBotMatches();
    return this.getSnapshot();
  }

  _seedEntrants(entrants) {
    const humans = shuffle(entrants.filter((e) => e && !e.isBot));
    const others = shuffle(entrants.filter((e) => !e || e.isBot));
    // Interleave humans across opposite halves of the bracket so friends meet in later rounds when possible
    const slots = new Array(this.size).fill(null);
    const order =
      this.size === 8 ? [0, 4, 2, 6, 1, 5, 3, 7] : [0, 2, 1, 3];
    let idx = 0;
    for (const h of humans) {
      slots[order[idx++]] = h;
    }
    for (const o of others) {
      slots[order[idx++]] = o;
    }
    return slots;
  }

  _advanceWinner(match, winnerObj, sets = [0, 0], autoSimulated = false) {
    match.winner = winnerObj;
    match.sets = [...sets];
    match.status = 'done';
    match.autoSimulated = autoSimulated;

    const nextRound = this.rounds[match.roundIndex + 1];
    if (!nextRound) {
      this.champion = winnerObj;
      this.phase = 'finished';
      this.activeMatchId = null;
      return;
    }
    const nextMatch = nextRound[Math.floor(match.matchIndex / 2)];
    if (match.matchIndex % 2 === 0) {
      nextMatch.p0 = winnerObj;
    } else {
      nextMatch.p1 = winnerObj;
    }
  }

  _resolveByesAndBotMatches() {
    let progressed = true;
    const setsToWin = Math.ceil(this.bestOf / 2);

    while (progressed) {
      progressed = false;
      for (const round of this.rounds) {
        for (const match of round) {
          if (match.status !== 'pending') continue;
          const prevRound = this.rounds[match.roundIndex - 1];
          if (prevRound) {
            const feeder0 = prevRound[match.matchIndex * 2];
            const feeder1 = prevRound[match.matchIndex * 2 + 1];
            if (feeder0.status !== 'done' || feeder1.status !== 'done') continue;
          }

          // Case 1: One or both slots are BYE (null)
          if (!match.p0 && !match.p1) {
            this._advanceWinner(match, null, [0, 0], true);
            progressed = true;
            continue;
          }
          if (match.p0 && !match.p1) {
            this._advanceWinner(match, match.p0, [setsToWin, 0], true);
            progressed = true;
            continue;
          }
          if (!match.p0 && match.p1) {
            this._advanceWinner(match, match.p1, [0, setsToWin], true);
            progressed = true;
            continue;
          }

          // Case 2: Bot vs Bot -> simulate instantly so humans don't wait
          if (match.p0.isBot && match.p1.isBot) {
            const wIdx = Math.random() < 0.5 ? 0 : 1;
            const loserSets = Math.floor(Math.random() * setsToWin);
            const sets = wIdx === 0 ? [setsToWin, loserSets] : [loserSets, setsToWin];
            this._advanceWinner(match, wIdx === 0 ? match.p0 : match.p1, sets, true);
            progressed = true;
          }
        }
      }
    }
  }

  getNextPlayableMatch() {
    if (this.phase !== 'active') return null;
    this._resolveByesAndBotMatches();
    if (this.phase !== 'active') return null;

    for (const round of this.rounds) {
      for (const match of round) {
        if (match.status === 'pending' && match.p0 && match.p1) {
          return match;
        }
      }
    }
    return null;
  }

  markMatchPlaying(matchId) {
    const match = this.findMatch(matchId);
    if (!match) return null;
    match.status = 'playing';
    this.activeMatchId = match.id;
    return match;
  }

  recordMatchResult(matchId, winnerSlot, sets) {
    const match = this.findMatch(matchId);
    if (!match || match.status === 'done') return null;
    const winnerObj = winnerSlot === 0 ? match.p0 : match.p1;
    this._advanceWinner(match, winnerObj, sets, false);
    this.activeMatchId = null;
    this._resolveByesAndBotMatches();
    return this.getSnapshot();
  }

  handlePlayerDisconnect(peerId) {
    // If in lobby, just remove them
    if (this.phase === 'lobby') {
      this.removeParticipant(peerId);
      return;
    }
    // If in active tournament, replace disconnected player with a Bot so tournament never stalls!
    const p = this.participants.find((x) => x.id === peerId);
    if (p) {
      p.isBot = true;
      p.name = `${p.name} (BOT)`;
    }
    for (const round of this.rounds) {
      for (const match of round) {
        if (match.p0 && match.p0.id === peerId) {
          match.p0.isBot = true;
          match.p0.name = `${match.p0.name.replace(' (BOT)', '')} (BOT)`;
        }
        if (match.p1 && match.p1.id === peerId) {
          match.p1.isBot = true;
          match.p1.name = `${match.p1.name.replace(' (BOT)', '')} (BOT)`;
        }
      }
    }
  }

  findMatch(matchId) {
    for (const round of this.rounds) {
      for (const m of round) {
        if (m.id === matchId) return m;
      }
    }
    return null;
  }

  getSnapshot() {
    return {
      code: this.code,
      size: this.size,
      bestOf: this.bestOf,
      fillBots: this.fillBots,
      botDifficulty: this.botDifficulty,
      phase: this.phase,
      participants: this.participants.map((p) => ({ ...p })),
      rounds: this.rounds.map((r) =>
        r.map((m) => ({
          id: m.id,
          roundIndex: m.roundIndex,
          matchIndex: m.matchIndex,
          roundName: m.roundName,
          p0: m.p0 ? { ...m.p0 } : null,
          p1: m.p1 ? { ...m.p1 } : null,
          sets: [...m.sets],
          winner: m.winner ? { ...m.winner } : null,
          status: m.status,
          autoSimulated: m.autoSimulated,
        }))
      ),
      activeMatchId: this.activeMatchId,
      champion: this.champion ? { ...this.champion } : null,
    };
  }
}
