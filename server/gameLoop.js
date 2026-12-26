import { GAME_CONFIG, ENEMY_TYPES, PLAYER_COLORS, STORY_STAGES } from '../shared/constants.js';
import { ENEMY_SPAWNS, PLAYER_SPAWNS, PICKUP_SPAWNS, resolveCircleCollisions } from './mapData.js';
import {
  SURFACE_BOXES,
  SURFACE_PLAYER_SPAWNS,
  SURFACE_ENEMY_SPAWNS,
  SURFACE_PICKUP_SPAWNS,
  resolveBoxListCollisions
} from './surfaceMapData.js';

export class GameLoop {
  constructor(io) {
    this.io = io;
    this.players = new Map();
    this.enemies = new Map();
    this.activePickups = new Set(PICKUP_SPAWNS.map((p) => p.id));
    this.nextEnemyId = 1;
    this.nextFlareId = 1;

    this.wave = 1;
    this.waveState = 'waiting'; // waiting | active | break | gameover | victory
    this.hostId = null;
    this.enemiesToSpawn = 0;
    this.spawnTimer = 0;
    this.breakTimer = 0;
    this.gameOverTimer = 0;

    // Co-op Story Progression (bunker -> surface village!)
    this.zone = 'bunker'; // 'bunker' | 'surface'
    this.storyStage = 0; // 0..8
    this.hasSerum = false;
    this.hasBattery = false;
    this.hasFuel = false;
    this.evacTimer = 0;

    this.lastTick = Date.now();
    this.interval = null;
  }

  getActiveStoryNodeId() {
    if (this.storyStage === 0) return 'gen_switch';
    if (this.storyStage === 1) return 'lab_terminal';
    if (this.storyStage === 2) return this.hasSerum ? 'center_console' : 'serum_capsule';
    if (this.storyStage === 4) return 'evac_elevator';
    if (this.storyStage === 5) return !this.hasBattery ? 'clinic_supply' : 'market_supply';
    if (this.storyStage === 6) return 'radio_tower';
    if (this.storyStage === 8) return 'helipad';
    return null;
  }

  emitVoiceAnnounceForStage(stageId) {
    const st = STORY_STAGES[stageId];
    if (!st) return;
    this.io.emit('voiceAnnounce', {
      speaker: st.radioSpeaker,
      text: st.radioText,
      stage: stageId
    });
  }

  start() {
    if (this.interval) return;
    this.lastTick = Date.now();
    this.interval = setInterval(() => this.tick(), 1000 / GAME_CONFIG.TICK_RATE);
  }

  addPlayer(socket, name) {
    const idx = this.players.size % PLAYER_SPAWNS.length;
    const spawn = PLAYER_SPAWNS[idx];
    const color = PLAYER_COLORS[this.players.size % PLAYER_COLORS.length];

    const player = {
      id: socket.id,
      name: (name || `OP-${Math.floor(100 + Math.random() * 899)}`).trim().slice(0, 14),
      color,
      x: spawn.x,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      hp: GAME_CONFIG.PLAYER_MAX_HP,
      alive: true,
      respawnTimer: 0,
      kills: 0,
      score: 0,
      flashlight: true,
      speaking: false
    };
    this.players.set(socket.id, player);

    if (!this.hostId || !this.players.has(this.hostId)) {
      this.hostId = socket.id;
    }

    // Do NOT auto-start Wave 1 — wait in lobby until host starts the operation!
    this.broadcastSnapshot();
    return player;
  }

  removePlayer(id) {
    this.players.delete(id);
    if (this.hostId === id) {
      const next = this.players.keys().next();
      this.hostId = next.done ? null : next.value;
    }
    if (this.players.size === 0) {
      this.hostId = null;
      this.resetMatch(true);
    } else {
      this.broadcastSnapshot();
    }
  }

  startMatch(requesterId) {
    if (this.waveState !== 'waiting') return false;
    if (this.hostId && requesterId !== this.hostId) return false;
    this.resetMatch(false);
    this.io.emit('matchStarted', { wave: this.wave, hostId: this.hostId });
    this.emitVoiceAnnounceForStage(0);
    this.broadcastSnapshot();
    return true;
  }

