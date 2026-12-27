import * as THREE from 'three';
import {
  WORLD_SIZE,
  WORLD_HALF,
  getTerrainHeight,
  getTerrainSlope
} from './terrain.js';

function makeRand(seed = 4242) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic cabin definitions (axis-aligned for rock-solid player/zombie collision!)
export const CABIN_DEFS = [
  { id: 'cabin_north', x: -125, z: -135, name: 'KUZEY DAĞ KULÜBESİ' },
  { id: 'cabin_south', x: -145, z: 118, name: 'GÜNEY ORMAN KULÜBESİ' },
  { id: 'cabin_east', x: 112, z: -165, name: 'YAYLA SIĞINAĞI' }
];

// Generate world-space axis-aligned collision boxes for every mountain cabin + interior furniture
export function getCabinCollisionBoxes() {
  const boxes = [];
  for (const cb of CABIN_DEFS) {
    const cx = cb.x;
    const cz = cb.z;
    // Cabin footprint: width 9.6m (x), depth 7.6m (z). Doorway faces SOUTH (+z) with 2.4m opening.
    boxes.push({ x: cx, z: cz - 3.6, w: 9.6, d: 0.45, h: 3.4, type: 'cabin_wall' }); // Back wall
    boxes.push({ x: cx - 4.6, z: cz, w: 0.45, d: 7.4, h: 3.4, type: 'cabin_wall' }); // Left wall
    boxes.push({ x: cx + 4.6, z: cz, w: 0.45, d: 7.4, h: 3.4, type: 'cabin_wall' }); // Right wall
    boxes.push({ x: cx - 3.0, z: cz + 3.6, w: 3.6, d: 0.45, h: 3.4, type: 'cabin_wall' }); // Front left
    boxes.push({ x: cx + 3.0, z: cz + 3.6, w: 3.6, d: 0.45, h: 3.4, type: 'cabin_wall' }); // Front right
    // Interior solid furniture
    boxes.push({ x: cx - 2.6, z: cz - 1.9, w: 2.2, d: 1.1, h: 0.9, type: 'cabin_prop' }); // Table
    boxes.push({ x: cx + 2.8, z: cz - 1.9, w: 2.2, d: 1.2, h: 0.7, type: 'cabin_prop' }); // Bed
    boxes.push({ x: cx, z: cz - 2.7, w: 0.95, d: 0.95, h: 1.4, type: 'cabin_prop' }); // Iron stove
  }
  return boxes;
}

export const CABIN_DOORS_INIT = CABIN_DEFS.map((cb) => ({
  id: `door_${cb.id}`,
  houseId: cb.id,
  x: cb.x,
  z: cb.z + 3.6,
  doorSide: 'south',
  width: 2.4,
  height: 2.55,
  open: false,
  broken: false,
  barricaded: false,
  hp: 100,
  maxHp: 100
}));

/**
 * Generates the massive 1200m x 1200m open-world landscape with vertex-color blending,
 * Industrial District, Military Checkpoint, multi-tier instanced pine forest, bushes,
 * boulders, fallen logs, detailed enterable mountain cabins (with solid collision & doors),
 * lookout towers, survivor camp, chopper wreck, and school bus.
 */
