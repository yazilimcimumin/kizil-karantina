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

/**
 * Generates the massive 1200m x 1200m open-world landscape with vertex-color blending,
 * Industrial District, Military Checkpoint, hundreds of instanced pine trees & rocks,
 * detailed enterable mountain cabins, and functional lookout towers.
 */
export function buildOpenWorldBiomes(scene, cityTex) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const colliders = [];
  const lootNodes = [];
  const rand = makeRand(9001);

  // 1. 1200m x 1200m Terrain Mesh with Vertex Color Blending (height + slope)
  const segs = 136;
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
      // Damp city earth / asphalt fringe
      col.setRGB(0.18, 0.19, 0.18);
    } else if (x > 105 && x < 230 && Math.abs(z) < 75) {
      // Industrial mud & concrete pad
      col.setRGB(0.24, 0.22, 0.20);
    } else if (y > 46) {
      // High rocky mountain peak with light ash/snow dust
      col.setRGB(0.54, 0.56, 0.58);
    } else if (slope > 0.52 || y > 24) {
      // Exposed mountain cliff rock
      col.setRGB(0.32, 0.30, 0.28);
    } else if (y < 4.5) {
      // Forest mud & low meadow grass
      col.setRGB(0.20, 0.25, 0.17);
    } else {
      // Highland pine grass
      col.setRGB(0.17, 0.24, 0.15);
    }

    // Subtle organic variation
    const n = (rand() - 0.5) * 0.04;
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

  // Twin Factory Smokestacks & Concrete Hall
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

  // Military Checkpoint Sandbag Gate on East Road
  const sbMat = new THREE.MeshStandardMaterial({ color: 0x6f654e, roughness: 0.96 });
  [[108, -7], [108, 7]].forEach(([bx, bz]) => {
    const by = getTerrainHeight(bx, bz);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 6.2), sbMat);
    sb.position.set(bx, by + 0.65, bz);
    sb.castShadow = true;
    indGroup.add(sb);
    colliders.push(sb);
  });

  // High-value military loot crates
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

  // 3. Instanced Pine Forest (420 trees in 2 draw calls for silky FPS!)
  const maxTrees = 420;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.46, 5.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x38281c, roughness: 0.96 });
  const crownGeo = new THREE.ConeGeometry(2.6, 7.2, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x1e301d, roughness: 0.94 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, maxTrees);
  const dummy = new THREE.Object3D();
  let ti = 0;

  for (let tries = 0; tries < 1400 && ti < maxTrees; tries++) {
    const angle = rand() * Math.PI * 2;
    const dist = 100 + rand() * 340;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    // Skip industrial flat zone
    if (tx > 102 && tx < 238 && Math.abs(tz) < 82) continue;
    const ty = getTerrainHeight(tx, tz);
    if (ty > 38) continue;

    const sc = 0.8 + rand() * 0.95;
    dummy.position.set(tx, ty + 2.5 * sc, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti, dummy.matrix);

    dummy.position.set(tx, ty + 6.4 * sc, tz);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.3), sc);
    dummy.updateMatrix();
    crowns.setMatrixAt(ti, dummy.matrix);
    ti++;
  }
  trunks.count = ti;
  crowns.count = ti;
  trunks.castShadow = false;
  crowns.castShadow = false;
  root.add(trunks, crowns);

  // 4. Instanced Mountain & Forest Boulders (220 rocks, 1 draw call!)
  const maxRocks = 220;
  const rockGeo = new THREE.DodecahedronGeometry(1.6, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x52524e, roughness: 0.94 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, maxRocks);
  let ri = 0;
  for (let tries = 0; tries < 600 && ri < maxRocks; tries++) {
    const angle = rand() * Math.PI * 2;
    const dist = 95 + rand() * 440;
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    if (rx > 105 && rx < 230 && Math.abs(rz) < 75) continue;
    const ry = getTerrainHeight(rx, rz);
    const sc = 0.7 + rand() * 2.2;
    dummy.position.set(rx, ry + sc * 0.3, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(sc * 1.2, sc * 0.75, sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(ri++, dummy.matrix);
  }
  rocks.count = ri;
  root.add(rocks);

  // 5. Detailed Enterable Mountain Cabins (with interior table, bed, stove & lantern!)
  const cabinLocations = [
    { x: -165, z: -140, rot: 0.4, name: 'KUZEY DAĞ KULÜBESİ' },
    { x: -195, z: 120, rot: -0.6, name: 'GÜNEY ORMAN KULÜBESİ' },
    { x: 110, z: -210, rot: 0.15, name: 'YAYLA SIĞINAĞI' }
  ];
  const woodMat = new THREE.MeshStandardMaterial({
    map: cityTex?.wood?.map || null,
    bumpMap: cityTex?.wood?.bumpMap || null,
    bumpScale: 0.1,
    color: 0x6b472b,
    roughness: 0.85
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c221c, roughness: 0.88 });

  cabinLocations.forEach((cb) => {
    const cy = getTerrainHeight(cb.x, cb.z);
    const grp = new THREE.Group();
    grp.position.set(cb.x, cy, cb.z);
    grp.rotation.y = cb.rot;

    // Stone foundation raised slightly above uneven ground
    const base = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 7.6), new THREE.MeshStandardMaterial({ color: 0x454440, roughness: 0.94 }));
    base.position.y = 0.2;
    grp.add(base);

    // Timber walls (back, left, right, split front for doorway)
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.2, 0.35), woodMat);
    back.position.set(0, 2.2, -3.4);
    grp.add(back);
    [-4.35, 4.35].forEach((wx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 7.0), woodMat);
      side.position.set(wx, 2.2, 0);
      grp.add(side);
    });
    [-2.9, 2.9].forEach((fx) => {
      const fw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.35), woodMat);
      fw.position.set(fx, 2.2, 3.4);
      grp.add(fw);
    });

    // Pitched cabin roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.4, 4), roofMat);
    roof.position.y = 4.9;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.12, 1.0, 0.88);
    grp.add(roof);

    // Interior furniture: wooden table, cot bed, iron stove & warm lantern
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.1), woodMat);
    tbl.position.set(-2.2, 1.05, -1.8);
    grp.add(tbl);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.15), new THREE.MeshStandardMaterial({ color: 0x42503e, roughness: 0.9 }));
    bed.position.set(2.4, 0.9, -2.0);
    grp.add(bed);
    const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x26282a, metalness: 0.75 }));
    stove.position.set(0, 1.15, -2.6);
    grp.add(stove);

    const lantern = new THREE.PointLight(0xffaa44, 14, 16, 1.4);
    lantern.position.set(0, 2.8, 0);
    grp.add(lantern);

    root.add(grp);
    lootNodes.push({ x: cb.x, y: cy + 1.0, z: cb.z, type: 'cabin', label: `${cb.name} LOOT` });
  });

  // 6. Functional Highland Lookout Towers
  const towerLocs = [
    { x: -115, z: -210 },
    { x: 185, z: 165 }
  ];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, metalness: 0.72, roughness: 0.55 });
  towerLocs.forEach((tw) => {
    const ty = getTerrainHeight(tw.x, tw.z);
    const grp = new THREE.Group();
    grp.position.set(tw.x, ty, tw.z);

    // 4 heavy support legs
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 11, 6), steelMat);
      leg.position.set(lx, 5.5, lz);
      grp.add(leg);
    });
    // Observation deck floor
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 5.6), woodMat);
    deck.position.y = 10.6;
    grp.add(deck);
    // Railings
    [[0, -2.65, 5.6, 0.14], [0, 2.65, 5.6, 0.14], [-2.65, 0, 0.14, 5.6], [2.65, 0, 0.14, 5.6]].forEach(([rx, rz, rw, rd]) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.0, rd), steelMat);
      rail.position.set(rx, 11.2, rz);
      grp.add(rail);
    });
    // Watch roof + amber beacon
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.3, 6.0), roofMat);
    roof.position.y = 13.6;
    grp.add(roof);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf0b429 }));
    beacon.position.y = 14.1;
    grp.add(beacon);

    root.add(grp);
  });

  // 7. Distant mountain range visual ring beyond 600m
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.98 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_HALF * 1.05, WORLD_HALF * 1.25, 110, 32, 1, true), ringMat);
  rim.position.y = 42;
  root.add(rim);

  return { root, colliders, lootNodes, cabins: cabinLocations, towers: towerLocs };
}
