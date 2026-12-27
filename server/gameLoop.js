import { GAME_CONFIG, ENEMY_TYPES, PLAYER_COLORS, STORY_STAGES } from '../shared/constants.js';
import { ENEMY_SPAWNS, PLAYER_SPAWNS, PICKUP_SPAWNS, resolveCircleCollisions } from './mapData.js';
import {
  SURFACE_BOXES,
  SURFACE_PLAYER_SPAWNS,
  SURFACE_ENEMY_SPAWNS,
  SURFACE_PICKUP_SPAWNS,
  SURFACE_DOORS_INIT,
  SURFACE_VEHICLES_INIT,
  SURFACE_HOUSES,
  getHouseAt,
  resolveBoxListCollisions
} from './surfaceMapData.js';
import { getTerrainHeight } from '../src/world/terrain.js';
import { getCabinCollisionBoxes, CABIN_DOORS_INIT } from '../src/world/mapGen.js';

const ALL_SURFACE_BOXES = [...SURFACE_BOXES, ...getCabinCollisionBoxes()];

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

    // Co-op Story Progression (bunker -> surface city!)
    this.zone = 'bunker'; // 'bunker' | 'surface'
    this.storyStage = 0; // 0..8
    this.hasSerum = false;
    this.hasBattery = false;
    this.hasFuel = false;
    this.evacTimer = 0;
    this.dayTime = 0.28; // 0.28 = crisp Morning when emerging!
    this.dayCount = 1;
    this.endlessMode = false;
    this.doors = [...SURFACE_DOORS_INIT, ...CABIN_DOORS_INIT].map((d) => ({ ...d, barricaded: false }));
    this.vehicles = SURFACE_VEHICLES_INIT.map((v) => ({ ...v, driverId: null }));
    this.defenses = [];
    this.nextDefenseId = 1;
    this.worldStructures = [];
    this.nextStructureId = 1;
    this.baseCore = null; // { x, y, z, id }
    this.helicopter = { phase: 'idle', x: 0, y: 42, z: -135, yaw: 0 };
    this.heliBoardedIds = new Set();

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
    this.dayTime = 0.28; // Morning when players emerge!
    this.dayCount = 1;
    this.endlessMode = false;
    this.doors = [...SURFACE_DOORS_INIT, ...CABIN_DOORS_INIT].map((d) => ({ ...d, barricaded: false }));
    this.vehicles = SURFACE_VEHICLES_INIT.map((v) => ({ ...v, driverId: null }));
    this.defenses = [];
    this.worldStructures = [];
    this.baseCore = null;
    this.helicopter = { phase: 'idle', x: 0, y: 42, z: -135, yaw: 0 };
    this.heliBoardedIds = new Set();
    this.enemies.clear();
    this.activePickups = new Set(SURFACE_PICKUP_SPAWNS.map((p) => p.id));
    this.enemiesToSpawn = 5; // Calm morning at first
    this.spawnTimer = 5.0;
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
      this.helicopter = { phase: 'approaching', x: 0, y: 38, z: -128, yaw: 0 };
      this.emitStoryUpdate();
      this.emitVoiceAnnounceForStage(7);
    } else if (this.storyStage === 8 && nodeId === 'helipad') {
      this.heliBoardedIds.add(playerId);
      const aliveCount = Array.from(this.players.values()).filter((pl) => pl.alive).length;
      if (this.heliBoardedIds.size >= Math.max(1, aliveCount)) {
        this.waveState = 'victory';
        this.io.emit('victory', {
          wave: this.wave,
          dayCount: this.dayCount,
          allowEndless: true,
          players: Array.from(this.players.values()).map((pl) => ({
            name: pl.name,
            kills: pl.kills,
            score: pl.score,
            color: pl.color
          }))
        });
      } else {
        this.io.emit('heliBoardUpdate', {
          boarded: this.heliBoardedIds.size,
          total: aliveCount,
          lastName: p.name
        });
      }
    }
  }

  handleContinueEndless() {
    this.endlessMode = true;
    this.waveState = 'active';
    this.heliBoardedIds.clear();
    this.enemiesToSpawn += 8;
    this.io.emit('matchContinuedEndless', { dayCount: this.dayCount });
  }

  handleBarricadeDoor(playerId, doorId) {
    const p = this.players.get(playerId);
    const door = this.doors.find((d) => d.id === doorId);
    if (!p || !door) return;
    if (Math.hypot(p.x - door.x, p.z - door.z) > 4.8) return;
    door.broken = false;
    door.open = false;
    door.barricaded = true;
    door.maxHp = 180;
    door.hp = 180;
    this.io.emit('doorDamaged', { id: door.id, hp: door.hp, broken: false, barricaded: true });
  }

  handlePlaceDefense(playerId, data) {
    const p = this.players.get(playerId);
    if (!p || !p.alive || this.defenses.length >= 12) return;
    const type = data?.type === 'turret' ? 'turret' : 'wire';
    this.defenses.push({
      id: `def_${this.nextDefenseId++}`,
      type,
      x: Number(data.x) || p.x,
      z: Number(data.z) || p.z,
      hp: type === 'turret' ? 120 : 90,
      cooldown: 0
    });
  }

  handlePlaceStructure(playerId, data) {
    const p = this.players.get(playerId);
    if (!p || !p.alive || !data?.type || this.worldStructures.length >= 120) return;
    const x = Number(data.x);
    const z = Number(data.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const hpMap = {
      wood_wall: 140,
      metal_wall: 280,
      floor: 160,
      door_barricade: 220,
      sandbag: 240,
      base_core: 500,
      turret: 180
    };
    const maxHp = hpMap[data.type] || 150;
    const y = Number.isFinite(Number(data.y)) ? Number(data.y) : getTerrainHeight(x, z) + 1.0;
    const st = {
      id: `st_${this.nextStructureId++}`,
      type: data.type,
      x,
      y,
      z,
      yaw: Number(data.yaw) || 0,
      hp: maxHp,
      maxHp,
      cooldown: 0
    };
    this.worldStructures.push(st);
    if (data.type === 'base_core') {
      this.baseCore = { id: st.id, x, y, z };
      this.io.emit('voiceAnnounce', {
        speaker: 'SİSTEM',
        text: 'Üs çekirdeği kuruldu! Yakındaki operatörlerin canı yenileniyor. Gece sürüleri bu sinyale yönelecek.'
      });
    }
  }

  handleRepairStructure(playerId, id) {
    const st = this.worldStructures.find((s) => s.id === id);
    if (!st || st.hp >= st.maxHp) return;
    st.hp = Math.min(st.maxHp, st.hp + 80);
  }

  handleDoorToggle(playerId, doorId) {
    const p = this.players.get(playerId);
    const door = this.doors.find((d) => d.id === doorId);
    if (!p || !door || door.broken) return;
    if (Math.hypot(p.x - door.x, p.z - door.z) > 4.6) return;
    door.open = !door.open;
    this.io.emit('doorToggled', { id: door.id, open: door.open });
  }

  handleVehicleUpdate(playerId, data) {
    const v = this.vehicles.find((c) => c.id === data?.id);
    if (!v) return;
    if (typeof data.x === 'number') v.x = data.x;
    if (typeof data.z === 'number') v.z = data.z;
    if (typeof data.yaw === 'number') v.yaw = data.yaw;
    if (typeof data.lights === 'boolean') v.lights = data.lights;
    if (data.driverId !== undefined) v.driverId = data.driverId;
  }

  handleVehicleHitEnemy(data) {
    const e = this.enemies.get(data?.enemyId);
    if (!e) return;
    e.hp -= 120;
    if (e.hp <= 0) {
      this.enemies.delete(e.id);
      this.io.emit('enemyKilled', {
        enemyId: e.id,
        killerId: data.driverId || '',
        killerName: 'ARAÇ',
        x: e.x,
        z: e.z,
        headshot: false,
        type: e.type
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
    const alive = Array.from(this.players.values()).filter((p) => p.alive);
    let sx = 0;
    let sz = 0;

    if (this.zone === 'surface' && alive.length > 0) {
      // Spawn dynamically around a random player so night-time forest/mountains stay dangerous!
      const anchor = alive[Math.floor(Math.random() * alive.length)];
      const farFromCity = Math.hypot(anchor.x, anchor.z) > 65;
      const isNight = this.dayTime < 0.22 || this.dayTime > 0.72;
      if (farFromCity || isNight) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 24 + Math.random() * 20;
        sx = anchor.x + Math.cos(ang) * rad;
        sz = anchor.z + Math.sin(ang) * rad;
      } else {
        const cand = SURFACE_ENEMY_SPAWNS[Math.floor(Math.random() * SURFACE_ENEMY_SPAWNS.length)];
        sx = cand.x + (Math.random() - 0.5) * 3;
        sz = cand.z + (Math.random() - 0.5) * 3;
      }
    } else {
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
      sx = bestSpawn.x + (Math.random() - 0.5) * 1.4;
      sz = bestSpawn.z + (Math.random() - 0.5) * 1.4;
    }

    let type = 'runner';
    const r = Math.random();
    const isNightBoost = this.zone === 'surface' && (this.dayTime < 0.22 || this.dayTime > 0.72);
    if (this.wave >= 3 && r > 0.8) type = 'brute';
    else if ((this.wave >= 2 || isNightBoost) && r > 0.52) type = 'stalker';

    const cfg = ENEMY_TYPES[type];
    const hpScale = 1 + (this.wave - 1) * 0.1;
    const speedScale = (1 + Math.min(0.28, (this.wave - 1) * 0.035)) * (isNightBoost ? 1.28 : 1.0);

    const enemy = {
      id: `e_${this.nextEnemyId++}`,
      type,
      x: sx,
      z: sz,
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

    // Advance outdoor Day/Night cycle (240s full day)
    if (this.zone === 'surface') {
      const prev = this.dayTime;
      this.dayTime = (this.dayTime + dt / 240) % 1;
      if (this.dayTime < prev) {
        this.dayCount += 1;
        this.io.emit('voiceAnnounce', {
          speaker: 'SİSTEM',
          text: `Gün ${this.dayCount} başladı. Sis dağılıyor, kaynak toplayın ve barikatları güçlendirin.`
        });
      }

      // Drive real 3D Rescue Helicopter approach -> scan -> land sequence!
      if (this.storyStage === 7) {
        const progress = Math.max(0, Math.min(1, 1 - this.evacTimer / 32));
        if (progress < 0.45) {
          const t = progress / 0.45;
          this.helicopter.phase = 'approaching';
          this.helicopter.x = Math.sin(t * Math.PI) * 14;
          this.helicopter.y = 38 - t * 20;
          this.helicopter.z = -128 + t * 72;
          this.helicopter.yaw = Math.sin(t * Math.PI) * 0.18;
        } else if (progress < 0.78) {
          const t = (progress - 0.45) / 0.33;
          this.helicopter.phase = 'scanning';
          this.helicopter.x = Math.sin(t * Math.PI * 2) * 8;
          this.helicopter.y = 18 - t * 4;
          this.helicopter.z = -56 + Math.cos(t * Math.PI * 2) * 5;
          this.helicopter.yaw = Math.sin(t * Math.PI * 2) * 0.35;
        } else {
          const t = (progress - 0.78) / 0.22;
          this.helicopter.phase = 'landing';
          this.helicopter.x = 0;
          this.helicopter.y = 14 * (1 - t);
          this.helicopter.z = -56;
          this.helicopter.yaw = 0;
        }
      } else if (this.storyStage >= 8 && !this.endlessMode) {
        this.helicopter.phase = 'landed';
        this.helicopter.x = 0;
        this.helicopter.y = 0;
        this.helicopter.z = -56;
        this.helicopter.yaw = 0;
      }

      // Base Core gentle healing aura for nearby players
      if (this.baseCore) {
        for (const pl of alivePlayers) {
          if (Math.hypot(pl.x - this.baseCore.x, pl.z - this.baseCore.z) < 9.5) {
            pl.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, pl.hp + 2.5 * dt);
          }
        }
      }

      // Free-placed world structure turrets & barbed sandbags
      for (const st of this.worldStructures) {
        if (st.type === 'turret') {
          st.cooldown = Math.max(0, (st.cooldown || 0) - dt);
          if (st.cooldown <= 0 && this.enemies.size > 0) {
            let best = null;
            let bestD = 18;
            for (const em of this.enemies.values()) {
              const d = Math.hypot(em.x - st.x, em.z - st.z);
              if (d < bestD) { bestD = d; best = em; }
            }
            if (best) {
              st.cooldown = 0.55;
              best.hp -= 24;
              this.io.emit('playerFired', {
                id: 'turret',
                weapon: 'rifle',
                ox: st.x, oy: st.y + 0.4, oz: st.z,
                ex: best.x, ey: getTerrainHeight(best.x, best.z) + 1.1, ez: best.z
              });
              if (best.hp <= 0) {
                this.enemies.delete(best.id);
                this.io.emit('enemyKilled', {
                  enemyId: best.id, killerId: '', killerName: 'TARET',
                  x: best.x, z: best.z, headshot: false, type: best.type
                });
              }
            }
          }
        } else if (st.type === 'sandbag') {
          for (const em of this.enemies.values()) {
            if (Math.hypot(em.x - st.x, em.z - st.z) < 1.8) {
              em.hp -= 8 * dt;
            }
          }
        }
      }

      // Auto-turret & barbed wire defense updates
      for (const df of this.defenses) {
        if (df.type === 'turret') {
          df.cooldown = Math.max(0, df.cooldown - dt);
          if (df.cooldown <= 0 && this.enemies.size > 0) {
            let best = null;
            let bestD = 16;
            for (const em of this.enemies.values()) {
              const d = Math.hypot(em.x - df.x, em.z - df.z);
              if (d < bestD) { bestD = d; best = em; }
            }
            if (best) {
              df.cooldown = 0.55;
              best.hp -= 24;
              this.io.emit('playerFired', {
                id: 'turret',
                weapon: 'rifle',
                ox: df.x, oy: 1.2, oz: df.z,
                ex: best.x, ey: 1.1, ez: best.z
              });
              if (best.hp <= 0) {
                this.enemies.delete(best.id);
                this.io.emit('enemyKilled', {
                  enemyId: best.id, killerId: '', killerName: 'TARET',
                  x: best.x, z: best.z, headshot: false, type: best.type
                });
              }
            }
          }
        } else {
          // Barbed wire slows & damages zombies walking through it
          for (const em of this.enemies.values()) {
            if (Math.hypot(em.x - df.x, em.z - df.z) < 1.35) {
              em.hp -= 10 * dt;
              em.x -= Math.sin(em.yaw) * em.speed * 0.48 * dt;
              em.z -= Math.cos(em.yaw) * em.speed * 0.48 * dt;
            }
          }
        }
      }
    }

    const isNight = this.zone === 'surface' && (this.dayTime < 0.22 || this.dayTime > 0.72);

    // At night on the surface, keep pressure alive even in nature/endless mode!
    if (isNight && this.waveState === 'active' && this.enemiesToSpawn < 4 && this.enemies.size < 14) {
      this.enemiesToSpawn += 6;
    }

    // Wave spawning (lighter during morning/day on surface, denser at night!)
    if (this.waveState === 'active') {
      const cap = this.zone === 'surface' ? (isNight ? 20 : 8) : 16;
      if (this.enemiesToSpawn > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.size < cap) {
          this.spawnEnemy();
          this.enemiesToSpawn--;
          this.spawnTimer = isNight
            ? 1.15
            : this.storyStage === 3 || this.storyStage === 7
              ? 0.9
              : Math.max(1.2, 2.8 - this.wave * 0.12);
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

      // Door-aware steering AI on the surface city (zombies find doorways instead of hugging walls!)
      let steerX = target.x;
      let steerZ = target.z;
      let bashingDoor = null;

      if (this.zone === 'surface') {
        const targetHouse = getHouseAt(target.x, target.z);
        const enemyHouse = getHouseAt(e.x, e.z);
        if (targetHouse && !enemyHouse) {
          const door = this.doors.find((d) => d.houseId === targetHouse.id);
          if (door) {
            const distToDoor = Math.hypot(door.x - e.x, door.z - e.z);
            if (!door.open && !door.broken) {
              steerX = door.x;
              steerZ = door.z;
              if (distToDoor < 2.2) {
                bashingDoor = door;
              }
            } else if (distToDoor > 1.4) {
              steerX = distToDoor > 3.6 ? targetHouse.approachX : door.x;
              steerZ = distToDoor > 3.6 ? targetHouse.approachZ : door.z;
            }
          }
        }
      }

      const dx = steerX - e.x;
      const dz = steerZ - e.z;
      const dist = Math.max(0.001, Math.hypot(dx, dz));
      const targetDist = Math.hypot(target.x - e.x, target.z - e.z);
      e.yaw = Math.atan2(dx, dz);

      if (bashingDoor) {
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 1.6;
          bashingDoor.hp = Math.max(0, bashingDoor.hp - (e.type === 'brute' ? 24 : 12));
          if (bashingDoor.hp <= 0) {
            bashingDoor.broken = true;
            bashingDoor.open = true;
          }
          this.io.emit('doorDamaged', {
            id: bashingDoor.id,
            hp: bashingDoor.hp,
            broken: bashingDoor.broken
          });
        }
      } else if (targetDist > e.attackRange * 0.72) {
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
        ? resolveBoxListCollisions(ALL_SURFACE_BOXES, e.x, e.z, e.radius, 1.7, this.doors)
        : resolveCircleCollisions(e.x, e.z, e.radius);
      e.x = resolved.x;
      e.z = resolved.z;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      const hitDist = Math.hypot(target.x - e.x, target.z - e.z);
      if (hitDist <= e.attackRange && e.attackCooldown <= 0 && !bashingDoor) {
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
      dayTime: +this.dayTime.toFixed(4),
      dayCount: this.dayCount,
      endlessMode: this.endlessMode,
      helicopter: this.zone === 'surface' ? this.helicopter : { phase: 'idle' },
      defenses: this.zone === 'surface' ? this.defenses : [],
      structures: this.zone === 'surface' ? this.worldStructures : [],
      baseCore: this.zone === 'surface' ? this.baseCore : null,
      doors: this.zone === 'surface' ? this.doors : [],
      vehicles: this.zone === 'surface' ? this.vehicles : [],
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
