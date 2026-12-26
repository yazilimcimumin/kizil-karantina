// Massive Apocalyptic Open-World City: YÜZEY // KIZIL ŞEHİR (160m x 160m)
// Enterable buildings with hinged destructible doors, wide asphalt highways,
// drivable vehicles, skyscrapers, and day/night zombie density scaling.

export const SURFACE_HALF = 80;

function makeHouseWalls(cx, cz, w, d, h, doorSide = 'south', doorW = 2.8, thick = 0.5, tag = 'house') {
  const boxes = [];
  const halfW = w * 0.5;
  const halfD = d * 0.5;

  const pushSide = (side) => {
    if (side === 'north') {
      if (doorSide === 'north') {
        const seg = (w - doorW) * 0.5;
        boxes.push({ x: cx - (doorW * 0.5 + seg * 0.5), z: cz - halfD, w: seg, d: thick, h, type: tag });
        boxes.push({ x: cx + (doorW * 0.5 + seg * 0.5), z: cz - halfD, w: seg, d: thick, h, type: tag });
      } else {
        boxes.push({ x: cx, z: cz - halfD, w, d: thick, h, type: tag });
      }
    } else if (side === 'south') {
      if (doorSide === 'south') {
        const seg = (w - doorW) * 0.5;
        boxes.push({ x: cx - (doorW * 0.5 + seg * 0.5), z: cz + halfD, w: seg, d: thick, h, type: tag });
        boxes.push({ x: cx + (doorW * 0.5 + seg * 0.5), z: cz + halfD, w: seg, d: thick, h, type: tag });
      } else {
        boxes.push({ x: cx, z: cz + halfD, w, d: thick, h, type: tag });
      }
    } else if (side === 'west') {
      if (doorSide === 'west') {
        const seg = (d - doorW) * 0.5;
        boxes.push({ x: cx - halfW, z: cz - (doorW * 0.5 + seg * 0.5), w: thick, d: seg, h, type: tag });
        boxes.push({ x: cx - halfW, z: cz + (doorW * 0.5 + seg * 0.5), w: thick, d: seg, h, type: tag });
      } else {
        boxes.push({ x: cx - halfW, z: cz, w: thick, d, h, type: tag });
      }
    } else if (side === 'east') {
      if (doorSide === 'east') {
        const seg = (d - doorW) * 0.5;
        boxes.push({ x: cx + halfW, z: cz - (doorW * 0.5 + seg * 0.5), w: thick, d: seg, h, type: tag });
        boxes.push({ x: cx + halfW, z: cz + (doorW * 0.5 + seg * 0.5), w: thick, d: seg, h, type: tag });
      } else {
        boxes.push({ x: cx + halfW, z: cz, w: thick, d, h, type: tag });
      }
    }
  };

  pushSide('north');
  pushSide('south');
  pushSide('west');
  pushSide('east');
  return boxes;
}

// 4 Enterable, lootable city buildings with real door openings & interiors
export const SURFACE_HOUSES = [
  {
    id: 'clinic',
    name: 'MERKEZ HASTANE',
    cx: -28, cz: -4, w: 15, d: 13, h: 5.2, floors: 2,
    doorSide: 'east', doorW: 3.0,
    doorX: -20.5, doorZ: -4, approachX: -17.5, approachZ: -4,
    wallColor: 0xc2c8c4, roofColor: 0x343c42, accent: 0x38e8c6, style: 'hospital'
  },
  {
    id: 'market',
    name: 'KIZIL SÜPERMARKET',
    cx: 28, cz: -6, w: 16, d: 13, h: 4.8, floors: 1,
    doorSide: 'west', doorW: 3.0,
    doorX: 20.0, doorZ: -6, approachX: 17.0, approachZ: -6,
    wallColor: 0xb9aa96, roofColor: 0x4d352e, accent: 0xf0b429, style: 'market'
  },
  {
    id: 'barn',
    name: 'LOJİSTİK DEPO',
    cx: 0, cz: 34, w: 18, d: 13, h: 5.6, floors: 1,
    doorSide: 'north', doorW: 3.2,
    doorX: 0, doorZ: 27.5, approachX: 0, approachZ: 24.5,
    wallColor: 0x625a52, roofColor: 0x3a2d28, accent: 0xff5a3c, style: 'warehouse'
  },
  {
    id: 'cottage',
    name: 'POLİS KARAKOLU',
    cx: -28, cz: 26, w: 14, d: 12, h: 4.6, floors: 2,
    doorSide: 'east', doorW: 3.0,
    doorX: -21.0, doorZ: 26, approachX: -18.0, approachZ: 26,
    wallColor: 0x8f8a82, roofColor: 0x2d3238, accent: 0x4da6ff, style: 'police'
  }
];

// Interactive destructible hinged doors (synced across multiplayer)
export const SURFACE_DOORS_INIT = SURFACE_HOUSES.map((hs) => ({
  id: `door_${hs.id}`,
  houseId: hs.id,
  x: hs.doorX,
  z: hs.doorZ,
  doorSide: hs.doorSide,
  width: hs.doorW,
  height: 2.85,
  open: false,
  broken: false,
  hp: 100,
  maxHp: 100
}));

