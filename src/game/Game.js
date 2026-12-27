import * as THREE from 'three';
import { GAME_CONFIG, WEAPONS, STORY_STAGES, PICKUP_TYPES } from '../../shared/constants.js';
import {
  resolveCircleCollisions,
  getSectorName,
  STORY_NODES,
  LORE_PADS
} from '../../server/mapData.js';
import {
  SURFACE_BOXES,
  SURFACE_STORY_NODES,
  getSurfaceSectorName,
  resolveBoxListCollisions
} from '../../server/surfaceMapData.js';
import { ProceduralTextures } from '../engine/Textures.js';
import { AudioEngine } from '../engine/AudioEngine.js';
import { VoiceAnnouncer } from '../engine/VoiceAnnouncer.js';
import { PostFX } from '../engine/PostFX.js';
import { ParticleSystem } from '../engine/ParticleSystem.js';
import { FacilityMap } from '../world/FacilityMap.js';
import { SurfaceVillageMap } from '../world/SurfaceVillageMap.js';
import { BuildSystem, BUILD_PIECES } from '../building/buildSystem.js';
import { getTerrainHeight, getBiomeName, WORLD_HALF } from '../world/terrain.js';
import { getCabinCollisionBoxes } from '../world/mapGen.js';

const ALL_SURFACE_BOXES = [...SURFACE_BOXES, ...getCabinCollisionBoxes()];
import { WeaponViewmodel } from '../world/WeaponViewmodel.js';
import { FlareSystem } from '../world/FlareSystem.js';
import { PickupSystem } from '../world/PickupSystem.js';
import { EnemyMesh } from '../world/EnemyMesh.js';
import { RemotePlayer } from '../world/RemotePlayer.js';
import { NetworkClient } from './NetworkClient.js';
import { VoiceChat } from './VoiceChat.js';
import { HUD } from './HUD.js';
import { Minimap } from './Minimap.js';

export class Game {
  constructor() {
    this.hud = new HUD();
    this.audio = new AudioEngine();
    this.announcer = new VoiceAnnouncer(this.audio, (speaker, text, dur) => {
      this.hud.showRadio(speaker, text, dur + 400);
    });
    this.announcer.onSubtitleClear = () => this.hud.hideRadio();
    this.textures = new ProceduralTextures();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d11);
    this.scene.fog = new THREE.FogExp2(0x0c1015, 0.025);

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.06,
      115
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
    this.renderer.toneMappingExposure = 0.94;
    document.body.appendChild(this.renderer.domElement);

    // Apply procedural PMREM environment map for crisp water/metal/glass reflections!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(this.textures.envEquirect).texture;
    pmrem.dispose();

    this.postFX = new PostFX(this.renderer, this.scene, this.camera);
    this.minimap = new Minimap(this.hud.el.minimapCanvas);
    this.particles = new ParticleSystem(this.scene, this.textures);
    this.map = new FacilityMap(this.scene, this.textures);
    this.surfaceMap = new SurfaceVillageMap(this.scene, this.textures);
    this.buildSystem = new BuildSystem(this.scene);
    this.zone = 'bunker';
    this.weapon = new WeaponViewmodel(this.camera, this.textures);
    this.flares = new FlareSystem(this.scene, this.textures, this.particles);
    this.pickups = new PickupSystem(this.scene);

    // Entities
    this.remotePlayers = new Map();
    this.enemies = new Map();
    this.readLorePads = new Set();

    // Player state
    this.started = false;
    this.inWaitingRoom = false;
    this.hostId = null;
    this.locked = false;
    this.alive = true;
    this.hp = GAME_CONFIG.PLAYER_MAX_HP;
    this.stamina = GAME_CONFIG.PLAYER_MAX_STAMINA;
    this.pos = new THREE.Vector3(-2.0, GAME_CONFIG.PLAYER_HEIGHT, 6.2);
    this.eyeHeight = GAME_CONFIG.PLAYER_HEIGHT;
    this.velY = 0;
    this.onGround = true;
    this.yaw = 0;
    this.pitch = 0;
    this.flashlightOn = true;
    this.crouching = false;
    this.listenMode = false;

    // TLOU Supplies & Crafting
    this.supplies = {
      bandages: 1,
      alcohol: 1,
      rag: 1,
      scrap: 8,
      wood: 8
    };
    this.dayCount = 1;
    this.baseCore = null;
    this.inventoryOpen = false;
    this.hoveredPickup = null;
    this.helicopterState = { phase: 'idle' };
    this.healTimer = 0;
    this.reviveTimer = 0;

    // Multi-weapon inventory (1: Rifle, 2: Shotgun, 3: Pistol)
    this.activeWeaponId = 'rifle';
    this.ammoState = {
      rifle: { mag: WEAPONS.rifle.magSize, reserve: 150 },
      shotgun: { mag: WEAPONS.shotgun.magSize, reserve: 32 },
      pistol: { mag: WEAPONS.pistol.magSize, reserve: 90 }
    };
    this.flareCount = GAME_CONFIG.FLARE_MAX;
    this.fireTimer = 0;
    this.semiLock = false;
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.reloadStage = 0;
    this.firing = false;
    this.ads = false;
    this.shakeAmt = 0;
    this.fireSpreadKick = 0;
    this.stepTimer = 0;
    this.netSyncTimer = 0;
    this.lastSector = '';

    // Persistent user settings
    this.settings = this.loadSettings();

