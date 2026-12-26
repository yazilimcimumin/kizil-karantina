import { MAP_BOXES, MAP_HALF, STORY_NODES } from '../../server/mapData.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
  }

  worldToMap(x, z, size) {
    const pad = 10;
    const span = size - pad * 2;
    return {
      x: pad + ((x + MAP_HALF) / (MAP_HALF * 2)) * span,
      y: pad + ((z + MAP_HALF) / (MAP_HALF * 2)) * span
    };
  }

  render({ playerPos, playerYaw, remotePlayers, enemies, activeNodeId, pickups, listenMode, elapsed }) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const scale = (w - 20) / (MAP_HALF * 2);

    ctx.clearRect(0, 0, w, h);

    // Dark tactical radar backing
    ctx.fillStyle = 'rgba(5, 8, 12, 0.80)';
    ctx.fillRect(0, 0, w, h);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const step = w / 4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(w, i * step);
      ctx.stroke();
    }

    // Draw actual facility walls & obstacles from mapData
    for (const b of MAP_BOXES) {
      const p = this.worldToMap(b.x, b.z, w);
      const bw = Math.max(1.5, b.w * scale);
      const bd = Math.max(1.5, b.d * scale);
      if (b.type === 'outer' || b.type === 'wall' || b.type === 'pillar') {
        ctx.fillStyle = 'rgba(215, 228, 240, 0.34)';
      } else if (b.type === 'evacdoor') {
        ctx.fillStyle = 'rgba(66, 230, 149, 0.72)';
      } else {
        ctx.fillStyle = 'rgba(130, 150, 170, 0.24)';
      }
      ctx.fillRect(p.x - bw * 0.5, p.y - bd * 0.5, bw, bd);
    }

    // Subtle room labels
    ctx.fillStyle = 'rgba(220, 232, 244, 0.42)';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = [
      { t: 'TAHLİYE', x: 0, z: -26 },
      { t: 'MERKEZ', x: 0, z: 0 },
      { t: 'JEN', x: -24.5, z: 0 },
      { t: 'LAB-A', x: 24.5, z: 0 },
      { t: 'DEPO', x: 0, z: 25 }
    ];
    for (const lb of labels) {
      const lp = this.worldToMap(lb.x, lb.z, w);
      ctx.fillText(lb.t, lp.x, lp.y);
    }

    // Collectibles (subtle tiny dots)
    if (pickups) {
      for (const entry of pickups.meshes.values()) {
        if (!entry.group.visible) continue;
        const pp = this.worldToMap(entry.group.position.x, entry.group.position.z, w);
        ctx.fillStyle = 'rgba(56, 232, 198, 0.55)';
        ctx.fillRect(pp.x - 1.2, pp.y - 1.2, 2.4, 2.4);
      }
    }

    // Player coordinate
    const me = this.worldToMap(playerPos.x, playerPos.z, w);

    // Active Story Objective marker + dashed guiding line!
    if (activeNodeId) {
      const node = STORY_NODES.find((n) => n.id === activeNodeId);
      if (node) {
        const np = this.worldToMap(node.x, node.z, w);

        // Dashed path indicator line from player to objective
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(240, 180, 41, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(me.x, me.y);
        ctx.lineTo(np.x, np.y);
        ctx.stroke();
        ctx.restore();

        // Pulsing ring
        const pulse = 5 + Math.sin(elapsed * 5.2) * 2.5;
        ctx.strokeStyle = '#f0b429';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(np.x, np.y, pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Objective diamond
        ctx.fillStyle = '#f0b429';
        ctx.save();
        ctx.translate(np.x, np.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }

    // Enemies (within 20m, or ALL in Listen Mode!)
    if (enemies) {
      for (const em of enemies.values()) {
        const ex = em.group.position.x;
        const ez = em.group.position.z;
        const d = Math.hypot(ex - playerPos.x, ez - playerPos.z);
        if (!listenMode && d > 20) continue;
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
    // Note: in Three.js, forward is (-sin(yaw), -cos(yaw))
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

    // Compass North indicator
    ctx.fillStyle = 'rgba(255, 42, 60, 0.85)';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('K', w / 2, 7);

    // Subtle crisp frame border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
}