  resetMatch(toWaiting = false) {
    this.enemies.clear();
    this.activePickups = new Set(PICKUP_SPAWNS.map((p) => p.id));
    this.zone = 'bunker';
    this.wave = 1;
    this.storyStage = 0;
    this.hasSerum = false;
    this.hasBattery = false;
    this.hasFuel = false;
    this.evacTimer = 0;
    this.enemiesToSpawn = 0;
    this.spawnTimer = 0;
    this.breakTimer = 0;
    this.gameOverTimer = 0;
    this.waveState = toWaiting ? 'waiting' : 'active';

    let idx = 0;
    for (const p of this.players.values()) {
      const sp = PLAYER_SPAWNS[idx % PLAYER_SPAWNS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.hp = GAME_CONFIG.PLAYER_MAX_HP;
      p.alive = true;
      p.respawnTimer = 0;
      p.kills = 0;
      p.score = 0;
      idx++;
    }

    if (!toWaiting) {
      this.beginWave(1);
      this.emitStoryUpdate();
    }
  }

  emitStoryUpdate() {
    this.io.emit('storyUpdate', {
      zone: this.zone,
      stage: this.storyStage,
      hasSerum: this.hasSerum,
      hasBattery: this.hasBattery,
      hasFuel: this.hasFuel,
      activeNodeId: this.getActiveStoryNodeId(),
      evacTimer: Math.ceil(this.evacTimer)
    });
  }

  transitionToSurface() {
    this.zone = 'surface';
    this.storyStage = 5;
    this.enemies.clear();
    this.activePickups = new Set(SURFACE_PICKUP_SPAWNS.map((p) => p.id));
    this.enemiesToSpawn = 8;
    this.spawnTimer = 4.0;
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SURFACE_PLAYER_SPAWNS[idx % SURFACE_PLAYER_SPAWNS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, p.hp + 35);
      p.alive = true;
      idx++;
    }
    this.io.emit('zoneChanged', {
      zone: 'surface',
      players: Array.from(this.players.values()).map((pl) => ({ id: pl.id, x: pl.x, z: pl.z, yaw: pl.yaw, hp: pl.hp }))
    });
    this.emitStoryUpdate();
    this.emitVoiceAnnounceForStage(5);
  }

  handleStoryInteract(playerId, nodeId) {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;

    if (this.storyStage === 0 && nodeId === 'gen_switch') {
      this.storyStage = 1;
      this.emitStoryUpdate();
      this.emitVoiceAnnounceForStage(1);
    } else if (this.storyStage === 1 && nodeId === 'lab_terminal') {
      this.storyStage = 2;
      this.hasSerum = false;
      this.emitStoryUpdate();
      this.emitVoiceAnnounceForStage(2);
    } else if (this.storyStage === 2 && nodeId === 'serum_capsule' && !this.hasSerum) {
      this.hasSerum = true;
      this.emitStoryUpdate();
    } else if (this.storyStage === 2 && nodeId === 'center_console' && this.hasSerum) {
      this.storyStage = 3;
      this.evacTimer = 28;
      this.enemiesToSpawn += 8;
      this.emitStoryUpdate();
      this.emitVoiceAnnounceForStage(3);
    } else if (this.storyStage === 4 && nodeId === 'evac_elevator') {
      this.transitionToSurface();
    } else if (this.storyStage === 5 && nodeId === 'clinic_supply' && !this.hasBattery) {
      this.hasBattery = true;
      if (this.hasBattery && this.hasFuel) {
        this.storyStage = 6;
        this.emitVoiceAnnounceForStage(6);
      }
      this.emitStoryUpdate();
    } else if (this.storyStage === 5 && nodeId === 'market_supply' && !this.hasFuel) {
      this.hasFuel = true;
      if (this.hasBattery && this.hasFuel) {
        this.storyStage = 6;
        this.emitVoiceAnnounceForStage(6);
      }
      this.emitStoryUpdate();
    } else if (this.storyStage === 6 && nodeId === 'radio_tower') {
      this.storyStage = 7;
      this.evacTimer = 32;
      this.enemiesToSpawn += 10;
      this.emitStoryUpdate();
      this.emitVoiceAnnounceForStage(7);
    } else if (this.storyStage === 8 && nodeId === 'helipad') {
      this.waveState = 'victory';
      this.io.emit('victory', {
        wave: this.wave,
        players: Array.from(this.players.values()).map((pl) => ({
          name: pl.name,
          kills: pl.kills,
          score: pl.score,
          color: pl.color
        }))
      });
    }
  }

