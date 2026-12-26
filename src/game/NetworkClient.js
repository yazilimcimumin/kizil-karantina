import { io } from 'socket.io-client';

export class NetworkClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.socket = null;
    this.id = null;
    this.connected = false;
  }

  connect(playerName, serverUrl = '') {
    const cleanUrl = (serverUrl || '').trim();
    if (this.socket && this.lastUrl === cleanUrl) {
      this.socket.emit('join', { name: playerName });
      return;
    }

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    this.lastUrl = cleanUrl;
    const opts = { transports: ['websocket', 'polling'] };
    this.socket = cleanUrl ? io(cleanUrl, opts) : io(opts);

    this.socket.on('connect', () => {
      this.connected = true;
      this.id = this.socket.id;
      this.socket.emit('join', { name: playerName });
      this.handlers.onConnect?.();
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      this.handlers.onDisconnect?.();
    });

    this.socket.on('joined', (data) => {
      this.id = data.id;
      this.handlers.onJoined?.(data);
    });

    this.socket.on('roomFull', (data) => this.handlers.onRoomFull?.(data));
    this.socket.on('state', (data) => this.handlers.onState?.(data));
    this.socket.on('waveStart', (data) => this.handlers.onWaveStart?.(data));
    this.socket.on('waveCleared', (data) => this.handlers.onWaveCleared?.(data));
    this.socket.on('enemySpawn', (data) => this.handlers.onEnemySpawn?.(data));
    this.socket.on('enemyKilled', (data) => this.handlers.onEnemyKilled?.(data));
    this.socket.on('playerFired', (data) => this.handlers.onPlayerFired?.(data));
    this.socket.on('flareSpawned', (data) => this.handlers.onFlareSpawned?.(data));
    this.socket.on('playerDamaged', (data) => this.handlers.onPlayerDamaged?.(data));
    this.socket.on('playerDowned', (data) => this.handlers.onPlayerDowned?.(data));
    this.socket.on('playerRespawned', (data) => this.handlers.onPlayerRespawned?.(data));
    this.socket.on('gameOver', (data) => this.handlers.onGameOver?.(data));
    this.socket.on('matchReset', (data) => this.handlers.onMatchReset?.(data));
    this.socket.on('matchStarted', (data) => this.handlers.onMatchStarted?.(data));
    this.socket.on('zoneChanged', (data) => this.handlers.onZoneChanged?.(data));
    this.socket.on('voiceAnnounce', (data) => this.handlers.onVoiceAnnounce?.(data));
    this.socket.on('doorToggled', (data) => this.handlers.onDoorToggled?.(data));
    this.socket.on('doorDamaged', (data) => this.handlers.onDoorDamaged?.(data));
    this.socket.on('heliBoardUpdate', (data) => this.handlers.onHeliBoardUpdate?.(data));
    this.socket.on('matchContinuedEndless', (data) => this.handlers.onMatchContinuedEndless?.(data));

    // Story, Pickup & Victory events
    this.socket.on('storyUpdate', (data) => this.handlers.onStoryUpdate?.(data));
    this.socket.on('pickupTaken', (data) => this.handlers.onPickupTaken?.(data));
    this.socket.on('victory', (data) => this.handlers.onVictory?.(data));

    // Voice signaling
    this.socket.on('voiceOffer', (data) => this.handlers.onVoiceOffer?.(data));
    this.socket.on('voiceAnswer', (data) => this.handlers.onVoiceAnswer?.(data));
    this.socket.on('voiceIce', (data) => this.handlers.onVoiceIce?.(data));
    this.socket.on('voiceSpeaking', (data) => this.handlers.onVoiceSpeaking?.(data));
  }

  sendState(state) {
    if (this.connected) this.socket.emit('playerState', state);
  }

  sendShoot(data) {
    if (this.connected) this.socket.emit('shoot', data);
  }

  sendEnemyHit(data) {
    if (this.connected) this.socket.emit('enemyHit', data);
  }

  sendThrowFlare(data) {
    if (this.connected) this.socket.emit('throwFlare', data);
  }

  sendStoryInteract(nodeId) {
    if (this.connected) this.socket.emit('storyInteract', { nodeId });
  }

  sendPickupCollect(pickupId) {
    if (this.connected) this.socket.emit('pickupCollect', { pickupId });
  }

  sendHeal(amount) {
    if (this.connected) this.socket.emit('playerHeal', { amount });
  }

  sendReviveTeammate(targetId) {
    if (this.connected) this.socket.emit('reviveTeammate', { targetId });
  }

  sendRestart() {
    if (this.connected) this.socket.emit('restartMatch');
  }

  sendStartMatch() {
    if (this.connected) this.socket.emit('startMatch');
  }

  sendDoorToggle(doorId) {
    if (this.connected) this.socket.emit('doorToggle', { doorId });
  }

  sendVehicleUpdate(data) {
    if (this.connected) this.socket.emit('vehicleUpdate', data);
  }

  sendVehicleHitEnemy(enemyId, driverId) {
    if (this.connected) this.socket.emit('vehicleHitEnemy', { enemyId, driverId });
  }

  sendBarricadeDoor(doorId) {
    if (this.connected) this.socket.emit('barricadeDoor', { doorId });
  }

  sendPlaceDefense(type, x, z) {
    if (this.connected) this.socket.emit('placeDefense', { type, x, z });
  }

  sendContinueEndless() {
    if (this.connected) this.socket.emit('continueEndless');
  }

  sendPlaceStructure(data) {
    if (this.connected) this.socket.emit('placeStructure', data);
  }

  sendRepairStructure(id) {
    if (this.connected) this.socket.emit('repairStructure', { id });
  }
}
