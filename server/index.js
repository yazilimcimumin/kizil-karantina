import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { GAME_CONFIG } from '../shared/constants.js';
import { GameLoop } from './gameLoop.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const game = new GameLoop(io);
game.start();

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

app.get('/api/info', (req, res) => {
  res.json({
    title: GAME_CONFIG.TITLE,
    version: GAME_CONFIG.VERSION,
    port: PORT,
    lanIps: getLanAddresses(),
    players: game.players.size,
    maxPlayers: GAME_CONFIG.MAX_PLAYERS,
    wave: game.wave
  });
});

if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.status(200).send('<h1>KIZIL KARANTİNA Sunucusu Çalışıyor</h1><p>Lütfen <code>npm run build</code> veya <code>npm start</code> çalıştırın.</p>');
  });
}

io.on('connection', (socket) => {
  console.log(`[LAN] Bağlantı: ${socket.id}`);

  socket.on('join', (payload = {}) => {
    if (game.players.size >= GAME_CONFIG.MAX_PLAYERS) {
      socket.emit('roomFull', { max: GAME_CONFIG.MAX_PLAYERS });
      return;
    }
    const player = game.addPlayer(socket, payload.name);
    socket.emit('joined', {
      id: socket.id,
      player,
      wave: game.wave,
      lanIps: getLanAddresses(),
      port: PORT
    });
    console.log(`[LAN] Operatör katıldı: ${player.name} (${game.players.size}/${GAME_CONFIG.MAX_PLAYERS})`);
  });

  socket.on('playerState', (data) => {
    if (data) game.handlePlayerState(socket.id, data);
  });

  socket.on('shoot', (data) => {
    if (data) game.handlePlayerShoot(socket.id, data);
  });

  socket.on('enemyHit', (data) => {
    if (data) game.handleEnemyHit(socket.id, data);
  });

  socket.on('throwFlare', (data) => {
    if (data) game.handleFlareThrow(socket.id, data);
  });

  socket.on('restartMatch', () => {
    game.handlePlayerRespawnRequest(socket.id);
  });

  socket.on('disconnect', () => {
    const p = game.players.get(socket.id);
    if (p) {
      console.log(`[LAN] Ayrıldı: ${p.name}`);
    }
    game.removePlayer(socket.id);
  });
});

const PORT = Number(process.env.PORT) || GAME_CONFIG.PORT;
server.listen(PORT, GAME_CONFIG.HOST, () => {
  const ips = getLanAddresses();
  console.log('\n=================================================');
  console.log('   KIZIL KARANTİNA — LAN Taktiksel FPS Sunucusu');
  console.log('=================================================');
  console.log(`  Yerel (Bu PC):    http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`  LAN (Arkadaşlar): http://${ip}:${PORT}`);
  });
  console.log(`  Kapasite:         ${GAME_CONFIG.MAX_PLAYERS} Oyuncu`);
  console.log('=================================================\n');
});
