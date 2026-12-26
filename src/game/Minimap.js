import { MAP_BOXES, MAP_HALF, STORY_NODES } from '../../server/mapData.js';
import { SURFACE_BOXES, SURFACE_HALF, SURFACE_STORY_NODES } from '../../server/surfaceMapData.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.zone = 'bunker';
    this.staticCache = {};
    this.lastRender = 0;
  }

  setZone(zone) {
    this.zone = zone === 'surface' ? 'surface' : 'bunker';
  }

  getHalf() {
    return this.zone === 'surface' ? SURFACE_HALF : MAP_HALF;
  }

  worldToMap(x, z, size) {
    const pad = 10;
    const span = size - pad * 2;
    const half = this.getHalf();
    return {
      x: pad + ((x + half) / (half * 2)) * span,
      y: pad + ((z + half) / (half * 2)) * span
    };
  }

  getStaticLayer(size) {
    const key = `${this.zone}_${size}`;
    if (this.staticCache[key]) return this.staticCache[key];

    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d');
    const half = this.getHalf();
    const scale = (size - 20) / (half * 2);

    ctx.fillStyle = 'rgba(5, 8, 12, 0.82)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const step = size / 4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }

    const boxes = this.zone === 'surface' ? SURFACE_BOXES : MAP_BOXES;
    for (const b of boxes) {
      const p = this.worldToMap(b.x, b.z, size);
      const bw = Math.max(1.5, b.w * scale);
      const bd = Math.max(1.5, b.d * scale);
      if (b.type === 'outer' || b.type === 'wall' || b.type === 'pillar' || b.type === 'house' || b.type === 'fence') {
        ctx.fillStyle = 'rgba(215, 228, 240, 0.36)';
      } else if (b.type === 'evacdoor' || b.type === 'bunkerexit') {
        ctx.fillStyle = 'rgba(66, 230, 149, 0.72)';
      } else if (b.type === 'car') {
        ctx.fillStyle = 'rgba(240, 160, 80, 0.42)';
      } else {
        ctx.fillStyle = 'rgba(130, 150, 170, 0.24)';
      }
      ctx.fillRect(p.x - bw * 0.5, p.y - bd * 0.5, bw, bd);
    }

    ctx.fillStyle = 'rgba(220, 232, 244, 0.46)';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = this.zone === 'surface'
      ? [
          { t: 'HELİ', x: 0, z: -38 },
          { t: 'KULE', x: 0, z: -22 },
          { t: 'KLİNİK', x: -24, z: -2 },
          { t: 'MARKET', x: 24, z: -4 },
          { t: 'DEPO', x: 0, z: 26 }
        ]
      : [
          { t: 'TAHLİYE', x: 0, z: -26 },
          { t: 'MERKEZ', x: 0, z: 0 },
          { t: 'JEN', x: -24.5, z: 0 },
          { t: 'LAB-A', x: 24.5, z: 0 },
          { t: 'DEPO', x: 0, z: 25 }
        ];
    for (const lb of labels) {
      const lp = this.worldToMap(lb.x, lb.z, size);
      ctx.fillText(lb.t, lp.x, lp.y);
    }

    this.staticCache[key] = off;
    return off;
  }

  render({ playerPos, playerYaw, remotePlayers, enemies, activeNodeId, pickups, listenMode, elapsed, zone }) {
    if (!this.ctx || !this.canvas) return;
    if (zone && zone !== this.zone) this.setZone(zone);

    // Throttle minimap redraws to ~20 FPS for rock-solid sprint performance
    const now = performance.now();
    if (now - this.lastRender < 48) return;
    this.lastRender = now;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.getStaticLayer(w), 0, 0);

    // Collectibles
    if (pickups && this.zone === 'bunker') {
      for (const entry of pickups.meshes.values()) {
        if (!entry.group.visible) continue;
        const pp = this.worldToMap(entry.group.position.x, entry.group.position.z, w);
        ctx.fillStyle = 'rgba(56, 232, 198, 0.55)';
        ctx.fillRect(pp.x - 1.2, pp.y - 1.2, 2.4, 2.4);
      }
    }

    const me = this.worldToMap(playerPos.x, playerPos.z, w);
    const nodeList = this.zone === 'surface' ? SURFACE_STORY_NODES : STORY_NODES;

    // Active Story Objective marker + dashed guiding line
    if (activeNodeId) {
      const node = nodeList.find((n) => n.id === activeNodeId);
      if (node) {
        const np = this.worldToMap(node.x, node.z, w);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(240, 180, 41, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(me.x, me.y);
        ctx.lineTo(np.x, np.y);
        ctx.stroke();
        ctx.restore();

        const pulse = 5 + Math.sin(elapsed * 5.2) * 2.5;
        ctx.strokeStyle = '#f0b429';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(np.x, np.y, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f0b429';
        ctx.save();
        ctx.translate(np.x, np.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }

    // Enemies
    if (enemies) {
      for (const em of enemies.values()) {
        const ex = em.group.position.x;
        const ez = em.group.position.z;
        const d = Math.hypot(ex - playerPos.x, ez - playerPos.z);
        if (!listenMode && d > 24) continue;
        const ep = this.worldToMap(ex, ez, w);
        ctx.fillStyle = em.type === 'brute' ? '#ff0028' : '#ff2a3c';
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, em.type === 'brute' ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Remote teammates
    if (remotePlayers) {
      for (const rp of remotePlayers.values()) {
        const tp = this.worldToMap(rp.group.position.x, rp.group.position.z, w);
        ctx.fillStyle = rp.isAlive ? rp.color : '#ff2a3c';
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Player forward FOV cone & directional arrow
    const dirAngle = Math.atan2(-Math.cos(playerYaw), -Math.sin(playerYaw));
    ctx.save();
    ctx.translate(me.x, me.y);
    ctx.rotate(dirAngle);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, -0.52, 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 42, 60, 0.85)';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('K', w / 2, 7);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
}
