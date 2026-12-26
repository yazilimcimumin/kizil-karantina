// Shared bunker map layout (68m x 68m underground Sector-04 quarantine facility)
// Named interconnected wings:
// - CENTER (0, 0): Merkez Karantina Atrium (raised decontamination platform, console, observation glass)
// - WEST (-22, 0): Jeneratör Odası (power turbine, spinning coils, breaker panel)
// - EAST (+22, 0): LAB-A Biyoloji Laboratuvarı (surgical tables, glowing bio-capsules, data terminal)
// - SOUTH (0, +21): Depo & Silah Odası (racks, stacked crates, oil drums, sandbags)
// - NORTH (0, -24): Tahliye Asansörü (heavy blast doors, green evac beacons)

export const MAP_HALF = 34;
export const WALL_HEIGHT = 5.6;

// Axis-aligned wall and obstacle boxes: { x, z, w, d, h, type }
export const MAP_BOXES = [
  // Outer perimeter walls
  { x: 0, z: -MAP_HALF, w: MAP_HALF * 2 + 1.4, d: 1.6, h: WALL_HEIGHT, type: 'outer' },
  { x: 0, z: MAP_HALF, w: MAP_HALF * 2 + 1.4, d: 1.6, h: WALL_HEIGHT, type: 'outer' },
  { x: -MAP_HALF, z: 0, w: 1.6, d: MAP_HALF * 2 + 1.4, h: WALL_HEIGHT, type: 'outer' },
  { x: MAP_HALF, z: 0, w: 1.6, d: MAP_HALF * 2 + 1.4, h: WALL_HEIGHT, type: 'outer' },

  // Central atrium pillars (reinforced structural columns)
  { x: -9.5, z: -9.5, w: 2.1, d: 2.1, h: WALL_HEIGHT, type: 'pillar' },
  { x: 9.5, z: -9.5, w: 2.1, d: 2.1, h: WALL_HEIGHT, type: 'pillar' },
  { x: -9.5, z: 9.5, w: 2.1, d: 2.1, h: WALL_HEIGHT, type: 'pillar' },
  { x: 9.5, z: 9.5, w: 2.1, d: 2.1, h: WALL_HEIGHT, type: 'pillar' },

  // Room divider walls with wide tactical archways (doorways ~7m wide)
  // North divider (separating Atrium from Evac corridor)
  { x: -15.5, z: -15.5, w: 12, d: 1.3, h: WALL_HEIGHT, type: 'wall' },
  { x: 15.5, z: -15.5, w: 12, d: 1.3, h: WALL_HEIGHT, type: 'wall' },
  // South divider (separating Atrium from Armory/Storage)
  { x: -15.5, z: 15.5, w: 12, d: 1.3, h: WALL_HEIGHT, type: 'wall' },
  { x: 15.5, z: 15.5, w: 12, d: 1.3, h: WALL_HEIGHT, type: 'wall' },
  // West divider (separating Atrium from Generator Room)
  { x: -15.5, z: -9.2, w: 1.3, d: 11.4, h: WALL_HEIGHT, type: 'wall' },
  { x: -15.5, z: 9.2, w: 1.3, d: 11.4, h: WALL_HEIGHT, type: 'wall' },
  // East divider (separating Atrium from LAB-A)
  { x: 15.5, z: -9.2, w: 1.3, d: 11.4, h: WALL_HEIGHT, type: 'wall' },
  { x: 15.5, z: 9.2, w: 1.3, d: 11.4, h: WALL_HEIGHT, type: 'wall' },

  // Outer wing corner ribs
  { x: -24.5, z: -22.5, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 24.5, z: -22.5, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: -24.5, z: 22.5, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 24.5, z: 22.5, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },

  // Center Atrium: Central decontamination console & tactical low barricades
  { x: 0, z: -3.8, w: 3.4, d: 1.15, h: 1.2, type: 'console' },
  { x: 0, z: 3.8, w: 3.4, d: 1.15, h: 1.2, type: 'barricade' },
  { x: -5.8, z: 0, w: 1.4, d: 2.4, h: 1.35, type: 'crate' },
  { x: 5.8, z: 0, w: 1.4, d: 2.4, h: 1.35, type: 'crate' },

  // WEST: Generator Room machinery & breaker cabinets
  { x: -24.2, z: -6.2, w: 3.8, d: 6.2, h: 2.6, type: 'generator' },
  { x: -24.2, z: 6.2, w: 3.8, d: 6.2, h: 2.6, type: 'generator' },
  { x: -31.8, z: 0, w: 1.4, d: 4.8, h: 2.3, type: 'breaker' },
  { x: -20.5, z: 0, w: 1.2, d: 2.6, h: 1.15, type: 'barricade' },

  // EAST: LAB-A Biology Laboratory tables & specimen capsules
  { x: 23.2, z: -5.2, w: 3.6, d: 1.5, h: 1.05, type: 'labtable' },
  { x: 23.2, z: 5.2, w: 3.6, d: 1.5, h: 1.05, type: 'labtable' },
  { x: 28.8, z: -6.2, w: 1.8, d: 1.8, h: 3.6, type: 'biocapsule' },
  { x: 28.8, z: 6.2, w: 1.8, d: 1.8, h: 3.6, type: 'biocapsule' },
  { x: 29.8, z: 0, w: 1.5, d: 3.2, h: 1.35, type: 'console' },

  // SOUTH: Depo & Silah Odası (Armory storage racks & stacked crates)
  { x: -6.2, z: 22.8, w: 2.2, d: 2.2, h: 1.65, type: 'crate' },
  { x: 6.2, z: 22.8, w: 2.2, d: 2.2, h: 1.65, type: 'crate' },
  { x: -10.5, z: 26.5, w: 4.8, d: 1.6, h: 2.8, type: 'rack' },
  { x: 10.5, z: 26.5, w: 4.8, d: 1.6, h: 2.8, type: 'rack' },
  { x: 0, z: 20.5, w: 3.6, d: 1.15, h: 1.2, type: 'barricade' },

  // NORTH: Evac Elevator bunker blast barricade
  { x: -4.2, z: -23.5, w: 2.2, d: 1.2, h: 1.25, type: 'barricade' },
  { x: 4.2, z: -23.5, w: 2.2, d: 1.2, h: 1.25, type: 'barricade' },
  { x: 0, z: -32.2, w: 7.4, d: 1.2, h: 4.4, type: 'evacdoor' }
];

