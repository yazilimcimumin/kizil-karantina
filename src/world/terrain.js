// Shared deterministic 1200m x 1200m procedural terrain heightfield.
// Importable by BOTH browser (Three.js) and Node.js server so physics,
// building placement, player walking, and zombie AI share identical elevation.

export const WORLD_SIZE = 1200;
export const WORLD_HALF = 600;

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Compute world terrain elevation Y at (x, z).
 * - Central Quarantine Zone & City District (r < 95m): flat (0.0m) for roads & buildings.
 * - Industrial East District (x in 105..235, z in -75..85): gently flattened (0.0m).
 * - Rolling forest hills & valleys (95m..440m): organic multi-octave terrain.
 * - Outer mountain ring (r > 360m): dramatic peaks surrounding the valley.
 */
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);

  // Flat city/quarantine basin in the middle
  const cityMask = smoothstep(82, 165, dist);

  // Flattened industrial zone to the east
  const indDx = Math.max(0, Math.abs(x - 165) - 65);
  const indDz = Math.max(0, Math.abs(z) - 68);
  const indDist = Math.hypot(indDx, indDz);
  const indMask = smoothstep(0, 48, indDist);

  const flatMask = Math.min(cityMask, indMask);

  // Rolling hills and valleys
  const hills =
    fbm2D(x * 0.0055 + 12.3, z * 0.0055 - 7.1, 4) * 22 +
    fbm2D(x * 0.018, z * 0.018, 2) * 3.8;

  // High mountain ring around the perimeter (natural world boundary!)
  const ringMask = smoothstep(320, 560, dist);
  const ridge = Math.abs(fbm2D(x * 0.0075 - 4.2, z * 0.0075 + 9.4, 3));
  const mountains = ringMask * (34 + (1 - ridge) * 58);

  const h = Math.max(0, hills * flatMask + mountains);

  // Keep slight basin floor near 0
  return h < 0.08 ? 0 : h;
}

export function getTerrainSlope(x, z) {
  const eps = 2.0;
  const hx = getTerrainHeight(x + eps, z) - getTerrainHeight(x - eps, z);
  const hz = getTerrainHeight(x, z + eps) - getTerrainHeight(x, z - eps);
  return Math.hypot(hx, hz) / (eps * 2);
}

export function getBiomeName(x, z) {
  const dist = Math.hypot(x, z);
  if (dist < 22 && z < -36 && z > -74) return 'TAHLİYE HELİPADİ';
  if (dist < 28 && z >= -18 && z <= 22) return 'MERKEZ KARANTİNA';
  if (x > 95 && x < 245 && Math.abs(z) < 88) return 'SANAYİ & ASKERİ KONTROL';
  if (dist < 95) return 'TERK EDİLMİŞ ŞEHİR';
  if (getTerrainHeight(x, z) > 26) return 'YÜKSEK DAĞ & YAYLA';
  return 'DAĞLIK ORMAN BÖLGESİ';
}
