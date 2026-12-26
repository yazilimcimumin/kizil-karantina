import * as THREE from 'three';

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Deterministic pseudo-random generator for crisp repeatable procedural textures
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

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function addNoiseGrime(ctx, w, h, rand, amount = 1800, minA = 0.02, maxA = 0.09) {
  for (let i = 0; i < amount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 5;
    const dark = rand() > 0.35;
    ctx.fillStyle = dark
      ? `rgba(10,12,14,${minA + rand() * (maxA - minA)})`
      : `rgba(170,180,188,${minA * 0.6 + rand() * (maxA * 0.45)})`;
    ctx.fillRect(x, y, r, r);
  }
}

export class ProceduralTextures {
  constructor() {
    this.floor = this.createWetConcreteFloor();
    this.wall = this.createBunkerWall();
    this.metal = this.createRustedMetal();
    this.hazard = this.createHazardStripe();
    this.crate = this.createSupplyCrate();
    this.ceiling = this.createCeilingGrid();
    this.bloodDecal = this.createBloodDecal();
    this.particleGlow = this.createGlowSprite(false);
    this.smokeSprite = this.createGlowSprite(true);
    this.muzzleFlash = this.createMuzzleSprite();
  }

  createWetConcreteFloor() {
    const size = 512;
    const rand = mulberry32(101);
    const albedoC = makeCanvas(size, size);
    const roughC = makeCanvas(size, size);
    const bumpC = makeCanvas(size, size);

    const aCtx = albedoC.getContext('2d');
    const rCtx = roughC.getContext('2d');
    const bCtx = bumpC.getContext('2d');

    // Base dark damp concrete
    aCtx.fillStyle = '#25292d';
    aCtx.fillRect(0, 0, size, size);

    // Base roughness (~0.62 dry concrete)
    rCtx.fillStyle = '#9d9d9d';
    rCtx.fillRect(0, 0, size, size);

    // Base bump mid-gray
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Subtle concrete mottling patches
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 18 + rand() * 58;
      const shade = 28 + Math.floor(rand() * 24);
      const grad = aCtx.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, `rgba(${shade},${shade + 2},${shade + 4},0.35)`);
      grad.addColorStop(1, 'rgba(30,33,36,0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(x, y, rad, 0, Math.PI * 2);
      aCtx.fill();

      const bShade = 100 + Math.floor(rand() * 56);
      const bGrad = bCtx.createRadialGradient(x, y, 2, x, y, rad);
      bGrad.addColorStop(0, `rgba(${bShade},${bShade},${bShade},0.25)`);
      bGrad.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Tile / expansion joint grid (2x2 slabs per tile)
    const drawSeams = (ctx, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(size, 0);
      ctx.moveTo(0, size * 0.5); ctx.lineTo(size, size * 0.5);
      ctx.moveTo(0, 0); ctx.lineTo(0, size);
      ctx.moveTo(size * 0.5, 0); ctx.lineTo(size * 0.5, size);
      ctx.stroke();
    };
    drawSeams(aCtx, 'rgba(8,10,12,0.85)', 4);
    drawSeams(aCtx, 'rgba(70,76,82,0.25)', 1);
    drawSeams(bCtx, '#1f1f1f', 5);
    drawSeams(rCtx, '#d8d8d8', 4);

    // Fine aggregate & grime specks
    addNoiseGrime(aCtx, size, size, rand, 3200, 0.03, 0.14);
    addNoiseGrime(bCtx, size, size, rand, 2400, 0.04, 0.18);

    // Wet puddles (low roughness = glossy reflections of red sirens, muzzle flash & flashlight!)
    for (let i = 0; i < 9; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 38 + rand() * 88;
      const ry = 28 + rand() * 72;
      const rot = rand() * Math.PI;

      rCtx.save();
      rCtx.translate(x, y);
      rCtx.rotate(rot);
      const pGrad = rCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      pGrad.addColorStop(0, 'rgba(18,18,18,0.96)'); // ~0.07 roughness mirror puddle
      pGrad.addColorStop(0.62, 'rgba(38,38,38,0.88)');
      pGrad.addColorStop(1, 'rgba(155,155,155,0)');
      rCtx.fillStyle = pGrad;
      rCtx.scale(1, ry / rx);
      rCtx.beginPath();
      rCtx.arc(0, 0, rx, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();

      // Slightly darker wet tint on albedo
      aCtx.save();
      aCtx.translate(x, y);
      aCtx.rotate(rot);
      const waGrad = aCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      waGrad.addColorStop(0, 'rgba(8,10,12,0.45)');
      waGrad.addColorStop(0.7, 'rgba(12,15,18,0.25)');
      waGrad.addColorStop(1, 'rgba(12,15,18,0)');
      aCtx.fillStyle = waGrad;
      aCtx.scale(1, ry / rx);
      aCtx.beginPath();
      aCtx.arc(0, 0, rx, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    // Occasional dried dark blood & oil streaks
    for (let i = 0; i < 4; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      const br = 8 + rand() * 22;
      const bGrad = aCtx.createRadialGradient(bx, by, 1, bx, by, br);
      bGrad.addColorStop(0, 'rgba(82,12,12,0.58)');
      bGrad.addColorStop(0.6, 'rgba(48,8,8,0.32)');
      bGrad.addColorStop(1, 'rgba(48,8,8,0)');
      aCtx.fillStyle = bGrad;
      aCtx.beginPath();
      aCtx.arc(bx, by, br, 0, Math.PI * 2);
      aCtx.fill();
    }

    return {
      map: finalizeTexture(albedoC, 16, 16, true),
      roughnessMap: finalizeTexture(roughC, 16, 16, false),
      bumpMap: finalizeTexture(bumpC, 16, 16, false)
    };
  }

  createBunkerWall() {
    const size = 512;
    const rand = mulberry32(202);
    const albedoC = makeCanvas(size, size);
    const bumpC = makeCanvas(size, size);
    const roughC = makeCanvas(size, size);

    const aCtx = albedoC.getContext('2d');
    const bCtx = bumpC.getContext('2d');
    const rCtx = roughC.getContext('2d');

    // Industrial olive-slate bunker concrete gradient
    const baseGrad = aCtx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0, '#2a2f33');
    baseGrad.addColorStop(0.55, '#343a3e');
    baseGrad.addColorStop(0.84, '#272b2e');
    baseGrad.addColorStop(1, '#1a1d1f'); // wet base dark stain
    aCtx.fillStyle = baseGrad;
    aCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, size, size);

    // Concrete horizontal panel seams & tie-rod holes
    const rows = [0, 140, 290, 420];
    rows.forEach((ry) => {
      aCtx.fillStyle = 'rgba(12,14,16,0.72)';
      aCtx.fillRect(0, ry, size, 4);
      bCtx.fillStyle = '#242424';
      bCtx.fillRect(0, ry, size, 5);
    });
    [0, 256].forEach((rx) => {
      aCtx.fillStyle = 'rgba(12,14,16,0.68)';
      aCtx.fillRect(rx, 0, 3, size);
      bCtx.fillStyle = '#282828';
      bCtx.fillRect(rx, 0, 4, size);
    });

    // Subtle weathered yellow/black caution band near bottom third
    const bandY = 398;
    const bandH = 26;
    aCtx.save();
    aCtx.beginPath();
    aCtx.rect(0, bandY, size, bandH);
    aCtx.clip();
    aCtx.fillStyle = '#a87d1a';
    aCtx.fillRect(0, bandY, size, bandH);
    aCtx.fillStyle = '#181818';
    for (let sx = -bandH; sx < size + bandH; sx += 36) {
      aCtx.beginPath();
      aCtx.moveTo(sx, bandY + bandH);
      aCtx.lineTo(sx + 16, bandY + bandH);
      aCtx.lineTo(sx + 32, bandY);
      aCtx.lineTo(sx + 16, bandY);
      aCtx.closePath();
      aCtx.fill();
    }
    // Dirt fade over caution band
    aCtx.fillStyle = 'rgba(20,22,24,0.34)';
    aCtx.fillRect(0, bandY, size, bandH);
    aCtx.restore();

    // Vertical rust & water leak streaks
    for (let i = 0; i < 42; i++) {
      const sx = rand() * size;
      const sy = rand() * 340;
      const sh = 60 + rand() * 190;
      const sw = 2 + rand() * 8;
      const isRust = rand() > 0.48;
      const grad = aCtx.createLinearGradient(sx, sy, sx, sy + sh);
      if (isRust) {
        grad.addColorStop(0, 'rgba(92,42,18,0.42)');
        grad.addColorStop(1, 'rgba(92,42,18,0)');
      } else {
        grad.addColorStop(0, 'rgba(10,13,15,0.44)');
        grad.addColorStop(1, 'rgba(10,13,15,0)');
      }
      aCtx.fillStyle = grad;
      aCtx.fillRect(sx, sy, sw, sh);

      if (!isRust) {
        rCtx.fillStyle = 'rgba(48,48,48,0.4)';
        rCtx.fillRect(sx, sy, sw, sh);
      }
    }

    // Tie-rod bolt holes
    for (let py = 70; py < 400; py += 145) {
      for (let px = 64; px < size; px += 128) {
        aCtx.fillStyle = '#141719';
        aCtx.beginPath();
        aCtx.arc(px, py, 4.5, 0, Math.PI * 2);
        aCtx.fill();
        bCtx.fillStyle = '#111111';
        bCtx.beginPath();
        bCtx.arc(px, py, 5, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    addNoiseGrime(aCtx, size, size, rand, 3600, 0.03, 0.14);
    addNoiseGrime(bCtx, size, size, rand, 2400, 0.04, 0.16);

    return {
      map: finalizeTexture(albedoC, 1, 1, true),
      bumpMap: finalizeTexture(bumpC, 1, 1, false),
      roughnessMap: finalizeTexture(roughC, 1, 1, false)
    };
  }

  createRustedMetal() {
    const size = 256;
    const rand = mulberry32(303);
    const albedoC = makeCanvas(size, size);
    const bumpC = makeCanvas(size, size);
    const roughC = makeCanvas(size, size);

    const aCtx = albedoC.getContext('2d');
    const bCtx = bumpC.getContext('2d');
    const rCtx = roughC.getContext('2d');

    aCtx.fillStyle = '#383d40';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#6c6c6c';
    rCtx.fillRect(0, 0, size, size);

    // Brushed steel horizontal scratches
    for (let i = 0; i < 420; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 18 + rand() * 80;
      const bright = rand() > 0.5;
      aCtx.strokeStyle = bright ? 'rgba(130,140,148,0.14)' : 'rgba(16,18,20,0.18)';
      aCtx.lineWidth = 1;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + len, y + (rand() - 0.5) * 1.2);
      aCtx.stroke();
    }

    // Rust patches
    for (let i = 0; i < 38; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 10 + rand() * 34;
      const g = aCtx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(108,46,20,0.68)');
      g.addColorStop(0.6, 'rgba(72,30,14,0.34)');
      g.addColorStop(1, 'rgba(72,30,14,0)');
      aCtx.fillStyle = g;
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      const rg = rCtx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, 'rgba(230,230,230,0.85)');
      rg.addColorStop(1, 'rgba(108,108,108,0)');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Riveted border plate
    aCtx.strokeStyle = 'rgba(15,17,19,0.8)';
    aCtx.lineWidth = 4;
    aCtx.strokeRect(4, 4, size - 8, size - 8);
    bCtx.strokeStyle = '#d0d0d0';
    bCtx.lineWidth = 3;
    bCtx.strokeRect(10, 10, size - 20, size - 20);

    for (let p = 18; p < size; p += 36) {
      [[p, 14], [p, size - 14], [14, p], [size - 14, p]].forEach(([rx, ry]) => {
        aCtx.fillStyle = '#5c6368';
        aCtx.beginPath(); aCtx.arc(rx, ry, 3, 0, Math.PI * 2); aCtx.fill();
        bCtx.fillStyle = '#eeeeee';
        bCtx.beginPath(); bCtx.arc(rx, ry, 3, 0, Math.PI * 2); bCtx.fill();
      });
    }

    return {
      map: finalizeTexture(albedoC, 1, 1, true),
      bumpMap: finalizeTexture(bumpC, 1, 1, false),
      roughnessMap: finalizeTexture(roughC, 1, 1, false)
    };
  }

  createHazardStripe() {
    const size = 256;
    const rand = mulberry32(404);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4961a';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#151515';
    for (let x = -size; x < size * 2; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, size);
      ctx.lineTo(x + 24, size);
      ctx.lineTo(x + 24 + size, 0);
      ctx.lineTo(x + size, 0);
      ctx.closePath();
      ctx.fill();
    }
    addNoiseGrime(ctx, size, size, rand, 1200, 0.06, 0.22);
    return finalizeTexture(c, 4, 1, true);
  }

  createSupplyCrate() {
    const size = 256;
    const rand = mulberry32(505);
    const albedoC = makeCanvas(size, size);
    const bumpC = makeCanvas(size, size);
    const aCtx = albedoC.getContext('2d');
    const bCtx = bumpC.getContext('2d');

    aCtx.fillStyle = '#2d352e';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Outer recessed steel frame
    aCtx.strokeStyle = '#1a1f1b';
    aCtx.lineWidth = 22;
    aCtx.strokeRect(11, 11, size - 22, size - 22);
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 18;
    bCtx.strokeRect(11, 11, size - 22, size - 22);

    // Structural ribs
    for (let y = 58; y < size - 40; y += 44) {
      aCtx.fillStyle = '#232924';
      aCtx.fillRect(26, y, size - 52, 10);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(26, y, size - 52, 10);
    }

    // Stencil hazard tag
    aCtx.fillStyle = '#c4961a';
    aCtx.fillRect(36, 36, 78, 22);
    aCtx.fillStyle = '#151515';
    aCtx.font = 'bold 14px monospace';
    aCtx.fillText('BIO-04', 46, 52);

    aCtx.fillStyle = '#a62c22';
    aCtx.font = 'bold 20px monospace';
    aCtx.fillText('KR-SEC', 132, 188);

    addNoiseGrime(aCtx, size, size, rand, 1200, 0.04, 0.16);
    return {
      map: finalizeTexture(albedoC, 1, 1, true),
      bumpMap: finalizeTexture(bumpC, 1, 1, false)
    };
  }

  createCeilingGrid() {
    const size = 256;
    const rand = mulberry32(606);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d2023';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#0e1012';
    ctx.lineWidth = 6;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    addNoiseGrime(ctx, size, size, rand, 900, 0.03, 0.12);
    return finalizeTexture(c, 16, 16, true);
  }

  createBloodDecal() {
    const size = 128;
    const rand = mulberry32(707);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2;
      const dist = rand() * 34;
      const x = 64 + Math.cos(a) * dist;
      const y = 64 + Math.sin(a) * dist;
      const r = 6 + rand() * 18;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(115, 10, 10, 0.88)');
      g.addColorStop(0.65, 'rgba(65, 6, 6, 0.65)');
      g.addColorStop(1, 'rgba(40, 4, 4, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createGlowSprite(isSmoke = false) {
    const size = 128;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    if (isSmoke) {
      g.addColorStop(0, 'rgba(200,205,210,0.45)');
      g.addColorStop(0.5, 'rgba(110,115,120,0.22)');
      g.addColorStop(1, 'rgba(50,55,60,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(255,170,120,0.8)');
      g.addColorStop(0.62, 'rgba(255,50,20,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  createMuzzleSprite() {
    const size = 128;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.translate(64, 64);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      const g = ctx.createLinearGradient(0, 0, 58, 0);
      g.addColorStop(0, 'rgba(255,255,225,1)');
      g.addColorStop(0.35, 'rgba(255,190,85,0.85)');
      g.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(58, 0);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
