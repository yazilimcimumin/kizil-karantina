import * as THREE from 'three';
import { GAME_CONFIG, WEAPON_CONFIG } from '../../shared/constants.js';
import { resolveCircleCollisions } from '../../server/mapData.js';
import { ProceduralTextures } from '../engine/Textures.js';
import { AudioEngine } from '../engine/AudioEngine.js';
import { PostFX } from '../engine/PostFX.js';
import { ParticleSystem } from '../engine/ParticleSystem.js';
import { FacilityMap } from '../world/FacilityMap.js';
import { WeaponViewmodel } from '../world/WeaponViewmodel.js';
import { FlareSystem } from '../world/FlareSystem.js';
import { EnemyMesh } from '../world/EnemyMesh.js';
import { RemotePlayer } from '../world/RemotePlayer.js';
import { NetworkClient } from './NetworkClient.js';
import { HUD } from './HUD.js';

export class Game {
  constructor() {
    this.hud = new HUD();
    this.audio = new AudioEngine();
    this.textures = new ProceduralTextures();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c10);
    this.scene.fog = new THREE.FogExp2(0x0c1014, 0.028);

    this.camera = new THREE.PerspectiveCamera(
      76,
      window.innerWidth / window.innerHeight,
      0.06,
      110
    );
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    document.body.appendChild(this.renderer.domElement);

    this.postFX = new PostFX(this.renderer, this.scene, this.camera);
    this.particles = new ParticleSystem(this.scene, this.textures);
    this.map = new FacilityMap(this.scene, this.textures);
    this.weapon = new WeaponViewmodel(this.camera, this.textures);
    this.flares = new FlareSystem(this.scene, this.textures, this.particles);

    // Entities
    this.remotePlayers = new Map();
    this.enemies = new Map();

    // Player state
    this.started = false;
    this.locked = false;
    this.alive = true;
    this.hp = GAME_CONFIG.PLAYER_MAX_HP;
    this.stamina = GAME_CONFIG.PLAYER_MAX_STAMINA;
    this.pos = new THREE.Vector3(-2.6, GAME_CONFIG.PLAYER_HEIGHT, 0);
    this.velY = 0;
    this.onGround = true;
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.flashlightOn = true;

    // Weapon state
    this.ammo = WEAPON_CONFIG.MAG_SIZE;
    this.reserve = WEAPON_CONFIG.RESERVE_MAX;
    this.flareCount = GAME_CONFIG.FLARE_MAX;
    this.fireTimer = 0;
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.reloadStage = 0;
    this.firing = false;
    this.ads = false;
    this.shakeAmt = 0;
    this.stepTimer = 0;
    this.netSyncTimer = 0;

    // Input
    this.keys = new Set();
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.network = new NetworkClient({
      onJoined: (data) => this.onJoined(data),
      onState: (data) => this.onServerState(data),
      onWaveStart: (data) => this.onWaveStart(data),
      onWaveCleared: (data) => this.onWaveCleared(data),
      onEnemySpawn: (data) => this.onEnemySpawn(data),
      onEnemyKilled: (data) => this.onEnemyKilled(data),
      onPlayerFired: (data) => this.onRemotePlayerFired(data),
      onFlareSpawned: (data) => this.onFlareSpawned(data),
      onPlayerDamaged: (data) => this.onPlayerDamaged(data),
      onPlayerDowned: (data) => this.hud.addKillFeed(`${data.name} DÜŞTÜ`, true),
      onPlayerRespawned: (data) => this.onPlayerRespawned(data),
      onGameOver: (data) => this.onGameOver(data),
      onMatchReset: () => this.onMatchReset(),
      onRoomFull: () => alert('Sunucu dolu (maksimum 4 oyuncu).')
    });

