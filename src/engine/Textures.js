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

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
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
    this.gunMetal = this.createBrushedGunMetal();
    this.hazard = this.createHazardStripe();
    this.crate = this.createSupplyCrate();
    this.ceiling = this.createCeilingGrid();
    this.grating = this.createSteelGrating();
    this.bloodDecal = this.createBloodDecal();
    this.particleGlow = this.createGlowSprite(false);
    this.smokeSprite = this.createGlowSprite(true);
    this.muzzleFlash = this.createMuzzleSprite();
    this.terminalScreen = this.createTerminalTexture('SEKTÖR-04 // KİLİTLİ', '#38f2c0');
    this.envEquirect = this.createProceduralEnvMap();
  }

  /**
   * Procedural industrial bunker HDR-like equirectangular reflection texture
   * used with PMREMGenerator so water puddles, stainless steel, glass capsules
   * and weapon metal show rich reflections with zero external HDRIs.
   */
  createProceduralEnvMap() {
    const w = 512;
    const h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#101820');
    grad.addColorStop(0.35, '#1e2730');
    grad.addColorStop(0.5, '#161416');
    grad.addColorStop(0.7, '#0d090a');
    grad.addColorStop(1, '#070607');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Cold overhead fluorescent light strips
    ctx.fillStyle = 'rgba(220, 242, 255, 0.92)';
    [40, 165, 290, 415].forEach((lx) => {
      ctx.fillRect(lx, 44, 56, 10);
    });
    // Subtle glow around strips
    [68, 193, 318, 443].forEach((lx) => {
      const g = ctx.createRadialGradient(lx, 49, 4, lx, 49, 58);
      g.addColorStop(0, 'rgba(190,225,255,0.45)');
      g.addColorStop(1, 'rgba(190,225,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 60, 0, 120, 110);
    });

    // Red emergency siren reflections on opposite horizon
    [105, 360].forEach((rx) => {
      const rg = ctx.createRadialGradient(rx, 118, 4, rx, 118, 72);
      rg.addColorStop(0, 'rgba(255, 48, 28, 0.92)');
      rg.addColorStop(0.45, 'rgba(180, 20, 14, 0.36)');
      rg.addColorStop(1, 'rgba(120, 10, 8, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 75, 46, 150, 145);
    });

    // Subtle warm amber work lamp reflection
    const ag = ctx.createRadialGradient(238, 126, 4, 238, 126, 56);
    ag.addColorStop(0, 'rgba(255, 190, 95, 0.72)');
    ag.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = ag;
    ctx.fillRect(180, 70, 116, 116);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  createSignTexture(text, sub = '', color = '#e03526', bg = '#121518') {
    const c = makeCanvas(512, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = color;
    ctx.fillRect(8, 8, 18, 112);

    ctx.fillStyle = '#eef4f8';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 44, sub ? 48 : 64);

    if (sub) {
      ctx.fillStyle = color;
      ctx.font = 'bold 22px monospace';
      ctx.fillText(sub, 44, 88);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createTerminalTexture(title = 'BİYOLOJİK VERİ', accent = '#38f2c0') {
    const c = makeCanvas(256, 160);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#071412';
    ctx.fillRect(0, 0, 256, 160);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 160; y += 4) ctx.fillRect(0, y, 256, 1);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 148);

    ctx.fillStyle = accent;
    ctx.font = 'bold 14px monospace';
    ctx.fillText(title, 18, 28);

    // ECG / bio waveform
    ctx.beginPath();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    for (let x = 18; x < 238; x += 4) {
      const wave = Math.sin(x * 0.14) * 10 + (x % 44 === 0 ? -24 : x % 44 === 4 ? 18 : 0);
      const y = 78 + wave;
      if (x === 18) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Data bars
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < 4 ? accent : '#ff3b2a';
      ctx.fillRect(18 + i * 36, 118, 26, 18);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createBrushedGunMetal() {
    const size = 256;
    const rand = mulberry32(808);
    const albedoC = makeCanvas(size, size);
    const roughC = makeCanvas(size, size);
    const aCtx = albedoC.getContext('2d');
    const rCtx = roughC.getContext('2d');

    aCtx.fillStyle = '#25292e';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#525252';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 700; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 14 + rand() * 70;
      const bright = rand() > 0.45;
      aCtx.strokeStyle = bright ? 'rgba(140,152,164,0.16)' : 'rgba(12,14,16,0.22)';
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + len, y);
      aCtx.stroke();

      rCtx.strokeStyle = bright ? 'rgba(65,65,65,0.4)' : 'rgba(145,145,145,0.4)';
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + len, y);
      rCtx.stroke();
    }

    // Subtle edge wear specks
    addNoiseGrime(aCtx, size, size, rand, 600, 0.02, 0.08);
    return {
      map: finalizeTexture(albedoC, 1, 1, true),
      roughnessMap: finalizeTexture(roughC, 1, 1, false)
    };
  }

  createSteelGrating() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#474f57';
    ctx.lineWidth = 4;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    ctx.strokeStyle = '#2d343b';
    ctx.lineWidth = 2;
    for (let i = 16; i < size; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    return finalizeTexture(c, 4, 4, true);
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

    aCtx.fillStyle = '#2a2f35';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#8e8e8e';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 16 + rand() * 62;
      const shade = 30 + Math.floor(rand() * 28);
      const grad = aCtx.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, `rgba(${shade},${shade + 3},${shade + 6},0.38)`);
      grad.addColorStop(1, 'rgba(30,33,36,0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(x, y, rad, 0, Math.PI * 2);
      aCtx.fill();

      const bShade = 95 + Math.floor(rand() * 65);
      const bGrad = bCtx.createRadialGradient(x, y, 2, x, y, rad);
      bGrad.addColorStop(0, `rgba(${bShade},${bShade},${bShade},0.28)`);
      bGrad.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();
    }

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
    drawSeams(aCtx, 'rgba(8,10,12,0.88)', 4);
    drawSeams(aCtx, 'rgba(86,96,106,0.28)', 1);
    drawSeams(bCtx, '#1c1c1c', 5);
    drawSeams(rCtx, '#dadada', 4);

    addNoiseGrime(aCtx, size, size, rand, 3600, 0.03, 0.14);
    addNoiseGrime(bCtx, size, size, rand, 2500, 0.04, 0.18);

    // Rich low-roughness puddles
    for (let i = 0; i < 11; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 42 + rand() * 92;
      const ry = 32 + rand() * 76;
      const rot = rand() * Math.PI;

      rCtx.save();
      rCtx.translate(x, y);
      rCtx.rotate(rot);
      const pGrad = rCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      pGrad.addColorStop(0, 'rgba(12,12,12,0.98)');
      pGrad.addColorStop(0.65, 'rgba(30,30,30,0.9)');
      pGrad.addColorStop(1, 'rgba(145,145,145,0)');
      rCtx.fillStyle = pGrad;
      rCtx.scale(1, ry / rx);
      rCtx.beginPath();
      rCtx.arc(0, 0, rx, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();

      aCtx.save();
      aCtx.translate(x, y);
      aCtx.rotate(rot);
      const waGrad = aCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      waGrad.addColorStop(0, 'rgba(6,9,12,0.48)');
      waGrad.addColorStop(0.7, 'rgba(12,15,18,0.25)');
      waGrad.addColorStop(1, 'rgba(12,15,18,0)');
      aCtx.fillStyle = waGrad;
      aCtx.scale(1, ry / rx);
      aCtx.beginPath();
      aCtx.arc(0, 0, rx, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    for (let i = 0; i < 4; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      const br = 8 + rand() * 24;
      const bGrad = aCtx.createRadialGradient(bx, by, 1, bx, by, br);
      bGrad.addColorStop(0, 'rgba(92,12,12,0.62)');
      bGrad.addColorStop(0.6, 'rgba(48,8,8,0.34)');
      bGrad.addColorStop(1, 'rgba(48,8,8,0)');
      aCtx.fillStyle = bGrad;
      aCtx.beginPath();
      aCtx.arc(bx, by, br, 0, Math.PI * 2);
      aCtx.fill();
    }

    return {
      map: finalizeTexture(albedoC, 18, 18, true),
      roughnessMap: finalizeTexture(roughC, 18, 18, false),
      bumpMap: finalizeTexture(bumpC, 18, 18, false)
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

    const baseGrad = aCtx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0, '#2e343a');
    baseGrad.addColorStop(0.55, '#3b4248');
    baseGrad.addColorStop(0.84, '#292e32');
    baseGrad.addColorStop(1, '#181c1f');
    aCtx.fillStyle = baseGrad;
    aCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);

    [0, 140, 290, 420].forEach((ry) => {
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

    const bandY = 398;
    const bandH = 26;
    aCtx.save();
    aCtx.beginPath();
    aCtx.rect(0, bandY, size, bandH);
    aCtx.clip();
    aCtx.fillStyle = '#b8881e';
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
    aCtx.fillStyle = 'rgba(20,22,24,0.3)';
    aCtx.fillRect(0, bandY, size, bandH);
    aCtx.restore();

    for (let i = 0; i < 42; i++) {
      const sx = rand() * size;
      const sy = rand() * 340;
      const sh = 60 + rand() * 190;
      const sw = 2 + rand() * 8;
      const isRust = rand() > 0.48;
      const grad = aCtx.createLinearGradient(sx, sy, sx, sy + sh);
      if (isRust) {
        grad.addColorStop(0, 'rgba(98,46,20,0.44)');
        grad.addColorStop(1, 'rgba(98,46,20,0)');
      } else {
        grad.addColorStop(0, 'rgba(10,13,15,0.46)');
        grad.addColorStop(1, 'rgba(10,13,15,0)');
      }
      aCtx.fillStyle = grad;
      aCtx.fillRect(sx, sy, sw, sh);
      if (!isRust) {
        rCtx.fillStyle = 'rgba(42,42,42,0.44)';
        rCtx.fillRect(sx, sy, sw, sh);
      }
    }

    for (let py = 70; py < 400; py += 145) {
      for (let px = 64; px < size; px += 128) {
        aCtx.fillStyle = '#141719';
        aCtx.beginPath(); aCtx.arc(px, py, 4.5, 0, Math.PI * 2); aCtx.fill();
        bCtx.fillStyle = '#111111';
        bCtx.beginPath(); bCtx.arc(px, py, 5, 0, Math.PI * 2); bCtx.fill();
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

    aCtx.fillStyle = '#3c4348';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#626262';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 18 + rand() * 80;
      const bright = rand() > 0.5;
      aCtx.strokeStyle = bright ? 'rgba(145,155,165,0.16)' : 'rgba(16,18,20,0.18)';
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + len, y + (rand() - 0.5) * 1.2);
      aCtx.stroke();
    }

    for (let i = 0; i < 36; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 10 + rand() * 34;
      const g = aCtx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(112,48,20,0.68)');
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

    aCtx.strokeStyle = 'rgba(15,17,19,0.82)';
    aCtx.lineWidth = 4;
    aCtx.strokeRect(4, 4, size - 8, size - 8);
    bCtx.strokeStyle = '#d0d0d0';
    bCtx.lineWidth = 3;
    bCtx.strokeRect(10, 10, size - 20, size - 20);

    for (let p = 18; p < size; p += 36) {
      [[p, 14], [p, size - 14], [14, p], [size - 14, p]].forEach(([rx, ry]) => {
        aCtx.fillStyle = '#626a70';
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
    ctx.fillStyle = '#cf9e1d';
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

    aCtx.fillStyle = '#323c33';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    aCtx.strokeStyle = '#1a1f1b';
    aCtx.lineWidth = 22;
    aCtx.strokeRect(11, 11, size - 22, size - 22);
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.lineWidth = 18;
    bCtx.strokeRect(11, 11, size - 22, size - 22);

    for (let y = 58; y < size - 40; y += 44) {
      aCtx.fillStyle = '#252c26';
      aCtx.fillRect(26, y, size - 52, 10);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(26, y, size - 52, 10);
    }

    aCtx.fillStyle = '#cf9e1d';
    aCtx.fillRect(36, 36, 78, 22);
    aCtx.fillStyle = '#151515';
    aCtx.font = 'bold 14px monospace';
    aCtx.fillText('BIO-04', 46, 52);

    aCtx.fillStyle = '#c43428';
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
    ctx.fillStyle = '#1e2226';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#0e1012';
    ctx.lineWidth = 6;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    addNoiseGrime(ctx, size, size, rand, 900, 0.03, 0.12);
    return finalizeTexture(c, 18, 18, true);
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
      g.addColorStop(0, 'rgba(120, 10, 10, 0.9)');
      g.addColorStop(0.65, 'rgba(68, 6, 6, 0.65)');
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
      g.addColorStop(0.28, 'rgba(255,170,120,0.82)');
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
