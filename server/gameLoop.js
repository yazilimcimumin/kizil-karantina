import { GAME_CONFIG, ENEMY_TYPES, PLAYER_COLORS } from '../shared/constants.js';
import { ENEMY_SPAWNS, PLAYER_SPAWNS, resolveCircleCollisions } from './mapData.js';

export class GameLoop {
  constructor(io) {
    this.io = io;
    this.players = new Map();
    this.enemies = new Map();
    this.nextEnemyId = 1;
    this.nextFlareId = 1;

    this.wave = 1;
    this.waveState = 'waiting'; // waiting | active | break | gameover
    this.enemiesToSpawn = 0;
    this.spawnTimer = 0;
    this.breakTimer = 0;
    this.gameOverTimer = 0;
    this.lastTick = Date.now();
    this.interval = null;
  }

  start() {
    if (this.interval) return;
    this.lastTick = Date.now();
    this.interval = setInterval(() => this.tick(), 1000 / GAME_CONFIG.TICK_RATE);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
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
      ready: true
    };
    this.players.set(socket.id, player);

    if (this.waveState === 'waiting' && this.players.size >= 1) {
      this.beginWave(1);
    }

    return player;
  }

  removePlayer(id) {
    this.players.delete(id);
    if (this.players.size === 0) {
      this.resetMatch(true);
    }
  }

  resetMatch(toWaiting = false) {
    this.enemies.clear();
    this.wave = 1;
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
    }
  }

  beginWave(waveNum) {
    this.wave = waveNum;
    this.waveState = 'active';
    this.enemiesToSpawn = 5 + waveNum * 3;
    this.spawnTimer = 1.0;

    // Heal surviving players slightly on new wave
    for (const p of this.players.values()) {
      if (p.alive) {
        p.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, p.hp + 25);
      } else {
        const sp = PLAYER_SPAWNS[0];
        p.x = sp.x;
        p.z = sp.z;
        p.hp = Math.round(GAME_CONFIG.PLAYER_MAX_HP * 0.7);
        p.alive = true;
        p.respawnTimer = 0;
      }
    }

    this.io.emit('waveStart', {
      wave: this.wave,
      total: this.enemiesToSpawn
    });
  }

  spawnEnemy() {
    // Pick a dark corridor spawn point reasonably far from players
    let bestSpawn = ENEMY_SPAWNS[Math.floor(Math.random() * ENEMY_SPAWNS.length)];
    for (let tries = 0; tries < 5; tries++) {
      const cand = ENEMY_SPAWNS[Math.floor(Math.random() * ENEMY_SPAWNS.length)];
      let minD = Infinity;
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        minD = Math.min(minD, Math.hypot(cand.x - p.x, cand.z - p.z));
      }
      if (minD > 11) {
        bestSpawn = cand;
        break;
      }
    }

    let type = 'runner';
    const r = Math.random();
    if (this.wave >= 3 && r > 0.82) type = 'brute';
    else if (this.wave >= 2 && r > 0.56) type = 'stalker';

    const cfg = ENEMY_TYPES[type];
    const hpScale = 1 + (this.wave - 1) * 0.14;
    const speedScale = 1 + Math.min(0.45, (this.wave - 1) * 0.05);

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
    this.io.emit('enemySpawn', {
      id: enemy.id,
      type: enemy.type,
      x: enemy.x,
      z: enemy.z
    });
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

    const dmg = Math.max(1, Math.min(200, Number(data.damage) || 30));
    enemy.hp -= dmg;

    // Apply physical knockback impulse away from bullet direction
    const dx = Number(data.dirX) || 0;
    const dz = Number(data.dirZ) || 0;
    const knockPower = enemy.type === 'brute' ? 1.8 : 4.2;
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
    const flare = {
      id: `f_${this.nextFlareId++}`,
      ownerId: id,
      pos: { x: data.x, y: data.y, z: data.z },
      vel: { x: data.vx, y: data.vy, z: data.vz },
      life: GAME_CONFIG.FLARE_DURATION
    };
    this.io.emit('flareSpawned', flare);
  }

  handlePlayerRespawnRequest(id) {
    if (this.waveState === 'gameover') {
      this.resetMatch(false);
      this.io.emit('matchReset', { wave: this.wave });
    }
  }

  tick() {
    const now = Date.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;

    if (this.players.size === 0) return;

    // Check alive players
    const alivePlayers = [];
    for (const p of this.players.values()) {
      if (p.alive) {
        alivePlayers.push(p);
      } else if (this.waveState !== 'gameover') {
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

    // Check squad wipe
    if (alivePlayers.length === 0 && this.waveState !== 'gameover' && this.waveState !== 'waiting') {
      this.waveState = 'gameover';
      this.gameOverTimer = 6;
      this.io.emit('gameOver', { wave: this.wave });
    }

    if (this.waveState === 'gameover') {
      this.gameOverTimer -= dt;
      if (this.gameOverTimer <= 0) {
        this.resetMatch(false);
        this.io.emit('matchReset', { wave: this.wave });
      }
      this.broadcastSnapshot();
      return;
    }

    // Wave spawning logic
    if (this.waveState === 'active') {
      if (this.enemiesToSpawn > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.size < 18) {
          this.spawnEnemy();
          this.enemiesToSpawn--;
          this.spawnTimer = Math.max(0.55, 1.85 - this.wave * 0.14);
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

    // Update enemy AI
    const enemyArr = Array.from(this.enemies.values());
    for (let i = 0; i < enemyArr.length; i++) {
      const e = enemyArr[i];
      if (alivePlayers.length === 0) continue;

      // Nearest living player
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

      // Chase movement
      if (dist > e.attackRange * 0.72) {
        e.x += (dx / dist) * e.speed * dt;
        e.z += (dz / dist) * e.speed * dt;
      }

      // Soft separation between enemies so horde looks natural
      for (let j = i + 1; j < enemyArr.length; j++) {
        const o = enemyArr[j];
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + o.radius + 0.1;
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 0.5;
          const nx = sx / sd;
          const nz = sz / sd;
          e.x += nx * push;
          e.z += nz * push;
          o.x -= nx * push;
          o.z -= nz * push;
        }
      }

      // Apply decaying knockback
      if (Math.abs(e.knockX) > 0.05 || Math.abs(e.knockZ) > 0.05) {
        e.x += e.knockX * dt;
        e.z += e.knockZ * dt;
        e.knockX *= Math.max(0, 1 - dt * 9);
        e.knockZ *= Math.max(0, 1 - dt * 9);
      }

      // Resolve bunker wall collisions
      const resolved = resolveCircleCollisions(e.x, e.z, e.radius);
      e.x = resolved.x;
      e.z = resolved.z;

      // Melee attack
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
        flashlight: p.flashlight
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
      wave: this.wave,
      waveState: this.waveState,
      remaining: this.enemiesToSpawn + this.enemies.size,
      players,
      enemies
    });
  }
}