    this.bindEvents();
    this.fetchLanInfo();
    this.animate();
  }

  async fetchLanInfo() {
    try {
      const res = await fetch('/api/info');
      if (res.ok) {
        const info = await res.json();
        this.hud.setLanInfo(info.lanIps, info.port);
      }
    } catch {
      this.hud.setLanInfo([], window.location.port || 3000);
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.postFX.resize(w, h);
    });

    this.hud.el.btnPlay.addEventListener('click', () => {
      const name = this.hud.el.nameInput.value.trim() || `OP-${Math.floor(100 + Math.random() * 899)}`;
      this.audio.init();
      this.network.connect(name);
      this.started = true;
      this.hud.showGame();
      this.requestLock();
    });

    this.hud.el.btnResume.addEventListener('click', () => this.requestLock());
    this.hud.el.btnRestart.addEventListener('click', () => {
      this.network.sendRestart();
      this.hud.hideGameOver();
      this.requestLock();
    });

    this.hud.el.btnMute.addEventListener('click', () => {
      this.audio.init();
      const next = !this.audio.muted;
      this.audio.setMuted(next);
      this.hud.el.btnMute.textContent = next ? 'SES: KAPALI' : 'SES: AÇIK';
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.renderer.domElement;
      if (this.started && this.hud.el.gameoverOverlay.classList.contains('hidden')) {
        this.hud.setPaused(!this.locked);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this.started) e.preventDefault();
      this.keys.add(e.code);
      if (!this.started || !this.locked) return;

      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyF') this.toggleFlashlight();
      if (e.code === 'KeyG') this.throwFlare();
      if (e.code === 'KeyM') {
        const next = !this.audio.muted;
        this.audio.setMuted(next);
        this.hud.el.btnMute.textContent = next ? 'SES: KAPALI' : 'SES: AÇIK';
      }
    });

    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const sens = this.ads ? 0.0014 : 0.0022;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * sens,
        -Math.PI * 0.46,
        Math.PI * 0.46
      );
      this.weapon.addMouseSway(e.movementX, e.movementY);
    });

    document.addEventListener('mousedown', (e) => {
      if (!this.started) return;
      if (!this.locked) {
        if (this.hud.el.gameoverOverlay.classList.contains('hidden') &&
            e.target === this.renderer.domElement) {
          this.requestLock();
        }
        return;
      }
      if (e.button === 0) this.firing = true;
      if (e.button === 2) this.ads = true;
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.firing = false;
      if (e.button === 2) this.ads = false;
    });

    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  requestLock() {
    this.renderer.domElement.requestPointerLock?.();
  }

  onJoined(data) {
    this.pos.set(data.player.x, GAME_CONFIG.PLAYER_HEIGHT, data.player.z);
    this.yaw = data.player.yaw;
    this.hp = data.player.hp;
    this.alive = true;
    this.hud.setLanInfo(data.lanIps, data.port);
    this.hud.showBanner(`DALGA ${data.wave}`, 'KARANTİNA İHLALİ TESPİT EDİLDİ', 2600);
  }

  onWaveStart(data) {
    this.audio.playWaveHorn();
    this.flareCount = Math.min(GAME_CONFIG.FLARE_MAX, this.flareCount + 1);
    this.reserve = Math.min(WEAPON_CONFIG.RESERVE_MAX, this.reserve + 60);
    this.hud.showBanner(`DALGA ${data.wave}`, `${data.total} TEHDİT YAKLAŞIYOR`, 3000);
  }

  onWaveCleared(data) {
    this.hud.showBanner(`DALGA ${data.wave} TEMİZLENDİ`, `SONRAKİ DALGA ${data.nextIn} SANİYE İÇİNDE`, 3200);
  }

  onEnemySpawn(data) {
    if (this.enemies.has(data.id)) return;
    const em = new EnemyMesh(data.id, data.type);
    em.group.position.set(data.x, 0, data.z);
    em.targetPos.set(data.x, 0, data.z);
    this.scene.add(em.group);
    this.enemies.set(data.id, em);

    const dist = Math.hypot(data.x - this.pos.x, data.z - this.pos.z);
    if (Math.random() < 0.55) {
      this.audio.playEnemyScream(dist, false);
    }
  }

  onEnemyKilled(data) {
    const em = this.enemies.get(data.enemyId);
    if (em) {
      const burstPos = em.group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      const dir = new THREE.Vector3(
        em.group.position.x - this.pos.x,
        0.3,
        em.group.position.z - this.pos.z
      ).normalize();
      this.particles.spawnBloodBurst(burstPos, dir, 14, true);
      this.scene.remove(em.group);
      this.enemies.delete(data.enemyId);
    }
    const dist = Math.hypot(data.x - this.pos.x, data.z - this.pos.z);
    this.audio.playEnemyScream(dist, true);
    const hs = data.headshot ? ' [KAFA]' : '';
    this.hud.addKillFeed(`${data.killerName} › ${data.type.toUpperCase()}${hs}`, data.headshot);
  }

  onRemotePlayerFired(data) {
    if (data.id === this.network.id) return;
    const rp = this.remotePlayers.get(data.id);
    if (rp) {
      rp.triggerFire();
      const dist = rp.group.position.distanceTo(this.pos);
      this.audio.playGunshot(dist);
    }
    if (typeof data.ox === 'number') {
      this.particles.spawnTracer(
        new THREE.Vector3(data.ox, data.oy, data.oz),
        new THREE.Vector3(data.ex, data.ey, data.ez),
        0xffaa44
      );
    }
  }

  onFlareSpawned(flare) {
    this.flares.spawnFlare(flare.id, flare.pos, flare.vel, flare.life);
    if (flare.ownerId !== this.network.id) {
      this.audio.playFlareThrow();
    }
  }

  onPlayerDamaged(data) {
    this.hp = data.hp;
    this.audio.playPlayerDamage();
    this.postFX.addDamagePulse(0.85);
    this.postFX.addChromaticKick(0.012);
    this.shakeAmt = Math.min(0.12, this.shakeAmt + 0.06);
  }

  onPlayerRespawned(data) {
    this.pos.set(data.x, GAME_CONFIG.PLAYER_HEIGHT, data.z);
    this.hp = data.hp;
    this.alive = true;
    this.ammo = WEAPON_CONFIG.MAG_SIZE;
    this.reserve = WEAPON_CONFIG.RESERVE_MAX;
    this.weapon.updateAmmoDisplay(this.ammo, WEAPON_CONFIG.MAG_SIZE);
    this.hud.showBanner('YENİDEN KONUŞLANDIN', '', 2000);
  }

  onGameOver(data) {
    this.alive = false;
    this.firing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.showGameOver(data.wave);
  }

  onMatchReset() {
    for (const em of this.enemies.values()) this.scene.remove(em.group);
    this.enemies.clear();
    this.hp = GAME_CONFIG.PLAYER_MAX_HP;
    this.alive = true;
    this.ammo = WEAPON_CONFIG.MAG_SIZE;
    this.reserve = WEAPON_CONFIG.RESERVE_MAX;
    this.flareCount = GAME_CONFIG.FLARE_MAX;
    this.weapon.updateAmmoDisplay(this.ammo, WEAPON_CONFIG.MAG_SIZE);
    this.hud.hideGameOver();
  }

  onServerState(state) {
    this.hud.updateWave(state.wave, state.remaining);
    this.hud.updateSquad(state.players, this.network.id);

    // Sync remote players
    const seenPlayers = new Set();
    for (const p of state.players) {
      if (p.id === this.network.id) {
        this.hp = p.hp;
        this.alive = p.alive;
        continue;
      }
      seenPlayers.add(p.id);
      let rp = this.remotePlayers.get(p.id);
      if (!rp) {
        rp = new RemotePlayer(p.id, p.name, p.color, this.textures);
        this.scene.add(rp.group);
        this.remotePlayers.set(p.id, rp);
      }
      rp.applyState(p);
    }
    for (const [id, rp] of this.remotePlayers) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(rp.group);
        this.remotePlayers.delete(id);
      }
    }

    // Sync enemies
    const seenEnemies = new Set();
    for (const e of state.enemies) {
      seenEnemies.add(e.id);
      let em = this.enemies.get(e.id);
      if (!em) {
        em = new EnemyMesh(e.id, e.type);
        em.group.position.set(e.x, 0, e.z);
        this.scene.add(em.group);
        this.enemies.set(e.id, em);
      }
      em.setState(e.x, e.z, e.yaw);
    }
    for (const [id, em] of this.enemies) {
      if (!seenEnemies.has(id)) {
        this.scene.remove(em.group);
        this.enemies.delete(id);
      }
    }
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.weapon.setFlashlight(this.flashlightOn);
    this.audio.playFlashlightClick();
  }

  startReload() {
    if (this.isReloading || this.ammo >= WEAPON_CONFIG.MAG_SIZE || this.reserve <= 0 || !this.alive) return;
    this.isReloading = true;
    this.reloadElapsed = 0;
    this.reloadStage = 0;
    this.weapon.triggerReload();
    this.audio.playReload('out');
  }

  throwFlare() {
    if (!this.alive || this.flareCount <= 0) return;
    this.flareCount--;
    this.audio.playFlareThrow();

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const origin = this.pos.clone().addScaledVector(dir, 0.75);
    origin.y -= 0.25;
    const vel = dir.multiplyScalar(11.5);
    vel.y += 3.2;

    this.network.sendThrowFlare({
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: vel.x,
      vy: vel.y,
      vz: vel.z
    });
  }

  fireWeapon() {
    if (this.isReloading || !this.alive) return;
    if (this.ammo <= 0) {
      this.audio.playEmptyClick();
      this.fireTimer = 0.25;
      this.startReload();
      return;
    }

    this.ammo--;
    this.fireTimer = WEAPON_CONFIG.FIRE_RATE;
    this.weapon.updateAmmoDisplay(this.ammo, WEAPON_CONFIG.MAG_SIZE);
    this.weapon.triggerFire();
    this.audio.playGunshot(0);
    this.postFX.addChromaticKick(0.0042);
    this.shakeAmt = Math.min(0.06, this.shakeAmt + 0.015);

    // Camera recoil
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + WEAPON_CONFIG.RECOIL_PITCH * (this.ads ? 0.65 : 1),
      -Math.PI * 0.46,
      Math.PI * 0.46
    );
    this.yaw += (Math.random() - 0.5) * WEAPON_CONFIG.RECOIL_YAW * (this.ads ? 0.5 : 1);

    // Eject brass shell casing
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const ejectPos = this.weapon.getMuzzleWorldPosition().addScaledVector(right, 0.08);
    this.particles.spawnShellCasing(ejectPos, right);

    // Raycast with tactical spread
    const spread = this.ads ? WEAPON_CONFIG.SPREAD_ADS : WEAPON_CONFIG.SPREAD_BASE;
    const ndc = new THREE.Vector2(
      (Math.random() - 0.5) * spread * 2,
      (Math.random() - 0.5) * spread * 2
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = WEAPON_CONFIG.RANGE;

    const enemyMeshes = [];
    for (const em of this.enemies.values()) {
      enemyMeshes.push(em.group);
    }

    const wallHits = this.raycaster.intersectObjects(this.map.colliders, false);
    const enemyHits = this.raycaster.intersectObjects(enemyMeshes, true);

    const wallDist = wallHits.length > 0 ? wallHits[0].distance : Infinity;
    const enemyHit = enemyHits.length > 0 && enemyHits[0].distance < wallDist ? enemyHits[0] : null;

    const muzzleWorld = this.weapon.getMuzzleWorldPosition();
    let tracerEnd = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 45);

    if (enemyHit) {
      tracerEnd = enemyHit.point.clone();
      const enemyId = enemyHit.object.userData?.enemyId;
      const isHead = enemyHit.object.userData?.part === 'head';
      const dmg = Math.round(WEAPON_CONFIG.DAMAGE * (isHead ? WEAPON_CONFIG.HEADSHOT_MULT : 1));
      const em = this.enemies.get(enemyId);
      if (em) em.triggerHitFlash();

      this.particles.spawnBloodBurst(enemyHit.point, this.raycaster.ray.direction, isHead ? 14 : 8, isHead);
      this.audio.playHitMarker(isHead);
      this.hud.triggerHitMarker(isHead);

      if (enemyId) {
        this.network.sendEnemyHit({
          enemyId,
          damage: dmg,
          headshot: isHead,
          dirX: this.raycaster.ray.direction.x,
          dirZ: this.raycaster.ray.direction.z
        });
      }
    } else if (wallHits.length > 0) {
      tracerEnd = wallHits[0].point.clone();
      const n = wallHits[0].face?.normal?.clone() || new THREE.Vector3(0, 1, 0);
      this.particles.spawnWallSparks(wallHits[0].point, n, 5);
    }

    this.particles.spawnTracer(muzzleWorld, tracerEnd, 0xffd178);
    this.network.sendShoot({
      ox: muzzleWorld.x,
      oy: muzzleWorld.y,
      oz: muzzleWorld.z,
      ex: tracerEnd.x,
      ey: tracerEnd.y,
      ez: tracerEnd.z
    });
  }

  updatePlayer(dt) {
    if (!this.started || !this.locked || !this.alive) return;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();

    if (this.keys.has('KeyW')) move.add(forward);
    if (this.keys.has('KeyS')) move.sub(forward);
    if (this.keys.has('KeyD')) move.add(right);
    if (this.keys.has('KeyA')) move.sub(right);

    const isMoving = move.lengthSq() > 0.001;
    const wantsSprint = this.keys.has('ShiftLeft') && isMoving && !this.ads && this.stamina > 8;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 26);
    } else {
      this.stamina = Math.min(GAME_CONFIG.PLAYER_MAX_STAMINA, this.stamina + dt * 18);
    }

    const speed = wantsSprint ? GAME_CONFIG.PLAYER_SPRINT_SPEED : this.ads ? 3.5 : GAME_CONFIG.PLAYER_SPEED;
    if (isMoving) {
      move.normalize();
      this.pos.x += move.x * speed * dt;
      this.pos.z += move.z * speed * dt;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0 && this.onGround) {
        this.stepTimer = wantsSprint ? 0.29 : 0.44;
        this.audio.playFootstep(wantsSprint);
      }
    }

    // Jump & gravity
    if (this.keys.has('Space') && this.onGround) {
      this.velY = GAME_CONFIG.JUMP_SPEED;
      this.onGround = false;
    }
    this.velY -= GAME_CONFIG.GRAVITY * dt;
    this.pos.y += this.velY * dt;
    if (this.pos.y <= GAME_CONFIG.PLAYER_HEIGHT) {
      this.pos.y = GAME_CONFIG.PLAYER_HEIGHT;
      this.velY = 0;
      this.onGround = true;
    }

    // Wall & pillar collision
    const resolved = resolveCircleCollisions(this.pos.x, this.pos.z, GAME_CONFIG.PLAYER_RADIUS);
    this.pos.x = resolved.x;
    this.pos.z = resolved.z;

    // Reload timer
    if (this.isReloading) {
      this.reloadElapsed += dt;
      const p = this.reloadElapsed / WEAPON_CONFIG.RELOAD_TIME;
      if (p > 0.52 && this.reloadStage === 0) {
        this.reloadStage = 1;
        this.audio.playReload('in');
      } else if (p > 0.84 && this.reloadStage === 1) {
        this.reloadStage = 2;
        this.audio.playReload('rack');
      }
      if (this.reloadElapsed >= WEAPON_CONFIG.RELOAD_TIME) {
        const needed = WEAPON_CONFIG.MAG_SIZE - this.ammo;
        const load = Math.min(needed, this.reserve);
        this.ammo += load;
        this.reserve -= load;
        this.isReloading = false;
        this.weapon.updateAmmoDisplay(this.ammo, WEAPON_CONFIG.MAG_SIZE);
      }
    }

    // Shooting
    this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.firing && this.fireTimer <= 0) {
      this.fireWeapon();
    }

    // Smooth ADS FOV zoom
    const targetFov = this.ads ? 56 : wantsSprint ? 82 : 76;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 11));
    this.camera.updateProjectionMatrix();

    // Update weapon viewmodel
    this.weapon.update(dt, {
      isMoving,
      isSprinting: wantsSprint,
      isADS: this.ads,
      reloadDuration: WEAPON_CONFIG.RELOAD_TIME
    });

    // Update dynamic crosshair & HUD
    const spreadPx = this.ads ? 3 : wantsSprint ? 16 : isMoving ? 11 : 7;
    this.hud.updateCrosshairSpread(spreadPx);
    this.hud.updateVitals(this.hp, GAME_CONFIG.PLAYER_MAX_HP, this.stamina, GAME_CONFIG.PLAYER_MAX_STAMINA, this.alive);
    this.hud.updateWeapon(
      this.ammo,
      this.reserve,
      this.flareCount,
      this.flashlightOn,
      this.isReloading,
      this.reloadElapsed / WEAPON_CONFIG.RELOAD_TIME
    );

    // Low HP heartbeat
    this.audio.updateHeartbeat(dt, this.hp);

    // Broadcast position to LAN server at 20Hz
    this.netSyncTimer -= dt;
    if (this.netSyncTimer <= 0) {
      this.netSyncTimer = 0.05;
      this.network.sendState({
        x: this.pos.x,
        z: this.pos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        flashlight: this.flashlightOn
      });
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.started) {
      this.updatePlayer(dt);
      // Camera with micro shake
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 0.35);
      const sx = (Math.random() - 0.5) * this.shakeAmt;
      const sy = (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      // Dramatic atmospheric bunker camera pan on title/lobby screen
      const r = 10.5;
      this.camera.position.set(Math.cos(this.elapsed * 0.14) * r, 2.35, Math.sin(this.elapsed * 0.14) * r);
      this.camera.lookAt(0, 1.15, 0);
    }

    this.map.update(this.elapsed);
    this.flares.update(dt, this.elapsed);
    this.particles.update(dt);
    for (const em of this.enemies.values()) em.update(dt);
    for (const rp of this.remotePlayers.values()) rp.update(dt);

    const hpRatio = this.alive ? this.hp / GAME_CONFIG.PLAYER_MAX_HP : 0;
    this.postFX.render(this.elapsed, dt, hpRatio);
  }
}
