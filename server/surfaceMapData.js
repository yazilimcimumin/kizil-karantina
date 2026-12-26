// Outdoor Open-World Ruined Quarantine Village: YÜZEY // KIZIL KÖY (96m x 96m)
// Connected seamlessly via the North Evac Elevator from underground Sector-04.

export const SURFACE_HALF = 48;

// Helper to create 4-wall enterable house with a clean front doorway
function makeHouseWalls(cx, cz, w, d, h, doorSide = 'south', doorW = 2.8, thick = 0.45, tag = 'house') {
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

export const SURFACE_HOUSES = [
  { id: 'clinic', name: 'SAĞLIK KLİNİĞİ', cx: -24, cz: -2, w: 12, d: 10, h: 4.2, doorSide: 'east', roofColor: 0x3b4449, wallColor: 0xc2c8c4, accent: 0x38e8c6 },
  { id: 'market', name: 'KÖY MARKETİ', cx: 24, cz: -4, w: 13, d: 11, h: 4.4, doorSide: 'west', roofColor: 0x52362d, wallColor: 0xb8a894, accent: 0xf0b429 },
  { id: 'barn', name: 'ÇİFTLİK DEPOSU', cx: 0, cz: 26, w: 15, d: 11, h: 5.0, doorSide: 'north', roofColor: 0x4b2422, wallColor: 0x6b3e30, accent: 0xff5a3c },
  { id: 'cottage', name: 'MUHTARLIK EVİ', cx: -22, cz: 22, w: 10, d: 9, h: 3.9, doorSide: 'east', roofColor: 0x3a322d, wallColor: 0xa69d90, accent: 0xd0d8de }
];

export const SURFACE_BOXES = [
  // Outer quarantine perimeter fence walls
  { x: 0, z: -SURFACE_HALF, w: SURFACE_HALF * 2, d: 1.0, h: 3.2, type: 'fence' },
  { x: 0, z: SURFACE_HALF, w: SURFACE_HALF * 2, d: 1.0, h: 3.2, type: 'fence' },
  { x: -SURFACE_HALF, z: 0, w: 1.0, d: SURFACE_HALF * 2, h: 3.2, type: 'fence' },
  { x: SURFACE_HALF, z: 0, w: 1.0, d: SURFACE_HALF * 2, h: 3.2, type: 'fence' },

  // Enterable Houses
  ...SURFACE_HOUSES.flatMap((hs) => makeHouseWalls(hs.cx, hs.cz, hs.w, hs.d, hs.h, hs.doorSide, 3.2, 0.45, 'house')),

  // Elevator bunker exit shaft at center-south spawn area
  { x: 0, z: 10, w: 5.2, d: 4.0, h: 3.4, type: 'bunkerexit' },

  // Interior furniture / loot tables inside houses
  { x: -27.5, z: -4.2, w: 2.2, d: 1.0, h: 1.0, type: 'table' },
  { x: -27.5, z: 0.5, w: 2.2, d: 1.0, h: 1.0, type: 'table' },
  { x: 27.5, z: -6.2, w: 1.4, d: 3.2, h: 1.8, type: 'shelf' },
  { x: 27.5, z: -1.4, w: 1.4, d: 3.2, h: 1.8, type: 'shelf' },
  { x: -4.0, z: 29.0, w: 2.4, d: 2.0, h: 1.5, type: 'crate' },
  { x: 4.0, z: 29.0, w: 2.4, d: 2.0, h: 1.5, type: 'crate' },

  // Abandoned rusted vehicles on the main village road
  { x: -7.5, z: -2.5, w: 2.3, d: 4.6, h: 1.55, type: 'car' },
  { x: 8.8, z: -12.0, w: 4.6, d: 2.3, h: 1.55, type: 'car' },
  { x: 9.2, z: 10.5, w: 2.3, d: 4.6, h: 1.55, type: 'car' },

  // Military checkpoint sandbag barricades
  { x: -5.2, z: -17.5, w: 4.2, d: 1.0, h: 1.2, type: 'sandbag' },
  { x: 5.2, z: -17.5, w: 4.2, d: 1.0, h: 1.2, type: 'sandbag' },
  { x: -11.5, z: 3.5, w: 1.0, d: 4.0, h: 1.2, type: 'sandbag' },
  { x: 11.5, z: 3.5, w: 1.0, d: 4.0, h: 1.2, type: 'sandbag' },

  // Radio communications tower base
  { x: 0, z: -22, w: 3.4, d: 3.4, h: 2.2, type: 'tower' },

  // Water tower legs base (North-East overlook)
  { x: 24, z: -28, w: 3.8, d: 3.8, h: 3.0, type: 'watertower' }
];

export const SURFACE_SECTORS = [
  { name: 'TAHLİYE HELİPADİ', minX: -14, maxX: 14, minZ: -48, maxZ: -30 },
  { name: 'ASKERİ RADYO KULESİ', minX: -12, maxX: 12, minZ: -29, maxZ: -14 },
  { name: 'SAĞLIK KLİNİĞİ', minX: -32, maxX: -16, minZ: -10, maxZ: 6 },
  { name: 'KÖY MARKETİ', minX: 16, maxX: 32, minZ: -12, maxZ: 4 },
  { name: 'ÇİFTLİK DEPOSU', minX: -10, maxX: 10, minZ: 18, maxZ: 34 },
  { name: 'MUHTARLIK EVİ', minX: -29, maxX: -15, minZ: 16, maxZ: 28 },
  { name: 'KIZIL KÖY MEYDANI', minX: -18, maxX: 18, minZ: -14, maxZ: 18 }
];

export function getSurfaceSectorName(x, z) {
  for (const s of SURFACE_SECTORS) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) return s.name;
  }
  return 'KIZIL KÖY DIŞ SINIRI';
}