// Named sector regions for subtle HUD location indicator
export const SECTORS = [
  { name: 'TAHLİYE ASANSÖRÜ', minX: -12, maxX: 12, minZ: -34, maxZ: -16 },
  { name: 'JENERATÖR ODASI', minX: -34, maxX: -16, minZ: -15, maxZ: 15 },
  { name: 'LAB-A // BİYOLOJİ', minX: 16, maxX: 34, minZ: -15, maxZ: 15 },
  { name: 'DEPO & SİLAH ODASI', minX: -16, maxX: 16, minZ: 16, maxZ: 34 },
  { name: 'MERKEZ KARANTİNA', minX: -16, maxX: 16, minZ: -16, maxZ: 16 }
];

export function getSectorName(x, z) {
  for (const s of SECTORS) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) return s.name;
  }
  return 'KARANTİNA KORİDORU';
}

// Player spawn points inside Central Atrium facing north toward main corridor & evac sign
export const PLAYER_SPAWNS = [
  { x: -2.0, z: 6.2, yaw: 0 },
  { x: 2.0, z: 6.2, yaw: 0 },
  { x: -4.2, z: 6.2, yaw: -0.2 },
  { x: 4.2, z: 6.2, yaw: 0.2 }
];

// Enemy breach points deep in outer wings
export const ENEMY_SPAWNS = [
  { x: -12, z: -30.5 },
  { x: 12, z: -30.5 },
  { x: -28.5, z: -26.5 },
  { x: 28.5, z: -26.5 },
  { x: -29.5, z: -14 },
  { x: -29.5, z: 14 },
  { x: 29.5, z: -14 },
  { x: 29.5, z: 14 },
  { x: -26, z: 29.5 },
  { x: 26, z: 29.5 },
  { x: 0, z: 30.8 }
];

// Emergency rotating red siren positions
export const SIREN_POSITIONS = [
  { x: 0, y: 5.0, z: -14.2 },
  { x: 0, y: 5.0, z: 14.2 },
  { x: -19, y: 5.0, z: 0 },
  { x: 19, y: 5.0, z: 0 }
];

// Overhead cold/warm industrial fluorescent lights (balanced for atmospheric horror)
export const CEILING_LIGHTS = [
  { x: 0, z: 0, intensity: 22, color: 0xcfe4f5, flicker: false, dist: 24 },
  { x: -8, z: 0, intensity: 10, color: 0xadc6d8, flicker: true, dist: 20 },
  { x: 8, z: 0, intensity: 10, color: 0xadc6d8, flicker: true, dist: 20 },
  { x: 0, z: -11, intensity: 13, color: 0xbfd6e8, flicker: false, dist: 22 },
  { x: 0, z: 11, intensity: 12, color: 0xbfd6e8, flicker: true, dist: 22 },
  // West Generator Room: warm amber industrial lamps
  { x: -24, z: 0, intensity: 18, color: 0xffb866, flicker: true, dist: 22 },
  { x: -28, z: -10, intensity: 10, color: 0xff7f36, flicker: false, dist: 18 },
  // East LAB-A: sterile teal/cold surgical glow
  { x: 24, z: 0, intensity: 19, color: 0x8be8cb, flicker: false, dist: 24 },
  { x: 26, z: 10, intensity: 10, color: 0x5fd6b5, flicker: true, dist: 18 },
  // South Armory: dim amber work lights
  { x: 0, z: 24, intensity: 16, color: 0xf5c278, flicker: false, dist: 24 },
  // North Evac Elevator: crisp green/cool beacon zone
  { x: 0, z: -26, intensity: 18, color: 0x72e69e, flicker: false, dist: 22 }
];

