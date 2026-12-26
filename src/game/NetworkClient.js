import { io } from 'socket.io-client';

export class NetworkClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.socket = null;
    this.id = null;
    this.connected = false;
  }

  connect(playerName) {
    if (this.socket) {
      this.socket.emit('join', { name: playerName });
      return;
    }

    this.socket = io({
      transports: ['websocket', 'polling']
    });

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

  sendRestart() {
    if (this.connected) this.socket.emit('restartMatch');
  }
}
