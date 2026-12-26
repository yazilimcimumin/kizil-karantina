// Shared bunker map layout (64m x 64m underground quarantine sector)
// Origin (0,0) is the central decontamination atrium.

export const MAP_HALF = 32;
export const WALL_HEIGHT = 5.4;

// Axis-aligned wall and obstacle boxes: { x, z, w, d, h, type }
// type: 'outer' | 'wall' | 'pillar' | 'crate' | 'barricade' | 'console'
export const MAP_BOXES = [
  // Outer perimeter walls
  { x: 0, z: -MAP_HALF, w: MAP_HALF * 2 + 1, d: 1.4, h: WALL_HEIGHT, type: 'outer' },
  { x: 0, z: MAP_HALF, w: MAP_HALF * 2 + 1, d: 1.4, h: WALL_HEIGHT, type: 'outer' },
  { x: -MAP_HALF, z: 0, w: 1.4, d: MAP_HALF * 2 + 1, h: WALL_HEIGHT, type: 'outer' },
  { x: MAP_HALF, z: 0, w: 1.4, d: MAP_HALF * 2 + 1, h: WALL_HEIGHT, type: 'outer' },

  // Central atrium pillars (symmetrical with wide sightlines)
  { x: -8, z: -8, w: 2.0, d: 2.0, h: WALL_HEIGHT, type: 'pillar' },
  { x: 8, z: -8, w: 2.0, d: 2.0, h: WALL_HEIGHT, type: 'pillar' },
  { x: -8, z: 8, w: 2.0, d: 2.0, h: WALL_HEIGHT, type: 'pillar' },
  { x: 8, z: 8, w: 2.0, d: 2.0, h: WALL_HEIGHT, type: 'pillar' },

  // Inner quarantine blast partitions (creating 4 dark flanking corridors)
  // North sector
  { x: -13, z: -16, w: 10, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 13, z: -16, w: 10, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  // South sector
  { x: -13, z: 16, w: 10, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 13, z: 16, w: 10, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  // West sector
  { x: -16, z: -6, w: 1.2, d: 9, h: WALL_HEIGHT, type: 'wall' },
  { x: -16, z: 6, w: 1.2, d: 9, h: WALL_HEIGHT, type: 'wall' },
  // East sector
  { x: 16, z: -6, w: 1.2, d: 9, h: WALL_HEIGHT, type: 'wall' },
  { x: 16, z: 6, w: 1.2, d: 9, h: WALL_HEIGHT, type: 'wall' },

  // Outer wing dividers
  { x: -24, z: -24, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 24, z: -24, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: -24, z: 24, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },
  { x: 24, z: 24, w: 5.5, d: 1.2, h: WALL_HEIGHT, type: 'wall' },

  // Central decontamination console / tactical cover
  { x: 0, z: -3.2, w: 3.4, d: 1.1, h: 1.2, type: 'console' },
  { x: 0, z: 3.2, w: 3.4, d: 1.1, h: 1.2, type: 'barricade' },

  // Tactical supply crates & cover
  { x: -5.2, z: 0, w: 1.5, d: 2.2, h: 1.35, type: 'crate' },
  { x: 5.2, z: 0, w: 1.5, d: 2.2, h: 1.35, type: 'crate' },
  { x: -12, z: -12.5, w: 1.8, d: 1.8, h: 1.4, type: 'crate' },
  { x: 12, z: -12.5, w: 1.8, d: 1.8, h: 1.4, type: 'crate' },
  { x: -12, z: 12.5, w: 1.8, d: 1.8, h: 1.4, type: 'crate' },
  { x: 12, z: 12.5, w: 1.8, d: 1.8, h: 1.4, type: 'crate' },
  { x: 0, z: -21, w: 3.6, d: 1.2, h: 1.3, type: 'barricade' },
  { x: 0, z: 21, w: 3.6, d: 1.2, h: 1.3, type: 'barricade' },
  { x: -22, z: 0, w: 1.2, d: 3.6, h: 1.3, type: 'barricade' },
  { x: 22, z: 0, w: 1.2, d: 3.6, h: 1.3, type: 'barricade' },
  { x: -24, z: -10, w: 2.0, d: 2.0, h: 1.6, type: 'crate' },
  { x: 24, z: -10, w: 2.0, d: 2.0, h: 1.6, type: 'crate' },
  { x: -24, z: 10, w: 2.0, d: 2.0, h: 1.6, type: 'crate' },
  { x: 24, z: 10, w: 2.0, d: 2.0, h: 1.6, type: 'crate' }
];

// Player spawn points around center atrium
export const PLAYER_SPAWNS = [
  { x: -2.2, z: 5.8, yaw: 0 },
  { x: 2.2, z: 5.8, yaw: 0 },
  { x: -2.6, z: -5.8, yaw: Math.PI },
  { x: 2.6, z: -5.8, yaw: Math.PI }
];

// Enemy breach points deep in dark outer corridors
export const ENEMY_SPAWNS = [
  { x: 0, z: -28.5 },
  { x: -18, z: -28.5 },
  { x: 18, z: -28.5 },
  { x: 0, z: 28.5 },
  { x: -18, z: 28.5 },
  { x: 18, z: 28.5 },
  { x: -28.5, z: -14 },
  { x: -28.5, z: 14 },
  { x: 28.5, z: -14 },
  { x: 28.5, z: 14 },
  { x: -28.5, z: 0 },
  { x: 28.5, z: 0 }
];

// Emergency rotating red siren light positions
export const SIREN_POSITIONS = [
  { x: 0, y: 4.85, z: -14 },
  { x: 0, y: 4.85, z: 14 },
  { x: -19, y: 4.85, z: 0 },
  { x: 19, y: 4.85, z: 0 }
];

// Overhead cold fluorescent bunker lights (some flicker for horror atmosphere)
export const CEILING_LIGHTS = [
  { x: 0, z: 0, intensity: 28, color: 0xd9ecff, flicker: false },
  { x: -8, z: 0, intensity: 14, color: 0xc2d8e8, flicker: true },
  { x: 8, z: 0, intensity: 14, color: 0xc2d8e8, flicker: true },
  { x: 0, z: -10, intensity: 16, color: 0xbcd4e6, flicker: false },
  { x: 0, z: 10, intensity: 16, color: 0xbcd4e6, flicker: true },
  { x: -22, z: -18, intensity: 12, color: 0xaabec9, flicker: true },
  { x: 22, z: -18, intensity: 10, color: 0xff6e52, flicker: true },
  { x: -22, z: 18, intensity: 10, color: 0xff6e52, flicker: true },
  { x: 22, z: 18, intensity: 12, color: 0xaabec9, flicker: false }
];

/**
 * Push a circle (x, z, radius) out of all map AABBs.
 * Used identically on client (player physics) and server (enemy AI).
 */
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
        // Inside box center fallback: push out along shortest axis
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

/**
 * Simple 2D line-of-sight check against solid tall walls for AI/bullet checks.
 */
export function hasLineOfSight(ax, az, bx, bz) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.8);
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    for (let i = 0; i < MAP_BOXES.length; i++) {
      const b = MAP_BOXES[i];
      if (b.h < 2.2) continue; // ignore low cover
      if (
        px >= b.x - b.w * 0.5 &&
        px <= b.x + b.w * 0.5 &&
        pz >= b.z - b.d * 0.5 &&
        pz <= b.z + b.d * 0.5
      ) {
        return false;
      }
    }
  }
  return true;
}