    // Story state
    this.storyStage = 0;
    this.activeNodeId = 'gen_switch';
    this.hasSerum = false;
    this.hasBattery = false;
    this.hasFuel = false;
    this.evacTimer = 0;
    this.dayTime = 0.28;
    this.doorsState = [];
    this.vehiclesState = [];
    this.inVehicleId = null;
    this.carSpeed = 0;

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
      onPlayerDowned: (data) => this.hud.addKillFeed(`${data.name} DÜŞTÜ — [E] İLE KALDIR`, true),
      onPlayerRespawned: (data) => this.onPlayerRespawned(data),
      onStoryUpdate: (data) => this.onStoryUpdate(data),
      onPickupTaken: (data) => this.onPickupTaken(data),
      onGameOver: (data) => this.onGameOver(data),
      onVictory: (data) => this.onVictory(data),
      onMatchReset: () => this.onMatchReset(),
      onMatchStarted: () => this.onMatchStarted(),
      onZoneChanged: (data) => this.onZoneChanged(data),
      onVoiceAnnounce: (data) => this.onVoiceAnnounce(data),
      onDoorToggled: (data) => {
        const d = this.doorsState.find((x) => x.id === data.id);
        if (d) d.open = data.open;
        this.audio.playDoorToggle(data.open);
      },
      onDoorDamaged: (data) => {
        const d = this.doorsState.find((x) => x.id === data.id);
        if (d) {
          d.hp = data.hp;
          d.broken = data.broken;
          if (data.barricaded !== undefined) d.barricaded = data.barricaded;
          if (data.broken) d.open = true;
        }
        this.audio.playDoorBash(!!data.broken);
        if (data.broken) this.hud.addKillFeed('KAPI KIRILDI!', true);
      },
      onHeliBoardUpdate: (data) => {
        this.hud.addKillFeed(`${data.lastName} HELİKOPTERDE (${data.boarded}/${data.total})`, false);
      },
      onMatchContinuedEndless: () => {
        this.hud.hideGameOver();
        this.requestLock();
        this.hud.showBanner('SONSUZ MOD', 'HAYATTA KALMAYA DEVAM', 2800);
      },
      onVoiceOffer: (d) => this.voice.handleOffer(d.from, d.offer),
      onVoiceAnswer: (d) => this.voice.handleAnswer(d.from, d.answer),
      onVoiceIce: (d) => this.voice.handleIce(d.from, d.candidate),
      onVoiceSpeaking: (d) => {
        const rp = this.remotePlayers.get(d.id);
        if (rp) rp.setSpeaking(!!d.speaking);
      },
      onRoomFull: () => alert('Sunucu dolu (maksimum 4 oyuncu).')
    });

    this.voice = new VoiceChat(this.network, (speaking) => {
      this.hud.setMicStatus(this.voice.statusText, speaking, this.voice.enabled);
    });

    this.bindEvents();
    this.syncSettingsUI();
    this.applyGraphicsQuality(this.settings.quality);
    this.fetchLanInfo();
    this.updateStoryUI();
    this.animate();
  }

  loadSettings() {
    const defaults = {
      sens: 1.0,
      master: 75,
      music: 42,
      sfx: 90,
      voice: 100,
      quality: 'medium'
    };
    try {
      const raw = localStorage.getItem('kizil_karantina_settings_v1');
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }

  saveSettings() {
    try {
      localStorage.setItem('kizil_karantina_settings_v1', JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  applyGraphicsQuality(quality) {
    const q = quality || 'medium';
    if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.postFX.bloomPass.enabled = false;
    } else if (q === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.postFX.bloomPass.enabled = true;
      this.postFX.bloomPass.strength = 0.24;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.postFX.bloomPass.enabled = true;
      this.postFX.bloomPass.strength = 0.18;
    }
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.postFX.resize(window.innerWidth, window.innerHeight);
  }

  syncSettingsUI() {
    const el = this.hud.el;
    if (el.optSens) el.optSens.value = String(this.settings.sens);
    if (el.valSens) el.valSens.textContent = `${Number(this.settings.sens).toFixed(2)}×`;
    if (el.optMaster) el.optMaster.value = String(this.settings.master);
    if (el.valMaster) el.valMaster.textContent = `${this.settings.master}%`;
    if (el.optMusic) el.optMusic.value = String(this.settings.music);
    if (el.valMusic) el.valMusic.textContent = `${this.settings.music}%`;
    if (el.optSfx) el.optSfx.value = String(this.settings.sfx);
    if (el.valSfx) el.valSfx.textContent = `${this.settings.sfx}%`;
    if (el.optVoice) el.optVoice.value = String(this.settings.voice);
    if (el.valVoice) el.valVoice.textContent = `${this.settings.voice}%`;

    this.audio.setMasterVolume(this.settings.master / 100);
    this.audio.setMusicVolume(this.settings.music / 100);
    this.audio.setSfxVolume(this.settings.sfx / 100);
    this.voice.setVoiceVolume(this.settings.voice / 100);

    el.qualityBtns?.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === this.settings.quality);
    });
  }

  startMatch(serverUrl = '') {
    const name = this.hud.el.nameInput.value.trim() || `OP-${Math.floor(100 + Math.random() * 899)}`;
    this.audio.init();
    this.audio.playUiClick();
    this.audio.setMasterVolume(this.settings.master / 100);
    this.audio.setMusicVolume(this.settings.music / 100);
    this.audio.setSfxVolume(this.settings.sfx / 100);
    this.network.connect(name, serverUrl);
    // Enter waiting room; host clicks "OPERASYONU BAŞLAT" to begin!
    this.inWaitingRoom = true;
    this.hud.showWaitingRoom();
  }

  onMatchStarted() {
    this.inWaitingRoom = false;
    this.started = true;
    this.hud.showGame();
    this.requestLock();
    this.triggerRadioForStage(0);
    this.hud.showBanner('DALGA 01', 'SEKTÖR-04 // OPERASYON BAŞLADI', 2800);
  }

  get currentWeapon() {
    return WEAPONS[this.activeWeaponId] || WEAPONS.rifle;
  }

  get currentAmmo() {
    return this.ammoState[this.activeWeaponId];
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

    // Subtle tactical Web Audio hover & click SFX on all menu controls
    const ensureAudioOnGesture = () => {
      if (!this.audio.ctx) {
        this.audio.init();
        this.audio.setMasterVolume(this.settings.master / 100);
        this.audio.setMusicVolume(this.settings.music / 100);
        this.audio.setSfxVolume(this.settings.sfx / 100);
      }
    };
    document.querySelectorAll('.ui-sfx').forEach((node) => {
      node.addEventListener('mouseenter', () => {
        if (this.audio.ctx && this.audio.ctx.state === 'running') {
          this.audio.playUiHover();
        }
      });
      node.addEventListener('click', () => {
        ensureAudioOnGesture();
        this.audio.playUiClick();
      });
    });

    this.hud.el.btnPlay.addEventListener('click', () => this.startMatch(''));

    // LAN drawer controls
    this.hud.el.btnLanToggle?.addEventListener('click', () => {
      this.hud.el.lanDrawer?.classList.toggle('hidden');
    });
    this.hud.el.btnLanClose?.addEventListener('click', () => {
      this.hud.el.lanDrawer?.classList.add('hidden');
    });
    this.hud.el.btnCopyLan?.addEventListener('click', () => {
      const target = this.hud.detectedLanUrl || window.location.origin;
      navigator.clipboard?.writeText(target).catch(() => {});
      this.hud.el.btnCopyLan.textContent = 'KOPYALANDI';
      setTimeout(() => {
        if (this.hud.el.btnCopyLan) this.hud.el.btnCopyLan.textContent = 'KOPYALA';
      }, 1500);
    });
    this.hud.el.btnLanJoin?.addEventListener('click', () => {
      const url = this.hud.el.lanServerUrl?.value.trim() || '';
      this.startMatch(url);
    });

    // Settings panel open/close
    const openSettings = () => this.hud.setSettingsOpen(true);
    const closeSettings = () => {
      this.saveSettings();
      this.hud.setSettingsOpen(false);
    };
    this.hud.el.btnSettingsOpen?.addEventListener('click', openSettings);
    this.hud.el.btnPauseSettings?.addEventListener('click', openSettings);
    this.hud.el.btnWaitingSettings?.addEventListener('click', openSettings);
    this.hud.el.btnSettingsClose?.addEventListener('click', closeSettings);
    this.hud.el.btnSettingsDone?.addEventListener('click', closeSettings);
    this.hud.el.btnInvClose?.addEventListener('click', () => {
      this.inventoryOpen = false;
      this.hud.setInventoryOpen(false);
      this.requestLock();
    });

    this.hud.el.btnStartMatch?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.network.sendStartMatch();
    });
    this.hud.el.btnWaitingCopy?.addEventListener('click', () => {
      const target = this.hud.detectedLanUrl || window.location.origin;
      navigator.clipboard?.writeText(target).catch(() => {});
      this.hud.el.btnWaitingCopy.textContent = 'KOPYALANDI';
      setTimeout(() => {
        if (this.hud.el.btnWaitingCopy) this.hud.el.btnWaitingCopy.textContent = 'KOPYALA';
      }, 1500);
    });

    this.hud.el.btnSettingsReset?.addEventListener('click', () => {
      this.settings = { sens: 1.0, master: 75, music: 42, sfx: 90, voice: 100, quality: 'medium' };
      this.syncSettingsUI();
      this.applyGraphicsQuality(this.settings.quality);
      this.saveSettings();
    });

    this.hud.el.optSens?.addEventListener('input', (e) => {
      this.settings.sens = Number(e.target.value);
      if (this.hud.el.valSens) this.hud.el.valSens.textContent = `${this.settings.sens.toFixed(2)}×`;
      this.saveSettings();
    });
    this.hud.el.optMaster?.addEventListener('input', (e) => {
      this.settings.master = Number(e.target.value);
      if (this.hud.el.valMaster) this.hud.el.valMaster.textContent = `${this.settings.master}%`;
      this.audio.setMasterVolume(this.settings.master / 100);
      this.saveSettings();
    });
    this.hud.el.optMusic?.addEventListener('input', (e) => {
      this.settings.music = Number(e.target.value);
      if (this.hud.el.valMusic) this.hud.el.valMusic.textContent = `${this.settings.music}%`;
      this.audio.setMusicVolume(this.settings.music / 100);
      this.saveSettings();
    });
    this.hud.el.optSfx?.addEventListener('input', (e) => {
      this.settings.sfx = Number(e.target.value);
      if (this.hud.el.valSfx) this.hud.el.valSfx.textContent = `${this.settings.sfx}%`;
      this.audio.setSfxVolume(this.settings.sfx / 100);
      this.saveSettings();
    });
    this.hud.el.optVoice?.addEventListener('input', (e) => {
      this.settings.voice = Number(e.target.value);
      if (this.hud.el.valVoice) this.hud.el.valVoice.textContent = `${this.settings.voice}%`;
      this.voice.setVoiceVolume(this.settings.voice / 100);
      this.saveSettings();
    });
    this.hud.el.qualityBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.quality || 'medium';
        this.settings.quality = q;
        this.hud.el.qualityBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.applyGraphicsQuality(q);
        this.saveSettings();
      });
    });

    const toggleMic = async () => {
      if (this.voice.enabled) {
        this.voice.disable();
        this.hud.setMicStatus(this.voice.statusText, false, false);
        const label = this.hud.el.btnMic?.querySelector('.tac-label');
        if (label) label.textContent = 'MİKROFONU AÇ';
      } else {
        const ok = await this.voice.enable();
        this.hud.setMicStatus(this.voice.statusText, false, ok);
        const label = this.hud.el.btnMic?.querySelector('.tac-label');
        if (label) label.textContent = ok ? 'MİKROFONU KAPAT' : 'MİKROFON: HATA';
      }
    };

    const toggleMicMode = () => {
      this.voice.setOpenMic(!this.voice.openMic);
      const txt = this.voice.openMic ? 'MOD: AÇIK MİKROFON' : 'MOD: BAS-KONUŞ [V]';
      const pauseLabel = this.hud.el.btnOpenMic?.querySelector('.tac-label');
      if (pauseLabel) pauseLabel.textContent = txt;
      if (this.hud.el.btnSetMicMode) {
        this.hud.el.btnSetMicMode.textContent = txt;
        this.hud.el.btnSetMicMode.classList.toggle('active', this.voice.openMic);
      }
      this.hud.setMicStatus(this.voice.statusText, false, this.voice.enabled);
    };

    this.hud.el.btnResume.addEventListener('click', () => this.requestLock());
    const restartFn = () => {
      this.network.sendRestart();
      this.hud.hideGameOver();
      this.requestLock();
    };
    this.hud.el.btnRestart.addEventListener('click', restartFn);
    this.hud.el.btnVictoryRestart.addEventListener('click', restartFn);
    this.hud.el.btnContinueEndless?.addEventListener('click', () => {
      this.network.sendContinueEndless();
      this.hud.hideGameOver();
      this.requestLock();
    });

    this.hud.el.btnMute.addEventListener('click', () => {
      this.audio.init();
      const next = !this.audio.muted;
      this.audio.setMuted(next);
      const lbl = this.hud.el.btnMute.querySelector('.tac-label');
      if (lbl) lbl.textContent = next ? 'TÜM SES: KAPALI' : 'TÜM SES: AÇIK';
    });

    this.hud.el.btnMusic.addEventListener('click', () => {
      this.audio.init();
      const next = !this.audio.musicMuted;
      this.audio.setMusicMuted(next);
      const lbl = this.hud.el.btnMusic.querySelector('.tac-label');
      if (lbl) lbl.textContent = next ? 'MÜZİK: KAPALI' : 'MÜZİK: AÇIK';
    });

    this.hud.el.btnMic.addEventListener('click', toggleMic);
    this.hud.el.btnSetMicToggle?.addEventListener('click', toggleMic);
    this.hud.el.btnWaitingMic?.addEventListener('click', toggleMic);
    this.hud.el.btnOpenMic.addEventListener('click', toggleMicMode);
    this.hud.el.btnSetMicMode?.addEventListener('click', toggleMicMode);

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.renderer.domElement;
      if (this.started &&
          this.hud.el.gameoverOverlay.classList.contains('hidden') &&
          this.hud.el.victoryOverlay.classList.contains('hidden')) {
        this.hud.setPaused(!this.locked);
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.code === 'Space' || e.code === 'KeyQ') && this.started) e.preventDefault();
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);
      if (e.code === 'KeyI' && this.started) {
        this.inventoryOpen = !this.inventoryOpen;
        this.hud.setInventoryOpen(this.inventoryOpen, this.supplies, this.flareCount);
        if (this.inventoryOpen) {
          document.exitPointerLock?.();
        } else {
          this.requestLock();
        }
        return;
      }
      if (!this.started || !this.locked || wasDown) return;

      if (e.code === 'Digit1') {
        if (this.buildSystem.active) { this.buildSystem.selectIndex(0); this.updateBuildHud(); }
        else this.switchWeapon('rifle');
      }
      if (e.code === 'Digit2') {
        if (this.buildSystem.active) { this.buildSystem.selectIndex(1); this.updateBuildHud(); }
        else this.switchWeapon('shotgun');
      }
      if (e.code === 'Digit3') {
        if (this.buildSystem.active) { this.buildSystem.selectIndex(2); this.updateBuildHud(); }
        else this.switchWeapon('pistol');
      }
      if (e.code === 'Digit4' && this.buildSystem.active) { this.buildSystem.selectIndex(3); this.updateBuildHud(); }
      if (e.code === 'Digit5' && this.buildSystem.active) { this.buildSystem.selectIndex(4); this.updateBuildHud(); }
      if (e.code === 'Digit6' && this.buildSystem.active) { this.buildSystem.selectIndex(5); this.updateBuildHud(); }
      if (e.code === 'Digit7' && this.buildSystem.active) { this.buildSystem.selectIndex(6); this.updateBuildHud(); }
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyF') this.toggleFlashlight();
      if (e.code === 'KeyG') this.throwFlare();
      if (e.code === 'KeyC') this.craftBandage();
      if (e.code === 'KeyE') {
        if (this.buildSystem.active) { this.buildSystem.rotate(Math.PI / 8); }
        else this.tryInteract();
      }
      if (e.code === 'KeyB') {
        if (this.zone === 'surface') {
          const on = this.buildSystem.toggle();
          this.updateBuildHud();
          this.audio.playUiClick();
          this.hud.addKillFeed(on ? 'İNŞA MODU AÇIK ([1-7] PARÇA · [Q/E] DÖNDÜR · SOL TIK KUR)' : 'İNŞA MODU KAPALI', false);
        } else {
          this.hud.addKillFeed('İNŞA MODU YÜZEYDE ([B]) KULLANILABİLİR', true);
        }
      }
      if (e.code === 'KeyV') this.voice.setPttHeld(true);
      if (e.code === 'KeyQ') {
        if (this.buildSystem.active) {
          this.buildSystem.rotate(-Math.PI / 8);
        } else {
          this.listenMode = true;
          this.audio.playListenToggle(true);
          this.hud.setListenMode(true);
        }
      }
      if (e.code === 'ControlLeft') this.crouching = !this.crouching;
      if (e.code === 'KeyM') {
        const next = !this.audio.muted;
        this.audio.setMuted(next);
        const lbl = this.hud.el.btnMute.querySelector('.tac-label');
        if (lbl) lbl.textContent = next ? 'TÜM SES: KAPALI' : 'TÜM SES: AÇIK';
      }
      if (e.code === 'KeyN') {
        const next = !this.audio.musicMuted;
        this.audio.setMusicMuted(next);
        const lbl = this.hud.el.btnMusic.querySelector('.tac-label');
        if (lbl) lbl.textContent = next ? 'MÜZİK: KAPALI' : 'MÜZİK: AÇIK';
      }
    });

    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyV') this.voice.setPttHeld(false);
      if (e.code === 'KeyQ' && this.listenMode) {
        this.listenMode = false;
        this.audio.playListenToggle(false);
        this.hud.setListenMode(false);
      }
    });

    document.addEventListener('wheel', (e) => {
      if (!this.locked || !this.started) return;
      if (this.buildSystem.active) {
        this.buildSystem.rotate(e.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12);
        return;
      }
      const order = ['rifle', 'shotgun', 'pistol'];
      const idx = order.indexOf(this.activeWeaponId);
      const next = order[(idx + (e.deltaY > 0 ? 1 : 2)) % order.length];
      this.switchWeapon(next);
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const mult = this.settings?.sens ?? 1.0;
      const sens = (this.ads ? 0.0013 : 0.0021) * mult;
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
            this.hud.el.victoryOverlay.classList.contains('hidden') &&
            e.target === this.renderer.domElement) {
          this.requestLock();
        }
        return;
      }
      if (e.button === 0) {
        if (this.buildSystem.active) {
          this.placeSelectedStructure();
          return;
        }
        this.firing = true;
        this.semiLock = false;
      }
      if (e.button === 2) this.ads = true;
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.firing = false;
        this.semiLock = false;
      }
      if (e.button === 2) this.ads = false;
    });

    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  requestLock() {
    this.renderer.domElement.requestPointerLock?.();
  }

  switchWeapon(id) {
    if (id === this.activeWeaponId || !WEAPONS[id]) return;
    this.activeWeaponId = id;
    this.isReloading = false;
    this.weapon.setWeapon(id, true);
    this.audio.playWeaponSwitch();
  }

  craftBandage() {
    if (this.supplies.alcohol >= 1 && this.supplies.rag >= 1) {
      this.supplies.alcohol--;
      this.supplies.rag--;
      this.supplies.bandages++;
      this.audio.playCraft();
      this.hud.addKillFeed('ÜRETİLDİ: +1 SARGI BEZİ', false);
    } else {
      this.hud.addKillFeed('GEREKLİ: 1 ALKOL + 1 BEZ', true);
    }
  }

  tryInteract() {
    if (!this.alive) return;

    // 0. Exit vehicle if driving
    if (this.inVehicleId) {
      const car = this.vehiclesState.find((v) => v.id === this.inVehicleId);
      if (car) {
        this.pos.set(car.x - Math.cos(car.yaw) * 2.2, GAME_CONFIG.PLAYER_HEIGHT, car.z + Math.sin(car.yaw) * 2.2);
        this.network.sendVehicleUpdate({ id: car.id, x: car.x, z: car.z, yaw: car.yaw, lights: car.lights, driverId: null });
      }
      this.inVehicleId = null;
      this.carSpeed = 0;
      this.weapon.root.visible = true;
      return;
    }

    // 0b. Enter nearby drivable vehicle on surface
    if (this.zone === 'surface') {
      for (const v of this.vehiclesState) {
        if (Math.hypot(v.x - this.pos.x, v.z - this.pos.z) < 3.6) {
          this.inVehicleId = v.id;
          this.carSpeed = 0;
          this.yaw = v.yaw;
          this.weapon.root.visible = false;
          this.network.sendVehicleUpdate({ id: v.id, x: v.x, z: v.z, yaw: v.yaw, lights: v.lights, driverId: this.network.id });
          this.audio.playDoorToggle(true);
          return;
        }
      }

      // 0c. Toggle nearby hinged building door
      for (const d of this.doorsState) {
        if (!d.broken && Math.hypot(d.x - this.pos.x, d.z - this.pos.z) < 3.5) {
          this.network.sendDoorToggle(d.id);
          return;
        }
      }
    }

    // 1. Check crosshair-hovered pickup first (true diegetic look-to-loot!)
    const pk = this.getHoveredPickup();
    if (pk) {
      this.network.sendPickupCollect(pk.data.id);
      this.grantPickup(pk.data.type);
      this.hoveredPickup = null;
      return;
    }

    // 2. Check active story objective node (bunker OR surface!)
    if (this.activeNodeId) {
      const nodeList = this.zone === 'surface' ? SURFACE_STORY_NODES : STORY_NODES;
      const node = nodeList.find((n) => n.id === this.activeNodeId);
      if (node && Math.hypot(node.x - this.pos.x, node.z - this.pos.z) < 3.8) {
        this.audio.playObjectiveChime();
        this.network.sendStoryInteract(node.id);
        return;
      }
    }

    // 3. Check lore datapad
    for (const pad of LORE_PADS) {
      if (Math.hypot(pad.x - this.pos.x, pad.z - this.pos.z) < 2.6) {
        this.readLorePads.add(pad.id);
        this.audio.playRadioSquelch();
        this.hud.showRadio(`${pad.title} — ${pad.speaker}`, pad.text, 7500);
        return;
      }
    }
  }

  updateBuildHud() {
    const p = this.buildSystem.selectedPiece;
    const cost = [
      p.costWood ? `${p.costWood} TAHTA` : '',
      p.costScrap ? `${p.costScrap} HURDA` : ''
    ].filter(Boolean).join(' + ');
    this.hud.setBuildBar(this.buildSystem.active, `${p.label} (${cost || 'ÜCRETSİZ'})`);
  }

  placeSelectedStructure() {
    if (!this.buildSystem.active) return;
    const p = this.buildSystem.selectedPiece;
    if (!this.buildSystem.canPlace) {
      this.hud.addKillFeed('YETERSİZ MALZEME!', true);
      return;
    }
    const localSt = {
      id: `local_${Date.now()}`,
      type: p.id,
      x: +this.buildSystem.previewPos.x.toFixed(2),
      y: +this.buildSystem.previewPos.y.toFixed(2),
      z: +this.buildSystem.previewPos.z.toFixed(2),
      yaw: +this.buildSystem.rotationY.toFixed(3),
      hp: p.hp,
      maxHp: p.hp
    };
    this.supplies.wood -= p.costWood;
    this.supplies.scrap -= p.costScrap;
    this.hud.updateScrap(this.supplies.scrap, this.supplies.wood, this.supplies.bandages);
    this.audio.playBuild();
    // Instant local feedback so placement feels snappy!
    const built = this.buildSystem.buildPieceGroup(localSt);
    this.buildSystem.root.add(built.group);
    this.buildSystem.meshes.set(localSt.id, built);
    this.network.sendPlaceStructure({
      type: localSt.type,
      x: localSt.x,
      y: localSt.y,
      z: localSt.z,
      yaw: localSt.yaw
    });
    this.hud.addKillFeed(`KURULDU: ${p.label}`, false);
  }

  getHoveredPickup() {
    if (!this.pickups || this.zone !== 'bunker') return null;
    const list = this.pickups.getVisibleInteractables();
    if (list.length === 0) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.far = 3.8;
    const hits = this.raycaster.intersectObjects(list, false);
    if (hits.length > 0) {
      const pid = hits[0].object.userData?.pickupId;
      if (pid) return this.pickups.getById(pid);
    }
    return null;
  }

  grantPickup(type) {
    this.audio.playPickup();
    const cfg = PICKUP_TYPES[type];
    if (type === 'ammo') {
      this.ammoState.rifle.reserve = Math.min(WEAPONS.rifle.reserveMax, this.ammoState.rifle.reserve + 45);
      this.ammoState.shotgun.reserve = Math.min(WEAPONS.shotgun.reserveMax, this.ammoState.shotgun.reserve + 10);
      this.ammoState.pistol.reserve = Math.min(WEAPONS.pistol.reserveMax, this.ammoState.pistol.reserve + 24);
      this.supplies.scrap = (this.supplies.scrap || 0) + 2;
    } else if (type === 'bandage') {
      this.supplies.bandages++;
    } else if (type === 'alcohol') {
      this.supplies.alcohol++;
      this.supplies.scrap = (this.supplies.scrap || 0) + 2;
    } else if (type === 'rag') {
      this.supplies.rag++;
      this.supplies.wood = (this.supplies.wood || 0) + 3;
    } else if (type === 'flare') {
      this.flareCount = Math.min(GAME_CONFIG.FLARE_MAX, this.flareCount + 1);
      this.supplies.wood = (this.supplies.wood || 0) + 2;
    }
    this.hud.updateScrap(this.supplies.scrap, this.supplies.wood, this.supplies.bandages);
    this.hud.addKillFeed(`ALINDI: ${cfg?.label || type}`, false);
  }

  tryBarricadeDoor() {
    if (!this.alive || this.zone !== 'surface') return;
    if ((this.supplies.scrap || 0) < 2) {
      this.hud.addKillFeed('BARİKAT İÇİN 2 HURDA GEREKLİ', true);
      return;
    }
    for (const d of this.doorsState) {
      if (Math.hypot(d.x - this.pos.x, d.z - this.pos.z) < 4.2) {
        this.supplies.scrap -= 2;
        this.hud.updateScrap(this.supplies.scrap);
        this.audio.playBuild();
        this.network.sendBarricadeDoor(d.id);
        this.hud.addKillFeed('KAPI BARİKATLANDI (-2 HURDA)', false);
        return;
      }
    }
  }

  tryPlaceDefense(type = 'turret') {
    if (!this.alive || this.zone !== 'surface') return;
    const cost = type === 'turret' ? 4 : 2;
    if ((this.supplies.scrap || 0) < cost) {
      this.hud.addKillFeed(`${type === 'turret' ? 'TARET' : 'DİKENLİ TEL'} İÇİN ${cost} HURDA GEREKLİ`, true);
      return;
    }
    const px = this.pos.x - Math.sin(this.yaw) * 2.2;
    const pz = this.pos.z - Math.cos(this.yaw) * 2.2;
    this.supplies.scrap -= cost;
    this.hud.updateScrap(this.supplies.scrap);
    this.audio.playBuild();
    this.network.sendPlaceDefense(type, px, pz);
    this.hud.addKillFeed(`${type === 'turret' ? 'OTOMATİK TARET' : 'DİKENLİ TEL'} KURULDU`, false);
  }

  updateStoryUI() {
    const stage = STORY_STAGES[this.storyStage] || STORY_STAGES[0];
    let objText = stage.objective;
    if (this.storyStage === 2 && this.hasSerum) {
      objText = 'Kırmızı Serumu Merkez Dezenfeksiyon Konsoluna kilitle [E].';
    } else if (this.storyStage === 5 && this.hasBattery && !this.hasFuel) {
      objText = 'Batarya alındı! Şimdi Köy Marketinden (DOĞU) yakıtı al [E].';
    }
    this.hud.setStory(stage.code, objText);
    this.map.powerOn = this.storyStage >= 1;
    this.map.setActiveStoryNode(this.zone === 'bunker' ? this.activeNodeId : null, this.storyStage);
    this.surfaceMap.setActiveStoryNode(this.zone === 'surface' ? this.activeNodeId : null, this.storyStage);
  }

  onVoiceAnnounce(data) {
    if (!data?.text) return;
    this.announcer.speak(data.speaker || 'KOMUTA', data.text);
  }

  setZone(zone) {
    const next = zone === 'surface' ? 'surface' : 'bunker';
    if (this.zone === next) return;
    this.zone = next;
    this.minimap?.setZone(next);
    const isSurface = next === 'surface';
    this.surfaceMap.setVisible(isSurface);
    // Toggle bunker-only ceiling/wall meshes cleanly
    this.scene.traverse((obj) => {
      if (obj === this.surfaceMap.root || this.surfaceMap.root.children.includes(obj)) return;
      if (obj.userData?.isBunker) obj.visible = !isSurface;
    });
    if (isSurface) {
      this.scene.background = new THREE.Color(0x1a222b);
      this.scene.fog = new THREE.FogExp2(0x1c242d, 0.015);
      this.renderer.toneMappingExposure = 1.05;
    } else {
      this.scene.background = new THREE.Color(0x090d11);
      this.scene.fog = new THREE.FogExp2(0x0c1015, 0.025);
      this.renderer.toneMappingExposure = 0.94;
    }
  }

  onZoneChanged(data) {
    // Clear bunker enemies when transitioning to the surface village
    for (const em of this.enemies.values()) this.scene.remove(em.group);
    this.enemies.clear();
    this.setZone(data.zone);
    // Hide bunker room geometry cleanly by toggling all top-level non-surface map groups
    const keepVisible = new Set([this.camera, this.surfaceMap.root, this.particles.points]);
    this.scene.children.forEach((child) => {
      if (data.zone === 'surface') {
        if (!keepVisible.has(child) && child !== this.surfaceMap.root && child.type !== 'Group') {
          child.visible = false;
        }
        if (child.isLight) child.visible = false;
        if (child.isMesh && child !== this.surfaceMap.root) child.visible = false;
      } else {
        child.visible = true;
      }
    });
    this.surfaceMap.setVisible(data.zone === 'surface');
    const me = (data.players || []).find((p) => p.id === this.network.id);
    if (me) {
      this.pos.set(me.x, GAME_CONFIG.PLAYER_HEIGHT, me.z);
      this.yaw = me.yaw || 0;
      this.hp = me.hp;
    }
    this.hud.showBanner('YÜZEY // KIZIL KÖY', 'EVLERİ YAĞMALA · KULEYİ AKTİFLEŞTİR', 3600);
    this.updateStoryUI();
  }

  triggerRadioForStage(stageNum) {
    const stage = STORY_STAGES[stageNum];
    if (!stage) return;
    this.announcer.speak(stage.radioSpeaker, stage.radioText);
  }

  onJoined(data) {
    this.pos.set(data.player.x, GAME_CONFIG.PLAYER_HEIGHT, data.player.z);
    this.yaw = data.player.yaw;
    this.hp = data.player.hp;
    this.alive = true;
    this.hostId = data.hostId || data.id;
    this.storyStage = data.storyStage ?? 0;
    this.hasSerum = !!data.hasSerum;
    this.activeNodeId = data.activeNodeId || 'gen_switch';
    this.updateStoryUI();
    this.hud.setLanInfo(data.lanIps, data.port);

    if (data.waveState === 'waiting') {
      this.inWaitingRoom = true;
      this.started = false;
      this.hud.showWaitingRoom();
    } else {
      // Joining an already-active match enters immediately
      this.inWaitingRoom = false;
      this.started = true;
      this.hud.showGame();
      this.requestLock();
      this.hud.showBanner(`DALGA ${data.wave}`, 'SEKTÖR-04 // OPERASYONA KATILDIN', 2600);
    }
  }

  onStoryUpdate(data) {
    const changed = data.stage !== this.storyStage;
    this.storyStage = data.stage;
    this.hasSerum = !!data.hasSerum;
    this.hasBattery = !!data.hasBattery;
    this.hasFuel = !!data.hasFuel;
    this.activeNodeId = data.activeNodeId;
    this.evacTimer = data.evacTimer || 0;
    this.updateStoryUI();
    if (changed) {
      this.audio.playObjectiveChime();
      const st = STORY_STAGES[data.stage];
      if (st) this.hud.showBanner(st.code, st.title, 3200);
    }
  }

  onPickupTaken(data) {
    // Immediate visual removal via snapshot sync
    const entry = this.pickups.meshes.get(data.pickupId);
    if (entry) entry.group.visible = false;
  }

  onWaveStart(data) {
    this.audio.playWaveHorn();
    this.flareCount = Math.min(GAME_CONFIG.FLARE_MAX, this.flareCount + 1);
    this.ammoState.rifle.reserve = Math.min(WEAPONS.rifle.reserveMax, this.ammoState.rifle.reserve + 45);
    this.ammoState.shotgun.reserve = Math.min(WEAPONS.shotgun.reserveMax, this.ammoState.shotgun.reserve + 8);
    this.hud.showBanner(`DALGA ${data.wave}`, `${data.total} TEHDİT YAKLAŞIYOR`, 3000);
  }

  onWaveCleared(data) {
    this.hud.showBanner(`DALGA ${data.wave} TEMİZLENDİ`, `SONRAKİ DALGA ${data.nextIn} SN`, 3200);
  }

  onEnemySpawn(data) {
    if (this.enemies.has(data.id)) return;
    const em = new EnemyMesh(data.id, data.type);
    em.group.position.set(data.x, 0, data.z);
    em.targetPos.set(data.x, 0, data.z);
    em.setListenMode(this.listenMode);
    this.scene.add(em.group);
    this.enemies.set(data.id, em);

    const dist = Math.hypot(data.x - this.pos.x, data.z - this.pos.z);
    if (Math.random() < 0.52) this.audio.playEnemyScream(dist, false);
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
      this.audio.playGunshot(dist, data.weapon || 'rifle');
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
    if (flare.ownerId !== this.network.id) this.audio.playFlareThrow();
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
    this.ammoState.rifle.mag = WEAPONS.rifle.magSize;
    this.hud.showBanner('YENİDEN KONUŞLANDIN', '', 2000);
  }

  onGameOver(data) {
    this.alive = false;
    this.firing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.showGameOver(data.wave);
  }

  onVictory(data) {
    this.firing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.audio.playObjectiveChime();
    this.hud.showVictory(data);
  }

  onMatchReset() {
    for (const em of this.enemies.values()) this.scene.remove(em.group);
    this.enemies.clear();
    if (this.zone !== 'bunker') {
      this.scene.children.forEach((child) => { child.visible = true; });
      this.surfaceMap.setVisible(false);
      this.setZone('bunker');
    }
    this.hp = GAME_CONFIG.PLAYER_MAX_HP;
    this.alive = true;
    this.ammoState.rifle = { mag: WEAPONS.rifle.magSize, reserve: 150 };
    this.ammoState.shotgun = { mag: WEAPONS.shotgun.magSize, reserve: 32 };
    this.ammoState.pistol = { mag: WEAPONS.pistol.magSize, reserve: 90 };
    this.supplies = { bandages: 1, alcohol: 1, rag: 1 };
    this.flareCount = GAME_CONFIG.FLARE_MAX;
    this.hud.hideGameOver();
  }

  onServerState(state) {
    this.evacTimer = state.evacTimer || 0;
    if (state.hostId) this.hostId = state.hostId;
    if (state.zone && state.zone !== this.zone) {
      this.onZoneChanged({ zone: state.zone, players: state.players });
    }
    if (typeof state.dayTime === 'number') this.dayTime = state.dayTime;
    if (typeof state.dayCount === 'number') this.dayCount = state.dayCount;
    this.hud.updateClock(this.dayCount, this.dayTime);
    if (state.helicopter) {
      this.helicopterState = state.helicopter;
      this.surfaceMap.helicopter.syncState(state.helicopter);
    }
    if (Array.isArray(state.defenses)) {
      this.surfaceMap.syncDefenses(state.defenses);
    }
    if (Array.isArray(state.structures)) {
      this.buildSystem.syncStructures(state.structures);
    }
    this.baseCore = state.baseCore || null;
    this.hud.updateScrap(this.supplies.scrap, this.supplies.wood, this.supplies.bandages);
    if (Array.isArray(state.doors)) {
      this.doorsState = state.doors;
      this.surfaceMap.syncDoors(state.doors);
    }
    if (Array.isArray(state.vehicles)) {
      this.vehiclesState = state.vehicles;
      this.surfaceMap.syncVehicles(
        state.vehicles.filter((v) => v.id !== this.inVehicleId)
      );
    }
    this.hud.updateWave(state.wave, state.remaining, this.evacTimer);
    this.hud.updateSquad(state.players, this.network.id);

    if (state.waveState === 'waiting' && this.inWaitingRoom) {
      this.hud.updateWaitingRoom(state.players, this.hostId, this.network.id);
    } else if (state.waveState !== 'waiting' && this.inWaitingRoom) {
      this.onMatchStarted();
    }

    if (Array.isArray(state.pickups)) {
      this.pickups.syncActive(state.pickups);
    }
    if (typeof state.storyStage === 'number' && state.storyStage !== this.storyStage) {
      this.storyStage = state.storyStage;
      this.hasSerum = !!state.hasSerum;
      this.activeNodeId = state.activeNodeId;
      this.updateStoryUI();
    }

    const playerIds = state.players.map((p) => p.id);
    this.voice.syncPlayers(playerIds, this.network.id);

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
      rp.setSpeaking(!!p.speaking);
    }
    for (const [id, rp] of this.remotePlayers) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(rp.group);
        this.remotePlayers.delete(id);
      }
    }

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
    const w = this.currentWeapon;
    const am = this.currentAmmo;
    if (this.isReloading || am.mag >= w.magSize || am.reserve <= 0 || !this.alive) return;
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
      x: origin.x, y: origin.y, z: origin.z,
      vx: vel.x, vy: vel.y, vz: vel.z
    });
  }

  fireWeapon() {
    const w = this.currentWeapon;
    const am = this.currentAmmo;
    if (this.isReloading || !this.alive) return;
    if (!w.auto && this.semiLock) return;

    if (am.mag <= 0) {
      this.audio.playEmptyClick();
      this.fireTimer = 0.25;
      this.startReload();
      return;
    }

    if (!w.auto) this.semiLock = true;
    am.mag--;
    this.fireTimer = w.fireRate;
    if (w.id === 'rifle') this.weapon.updateAmmoDisplay(am.mag, w.magSize);
    this.weapon.triggerFire(w.id);
    this.audio.playGunshot(0, w.soundType);
    this.postFX.addChromaticKick(w.id === 'shotgun' ? 0.011 : w.id === 'pistol' ? 0.002 : 0.0045);
    this.shakeAmt = Math.min(0.08, this.shakeAmt + (w.id === 'shotgun' ? 0.045 : 0.016));
    this.fireSpreadKick = Math.min(18, this.fireSpreadKick + (w.id === 'shotgun' ? 11 : w.id === 'pistol' ? 4.5 : 6.5));

    // Camera recoil
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + w.recoilPitch * (this.ads ? 0.58 : 1),
      -Math.PI * 0.46,
      Math.PI * 0.46
    );
    this.yaw += (Math.random() - 0.5) * w.recoilYaw * (this.ads ? 0.5 : 1);

    // Eject brass casing
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const ejectPos = this.weapon.getMuzzleWorldPosition().addScaledVector(right, 0.08);
    this.particles.spawnShellCasing(ejectPos, right);

    const enemyMeshes = Array.from(this.enemies.values()).map((em) => em.group);
    const muzzleWorld = this.weapon.getMuzzleWorldPosition();
    let anyHit = false;
    let anyHead = false;
    let lastEnd = muzzleWorld.clone().add(new THREE.Vector3(0, 0, -25));

    const spread = this.ads ? w.spreadAds : w.spreadBase;
    for (let p = 0; p < w.pellets; p++) {
      const ndc = new THREE.Vector2(
        (Math.random() - 0.5) * spread * 2,
        (Math.random() - 0.5) * spread * 2
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      this.raycaster.far = w.range;

      const activeColliders = this.zone === 'surface' ? this.surfaceMap.colliders : this.map.colliders;
      const wallHits = this.raycaster.intersectObjects(activeColliders, false);
      const enemyHits = this.raycaster.intersectObjects(enemyMeshes, true);
      const wallDist = wallHits.length > 0 ? wallHits[0].distance : Infinity;
      const enemyHit = enemyHits.length > 0 && enemyHits[0].distance < wallDist ? enemyHits[0] : null;

      let tracerEnd = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 42);
      if (enemyHit) {
        tracerEnd = enemyHit.point.clone();
        const enemyId = enemyHit.object.userData?.enemyId;
        const isHead = enemyHit.object.userData?.part === 'head';
        const dmg = Math.round(w.damage * (isHead ? w.headshotMult : 1));
        const em = this.enemies.get(enemyId);
        if (em) em.triggerHitFlash();
        this.particles.spawnBloodBurst(enemyHit.point, this.raycaster.ray.direction, isHead ? 10 : 5, isHead);
        anyHit = true;
        if (isHead) anyHead = true;
        if (enemyId) {
          this.network.sendEnemyHit({
            enemyId, damage: dmg, headshot: isHead,
            dirX: this.raycaster.ray.direction.x, dirZ: this.raycaster.ray.direction.z
          });
        }
      } else if (wallHits.length > 0) {
        tracerEnd = wallHits[0].point.clone();
        const n = wallHits[0].face?.normal?.clone() || new THREE.Vector3(0, 1, 0);
        this.particles.spawnWallSparks(wallHits[0].point, n, 3);
      }

      if (p < 3) this.particles.spawnTracer(muzzleWorld, tracerEnd, w.tracerColor);
      lastEnd = tracerEnd;
    }

    if (anyHit) {
      this.audio.playHitMarker(anyHead);
      this.hud.triggerHitMarker(anyHead);
    }

    this.network.sendShoot({
      weapon: w.id,
      ox: muzzleWorld.x, oy: muzzleWorld.y, oz: muzzleWorld.z,
      ex: lastEnd.x, ey: lastEnd.y, ez: lastEnd.z
    });
  }

  updateContextActions(dt) {
    let prompt = '';
    let actionLabel = '';
    let actionRatio = 0;

    // 1. Hold H to heal with bandage (TLOU style)
    if (this.keys.has('KeyH') && this.alive && this.supplies.bandages > 0 && this.hp < 99) {
      this.healTimer += dt;
      if (this.healTimer > 0.1 && this.healTimer < 0.16) this.audio.playHealWrap();
      actionLabel = 'SARGI SARILIYOR...';
      actionRatio = this.healTimer / GAME_CONFIG.HEAL_TIME;
      if (this.healTimer >= GAME_CONFIG.HEAL_TIME) {
        this.healTimer = 0;
        this.supplies.bandages--;
        this.hp = Math.min(GAME_CONFIG.PLAYER_MAX_HP, this.hp + GAME_CONFIG.HEAL_AMOUNT);
        this.network.sendHeal(GAME_CONFIG.HEAL_AMOUNT);
        this.audio.playPickup();
      }
    } else {
      this.healTimer = 0;
    }

    // 2. Check downed teammate to revive (Hold E)
    let downedNear = null;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.isAlive && Math.hypot(rp.group.position.x - this.pos.x, rp.group.position.z - this.pos.z) < GAME_CONFIG.REVIVE_RANGE) {
        downedNear = rp;
        break;
      }
    }
    if (downedNear && this.alive) {
      prompt = `[E BASILI TUT] ${downedNear.name} KALDIR`;
      if (this.keys.has('KeyE')) {
        this.reviveTimer += dt;
        actionLabel = `${downedNear.name} KALDIRILIYOR...`;
        actionRatio = this.reviveTimer / GAME_CONFIG.REVIVE_TIME;
        if (this.reviveTimer >= GAME_CONFIG.REVIVE_TIME) {
          this.reviveTimer = 0;
          this.network.sendReviveTeammate(downedNear.id);
          this.audio.playObjectiveChime();
        }
      } else {
        this.reviveTimer = 0;
      }
    } else {
      this.reviveTimer = 0;
    }

    // 3. Crosshair hover pickup prompt (shows ONLY when aiming the 4-line crosshair at the item!)
    if (!prompt) {
      this.hoveredPickup = this.getHoveredPickup();
      if (this.hoveredPickup) prompt = `[E] ${this.hoveredPickup.cfg.label} AL`;
    } else {
      this.hoveredPickup = null;
    }

    // 3b. Door & vehicle prompts on surface
    if (!prompt && this.inVehicleId) {
      prompt = '[E] ARAÇTAN İN · [WASD] SÜR · [SPACE] FREN · [F] FAR';
    }
    if (!prompt && this.zone === 'surface') {
      for (const v of this.vehiclesState) {
        if (Math.hypot(v.x - this.pos.x, v.z - this.pos.z) < 3.6) {
          prompt = '[E] ARACA BİN';
          break;
        }
      }
    }
    if (!prompt && this.zone === 'surface') {
      for (const d of this.doorsState) {
        if (!d.broken && Math.hypot(d.x - this.pos.x, d.z - this.pos.z) < 3.5) {
          const pct = Math.round((d.hp / d.maxHp) * 100);
          prompt = `[E] KAPIYI ${d.open ? 'KAPAT' : 'AÇ'} · DAYANIKLILIK %${pct}`;
          break;
        }
      }
    }

    // 4. Story node prompt (bunker or surface)
    if (!prompt && this.activeNodeId) {
      const nodeList = this.zone === 'surface' ? SURFACE_STORY_NODES : STORY_NODES;
      const node = nodeList.find((n) => n.id === this.activeNodeId);
      if (node && Math.hypot(node.x - this.pos.x, node.z - this.pos.z) < 3.8) {
        prompt = node.label;
      }
    }

    // 5. Lore pad prompt
    if (!prompt) {
      for (const pad of LORE_PADS) {
        if (Math.hypot(pad.x - this.pos.x, pad.z - this.pos.z) < 2.6) {
          prompt = `[E] ${pad.title}`;
          break;
        }
      }
    }

    this.hud.setInteractPrompt(prompt);
    this.hud.setActionProgress(actionLabel, actionRatio);
  }

  updatePlayer(dt) {
    if (!this.started || !this.locked || !this.alive) return;

    // Drivable Vehicle physics on the surface city!
    if (this.inVehicleId) {
      const car = this.vehiclesState.find((v) => v.id === this.inVehicleId);
      if (car) {
        const accel = this.keys.has('KeyW') ? 16 : this.keys.has('KeyS') ? -11 : 0;
        if (accel !== 0) {
          this.carSpeed += accel * dt;
        } else {
          this.carSpeed *= Math.max(0, 1 - dt * 2.4);
        }
        if (this.keys.has('Space')) {
          this.carSpeed *= Math.max(0, 1 - dt * 6.5);
        }
        this.carSpeed = THREE.MathUtils.clamp(this.carSpeed, -9, 19);

        const steer = (this.keys.has('KeyA') ? 1 : 0) - (this.keys.has('KeyD') ? 1 : 0);
        if (Math.abs(this.carSpeed) > 0.35) {
          const dir = this.carSpeed >= 0 ? 1 : -1;
          car.yaw += steer * dir * dt * 1.9;
        }

        const nx = car.x - Math.sin(car.yaw) * this.carSpeed * dt;
        const nz = car.z - Math.cos(car.yaw) * this.carSpeed * dt;
        const res = resolveBoxListCollisions(SURFACE_BOXES, nx, nz, 1.35, 1.2, this.doorsState);
        if (Math.hypot(res.x - nx, res.z - nz) > 0.08) this.carSpeed *= 0.4;
        car.x = res.x;
        car.z = res.z;
        car.lights = this.flashlightOn;

        // Run over zombies at speed!
        if (Math.abs(this.carSpeed) > 4.5) {
          for (const em of this.enemies.values()) {
            if (Math.hypot(em.group.position.x - car.x, em.group.position.z - car.z) < 2.2) {
              this.network.sendVehicleHitEnemy(em.id, this.network.id);
              this.shakeAmt = Math.min(0.08, this.shakeAmt + 0.025);
            }
          }
        }

        const entry = this.surfaceMap.vehicleMeshes.get(car.id);
        if (entry) {
          entry.group.position.set(car.x, 0, car.z);
          entry.group.rotation.y = car.yaw;
          entry.headBeam.intensity = car.lights ? 38 : 0;
        }

        this.pos.set(car.x, 1.55, car.z);
        this.yaw = car.yaw;
        this.updateContextActions(dt);

        this.netSyncTimer -= dt;
        if (this.netSyncTimer <= 0) {
          this.netSyncTimer = 0.05;
          this.network.sendVehicleUpdate({ id: car.id, x: car.x, z: car.z, yaw: car.yaw, lights: car.lights, driverId: this.network.id });
          this.network.sendState({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, pitch: this.pitch, flashlight: this.flashlightOn });
        }
      }
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();

    if (this.keys.has('KeyW')) move.add(forward);
    if (this.keys.has('KeyS')) move.sub(forward);
    if (this.keys.has('KeyD')) move.add(right);
    if (this.keys.has('KeyA')) move.sub(right);

    const isMoving = move.lengthSq() > 0.001;
    const wantsSprint = this.keys.has('ShiftLeft') && isMoving && !this.ads && !this.crouching && !this.listenMode && this.stamina > 8;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 26);
    } else {
      this.stamina = Math.min(GAME_CONFIG.PLAYER_MAX_STAMINA, this.stamina + dt * 18);
    }

    const speed = this.listenMode
      ? 2.2
      : this.crouching
        ? GAME_CONFIG.PLAYER_CROUCH_SPEED
        : wantsSprint
          ? GAME_CONFIG.PLAYER_SPRINT_SPEED
          : this.ads
            ? 3.4
            : GAME_CONFIG.PLAYER_SPEED;

    if (isMoving) {
      move.normalize();
      this.pos.x += move.x * speed * dt;
      this.pos.z += move.z * speed * dt;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0 && this.onGround) {
        this.stepTimer = wantsSprint ? 0.28 : this.crouching ? 0.62 : 0.44;
        this.audio.playFootstep(wantsSprint);
      }
    }

    // Smooth crouch eye height
    const targetEye = this.crouching ? GAME_CONFIG.PLAYER_CROUCH_HEIGHT : GAME_CONFIG.PLAYER_HEIGHT;
    this.eyeHeight = THREE.MathUtils.lerp(this.eyeHeight, targetEye, Math.min(1, dt * 10));

    if (this.keys.has('Space') && this.onGround) {
      this.velY = GAME_CONFIG.JUMP_SPEED;
      this.onGround = false;
      this.crouching = false;
    }
    // Ground height follows procedural 1200m terrain when on the surface!
    const groundY = this.zone === 'surface' ? getTerrainHeight(this.pos.x, this.pos.z) : 0;
    const minY = groundY + this.eyeHeight;
    this.velY -= GAME_CONFIG.GRAVITY * dt;
    this.pos.y += this.velY * dt;
    if (this.pos.y <= minY) {
      this.pos.y = minY;
      this.velY = 0;
      this.onGround = true;
    }

    const resolved = this.zone === 'surface'
      ? resolveBoxListCollisions(ALL_SURFACE_BOXES, this.pos.x, this.pos.z, GAME_CONFIG.PLAYER_RADIUS, this.eyeHeight, this.doorsState)
      : resolveCircleCollisions(this.pos.x, this.pos.z, GAME_CONFIG.PLAYER_RADIUS);
    this.pos.x = THREE.MathUtils.clamp(resolved.x, -WORLD_HALF + 25, WORLD_HALF - 25);
    this.pos.z = THREE.MathUtils.clamp(resolved.z, -WORLD_HALF + 25, WORLD_HALF - 25);

    // Update free-placement ghost preview
    this.buildSystem.updatePreview(this.camera, this.supplies);

    // Sector / Biome location indicator update
    const sector = this.zone === 'surface'
      ? getBiomeName(this.pos.x, this.pos.z)
      : getSectorName(this.pos.x, this.pos.z);
    if (sector !== this.lastSector) {
      this.lastSector = sector;
      this.hud.setSector(sector);
    }

    // Reload timer
    const w = this.currentWeapon;
    const am = this.currentAmmo;
    if (this.isReloading) {
      this.reloadElapsed += dt;
      const p = this.reloadElapsed / w.reloadTime;
      if (p > 0.52 && this.reloadStage === 0) {
        this.reloadStage = 1;
        this.audio.playReload('in');
      } else if (p > 0.84 && this.reloadStage === 1) {
        this.reloadStage = 2;
        this.audio.playReload('rack');
      }
      if (this.reloadElapsed >= w.reloadTime) {
        const needed = w.magSize - am.mag;
        const load = Math.min(needed, am.reserve);
        am.mag += load;
        am.reserve -= load;
        this.isReloading = false;
        if (w.id === 'rifle') this.weapon.updateAmmoDisplay(am.mag, w.magSize);
      }
    }

    this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.firing && this.fireTimer <= 0 && this.healTimer <= 0) {
      this.fireWeapon();
    }

    // Smooth ADS FOV zoom per weapon (only updateProjectionMatrix when changed — fixes sprint lag!)
    const targetFov = this.ads ? w.adsFov : wantsSprint ? 80 : this.listenMode ? 70 : 75;
    const nextFov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 11));
    if (Math.abs(nextFov - this.camera.fov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.weapon.update(dt, {
      isMoving,
      isSprinting: wantsSprint,
      isADS: this.ads,
      isCrouching: this.crouching,
      reloadDuration: w.reloadTime
    });

    this.updateContextActions(dt);

    this.fireSpreadKick = Math.max(0, this.fireSpreadKick - dt * 36);
    const spreadPx = (this.ads ? 2 : wantsSprint ? 17 : isMoving ? 11 : w.id === 'shotgun' ? 14 : 7) + this.fireSpreadKick;
    this.hud.updateCrosshairSpread(spreadPx);
    this.hud.updateVitals(this.hp, GAME_CONFIG.PLAYER_MAX_HP, this.stamina, GAME_CONFIG.PLAYER_MAX_STAMINA, this.alive, this.supplies);
    this.hud.updateWeapon(w, am.mag, am.reserve, this.flareCount, this.flashlightOn, this.isReloading, this.reloadElapsed / w.reloadTime, this.ads);
    this.audio.updateHeartbeat(dt, this.hp);
    this.voice.update();

    this.netSyncTimer -= dt;
    if (this.netSyncTimer <= 0) {
      this.netSyncTimer = 0.05;
      this.network.sendState({
        x: this.pos.x, z: this.pos.z,
        yaw: this.yaw, pitch: this.pitch,
        flashlight: this.flashlightOn
      });
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    // Update Listen Mode enemy silhouettes & follow surface terrain height
    for (const em of this.enemies.values()) {
      em.setListenMode(this.listenMode);
      em.update(dt);
      if (this.zone === 'surface') {
        em.group.position.y = getTerrainHeight(em.group.position.x, em.group.position.z);
      }
    }
    for (const rp of this.remotePlayers.values()) {
      rp.update(dt, this.elapsed);
    }

    // Dynamic music intensity based on enemy proximity & evacuation state
    let nearestEnemy = 99;
    for (const em of this.enemies.values()) {
      nearestEnemy = Math.min(nearestEnemy, Math.hypot(em.group.position.x - this.pos.x, em.group.position.z - this.pos.z));
    }
    const targetMusicIntensity = this.storyStage === 3 ? 1.0 : Math.max(0, Math.min(1, 1 - (nearestEnemy - 5) / 18));
    this.audio.updateMusic(dt, this.started ? targetMusicIntensity : 0.1);

    if (this.started) {
      this.updatePlayer(dt);
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 0.35);
      const sx = (Math.random() - 0.5) * this.shakeAmt;
      const sy = (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      // Live breathing dark corridor/atrium camera framed for left-aligned menu
      const breathX = Math.sin(this.elapsed * 0.32) * 0.55;
      const breathY = Math.sin(this.elapsed * 0.72) * 0.11;
      const driftZ = Math.cos(this.elapsed * 0.22) * 0.65;
      this.camera.position.set(-4.2 + breathX, 2.05 + breathY, 9.8 + driftZ);
      this.camera.lookAt(2.8 + Math.sin(this.elapsed * 0.25) * 0.6, 1.45, -1.5);
      this.voice.update();
    }
    this.hud.updateMicVu(this.voice.getLevel());

    if (this.zone === 'surface') {
      this.surfaceMap.applyDayNight(this.dayTime, this.scene);
      this.surfaceMap.update(this.elapsed, dt);
      const heli = this.helicopterState;
      if (heli && heli.phase !== 'idle') {
        const hd = Math.hypot(heli.x - this.pos.x, heli.y - this.pos.y, heli.z - this.pos.z);
        this.audio.updateHelicopterAudio(dt, hd, true);
      } else {
        this.audio.updateHelicopterAudio(dt, 999, false);
      }
    } else {
      this.map.update(this.elapsed, dt);
      this.audio.updateHelicopterAudio(dt, 999, false);
    }
    this.flares.update(dt, this.elapsed);
    this.pickups.update(this.elapsed);
    this.particles.update(dt);

    if (this.started) {
      this.minimap?.render({
        zone: this.zone,
        playerPos: this.pos,
        playerYaw: this.yaw,
        remotePlayers: this.remotePlayers,
        enemies: this.enemies,
        activeNodeId: this.activeNodeId,
        pickups: this.pickups,
        listenMode: this.listenMode,
        elapsed: this.elapsed
      });
    }

    const hpRatio = this.alive ? this.hp / GAME_CONFIG.PLAYER_MAX_HP : 0;
    this.postFX.render(this.elapsed, dt, hpRatio, this.listenMode);
  }
}