// Drivable vehicles on the wide city highway
export const SURFACE_VEHICLES_INIT = [
  { id: 'car_1', type: 'sedan', x: -5.5, z: -2.0, yaw: 0, color: 0x8a2c2c, lights: true },
  { id: 'car_2', type: 'suv', x: 5.5, z: -16.0, yaw: Math.PI, color: 0x2c4a62, lights: true },
  { id: 'car_3', type: 'pickup', x: 6.2, z: 14.0, yaw: 0, color: 0x5c5b48, lights: false }
];

// Ruined skyline apartment towers (scenic outer city blocks — non-enterable high rises)
export const CITY_TOWERS = [
  { x: -52, z: -48, w: 18, d: 16, h: 28, color: 0x4d5258, rot: 0 },
  { x: -28, z: -56, w: 15, d: 15, h: 22, color: 0x5c544d, rot: 0 },
  { x: 28, z: -54, w: 16, d: 16, h: 31, color: 0x454b52, rot: 0 },
  { x: 54, z: -42, w: 19, d: 16, h: 24, color: 0x584d48, rot: 0 },
  { x: 56, z: -6, w: 16, d: 19, h: 27, color: 0x4b5056, rot: 0 },
  { x: 54, z: 28, w: 18, d: 16, h: 20, color: 0x524b44, rot: 0 },
  { x: -56, z: -8, w: 16, d: 18, h: 25, color: 0x484d54, rot: 0 },
  { x: -54, z: 30, w: 17, d: 17, h: 19, color: 0x5a5049, rot: 0 },
  { x: -30, z: 56, w: 18, d: 14, h: 21, color: 0x464a50, rot: 0 },
  { x: 30, z: 56, w: 18, d: 15, h: 23, color: 0x504944, rot: 0 }
];

export const SURFACE_BOXES = [
  // Outer city quarantine perimeter barrier
  { x: 0, z: -SURFACE_HALF, w: SURFACE_HALF * 2, d: 1.4, h: 3.4, type: 'fence' },
  { x: 0, z: SURFACE_HALF, w: SURFACE_HALF * 2, d: 1.4, h: 3.4, type: 'fence' },
  { x: -SURFACE_HALF, z: 0, w: 1.4, d: SURFACE_HALF * 2, h: 3.4, type: 'fence' },
  { x: SURFACE_HALF, z: 0, w: 1.4, d: SURFACE_HALF * 2, h: 3.4, type: 'fence' },

  // Enterable buildings
  ...SURFACE_HOUSES.flatMap((hs) => makeHouseWalls(hs.cx, hs.cz, hs.w, hs.d, hs.h, hs.doorSide, hs.doorW, 0.5, 'house')),

  // Outer skyscraper footprints (solid collision)
  ...CITY_TOWERS.map((t) => ({ x: t.x, z: t.z, w: t.w, d: t.d, h: t.h, type: 'towerblock' })),

  // Underground bunker exit shaft (south of main avenue spawn)
  { x: 0, z: 12, w: 5.4, d: 4.2, h: 3.6, type: 'bunkerexit' },

  // Interior loot furniture
  { x: -31.5, z: -7.2, w: 2.6, d: 1.1, h: 1.0, type: 'table' },
  { x: -31.5, z: -0.8, w: 2.6, d: 1.1, h: 1.0, type: 'table' },
  { x: 31.8, z: -8.6, w: 1.4, d: 3.4, h: 1.9, type: 'shelf' },
  { x: 31.8, z: -3.2, w: 1.4, d: 3.4, h: 1.9, type: 'shelf' },
  { x: -5.2, z: 37.5, w: 2.8, d: 2.2, h: 1.6, type: 'crate' },
  { x: 5.2, z: 37.5, w: 2.8, d: 2.2, h: 1.6, type: 'crate' },
  { x: -31.5, z: 26, w: 1.4, d: 3.4, h: 1.3, type: 'table' },

  // Military checkpoint concrete barriers
  { x: -7.5, z: -26.5, w: 4.5, d: 1.0, h: 1.25, type: 'sandbag' },
  { x: 7.5, z: -26.5, w: 4.5, d: 1.0, h: 1.25, type: 'sandbag' },

  // Radio tower base
  { x: 0, z: -32, w: 3.6, d: 3.6, h: 2.4, type: 'tower' }
];

export const SURFACE_SECTORS = [
  { name: 'TAHLİYE HELİPADİ', minX: -16, maxX: 16, minZ: -80, maxZ: -48 },
  { name: 'ASKERİ RADYO KULESİ', minX: -14, maxX: 14, minZ: -44, maxZ: -24 },
  { name: 'MERKEZ HASTANE', minX: -36, maxX: -20, minZ: -12, maxZ: 4 },
  { name: 'KIZIL SÜPERMARKET', minX: 20, maxX: 36, minZ: -13, maxZ: 2 },
  { name: 'LOJİSTİK DEPO', minX: -10, maxX: 10, minZ: 26, maxZ: 42 },
  { name: 'POLİS KARAKOLU', minX: -36, maxX: -20, minZ: 19, maxZ: 33 },
  { name: 'ANA BULVAR // KIZIL ŞEHİR', minX: -20, maxX: 20, minZ: -24, maxZ: 24 }
];

