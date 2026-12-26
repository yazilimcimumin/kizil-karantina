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

  // 7. HERO LANDMARKS (environmental storytelling & warm human contrast!)
  const animatedCampfires = [];

  // 7a. Cozy Survivor Camp on the North-West ridge overlooking the city
  {
    const cx = -68;
    const cz = -78;
    const cy = getTerrainHeight(cx, cz);
    const camp = new THREE.Group();
    camp.position.set(cx, cy, cz);

    // Pitched canvas A-frame tent
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x5c6b4f, roughness: 0.92, side: THREE.DoubleSide });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.3, 4), tentMat);
    tent.position.set(-4.2, 1.15, -2.5);
    tent.rotation.y = Math.PI / 4 + 0.35;
    tent.scale.set(1.3, 1.0, 0.95);
    camp.add(tent);

    // Campfire stone ring + crossed logs
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b4a46, roughness: 0.96 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      camp.add(st);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.25, 6), woodMat);
      log.position.set(0, 0.16, 0);
      log.rotation.z = Math.PI / 2 - 0.18;
      log.rotation.y = (i * Math.PI) / 3;
      camp.add(log);
    }

    // Animated warm glowing flame cones
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7b24 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 7), flameMat);
    flame.position.y = 0.56;
    camp.add(flame);
    const fireLight = new THREE.PointLight(0xff8c38, 26, 22, 1.4);
    fireLight.position.set(0, 1.2, 0);
    camp.add(fireLight);
    animatedCampfires.push({ flame, light: fireLight });

    // Log benches around fire
    [0, Math.PI * 0.65, -Math.PI * 0.65].forEach((ang) => {
      const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.3, 8), woodMat);
      bench.rotation.z = Math.PI / 2;
      bench.rotation.y = ang + Math.PI / 2;
      bench.position.set(Math.cos(ang) * 2.5, 0.24, Math.sin(ang) * 2.5);
      camp.add(bench);
    });

    root.add(camp);
    lootNodes.push({ x: cx, y: cy + 0.8, z: cz, type: 'camp', label: 'KAMP MALZEMELERİ' });
  }

  // 7b. Crash-landed supply helicopter wreck on the west approach
  {
    const hx = -64;
    const hz = 42;
    const hy = getTerrainHeight(hx, hz);
    const wreck = new THREE.Group();
    wreck.position.set(hx, hy, hz);
    wreck.rotation.set(0.18, 0.72, -0.22);

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x3b423c,
      map: cityTex?.rust?.map || null,
      roughness: 0.78,
      metalness: 0.55
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 5.4), hullMat);
    hull.position.y = 0.9;
    hull.castShadow = true;
    wreck.add(hull);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 5.8, 7), hullMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0.2, 1.15, 5.0);
    wreck.add(boom);
    // Bent blades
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

  // 7c. Abandoned weathered yellow school bus near Industrial Checkpoint
  {
    const bx = 94;
    const bz = -18;
    const by = getTerrainHeight(bx, bz);
    const bus = new THREE.Group();
    bus.position.set(bx, by, bz);
    bus.rotation.y = 0.22;

    const busMat = new THREE.MeshStandardMaterial({ color: 0xb08b2e, roughness: 0.72, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.18, metalness: 0.8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.25, 10.6), busMat);
    body.position.y = 1.65;
    body.castShadow = true;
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

  // 8. Distant mountain range visual ring beyond 600m
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.98 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_HALF * 1.05, WORLD_HALF * 1.25, 110, 32, 1, true), ringMat);
  rim.position.y = 42;
  root.add(rim);

  return { root, colliders, lootNodes, cabins: cabinLocations, towers: towerLocs, animatedCampfires };
}