export function buildOpenWorldBiomes(scene, cityTex) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const colliders = [];
  const lootNodes = [];
  const rand = makeRand(9001);

  // 1. 1200m x 1200m Terrain Mesh with rich Vertex Color Blending (height + slope)
  const segs = 148;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const slope = getTerrainSlope(x, z);
    const dist = Math.hypot(x, z);

    if (dist < 82) {
      col.setRGB(0.18, 0.19, 0.18); // damp city fringe
    } else if (x > 105 && x < 230 && Math.abs(z) < 75) {
      col.setRGB(0.25, 0.22, 0.19); // industrial earth
    } else if (y > 48) {
      col.setRGB(0.62, 0.65, 0.68); // snow-dusted high peaks
    } else if (slope > 0.48 || y > 26) {
      col.setRGB(0.36, 0.33, 0.29); // weathered cliff rock
    } else if (y < 3.5) {
      col.setRGB(0.19, 0.27, 0.14); // lush damp meadow
    } else if (y < 14) {
      col.setRGB(0.16, 0.25, 0.13); // deep forest floor
    } else {
      col.setRGB(0.24, 0.28, 0.16); // highland olive grass
    }

    const n = (rand() - 0.5) * 0.055;
    colors[i * 3] = Math.max(0, Math.min(1, col.r + n));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, col.g + n));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, col.b + n));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.02
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  colliders.push(terrainMesh);

  // 2. Industrial Zone & Military Checkpoint (East: x = 125..220, z = -55..55)
  const indGroup = new THREE.Group();
  const containerColors = [0x8b2f24, 0x264860, 0x3b5839, 0x8d6c2c, 0x4b5156];
  const contCoords = [
    { x: 138, z: -28, rot: 0 }, { x: 138, z: -18, rot: 0.06 },
    { x: 152, z: -32, rot: Math.PI / 2 }, { x: 162, z: 22, rot: 0 },
    { x: 174, z: 22, rot: 0 }, { x: 186, z: -12, rot: Math.PI / 2 },
    { x: 146, z: 36, rot: -0.1 }, { x: 196, z: 10, rot: 0 }
  ];
  contCoords.forEach((cc, i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: containerColors[i % containerColors.length],
      map: cityTex?.corrugated?.map || null,
      bumpMap: cityTex?.corrugated?.bumpMap || null,
      bumpScale: 0.14,
      roughness: 0.68,
      metalness: 0.45
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.8, 2.8), mat);
    const by = getTerrainHeight(cc.x, cc.z);
    m.position.set(cc.x, by + 1.4, cc.z);
    m.rotation.y = cc.rot;
    m.castShadow = true;
    m.receiveShadow = true;
    indGroup.add(m);
    colliders.push(m);
  });

  const stackMat = new THREE.MeshStandardMaterial({ color: 0x444240, roughness: 0.9 });
  [[-10, 12], [6, 12]].forEach(([ox, oz]) => {
    const sx = 195 + ox;
    const sz = -42 + oz;
    const sy = getTerrainHeight(sx, sz);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 28, 10), stackMat);
    stack.position.set(sx, sy + 14, sz);
    stack.castShadow = true;
    indGroup.add(stack);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 2.2, 10),
      new THREE.MeshBasicMaterial({ color: 0xc93b2a })
    );
    tip.position.set(sx, sy + 26.8, sz);
    indGroup.add(tip);
  });

  const sbMat = new THREE.MeshStandardMaterial({ color: 0x6f654e, roughness: 0.96 });
  [[108, -7], [108, 7]].forEach(([bx, bz]) => {
    const by = getTerrainHeight(bx, bz);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 6.2), sbMat);
    sb.position.set(bx, by + 0.65, bz);
    sb.castShadow = true;
    indGroup.add(sb);
    colliders.push(sb);
  });

  [
    { x: 145, z: -23, label: 'ASKERİ MÜHİMMAT KASASI' },
    { x: 168, z: 27, label: 'ASKERİ HURDA KASASI' },
    { x: 186, z: -5, label: 'ENERJİ HÜCRESİ SANDIĞI' }
  ].forEach((lc) => {
    const ly = getTerrainHeight(lc.x, lc.z);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.95, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x3f4c36, roughness: 0.72, metalness: 0.25 })
    );
    crate.position.set(lc.x, ly + 0.48, lc.z);
    crate.castShadow = true;
    indGroup.add(crate);
    lootNodes.push({ ...lc, y: ly + 0.5, type: 'military' });
  });
  root.add(indGroup);

  // 3. Multi-Tier Realistic Evergreen Pine Forest (360 trees, 4 InstancedMesh layers!)
  const maxTrees = 360;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 5.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.96 });
  const tier1Geo = new THREE.ConeGeometry(2.9, 4.0, 8);
  const tier2Geo = new THREE.ConeGeometry(2.2, 3.6, 8);
  const tier3Geo = new THREE.ConeGeometry(1.4, 3.2, 8);
  const needle1Mat = new THREE.MeshStandardMaterial({ color: 0x1a2e19, roughness: 0.94 });
  const needle2Mat = new THREE.MeshStandardMaterial({ color: 0x213920, roughness: 0.93 });
  const needle3Mat = new THREE.MeshStandardMaterial({ color: 0x2a4526, roughness: 0.92 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const t1 = new THREE.InstancedMesh(tier1Geo, needle1Mat, maxTrees);
  const t2 = new THREE.InstancedMesh(tier2Geo, needle2Mat, maxTrees);
  const t3 = new THREE.InstancedMesh(tier3Geo, needle3Mat, maxTrees);

  const dummy = new THREE.Object3D();
  let ti = 0;

  const isNearCabin = (x, z, pad = 12) =>
    CABIN_DEFS.some((cb) => Math.hypot(x - cb.x, z - cb.z) < pad);

  for (let tries = 0; tries < 1600 && ti < maxTrees; tries++) {
    const angle = rand() * Math.PI * 2;
    const dist = 98 + rand() * 345;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    if (tx > 102 && tx < 238 && Math.abs(tz) < 82) continue;
    if (isNearCabin(tx, tz, 13)) continue;
    const ty = getTerrainHeight(tx, tz);
    if (ty > 40) continue;

    const sc = 0.78 + rand() * 0.95;
    const yaw = rand() * Math.PI * 2;

    dummy.position.set(tx, ty + 2.6 * sc, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti, dummy.matrix);

    dummy.position.set(tx, ty + 4.3 * sc, tz);
    dummy.rotation.set(0, yaw + 0.3, 0);
    dummy.updateMatrix();
    t1.setMatrixAt(ti, dummy.matrix);

    dummy.position.set(tx, ty + 6.4 * sc, tz);
    dummy.rotation.set(0, yaw + 0.8, 0);
    dummy.updateMatrix();
    t2.setMatrixAt(ti, dummy.matrix);

    dummy.position.set(tx, ty + 8.3 * sc, tz);
    dummy.rotation.set(0, yaw + 1.2, 0);
    dummy.updateMatrix();
    t3.setMatrixAt(ti, dummy.matrix);
    ti++;
  }
  trunks.count = t1.count = t2.count = t3.count = ti;
  root.add(trunks, t1, t2, t3);

  // 4. Instanced Forest Bushes / Undergrowth (420 shrubs, 1 draw call!)
  const maxBushes = 420;
  const bushGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x263b1f, roughness: 0.96 });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, maxBushes);
  let bi = 0;
  for (let tries = 0; tries < 1200 && bi < maxBushes; tries++) {
    const angle = rand() * Math.PI * 2;
    const dist = 88 + rand() * 290;
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist;
    if (bx > 105 && bx < 235 && Math.abs(bz) < 78) continue;
    if (isNearCabin(bx, bz, 8)) continue;
    const by = getTerrainHeight(bx, bz);
    if (by > 28) continue;
    const sc = 0.6 + rand() * 0.9;
    dummy.position.set(bx, by + 0.35 * sc, bz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(sc * 1.35, sc * 0.68, sc * 1.1);
    dummy.updateMatrix();
    bushes.setMatrixAt(bi++, dummy.matrix);
  }
  bushes.count = bi;
  root.add(bushes);

  // 5. Instanced Mountain & Forest Boulders (200 rocks)
  const maxRocks = 200;
  const rockGeo = new THREE.DodecahedronGeometry(1.6, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x56544e, roughness: 0.94 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, maxRocks);
  let ri = 0;
  for (let tries = 0; tries < 600 && ri < maxRocks; tries++) {
    const angle = rand() * Math.PI * 2;
    const dist = 95 + rand() * 440;
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    if (rx > 105 && rx < 230 && Math.abs(rz) < 75) continue;
    if (isNearCabin(rx, rz, 10)) continue;
    const ry = getTerrainHeight(rx, rz);
    const sc = 0.7 + rand() * 2.1;
    dummy.position.set(rx, ry + sc * 0.25, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(sc * 1.25, sc * 0.72, sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(ri++, dummy.matrix);
  }
  rocks.count = ri;
  root.add(rocks);

  // 6. Detailed Enterable Mountain Cabins (solid wall collision + porch + stone chimney + cozy interior!)
  const logMat = new THREE.MeshStandardMaterial({
    map: cityTex?.wood?.map || null,
    bumpMap: cityTex?.wood?.bumpMap || null,
    bumpScale: 0.14,
    color: 0x6f4a2c,
    roughness: 0.86
  });
  const plankFloorMat = new THREE.MeshStandardMaterial({
    map: cityTex?.wood?.map || null,
    color: 0x4d3420,
    roughness: 0.82
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4a4945, roughness: 0.96 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a201b, roughness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x223846, roughness: 0.16, metalness: 0.82, transparent: true, opacity: 0.7 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x202326, metalness: 0.78, roughness: 0.45 });

  CABIN_DEFS.forEach((cb) => {
    const cy = getTerrainHeight(cb.x, cb.z);
    const grp = new THREE.Group();
    grp.position.set(cb.x, cy, cb.z);

    // Stone foundation + extended front wooden porch deck
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.7, 7.8), stoneMat);
    foundation.position.set(0, 0.05, 0);
    grp.add(foundation);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.12, 7.4), plankFloorMat);
    floor.position.set(0, 0.42, 0);
    floor.receiveShadow = true;
    grp.add(floor);

    const porch = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.25, 2.2), plankFloorMat);
    porch.position.set(0, 0.35, 4.8);
    grp.add(porch);

    // Porch wooden posts & railings
    [-4.5, -1.6, 1.6, 4.5].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.18), logMat);
      post.position.set(px, 1.9, 5.75);
      grp.add(post);
    });
    [-3.05, 3.05].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 0.14), logMat);
      rail.position.set(rx, 1.35, 5.75);
      grp.add(rail);
    });

    // Solid Timber Cabin Walls (matching exact collision boxes in getCabinCollisionBoxes!)
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.2, 0.45), logMat);
    back.position.set(0, 2.0, -3.6);
    back.castShadow = true;
    grp.add(back);

    [-4.6, 4.6].forEach((wx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 7.4), logMat);
      side.position.set(wx, 2.0, 0);
      side.castShadow = true;
      grp.add(side);
      // Side framed glass window
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.15, 1.6), darkIronMat);
      win.position.set(wx, 2.25, -0.3);
      grp.add(win);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.92), glassMat);
      gl.position.set(wx + (wx > 0 ? 0.27 : -0.27), 2.25, -0.3);
      gl.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
      grp.add(gl);
    });

    [-3.0, 3.0].forEach((fx) => {
      const fw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 0.45), logMat);
      fw.position.set(fx, 2.0, 3.6);
      fw.castShadow = true;
      grp.add(fw);
    });

    // Door frame lintel & header
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.48), logMat);
    lintel.position.set(0, 3.28, 3.6);
    grp.add(lintel);

    // Interlocking log cabin corner projections
    [-4.6, 4.6].forEach((cx) => {
      [-3.6, 3.6].forEach((cz) => {
        for (let ly = 0.7; ly <= 3.1; ly += 0.48) {
          const end = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 6), logMat);
          end.rotation.x = Math.PI / 2;
          end.position.set(cx, ly, cz + (cz > 0 ? 0.2 : -0.2));
          grp.add(end);
        }
      });
    });

    // Pitched Cabin Roof covering cabin + porch overhang
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.9, 2.8, 4), roofMat);
    roof.position.set(0, 4.95, 0.5);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1.0, 0.98);
    roof.castShadow = true;
    grp.add(roof);

    // Stone Chimney rising through the roof
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), stoneMat);
    chimney.position.set(0, 3.2, -3.1);
    grp.add(chimney);

    // Detailed Cozy Interior Furniture (matches collision boxes!)
    // Dining table + two chairs
    const tblTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.1), logMat);
    tblTop.position.set(-2.6, 1.18, -1.9);
    grp.add(tblTop);
    [[-3.5, -2.3], [-1.7, -2.3], [-3.5, -1.5], [-1.7, -1.5]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.74, 0.1), logMat);
      leg.position.set(lx, 0.8, lz);
      grp.add(leg);
    });

    // Wooden cabin bed + mattress + dark olive blanket + pillow
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 1.2), logMat);
    bedFrame.position.set(2.8, 0.62, -1.9);
    grp.add(bedFrame);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 1.1), new THREE.MeshStandardMaterial({ color: 0x3b4d36, roughness: 0.94 }));
    blanket.position.set(3.05, 0.9, -1.9);
    grp.add(blanket);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.85), new THREE.MeshStandardMaterial({ color: 0xc8c4b8, roughness: 0.92 }));
    pillow.position.set(2.05, 0.92, -1.9);
    grp.add(pillow);

    // Cast-iron wood stove + vertical stovepipe + warm ember glow
    const stove = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), darkIronMat);
    stove.position.set(0, 0.88, -2.7);
    grp.add(stove);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 8), darkIronMat);
    pipe.position.set(0, 2.7, -2.7);
    grp.add(pipe);
    const ember = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.28), new THREE.MeshBasicMaterial({ color: 0xff6b22 }));
    ember.position.set(0, 0.85, -2.27);
    grp.add(ember);

    // Woven floor rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.0), new THREE.MeshStandardMaterial({ color: 0x5c2b24, roughness: 0.98 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.49, 0.2);
    grp.add(rug);

    // Warm hanging oil lantern
    const lantern = new THREE.PointLight(0xffaa44, 18, 18, 1.4);
    lantern.position.set(0, 2.95, 0);
    grp.add(lantern);

    root.add(grp);
    lootNodes.push({ x: cb.x, y: cy + 1.0, z: cb.z, type: 'cabin', label: `${cb.name} LOOT` });
  });

  // 7. Functional Highland Lookout Towers
  const towerLocs = [
    { x: -115, z: -210 },
    { x: 185, z: 165 }
  ];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, metalness: 0.72, roughness: 0.55 });
  towerLocs.forEach((tw) => {
    const ty = getTerrainHeight(tw.x, tw.z);
    const grp = new THREE.Group();
    grp.position.set(tw.x, ty, tw.z);
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 11, 6), steelMat);
      leg.position.set(lx, 5.5, lz);
      grp.add(leg);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 5.6), logMat);
    deck.position.y = 10.6;
    grp.add(deck);
    [[0, -2.65, 5.6, 0.14], [0, 2.65, 5.6, 0.14], [-2.65, 0, 0.14, 5.6], [2.65, 0, 0.14, 5.6]].forEach(([rx, rz, rw, rd]) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.0, rd), steelMat);
      rail.position.set(rx, 11.2, rz);
      grp.add(rail);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.3, 6.0), roofMat);
    roof.position.y = 13.6;
    grp.add(roof);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf0b429 }));
    beacon.position.y = 14.1;
    grp.add(beacon);
    root.add(grp);
  });

  // 8. HERO LANDMARKS (Survivor Camp, Chopper Wreck, School Bus)
  const animatedCampfires = [];
  {
    const cx = -68;
    const cz = -78;
    const cy = getTerrainHeight(cx, cz);
    const camp = new THREE.Group();
    camp.position.set(cx, cy, cz);

    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 2.3, 4),
      new THREE.MeshStandardMaterial({ color: 0x5c6b4f, roughness: 0.92, side: THREE.DoubleSide })
    );
    tent.position.set(-4.2, 1.15, -2.5);
    tent.rotation.y = Math.PI / 4 + 0.35;
    tent.scale.set(1.3, 1.0, 0.95);
    camp.add(tent);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      camp.add(st);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.25, 6), logMat);
      log.position.set(0, 0.16, 0);
      log.rotation.z = Math.PI / 2 - 0.18;
      log.rotation.y = (i * Math.PI) / 3;
      camp.add(log);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.95, 7),
      new THREE.MeshBasicMaterial({ color: 0xff7b24 })
    );
    flame.position.y = 0.56;
    camp.add(flame);
    const fireLight = new THREE.PointLight(0xff8c38, 26, 22, 1.4);
    fireLight.position.set(0, 1.2, 0);
    camp.add(fireLight);
    animatedCampfires.push({ flame, light: fireLight });

    [0, Math.PI * 0.65, -Math.PI * 0.65].forEach((ang) => {
      const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.3, 8), logMat);
      bench.rotation.z = Math.PI / 2;
      bench.rotation.y = ang + Math.PI / 2;
      bench.position.set(Math.cos(ang) * 2.5, 0.24, Math.sin(ang) * 2.5);
      camp.add(bench);
    });
    root.add(camp);
  }

  {
    const hx = -64;
    const hz = 42;
    const hy = getTerrainHeight(hx, hz);
    const wreck = new THREE.Group();
    wreck.position.set(hx, hy, hz);
    wreck.rotation.set(0.18, 0.72, -0.22);
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b423c, map: cityTex?.rust?.map || null, roughness: 0.78, metalness: 0.55 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 5.4), hullMat);
    hull.position.y = 0.9;
    wreck.add(hull);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 5.8, 7), hullMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0.2, 1.15, 5.0);
    wreck.add(boom);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 0.28), hullMat);
      blade.position.y = 2.05;
      blade.rotation.y = i * 2.1;
      blade.rotation.z = i === 0 ? 0.35 : -0.18;
      wreck.add(blade);
    }
    const beacon = new THREE.PointLight(0xff3b22, 14, 16, 1.5);
    beacon.position.set(0, 2.2, -1.2);
    wreck.add(beacon);
    root.add(wreck);
  }

  {
    const bx = 94;
    const bz = -18;
    const by = getTerrainHeight(bx, bz);
    const bus = new THREE.Group();
    bus.position.set(bx, by, bz);
    bus.rotation.y = 0.22;
    const busMat = new THREE.MeshStandardMaterial({ color: 0xb08b2e, roughness: 0.72, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.25, 10.6), busMat);
    body.position.y = 1.65;
    bus.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.32, 10.2), new THREE.MeshStandardMaterial({ color: 0x8f7228, roughness: 0.8 }));
    roof.position.y = 2.9;
    bus.add(roof);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.78, 8.8), glassMat);
    winBand.position.set(0, 2.05, 0.2);
    bus.add(winBand);
    [[-1.35, -3.2], [1.35, -3.2], [-1.35, 3.2], [1.35, 3.2]].forEach(([wx, wz]) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.92 }));
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.54, wz);
      bus.add(wh);
    });
    root.add(bus);
  }

  // Distant mountain rim
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.98 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_HALF * 1.05, WORLD_HALF * 1.25, 110, 32, 1, true), ringMat);
  rim.position.y = 42;
  root.add(rim);

  return { root, colliders, lootNodes, cabins: CABIN_DEFS, towers: towerLocs, animatedCampfires };
}