export function getSurfaceSectorName(x, z) {
  for (const s of SURFACE_SECTORS) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) return s.name;
  }
  return 'KIZIL ŞEHİR DIŞ MAHALLE';
}

export const SURFACE_PLAYER_SPAWNS = [
  { x: -1.8, z: 5.0, yaw: 0 },
  { x: 1.8, z: 5.0, yaw: 0 },
  { x: -3.5, z: 6.2, yaw: -0.15 },
  { x: 3.5, z: 6.2, yaw: 0.15 }
];

export const SURFACE_ENEMY_SPAWNS = [
  { x: -38, z: -36 }, { x: 38, z: -36 },
  { x: -42, z: -12 }, { x: 42, z: -12 },
  { x: -42, z: 16 },  { x: 42, z: 16 },
  { x: -18, z: 52 },  { x: 18, z: 52 },
  { x: 0, z: 60 },    { x: 0, z: -64 }
];

export const SURFACE_STORY_NODES = [
  { id: 'clinic_supply', x: -29.0, y: 1.4, z: -4.0, label: 'HASTANEDEN BATARYA AL [E]', color: 0x38e8c6 },
  { id: 'market_supply', x: 28.5, y: 1.4, z: -6.0, label: 'MARKETTEN YAKIT AL [E]', color: 0xf0b429 },
  { id: 'radio_tower', x: 0, y: 1.6, z: -29.0, label: 'RADYO KULESİNİ AKTİFLEŞTİR [E]', color: 0xff5a3c },
  { id: 'helipad', x: 0, y: 1.4, z: -56.0, label: 'HELİKOPTERE BİN / TAHLİYE [E]', color: 0x42e695 }
];

export const SURFACE_PICKUP_SPAWNS = [
  { id: 'sp1', type: 'ammo', x: -24.5, z: -7.5 },
  { id: 'sp2', type: 'bandage', x: -24.5, z: -0.5 },
  { id: 'sp3', type: 'ammo', x: 24.5, z: -9.0 },
  { id: 'sp4', type: 'alcohol', x: 24.5, z: -2.5 },
  { id: 'sp5', type: 'rag', x: -3.2, z: 32.0 },
  { id: 'sp6', type: 'flare', x: 3.2, z: 32.0 },
  { id: 'sp7', type: 'bandage', x: -25.0, z: 26.0 },
  { id: 'sp8', type: 'ammo', x: 0, z: -18.0 },
  { id: 'sp9', type: 'alcohol', x: 10.0, z: -4.0 },
  { id: 'sp10', type: 'rag', x: -10.0, z: 14.0 }
];

export const SURFACE_LAMPS = [
  { x: -10.5, z: -12 }, { x: 10.5, z: -12 },
  { x: -10.5, z: 8 },   { x: 10.5, z: 8 },
  { x: -10.5, z: -32 }, { x: 10.5, z: -32 },
  { x: -10.5, z: 24 },  { x: 10.5, z: 24 },
  { x: -10.5, z: -48 }, { x: 10.5, z: -48 }
];

export const SURFACE_TREES = [
  { x: -16, z: -44, s: 1.1 }, { x: 16, z: -44, s: 1.2 },
  { x: -38, z: -24, s: 1.1 }, { x: 38, z: -26, s: 1.15 },
  { x: -39, z: 10, s: 1.05 }, { x: 40, z: 8, s: 1.2 },
  { x: -20, z: 42, s: 1.1 },  { x: 20, z: 42, s: 1.0 }
];

// Find which enterable house contains a given point (x, z)
export function getHouseAt(x, z) {
  for (const hs of SURFACE_HOUSES) {
    if (
      Math.abs(x - hs.cx) < hs.w * 0.5 - 0.1 &&
      Math.abs(z - hs.cz) < hs.d * 0.5 - 0.1
    ) {
      return hs;
    }
  }
  return null;
}

export function resolveBoxListCollisions(boxes, x, z, radius, yHeight = 1.7, doors = null) {
  let nx = x;
  let nz = z;

  const collideBox = (minX, maxX, minZ, maxZ) => {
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
  };

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.h < 0.2 && yHeight > b.h) continue;
    collideBox(b.x - b.w * 0.5, b.x + b.w * 0.5, b.z - b.d * 0.5, b.z + b.d * 0.5);
  }

  // Closed & unbroken doors block movement!
  if (doors) {
    for (const d of doors) {
      if (d.open || d.broken) continue;
      const isNS = d.doorSide === 'north' || d.doorSide === 'south';
      const w = isNS ? d.width : 0.45;
      const dp = isNS ? 0.45 : d.width;
      collideBox(d.x - w * 0.5, d.x + w * 0.5, d.z - dp * 0.5, d.z + dp * 0.5);
    }
  }

  return { x: nx, z: nz };
}