  handlePickupCollect(playerId, pickupId) {
    if (!this.activePickups.has(pickupId)) return;
    this.activePickups.delete(pickupId);
    this.io.emit('pickupTaken', { pickupId, by: playerId });
  }

  handlePlayerHeal(playerId, amount) {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    p.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, p.hp + Math.max(0, Math.min(80, Number(amount) || 50)));
  }

  handleReviveTeammate(reviverId, targetId) {
    const target = this.players.get(targetId);
    const reviver = this.players.get(reviverId);
    if (!target || !reviver || !reviver.alive || target.alive) return;
    target.alive = true;
    target.hp = 60;
    target.respawnTimer = 0;
    this.io.to(target.id).emit('playerRespawned', { x: target.x, z: target.z, hp: target.hp });
  }

  beginWave(waveNum) {
    this.wave = waveNum;
    this.waveState = 'active';
    this.enemiesToSpawn = 4 + waveNum * 2;
    this.spawnTimer = 2.6; // brief grace period so players don't get rushed immediately

    // Refill some pickups every new wave
    if (waveNum >= 2) {
      PICKUP_SPAWNS.slice(0, 6).forEach((pk) => this.activePickups.add(pk.id));
    }

    for (const p of this.players.values()) {
      if (p.alive) {
        p.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, p.hp + 20);
      } else {
        const sp = PLAYER_SPAWNS[0];
        p.x = sp.x;
        p.z = sp.z;
        p.hp = 70;
        p.alive = true;
        p.respawnTimer = 0;
        this.io.to(p.id).emit('playerRespawned', { x: p.x, z: p.z, hp: p.hp });
      }
    }

    this.io.emit('waveStart', { wave: this.wave, total: this.enemiesToSpawn });
  }

  spawnEnemy() {
    const pool = this.zone === 'surface' ? SURFACE_ENEMY_SPAWNS : ENEMY_SPAWNS;
    let bestSpawn = pool[Math.floor(Math.random() * pool.length)];
    for (let tries = 0; tries < 5; tries++) {
      const cand = pool[Math.floor(Math.random() * pool.length)];
      let minD = Infinity;
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        minD = Math.min(minD, Math.hypot(cand.x - p.x, cand.z - p.z));
      }
      if (minD > 12) {
        bestSpawn = cand;
        break;
      }
    }

    let type = 'runner';
    const r = Math.random();
    if (this.wave >= 3 && r > 0.82) type = 'brute';
    else if (this.wave >= 2 && r > 0.54) type = 'stalker';

    const cfg = ENEMY_TYPES[type];
    const hpScale = 1 + (this.wave - 1) * 0.1;
    const speedScale = 1 + Math.min(0.28, (this.wave - 1) * 0.035);

    const enemy = {
      id: `e_${this.nextEnemyId++}`,
      type,
      x: bestSpawn.x + (Math.random() - 0.5) * 1.4,
      z: bestSpawn.z + (Math.random() - 0.5) * 1.4,
      yaw: 0,
      hp: Math.round(cfg.hp * hpScale),
      maxHp: Math.round(cfg.hp * hpScale),
      speed: cfg.speed * speedScale,
      damage: cfg.damage,
      radius: cfg.radius,
      attackRange: cfg.attackRange,
      attackCooldown: 0,
      knockX: 0,
      knockZ: 0
    };

    this.enemies.set(enemy.id, enemy);
    this.io.emit('enemySpawn', { id: enemy.id, type: enemy.type, x: enemy.x, z: enemy.z });
  }

  handlePlayerState(id, data) {
    const p = this.players.get(id);
    if (!p) return;
    if (typeof data.x === 'number') p.x = data.x;
    if (typeof data.z === 'number') p.z = data.z;
    if (typeof data.yaw === 'number') p.yaw = data.yaw;
    if (typeof data.pitch === 'number') p.pitch = data.pitch;
    if (typeof data.flashlight === 'boolean') p.flashlight = data.flashlight;
  }

  handlePlayerShoot(id, data) {
    const p = this.players.get(id);
    if (!p || !p.alive) return;
    this.io.emit('playerFired', {
      id,
      weapon: data.weapon || 'rifle',
      ox: data.ox,
      oy: data.oy,
      oz: data.oz,
      ex: data.ex,
      ey: data.ey,
      ez: data.ez
    });
  }

  handleEnemyHit(attackerId, data) {
    const enemy = this.enemies.get(data.enemyId);
    const attacker = this.players.get(attackerId);
    if (!enemy || !attacker) return;

    const dmg = Math.max(1, Math.min(240, Number(data.damage) || 30));
    enemy.hp -= dmg;

    const dx = Number(data.dirX) || 0;
    const dz = Number(data.dirZ) || 0;
    const knockPower = enemy.type === 'brute' ? 1.8 : 4.5;
    enemy.knockX += dx * knockPower;
    enemy.knockZ += dz * knockPower;

    if (enemy.hp <= 0) {
      this.enemies.delete(enemy.id);
      const pts = (ENEMY_TYPES[enemy.type]?.score || 100) + (data.headshot ? 50 : 0);
      attacker.kills += 1;
      attacker.score += pts;

      this.io.emit('enemyKilled', {
        enemyId: enemy.id,
        killerId: attackerId,
        killerName: attacker.name,
        x: enemy.x,
        z: enemy.z,
        headshot: !!data.headshot,
        type: enemy.type
      });
    }
  }

  handleFlareThrow(id, data) {
    const p = this.players.get(id);
    if (!p || !p.alive) return;
    this.io.emit('flareSpawned', {
      id: `f_${this.nextFlareId++}`,
      ownerId: id,
      pos: { x: data.x, y: data.y, z: data.z },
      vel: { x: data.vx, y: data.vy, z: data.vz },
      life: GAME_CONFIG.FLARE_DURATION
    });
  }

  handlePlayerRespawnRequest() {
    if (this.waveState === 'gameover' || this.waveState === 'victory') {
      this.resetMatch(false);
      this.io.emit('matchReset', { wave: this.wave });
    }
  }

  tick() {
    const now = Date.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;

    if (this.players.size === 0) return;

    const alivePlayers = [];
    for (const p of this.players.values()) {
      if (p.alive) {
        alivePlayers.push(p);
      } else if (this.waveState !== 'gameover' && this.waveState !== 'victory') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0 && alivePlayers.length > 0) {
          const sp = PLAYER_SPAWNS[Math.floor(Math.random() * PLAYER_SPAWNS.length)];
          p.x = sp.x;
          p.z = sp.z;
          p.hp = 85;
          p.alive = true;
          this.io.to(p.id).emit('playerRespawned', { x: p.x, z: p.z, hp: p.hp });
        }
      }
    }

    if (alivePlayers.length === 0 && this.waveState !== 'gameover' && this.waveState !== 'waiting' && this.waveState !== 'victory') {
      this.waveState = 'gameover';
      this.gameOverTimer = 10;
      this.io.emit('gameOver', { wave: this.wave });
    }

    if (this.waveState === 'gameover' || this.waveState === 'victory') {
      this.broadcastSnapshot();
      return;
    }

    if (this.waveState === 'waiting') {
      this.broadcastSnapshot();
      return;
    }

    // Evacuation / defense countdowns (Stage 3 Bunker, Stage 7 Surface Radio Tower)
    if (this.storyStage === 3 || this.storyStage === 7) {
      this.evacTimer -= dt;
      if (this.evacTimer <= 0) {
        this.evacTimer = 0;
        this.storyStage = this.storyStage === 3 ? 4 : 8;
        this.emitStoryUpdate();
        this.emitVoiceAnnounceForStage(this.storyStage);
      }
    }

    // Wave spawning
    if (this.waveState === 'active') {
      if (this.enemiesToSpawn > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.size < 18) {
          this.spawnEnemy();
          this.enemiesToSpawn--;
          this.spawnTimer = this.storyStage === 3 ? 0.65 : Math.max(0.55, 1.85 - this.wave * 0.14);
        }
      } else if (this.enemies.size === 0) {
        this.waveState = 'break';
        this.breakTimer = GAME_CONFIG.WAVE_BREAK_TIME;
        this.io.emit('waveCleared', { wave: this.wave, nextIn: this.breakTimer });
      }
    } else if (this.waveState === 'break') {
      this.breakTimer -= dt;
      if (this.breakTimer <= 0) {
        this.beginWave(this.wave + 1);
      }
    }

    // Enemy AI
    const enemyArr = Array.from(this.enemies.values());
    for (let i = 0; i < enemyArr.length; i++) {
      const e = enemyArr[i];
      if (alivePlayers.length === 0) continue;

      let target = alivePlayers[0];
      let bestDist = Infinity;
      for (const p of alivePlayers) {
        const d = Math.hypot(p.x - e.x, p.z - e.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }

      const dx = target.x - e.x;
      const dz = target.z - e.z;
      const dist = Math.max(0.001, Math.hypot(dx, dz));
      e.yaw = Math.atan2(dx, dz);

      if (dist > e.attackRange * 0.72) {
        e.x += (dx / dist) * e.speed * dt;
        e.z += (dz / dist) * e.speed * dt;
      }

      for (let j = i + 1; j < enemyArr.length; j++) {
        const o = enemyArr[j];
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + o.radius + 0.1;
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 0.5;
          e.x += (sx / sd) * push;
          e.z += (sz / sd) * push;
          o.x -= (sx / sd) * push;
          o.z -= (sz / sd) * push;
        }
      }

      if (Math.abs(e.knockX) > 0.05 || Math.abs(e.knockZ) > 0.05) {
        e.x += e.knockX * dt;
        e.z += e.knockZ * dt;
        e.knockX *= Math.max(0, 1 - dt * 9);
        e.knockZ *= Math.max(0, 1 - dt * 9);
      }

      const resolved = this.zone === 'surface'
        ? resolveBoxListCollisions(SURFACE_BOXES, e.x, e.z, e.radius)
        : resolveCircleCollisions(e.x, e.z, e.radius);
      e.x = resolved.x;
      e.z = resolved.z;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (dist <= e.attackRange && e.attackCooldown <= 0) {
        e.attackCooldown = ENEMY_TYPES[e.type]?.attackCooldown || 0.95;
        target.hp = Math.max(0, target.hp - e.damage);
        this.io.to(target.id).emit('playerDamaged', {
          hp: target.hp,
          damage: e.damage,
          fromX: e.x,
          fromZ: e.z
        });
        if (target.hp <= 0) {
          target.alive = false;
          target.respawnTimer = GAME_CONFIG.RESPAWN_DELAY;
          this.io.emit('playerDowned', { id: target.id, name: target.name });
        }
      }
    }

    this.broadcastSnapshot();
  }

  broadcastSnapshot() {
    const players = [];
    for (const p of this.players.values()) {
      players.push({
        id: p.id,
        name: p.name,
        color: p.color,
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        yaw: +p.yaw.toFixed(3),
        pitch: +p.pitch.toFixed(3),
        hp: p.hp,
        alive: p.alive,
        kills: p.kills,
        score: p.score,
        flashlight: p.flashlight,
        speaking: p.speaking
      });
    }

    const enemies = [];
    for (const e of this.enemies.values()) {
      enemies.push({
        id: e.id,
        type: e.type,
        x: +e.x.toFixed(2),
        z: +e.z.toFixed(2),
        yaw: +e.yaw.toFixed(3),
        hp: e.hp
      });
    }

    this.io.emit('state', {
      zone: this.zone,
      wave: this.wave,
      waveState: this.waveState,
      hostId: this.hostId,
      remaining: this.enemiesToSpawn + this.enemies.size,
      storyStage: this.storyStage,
      hasSerum: this.hasSerum,
      hasBattery: this.hasBattery,
      hasFuel: this.hasFuel,
      activeNodeId: this.getActiveStoryNodeId(),
      evacTimer: Math.ceil(this.evacTimer),
      pickups: Array.from(this.activePickups),
      players,
      enemies
    });
  }
}