// Interactive Story Objectives (linked with STORY_STAGES in constants.js)
export const STORY_NODES = [
  { id: 'gen_switch', stage: 0, x: -30.2, y: 1.4, z: 0, label: 'ANA JENERATÖR ŞALTERİ [E]', color: 0xffaa22 },
  { id: 'lab_terminal', stage: 1, x: 28.2, y: 1.45, z: 0, label: 'LAB-A VERİ TERMİNALİ [E]', color: 0x38f2c0 },
  { id: 'serum_capsule', stage: 2, x: 27.6, y: 1.5, z: -5.4, label: 'KIRMIZI SERUMU AL [E]', color: 0xff3b2a },
  { id: 'center_console', stage: 2, sub: 'deliver', x: 0, y: 1.4, z: -2.4, label: 'SERUMU KİLİTLE [E]', color: 0xff3b2a },
  { id: 'evac_elevator', stage: 4, x: 0, y: 1.6, z: -30.2, label: 'TAHLİYE ASANSÖRÜNE BİN [E]', color: 0x42e695 }
];

// Audio/text story datapads scattered for atmosphere & lore
export const LORE_PADS = [
  {
    id: 'log_1',
    x: 4.9, z: -1.1,
    title: 'KAYIT #01 // KARANTİNA EMRİ',
    speaker: 'GÜVENLİK ŞEFİ KAYA',
    text: '14:22 — Dış kapıları kaynakla kapattık. Alt kattan gelen sesler normal değil. LAB-A ekibi içeride mahsur.'
  },
  {
    id: 'log_2',
    x: -20.5, z: -2.1,
    title: 'KAYIT #02 // SİSTEM ARIZASI',
    speaker: 'BAŞ MÜHENDİS DEMİR',
    text: 'Ana jeneratör aşırı yüklenme nedeniyle kilitlendi. Şalteri manuel indirirseniz tüm katın projektörleri geri gelir.'
  },
  {
    id: 'log_3',
    x: 23.2, z: -6.4,
    title: 'KAYIT #03 // KIRMIZI SPOR',
    speaker: 'DR. YILMAZ',
    text: 'Örnek-09 ışığa ve yüksek sese karşı aşırı duyarlı. Kırmızı işaret fişekleri görüşü artırıyor ama sürüyü de çekiyor.'
  }
];

// Collectible TLOU-style tactical supplies
export const PICKUP_SPAWNS = [
  { id: 'p1', type: 'ammo', x: -5.4, z: 22.8 },
  { id: 'p2', type: 'bandage', x: 5.4, z: 22.8 },
  { id: 'p3', type: 'alcohol', x: 23.2, z: 3.6 },
  { id: 'p4', type: 'rag', x: -20.8, z: 3.2 },
  { id: 'p5', type: 'flare', x: 0, z: 22.2 },
  { id: 'p6', type: 'ammo', x: -12, z: -12 },
  { id: 'p7', type: 'bandage', x: 12, z: -12 },
  { id: 'p8', type: 'alcohol', x: -12, z: 12 },
  { id: 'p9', type: 'rag', x: 12, z: 12 },
  { id: 'p10', type: 'ammo', x: 23.2, z: -3.5 },
  { id: 'p11', type: 'flare', x: -27.5, z: -10.5 },
  { id: 'p12', type: 'bandage', x: 0, z: -20.5 }
];

// Water puddles with animated drip ripple positions
export const WATER_PUDDLES = [
  { x: 0, z: 0, r: 2.8 },
  { x: -7.5, z: 3.5, r: 2.1 },
  { x: 7.2, z: -4.2, r: 2.2 },
  { x: -22, z: -0.5, r: 2.5 },
  { x: 21.5, z: 0.5, r: 2.3 },
  { x: 0, z: -18.5, r: 2.6 },
  { x: 0, z: 18.0, r: 2.1 }
];

// Rotating ceiling fans
export const CEILING_FANS = [
  { x: 0, z: 0 },
  { x: -24, z: 0 },
  { x: 24, z: 0 },
  { x: 0, z: 24 }
];

export function resolveCircleCollisions(x, z, radius, yHeight = 1.7) {
  let nx = x;
  let nz = z;

  for (let i = 0; i < MAP_BOXES.length; i++) {
    const b = MAP_BOXES[i];
    if (b.h < 0.2 && yHeight > b.h) continue;
    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    const closestX = Math.max(minX, Math.min(nx, maxX));
    const closestZ = Math.max(minZ, Math.min(nz, maxZ));

    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(nx - minX);
        const penRight = Math.abs(maxX - nx);
        const penTop = Math.abs(nz - minZ);
        const penBottom = Math.abs(maxZ - nz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) nx = minX - radius;
        else if (minPen === penRight) nx = maxX + radius;
        else if (minPen === penTop) nz = minZ - radius;
        else nz = maxZ + radius;
      }
    }
  }

  return { x: nx, z: nz };
}
