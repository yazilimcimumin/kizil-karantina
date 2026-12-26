import * as THREE from 'three';

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fin(canvas, rx = 1, ry = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class CityTextures {
  constructor() {
    this.asphalt = this.createWetAsphaltPBR(2, 12);
    this.ground = this.createCityGroundPBR(18, 18);
    this.sidewalk = this.createConcreteSidewalkPBR(1, 14);
    this.brick = this.createBrickPBR(3, 2);
    this.plaster = this.createPlasterPBR(3, 2);
    this.corrugated = this.createCorrugatedPBR(4, 2);
    this.wood = this.createWoodPlankPBR(2, 1);
    this.rust = this.createRustedMetalPBR(2, 2);
    this.helipad = this.createHelipadTexture();
  }

  createWetAsphaltPBR(rx = 1, ry = 1) {
    const rand = mulberry32(101);
    const aC = makeCanvas(512, 512);
    const rC = makeCanvas(512, 512);
    const bC = makeCanvas(512, 512);
    const a = aC.getContext('2d');
    const r = rC.getContext('2d');
    const b = bC.getContext('2d');

    a.fillStyle = '#212428';
    a.fillRect(0, 0, 512, 512);
    r.fillStyle = '#d4d4d4'; // mostly matte dry asphalt
    r.fillRect(0, 0, 512, 512);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 512, 512);

    // Aggregate gravel grain
    for (let i = 0; i < 6500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const sz = 1 + rand() * 2.2;
      const v = 24 + Math.floor(rand() * 34);
      a.fillStyle = `rgb(${v},${v},${v + 2})`;
      a.fillRect(x, y, sz, sz);
      const bv = 90 + Math.floor(rand() * 80);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, sz, sz);
    }

    // Wet puddles (low roughness = glossy wet reflection, slightly darker albedo, flatter bump)
    for (let i = 0; i < 6; i++) {
      const px = 60 + rand() * 390;
      const py = 60 + rand() * 390;
      const rad = 44 + rand() * 72;
      const rg = r.createRadialGradient(px, py, rad * 0.2, px, py, rad);
      rg.addColorStop(0, 'rgba(18,18,18,0.96)');
      rg.addColorStop(0.7, 'rgba(42,42,42,0.85)');
      rg.addColorStop(1, 'rgba(212,212,212,0)');
      r.fillStyle = rg;
      r.beginPath();
      r.arc(px, py, rad, 0, Math.PI * 2);
      r.fill();

      const ag = a.createRadialGradient(px, py, rad * 0.1, px, py, rad);
      ag.addColorStop(0, 'rgba(8,10,13,0.48)');
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = ag;
      a.beginPath();
      a.arc(px, py, rad, 0, Math.PI * 2);
      a.fill();

      const bg = b.createRadialGradient(px, py, 0, px, py, rad);
      bg.addColorStop(0, 'rgba(128,128,128,0.9)');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      b.fillStyle = bg;
      b.beginPath();
      b.arc(px, py, rad, 0, Math.PI * 2);
      b.fill();
    }

    // Cracks
    a.strokeStyle = 'rgba(8,8,10,0.82)';
    b.strokeStyle = 'rgba(18,18,18,0.9)';
    a.lineWidth = 2.2;
    b.lineWidth = 2.6;
    for (let i = 0; i < 11; i++) {
      let x = rand() * 512;
      let y = rand() * 512;
      a.beginPath(); b.beginPath();
      a.moveTo(x, y); b.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (rand() - 0.5) * 68;
        y += (rand() - 0.5) * 68;
        a.lineTo(x, y); b.lineTo(x, y);
      }
      a.stroke(); b.stroke();
    }

    return {
      map: fin(aC, rx, ry, true),
      roughnessMap: fin(rC, rx, ry, false),
      bumpMap: fin(bC, rx, ry, false)
    };
  }

  createCityGroundPBR(rx = 12, ry = 12) {
    const rand = mulberry32(202);
    const aC = makeCanvas(512, 512);
    const bC = makeCanvas(512, 512);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');

    a.fillStyle = '#2a2e25';
    a.fillRect(0, 0, 512, 512);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 512, 512);

    // Dead grass & ash dirt patches
    for (let i = 0; i < 48; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rad = 18 + rand() * 64;
      const g = a.createRadialGradient(x, y, 0, x, y, rad);
      const tone = i % 3 === 0 ? 'rgba(54,50,40,0.45)' : i % 3 === 1 ? 'rgba(36,46,34,0.42)' : 'rgba(26,28,26,0.45)';
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = g;
      a.beginPath();
      a.arc(x, y, rad, 0, Math.PI * 2);
      a.fill();
    }
    for (let i = 0; i < 4500; i++) {
      const v = 60 + Math.floor(rand() * 120);
      b.fillStyle = `rgb(${v},${v},${v})`;
      b.fillRect(rand() * 512, rand() * 512, 2.5, 2.5);
    }

    return { map: fin(aC, rx, ry, true), bumpMap: fin(bC, rx, ry, false) };
  }

  createConcreteSidewalkPBR(rx = 1, ry = 10) {
    const rand = mulberry32(303);
    const aC = makeCanvas(512, 512);
    const bC = makeCanvas(512, 512);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');

    a.fillStyle = '#62666a';
    a.fillRect(0, 0, 512, 512);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, 512, 512);

    // Concrete slab grid joints
    a.strokeStyle = 'rgba(20,22,24,0.68)';
    b.strokeStyle = '#202020';
    a.lineWidth = 4; b.lineWidth = 5;
    for (let y = 0; y <= 512; y += 128) {
      a.beginPath(); a.moveTo(0, y); a.lineTo(512, y); a.stroke();
      b.beginPath(); b.moveTo(0, y); b.lineTo(512, y); b.stroke();
    }
    for (let x = 0; x <= 512; x += 256) {
      a.beginPath(); a.moveTo(x, 0); a.lineTo(x, 512); a.stroke();
      b.beginPath(); b.moveTo(x, 0); b.lineTo(x, 512); b.stroke();
    }

    // Grime & moss edge stains
    for (let i = 0; i < 2400; i++) {
      const dark = rand() > 0.4;
      a.fillStyle = dark ? `rgba(22,24,22,${0.04 + rand() * 0.1})` : `rgba(170,175,180,${0.03 + rand() * 0.08})`;
      a.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 2 + rand() * 4);
    }

    return { map: fin(aC, rx, ry, true), bumpMap: fin(bC, rx, ry, false) };
  }

  createBrickPBR(rx = 2, ry = 2) {
    const rand = mulberry32(404);
    const aC = makeCanvas(512, 512);
    const bC = makeCanvas(512, 512);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');

    // Mortar base
    a.fillStyle = '#5c5852';
    a.fillRect(0, 0, 512, 512);
    b.fillStyle = '#303030';
    b.fillRect(0, 0, 512, 512);

    const bw = 64;
    const bh = 28;
    const rows = Math.ceil(512 / bh);
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let x = -bw; x < 512 + bw; x += bw) {
        const bx = x + off + 3;
        const by = r * bh + 3;
        const shade = 0.72 + rand() * 0.45;
        const rr = Math.floor(112 * shade);
        const gg = Math.floor(60 * shade);
        const bb = Math.floor(48 * shade);
        a.fillStyle = `rgb(${rr},${gg},${bb})`;
        a.fillRect(bx, by, bw - 6, bh - 6);

        const bv = 175 + Math.floor(rand() * 50);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.fillRect(bx, by, bw - 6, bh - 6);
      }
    }

    // Rain grime streaks
    for (let i = 0; i < 32; i++) {
      a.fillStyle = `rgba(18,16,14,${0.08 + rand() * 0.16})`;
      a.fillRect(rand() * 512, 0, 6 + rand() * 20, 512);
    }

    return { map: fin(aC, rx, ry, true), bumpMap: fin(bC, rx, ry, false) };
  }

  createPlasterPBR(rx = 2, ry = 2) {
    const rand = mulberry32(505);
    const aC = makeCanvas(512, 512);
    const bC = makeCanvas(512, 512);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');

    a.fillStyle = '#9b968c';
    a.fillRect(0, 0, 512, 512);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 512, 512);

    // Water-damaged plaster mottling
    for (let i = 0; i < 52; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rad = 16 + rand() * 60;
      const g = a.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(60,58,52,0.34)' : 'rgba(188,184,174,0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = g;
      a.beginPath();
      a.arc(x, y, rad, 0, Math.PI * 2);
      a.fill();
    }

    // Bottom damp moss strip
    const damp = a.createLinearGradient(0, 380, 0, 512);
    damp.addColorStop(0, 'rgba(30,36,28,0)');
    damp.addColorStop(1, 'rgba(26,34,24,0.58)');
    a.fillStyle = damp;
    a.fillRect(0, 380, 512, 132);

    for (let i = 0; i < 3200; i++) {
      const v = 90 + Math.floor(rand() * 80);
      b.fillStyle = `rgb(${v},${v},${v})`;
      b.fillRect(rand() * 512, rand() * 512, 3, 3);
    }

    return { map: fin(aC, rx, ry, true), bumpMap: fin(bC, rx, ry, false) };
  }

  createCorrugatedPBR(rx = 3, ry = 1) {
    const aC = makeCanvas(256, 256);
    const bC = makeCanvas(256, 256);
    const rC = makeCanvas(256, 256);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');
    const r = rC.getContext('2d');

    for (let x = 0; x < 256; x++) {
      const w = 0.5 + 0.5 * Math.sin((x / 16) * Math.PI * 2);
      const col = Math.floor(62 + w * 46);
      a.fillStyle = `rgb(${col},${col + 4},${col + 6})`;
      a.fillRect(x, 0, 1, 256);
      const bv = Math.floor(60 + w * 180);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, 0, 1, 256);
      const rv = Math.floor(110 + (1 - w) * 65);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(x, 0, 1, 256);
    }

    // Rust patches along base
    const rand = mulberry32(606);
    for (let i = 0; i < 24; i++) {
      const gx = rand() * 256;
      const gy = 140 + rand() * 116;
      const g = a.createRadialGradient(gx, gy, 0, gx, gy, 14 + rand() * 24);
      g.addColorStop(0, 'rgba(110,48,22,0.58)');
      g.addColorStop(1, 'rgba(110,48,22,0)');
      a.fillStyle = g;
      a.beginPath(); a.arc(gx, gy, 36, 0, Math.PI * 2); a.fill();
    }

    return {
      map: fin(aC, rx, ry, true),
      bumpMap: fin(bC, rx, ry, false),
      roughnessMap: fin(rC, rx, ry, false)
    };
  }

  createWoodPlankPBR(rx = 1, ry = 1) {
    const rand = mulberry32(707);
    const aC = makeCanvas(256, 256);
    const bC = makeCanvas(256, 256);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');

    a.fillStyle = '#68472e';
    a.fillRect(0, 0, 256, 256);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 42) {
      a.fillStyle = `rgba(${78 + Math.floor(rand() * 38)},${52 + Math.floor(rand() * 24)},${32 + Math.floor(rand() * 16)},1)`;
      a.fillRect(0, y + 2, 256, 38);
      // Grain lines
      a.fillStyle = 'rgba(30,18,10,0.22)';
      for (let g = 0; g < 6; g++) {
        a.fillRect(0, y + 4 + rand() * 34, 256, 1.5);
      }
      // Plank seam
      a.fillStyle = '#1c120a';
      a.fillRect(0, y, 256, 2);
      b.fillStyle = '#1c1c1c';
      b.fillRect(0, y, 256, 3);
    }

    return { map: fin(aC, rx, ry, true), bumpMap: fin(bC, rx, ry, false) };
  }

  createRustedMetalPBR(rx = 1, ry = 1) {
    const rand = mulberry32(808);
    const aC = makeCanvas(256, 256);
    const rC = makeCanvas(256, 256);
    const a = aC.getContext('2d');
    const r = rC.getContext('2d');

    a.fillStyle = '#484d52';
    a.fillRect(0, 0, 256, 256);
    r.fillStyle = '#707070';
    r.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 42; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rad = 8 + rand() * 32;
      const g = a.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(116,52,26,0.68)');
      g.addColorStop(1, 'rgba(116,52,26,0)');
      a.fillStyle = g;
      a.beginPath(); a.arc(x, y, rad, 0, Math.PI * 2); a.fill();

      const rg = r.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(235,235,235,0.85)');
      rg.addColorStop(1, 'rgba(110,110,110,0)');
      r.fillStyle = rg;
      r.beginPath(); r.arc(x, y, rad, 0, Math.PI * 2); r.fill();
    }

    return { map: fin(aC, rx, ry, true), roughnessMap: fin(rC, rx, ry, false) };
  }

  createTowerFacadePBR(baseHex = '#52575e', rows = 7, cols = 4, seed = 11) {
    const rand = mulberry32(seed * 97);
    const aC = makeCanvas(256, 512);
    const bC = makeCanvas(256, 512);
    const eC = makeCanvas(256, 512);
    const a = aC.getContext('2d');
    const b = bC.getContext('2d');
    const e = eC.getContext('2d');

    a.fillStyle = baseHex;
    a.fillRect(0, 0, 256, 512);
    b.fillStyle = '#c8c8c8';
    b.fillRect(0, 0, 256, 512);
    e.fillStyle = '#000000';
    e.fillRect(0, 0, 256, 512);

    // Rain streaks
    for (let i = 0; i < 36; i++) {
      a.fillStyle = `rgba(14,16,18,${0.08 + rand() * 0.16})`;
      a.fillRect(rand() * 256, 0, 4 + rand() * 14, 512);
    }

    const rh = 512 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      // Concrete slab band
      a.fillStyle = 'rgba(22,24,28,0.42)';
      a.fillRect(0, r * rh, 256, 5);
      b.fillStyle = '#ffffff';
      b.fillRect(0, r * rh, 256, 6);

      for (let col = 0; col < cols; col++) {
        const wx = col * cw + 12;
        const wy = r * rh + 13;
        const ww = cw - 24;
        const wh = rh - 22;
        const lit = rand() < 0.16;
        const broken = rand() < 0.3;

        a.fillStyle = lit ? '#e5b262' : broken ? '#0c0d10' : '#1b2630';
        a.fillRect(wx, wy, ww, wh);
        b.fillStyle = '#202020';
        b.fillRect(wx, wy, ww, wh);

        if (lit) {
          e.fillStyle = '#d99848';
          e.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }

        // Window frame & crossbars
        a.strokeStyle = 'rgba(180,188,196,0.34)';
        a.lineWidth = 2;
        a.strokeRect(wx, wy, ww, wh);
        a.fillStyle = 'rgba(26,30,34,0.72)';
        a.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        a.fillRect(wx, wy + wh * 0.55 - 1, ww, 2);
      }
    }

    return {
      map: fin(aC, 1, 1, true),
      bumpMap: fin(bC, 1, 1, false),
      emissiveMap: fin(eC, 1, 1, true)
    };
  }

  createHelipadTexture() {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#24272b';
    ctx.fillRect(0, 0, 512, 512);

    // Concrete grime speckles
    const rand = mulberry32(909);
    for (let i = 0; i < 3200; i++) {
      const v = 30 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * 512, rand() * 512, 2.5, 2.5);
    }

    // Outer dashed safety border
    ctx.strokeStyle = '#d9b53b';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 476, 476);

    // Yellow landing circle
    ctx.strokeStyle = '#e8c547';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(256, 256, 186, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp white "H"
    ctx.fillStyle = '#eef2f5';
    ctx.fillRect(156, 128, 38, 256);
    ctx.fillRect(318, 128, 38, 256);
    ctx.fillRect(156, 237, 200, 38);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
