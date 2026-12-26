import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { GAME_CONFIG } from '../shared/constants.js';
import { GameLoop } from './gameLoop.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

// Load local .env safely if present (never commit .env to git!)
const envPath = path.join(rootDir, '.env');
if (existsSync(envPath)) {
  try {
    const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {
    // ignore unreadable .env
  }
}

const app = express();
app.use(express.json({ limit: '128kb' }));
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
    wave: game.wave,
    storyStage: game.storyStage,
    ttsReady: !!process.env.GEMINI_API_KEY
  });
});

// Helper: wrap raw PCM16 mono 24kHz buffer into playable WAV container
function pcmToWav(pcmBuf, sampleRate = 24000, channels = 1, bitDepth = 16) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * (bitDepth / 8);
  const blockAlign = channels * (bitDepth / 8);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

const ttsCache = new Map();

app.post('/api/tts', async (req, res) => {
  const key = process.env.GEMINI_API_KEY;
  const text = String(req.body?.text || '').trim().slice(0, 420);
  const speaker = String(req.body?.speaker || '').toUpperCase();
  if (!key || !text) {
    res.status(503).json({ error: 'TTS_UNAVAILABLE' });
    return;
  }

  const voiceName = speaker.includes('SİSTEM')
    ? 'Fenrir'
    : speaker.includes('YILMAZ')
      ? 'Charon'
      : 'Orus';

  const cacheKey = `${voiceName}:${text}`;
  if (ttsCache.has(cacheKey)) {
    res.setHeader('Content-Type', 'audio/wav');
    res.send(ttsCache.get(cacheKey));
    return;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(key)}`;
    const apiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Aşağıdaki Türkçe telsiz mesajını ciddi, soğukkanlı, sinematik bir taktiksel radyo sesiyle oku:\n"${text}"`
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      })
    });

    if (!apiRes.ok) {
      res.status(502).json({ error: 'GEMINI_TTS_ERROR', status: apiRes.status });
      return;
    }

    const json = await apiRes.json();
    const part = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!part?.data) {
      res.status(502).json({ error: 'EMPTY_AUDIO' });
      return;
    }

    const raw = Buffer.from(part.data, 'base64');
    const wav = part.mimeType && part.mimeType.includes('wav') ? raw : pcmToWav(raw, 24000);
    if (ttsCache.size > 40) ttsCache.clear();
    ttsCache.set(cacheKey, wav);

    res.setHeader('Content-Type', 'audio/wav');
    res.send(wav);
  } catch {
    res.status(502).json({ error: 'TTS_NETWORK_ERROR' });
  }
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
      waveState: game.waveState,
      hostId: game.hostId,
      storyStage: game.storyStage,
      hasSerum: game.hasSerum,
      activeNodeId: game.getActiveStoryNodeId(),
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

  socket.on('storyInteract', (data) => {
    if (data?.nodeId) game.handleStoryInteract(socket.id, data.nodeId);
  });

  socket.on('pickupCollect', (data) => {
    if (data?.pickupId) game.handlePickupCollect(socket.id, data.pickupId);
  });

  socket.on('doorToggle', (data) => {
    if (data?.doorId) game.handleDoorToggle(socket.id, data.doorId);
  });

  socket.on('vehicleUpdate', (data) => {
    if (data?.id) game.handleVehicleUpdate(socket.id, data);
  });

  socket.on('vehicleHitEnemy', (data) => {
    if (data?.enemyId) game.handleVehicleHitEnemy(data);
  });

  socket.on('barricadeDoor', (data) => {
    if (data?.doorId) game.handleBarricadeDoor(socket.id, data.doorId);
  });

  socket.on('placeDefense', (data) => {
    if (data) game.handlePlaceDefense(socket.id, data);
  });

  socket.on('continueEndless', () => {
    game.handleContinueEndless();
  });

  socket.on('placeStructure', (data) => {
    if (data) game.handlePlaceStructure(socket.id, data);
  });

  socket.on('repairStructure', (data) => {
    if (data?.id) game.handleRepairStructure(socket.id, data.id);
  });

  socket.on('playerHeal', (data) => {
    if (data) game.handlePlayerHeal(socket.id, data.amount);
  });

  socket.on('reviveTeammate', (data) => {
    if (data?.targetId) game.handleReviveTeammate(socket.id, data.targetId);
  });

  socket.on('restartMatch', () => {
    game.handlePlayerRespawnRequest(socket.id);
  });

  socket.on('startMatch', () => {
    game.startMatch(socket.id);
  });

  // WebRTC Peer-to-Peer Voice Chat signaling
  socket.on('voiceOffer', ({ to, offer }) => {
    if (to && offer) io.to(to).emit('voiceOffer', { from: socket.id, offer });
  });
  socket.on('voiceAnswer', ({ to, answer }) => {
    if (to && answer) io.to(to).emit('voiceAnswer', { from: socket.id, answer });
  });
  socket.on('voiceIce', ({ to, candidate }) => {
    if (to && candidate) io.to(to).emit('voiceIce', { from: socket.id, candidate });
  });
  socket.on('voiceSpeaking', ({ speaking }) => {
    const p = game.players.get(socket.id);
    if (p) p.speaking = !!speaking;
    socket.broadcast.emit('voiceSpeaking', { id: socket.id, speaking: !!speaking });
  });

  socket.on('disconnect', () => {
    const p = game.players.get(socket.id);
    if (p) console.log(`[LAN] Ayrıldı: ${p.name}`);
    game.removePlayer(socket.id);
  });
});

const PORT = Number(process.env.PORT) || GAME_CONFIG.PORT;
server.listen(PORT, GAME_CONFIG.HOST, () => {
  const ips = getLanAddresses();
  console.log('\n=================================================');
  console.log('   KIZIL KARANTİNA v2.0 — LAN Taktiksel FPS');
  console.log('=================================================');
  console.log(`  Yerel (Bu PC):    http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`  LAN (Arkadaşlar): http://${ip}:${PORT}`);
  });
  console.log(`  Kapasite:         ${GAME_CONFIG.MAX_PLAYERS} Oyuncu + Sesli Sohbet`);
  console.log('=================================================\n');
});