export const SURFACE_PLAYER_SPAWNS = [
  { x: -1.8, z: 4.5, yaw: 0 },
  { x: 1.8, z: 4.5, yaw: 0 },
  { x: -3.5, z: 5.5, yaw: -0.15 },
  { x: 3.5, z: 5.5, yaw: 0.15 }
];

export const SURFACE_ENEMY_SPAWNS = [
  { x: -40, z: -38 },
  { x: 40, z: -38 },
  { x: -42, z: -12 },
  { x: 42, z: -12 },
  { x: -42, z: 18 },
  { x: 42, z: 18 },
  { x: -34, z: 40 },
  { x: 34, z: 40 },
  { x: 0, z: 42 }
];

export const SURFACE_STORY_NODES = [
  { id: 'clinic_supply', x: -25.2, y: 1.4, z: -2.0, label: 'KLİNİKTEN MEDİKAL & BATARYA AL [E]', color: 0x38e8c6 },
  { id: 'market_supply', x: 25.0, y: 1.4, z: -4.0, label: 'MARKETTEN YAKIT & ERZAK AL [E]', color: 0xf0b429 },
  { id: 'radio_tower', x: 0, y: 1.6, z: -19.5, label: 'RADYO KULESİNİ AKTİFLEŞTİR [E]', color: 0xff5a3c },
  { id: 'helipad', x: 0, y: 1.4, z: -38.0, label: 'HELİKOPTERE BİN / TAHLİYE [E]', color: 0x42e695 }
];

export const SURFACE_PICKUP_SPAWNS = [
  { id: 'sp1', type: 'ammo', x: -21.5, z: -4.5 },
  { id: 'sp2', type: 'bandage', x: -21.5, z: 0.5 },
  { id: 'sp3', type: 'ammo', x: 21.5, z: -6.5 },
  { id: 'sp4', type: 'alcohol', x: 21.5, z: -1.5 },
  { id: 'sp5', type: 'rag', x: -2.2, z: 24.5 },
  { id: 'sp6', type: 'flare', x: 2.2, z: 24.5 },
  { id: 'sp7', type: 'bandage', x: -19.5, z: 22.0 },
  { id: 'sp8', type: 'ammo', x: 0, z: -14.0 },
  { id: 'sp9', type: 'alcohol', x: 8.0, z: -2.0 },
  { id: 'sp10', type: 'rag', x: -8.0, z: 12.0 }
];

export const SURFACE_LAMPS = [
  { x: -11, z: -8 },
  { x: 11, z: -8 },
  { x: -11, z: 8 },
  { x: 11, z: 8 },
  { x: -10, z: -24 },
  { x: 10, z: -24 },
  { x: -14, z: 18 },
  { x: 14, z: 18 }
];

export const SURFACE_TREES = [
  { x: -38, z: -26, s: 1.2 }, { x: -34, z: -34, s: 1.0 }, { x: -16, z: -36, s: 1.15 },
  { x: 16, z: -36, s: 1.05 }, { x: 36, z: -32, s: 1.25 }, { x: 38, z: -20, s: 0.95 },
  { x: -39, z: 6, s: 1.1 }, { x: -38, z: 16, s: 1.2 }, { x: -36, z: 34, s: 1.0 },
  { x: 38, z: 8, s: 1.15 }, { x: 36, z: 22, s: 1.0 }, { x: 32, z: 36, s: 1.25 },
  { x: -14, z: 36, s: 1.1 }, { x: 14, z: 36, s: 1.05 }, { x: 18, z: 16, s: 0.9 },
  { x: -16, z: -18, s: 0.95 }, { x: 17, z: -19, s: 1.0 }
];

export function resolveBoxListCollisions(boxes, x, z, radius, yHeight = 1.7) {
  let nx = x;
  let nz = z;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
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
