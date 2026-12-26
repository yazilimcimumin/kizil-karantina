import * as THREE from 'three';
import {
  SURFACE_BOXES,
  SURFACE_HALF,
  SURFACE_HOUSES,
  SURFACE_LAMPS,
  SURFACE_TREES,
  SURFACE_STORY_NODES,
  SURFACE_DOORS_INIT,
  SURFACE_VEHICLES_INIT,
  CITY_TOWERS
} from '../../server/surfaceMapData.js';

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2226';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle aggregate grain
  for (let i = 0; i < 4500; i++) {
    const v = 26 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Cracks
  ctx.strokeStyle = 'rgba(10, 10, 12, 0.72)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 60;
      y += (Math.random() - 0.5) * 60;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 10);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBuildingFacadeTexture(baseHex = '#52575e', rows = 7, cols = 4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  // Grime & vertical rain streaks
  for (let i = 0; i < 38; i++) {
    ctx.fillStyle = `rgba(18, 20, 22, ${0.08 + Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 256, 0, 4 + Math.random() * 14, 512);
  }

  // Horizontal concrete slab ledges
  const rh = 512 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(20, 22, 26, 0.35)';
    ctx.fillRect(0, r * rh, 256, 5);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 14;
      const wy = r * rh + 14;
      const ww = cw - 28;
      const wh = rh - 24;
      const lit = Math.random() < 0.18;
      const broken = Math.random() < 0.28;
      ctx.fillStyle = lit ? '#d8a657' : broken ? '#0d0e10' : '#1b2630';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(190, 198, 206, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, ww, wh);
      // Window cross mullion
      ctx.fillStyle = 'rgba(30, 34, 38, 0.65)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSignTexture(title, accent = '#f0b429') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1216';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#f2f5f7';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHelipadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#25292c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#e8c547';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 200, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f0f3f6';
  ctx.fillRect(160, 130, 36, 252);
  ctx.fillRect(316, 130, 36, 252);
  ctx.fillRect(160, 238, 192, 36);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class SurfaceVillageMap {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    this.colliders = [];
    this.storyMarkers = new Map();
    this.doorMeshes = new Map();   // doorId -> { pivot, panel, hpBar, shake, data }
    this.vehicleMeshes = new Map(); // carId -> { group, headlights }
    this.towerBeacon = null;
    this.helipadLights = [];
    this.lampLights = [];
    this.sunLight = null;
    this.hemiLight = null;

    this.build();
  }

  setVisible(visible) {
    this.root.visible = visible;
  }

  build() {
    // Cracked concrete/asphalt city ground
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x262925,
      roughness: 0.96,
      metalness: 0.04
    });
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(SURFACE_HALF * 2.5, SURFACE_HALF * 2.5),
      groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Wide Multi-Lane Asphalt Highways + Concrete Sidewalks
    const asphaltTex = makeAsphaltTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.88,
      metalness: 0.08
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x565a5e,
      roughness: 0.92
    });

    // Main North-South Avenue
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14.5, SURFACE_HALF * 2 - 4), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.02, -6);
    roadNS.receiveShadow = true;
    this.root.add(roadNS);

    // Sidewalks flanking NS avenue
    [-8.9, 8.9].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, SURFACE_HALF * 2 - 6), sidewalkMat);
      sw.position.set(sx, 0.07, -6);
      sw.receiveShadow = true;
      this.root.add(sw);
    });

    // Cross East-West Avenue
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(SURFACE_HALF * 2 - 10, 12.0), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.025, -5);
    roadEW.receiveShadow = true;
    this.root.add(roadEW);

    // Double yellow highway centerline
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xc49c32 });
    [-0.22, 0.22].forEach((off) => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 118), yellowMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(off, 0.036, -6);
      this.root.add(line);
    });

    // White crosswalk stripes at main intersection
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xc8cdd2 });
    for (let x = -5.8; x <= 5.8; x += 1.45) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.4), whiteMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.038, 2.5);
      this.root.add(s);
    }

    // Dynamic Sun/Moon + Hemisphere light (updated by day/night cycle!)
    this.hemiLight = new THREE.HemisphereLight(0xaec6df, 0x3b352c, 1.0);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8c2, 1.85);
    this.sunLight.position.set(36, 48, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.root.add(this.sunLight);

    // Build Ruined Skyscraper Skyline Towers (multi-part with parapets, rooftop units & windows)
    for (const tw of CITY_TOWERS) {
      const hex = '#' + tw.color.toString(16).padStart(6, '0');
      const facadeMat = new THREE.MeshStandardMaterial({
        map: makeBuildingFacadeTexture(hex, Math.max(4, Math.floor(tw.h / 3.6)), 4),
        roughness: 0.86,
        metalness: 0.1
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(tw.w, tw.h, tw.d), facadeMat);
      body.position.set(tw.x, tw.h * 0.5, tw.z);
      body.castShadow = true;
      body.receiveShadow = true;
      this.root.add(body);
      this.colliders.push(body);

      // Rooftop parapet trim
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(tw.w + 0.8, 0.9, tw.d + 0.8),
        new THREE.MeshStandardMaterial({ color: 0x2b2f34, roughness: 0.85 })
      );
      cap.position.set(tw.x, tw.h + 0.45, tw.z);
      this.root.add(cap);

      // Rooftop HVAC unit / elevator bulkhead
      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(tw.w * 0.34, 2.4, tw.d * 0.3),
        new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.7, metalness: 0.4 })
      );
      hvac.position.set(tw.x + tw.w * 0.16, tw.h + 1.6, tw.z - tw.d * 0.14);
      this.root.add(hvac);
    }

    // Build Static Colliders (skipping towerblocks & houses rendered with detailed meshes)
    const wallMats = {
      fence: new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.72, metalness: 0.65 }),
      house: new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.9 }),
      bunkerexit: new THREE.MeshStandardMaterial({ color: 0x454c52, roughness: 0.78, metalness: 0.25 }),
      table: new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.82 }),
      shelf: new THREE.MeshStandardMaterial({ color: 0x3b4146, roughness: 0.55, metalness: 0.6 }),
      crate: new THREE.MeshStandardMaterial({ color: 0x625036, roughness: 0.88 }),
      sandbag: new THREE.MeshStandardMaterial({ color: 0x6d6350, roughness: 0.96 }),
      tower: new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.5, metalness: 0.75 })
    };

    for (const b of SURFACE_BOXES) {
      if (b.type === 'towerblock') continue;
      const mat = wallMats[b.type] || wallMats.house;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.colliders.push(mesh);
    }

    // Architectural details for the 4 Enterable City Buildings
    for (const hs of SURFACE_HOUSES) {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(hs.w - 0.6, hs.d - 0.6),
        new THREE.MeshStandardMaterial({ color: 0x383530, roughness: 0.85 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(hs.cx, 0.05, hs.cz);
      floor.receiveShadow = true;
      this.root.add(floor);

      // Flat city roof with concrete cornice overhang + parapet wall
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(hs.w + 1.0, 0.5, hs.d + 1.0),
        new THREE.MeshStandardMaterial({ color: hs.roofColor, roughness: 0.82 })
      );
      roof.position.set(hs.cx, hs.h + 0.25, hs.cz);
      roof.castShadow = true;
      this.root.add(roof);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(hs.w + 1.4, 0.22, hs.d + 1.4),
        new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.78 })
      );
      trim.position.set(hs.cx, hs.h - 0.05, hs.cz);
      this.root.add(trim);

      // Awning overhang above doorway
      const awningMat = new THREE.MeshStandardMaterial({ color: hs.accent, roughness: 0.65 });
      if (hs.doorSide === 'east' || hs.doorSide === 'west') {
        const sgn = hs.doorSide === 'east' ? 1 : -1;
        const aw = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, hs.doorW + 1.2), awningMat);
        aw.position.set(hs.cx + sgn * (hs.w * 0.5 + 0.8), 3.15, hs.cz);
        aw.rotation.z = sgn * -0.18;
        this.root.add(aw);
      } else {
        const aw = new THREE.Mesh(new THREE.BoxGeometry(hs.doorW + 1.2, 0.16, 1.6), awningMat);
        aw.position.set(hs.cx, 3.15, hs.cz - (hs.d * 0.5 + 0.8));
        aw.rotation.x = 0.18;
        this.root.add(aw);
      }

      // Building glowing neon/painted sign facing the avenue
      const signTex = makeSignTexture(hs.name, '#' + hs.accent.toString(16).padStart(6, '0'));
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 0.84),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      if (hs.doorSide === 'east') {
        sign.position.set(hs.cx + hs.w * 0.5 + 0.28, hs.h - 0.65, hs.cz);
        sign.rotation.y = Math.PI / 2;
      } else if (hs.doorSide === 'west') {
        sign.position.set(hs.cx - hs.w * 0.5 - 0.28, hs.h - 0.65, hs.cz);
        sign.rotation.y = -Math.PI / 2;
      } else {
        sign.position.set(hs.cx, hs.h - 0.65, hs.cz - hs.d * 0.5 - 0.28);
        sign.rotation.y = Math.PI;
      }
      this.root.add(sign);

      // Interior ceiling lamp
      const iLight = new THREE.PointLight(hs.accent, 14, 18, 1.5);
      iLight.position.set(hs.cx, hs.h - 0.7, hs.cz);
      this.root.add(iLight);
    }

    // Build Interactive Hinged Destructible Doors
    for (const d of SURFACE_DOORS_INIT) {
      this.buildDoor(d);
    }

    // Build Drivable Vehicles
    for (const v of SURFACE_VEHICLES_INIT) {
      this.buildDrivableVehicle(v);
    }

    // Bunker exit sign
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.78),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('SEKTÖR-04 ÇIKIŞ', '#42e695') })
    );
    exitSign.position.set(0, 2.85, 9.85);
    exitSign.rotation.y = Math.PI;
    this.root.add(exitSign);

    // Tall Military Radio Communications Tower
    this.buildRadioTower(0, -32);

    // Extraction Helipad
    this.buildHelipad(0, -56);

    // Streetlamps along highway
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.8 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd088 });
    for (const lp of SURFACE_LAMPS) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.4, 8), poleMat);
      pole.position.set(lp.x, 3.2, lp.z);
      pole.castShadow = true;
      this.root.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(lp.x < 0 ? 1.8 : -1.8, 0.12, 0.14), poleMat);
      arm.position.set(lp.x + (lp.x < 0 ? 0.85 : -0.85), 6.3, lp.z);
      this.root.add(arm);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.35), bulbMat);
      bulb.position.set(lp.x + (lp.x < 0 ? 1.5 : -1.5), 6.2, lp.z);
      this.root.add(bulb);
      const pt = new THREE.PointLight(0xffb866, 12, 22, 1.4);
      pt.position.set(lp.x + (lp.x < 0 ? 1.5 : -1.5), 5.6, lp.z);
      this.root.add(pt);
      this.lampLights.push(pt);
    }

    // Perimeter trees
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2c241f, roughness: 0.96 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x222c20, roughness: 0.95 });
    for (const tr of SURFACE_TREES) {
      const grp = new THREE.Group();
      grp.position.set(tr.x, 0, tr.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * tr.s, 0.38 * tr.s, 4.8 * tr.s, 7), barkMat);
      trunk.position.y = 2.4 * tr.s;
      trunk.castShadow = true;
      grp.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.0 * tr.s, 5.2 * tr.s, 7), foliageMat);
      crown.position.y = 5.6 * tr.s;
      crown.castShadow = true;
      grp.add(crown);
      this.root.add(grp);
    }

    // Story Objective Markers
    for (const node of SURFACE_STORY_NODES) {
      const grp = new THREE.Group();
      grp.position.set(node.x, node.y, node.z);
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshBasicMaterial({ color: node.color, wireframe: true })
      );
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshBasicMaterial({ color: node.color })
      );
      const glow = new THREE.PointLight(node.color, 10, 11, 1.5);
      grp.add(diamond, core, glow);
      grp.visible = false;
      this.root.add(grp);
      this.storyMarkers.set(node.id, grp);
    }
  }

  buildDoor(d) {
    const isNS = d.doorSide === 'north' || d.doorSide === 'south';
    const pivot = new THREE.Group();
    if (isNS) {
      pivot.position.set(d.x - d.width * 0.5, 0, d.z);
    } else {
      pivot.position.set(d.x, 0, d.z - d.width * 0.5);
    }

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      roughness: 0.78,
      metalness: 0.12
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4248,
      roughness: 0.48,
      metalness: 0.72
    });

    const w = isNS ? d.width : 0.14;
    const dp = isNS ? 0.14 : d.width;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, d.height, dp), woodMat);
    panel.position.set(isNS ? d.width * 0.5 : 0, d.height * 0.5, isNS ? 0 : d.width * 0.5);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);

    // Cross reinforcement steel bars
    [0.7, 2.1].forEach((by) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? d.width * 0.94 : 0.18, 0.16, isNS ? 0.18 : d.width * 0.94),
        steelMat
      );
      bar.position.set(isNS ? d.width * 0.5 : 0, by, isNS ? 0 : d.width * 0.5);
      pivot.add(bar);
    });

    // Brass handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), new THREE.MeshStandardMaterial({ color: 0xd8b24c, metalness: 0.8 }));
    handle.position.set(isNS ? d.width * 0.84 : 0, 1.15, isNS ? 0 : d.width * 0.84);
    pivot.add(handle);

    this.root.add(pivot);
    this.doorMeshes.set(d.id, {
      pivot,
      panel,
      data: { ...d },
      targetAngle: 0,
      shake: 0
    });
  }

  syncDoors(doorsState = []) {
    for (const ds of doorsState) {
      const entry = this.doorMeshes.get(ds.id);
      if (!entry) continue;
      if (ds.hp < entry.data.hp) entry.shake = 0.22;
      entry.data = { ...ds };
      entry.pivot.visible = !ds.broken;
      entry.targetAngle = ds.open ? Math.PI * 0.52 : 0;
    }
  }

  buildDrivableVehicle(v) {
    const grp = new THREE.Group();
    grp.position.set(v.x, 0, v.z);
    grp.rotation.y = v.yaw || 0;

    const bodyMat = new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.42, metalness: 0.62 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.65, metalness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2834, roughness: 0.14, metalness: 0.85, transparent: true, opacity: 0.86 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.35, metalness: 0.85 });

    const isSuv = v.type === 'suv';
    const isPickup = v.type === 'pickup';
    const len = isPickup ? 5.1 : 4.6;
    const wid = isSuv ? 2.15 : 2.0;

    // Lower body chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.72, len), bodyMat);
    body.position.y = 0.68;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Cabin greenhouse
    const cabLen = isSuv ? 2.9 : isPickup ? 1.7 : 2.2;
    const cabZ = isPickup ? -0.35 : 0.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.66, cabLen), glassMat);
    cabin.position.set(0, 1.32, cabZ);
    cabin.castShadow = true;
    grp.add(cabin);

    // Roof panel
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.1, cabLen * 0.96), bodyMat);
    roof.position.set(0, 1.66, cabZ);
    grp.add(roof);

    // Bumpers
    [-len * 0.51, len * 0.51].forEach((bz) => {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.08, 0.24, 0.2), trimMat);
      bmp.position.set(0, 0.42, bz);
      grp.add(bmp);
    });

    // 4 Detailed wheels with rims
    [[-wid * 0.52, -len * 0.32], [wid * 0.52, -len * 0.32], [-wid * 0.52, len * 0.32], [wid * 0.52, len * 0.32]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.38, wz);
      wheel.castShadow = true;
      grp.add(wheel);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.3, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.38, wz);
      grp.add(rim);
    });

    // Headlights & Taillights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    [-0.65, 0.65].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), hlMat);
      hl.position.set(lx, 0.72, -len * 0.5 - 0.02);
      grp.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), tlMat);
      tl.position.set(lx, 0.74, len * 0.5 + 0.02);
      grp.add(tl);
    });

    // Forward headlight spotlight cone
    const headBeam = new THREE.SpotLight(0xfff2d6, v.lights ? 38 : 0, 32, Math.PI * 0.24, 0.55, 1.3);
    headBeam.position.set(0, 0.85, -len * 0.52);
    headBeam.target.position.set(0, 0.4, -18);
    grp.add(headBeam);
    grp.add(headBeam.target);

    this.root.add(grp);
    this.vehicleMeshes.set(v.id, { group: grp, headBeam, data: { ...v } });
  }

  syncVehicles(vehiclesState = []) {
    for (const vs of vehiclesState) {
      const entry = this.vehicleMeshes.get(vs.id);
      if (!entry) continue;
      entry.data = { ...vs };
      entry.group.position.x = THREE.MathUtils.lerp(entry.group.position.x, vs.x, 0.35);
      entry.group.position.z = THREE.MathUtils.lerp(entry.group.position.z, vs.z, 0.35);
      entry.group.rotation.y = vs.yaw;
      entry.headBeam.intensity = vs.lights ? 38 : 0;
    }
  }

  buildRadioTower(x, z) {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.45, metalness: 0.82 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 1.5, 22, 4), steelMat);
    mast.position.set(x, 12.2, z);
    mast.castShadow = true;
    this.root.add(mast);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), bMat);
    bulb.position.set(x, 23.6, z);
    this.root.add(bulb);
    const pt = new THREE.PointLight(0xff2a3c, 18, 28, 1.4);
    pt.position.set(x, 23.6, z);
    this.root.add(pt);
    this.towerBeacon = { mat: bMat, light: pt };
  }

  buildHelipad(x, z) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({ map: makeHelipadTexture(), roughness: 0.85 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.04, z);
    pad.receiveShadow = true;
    this.root.add(pad);

    [[-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2]].forEach(([ox, oz]) => {
      const m = new THREE.MeshBasicMaterial({ color: 0x42e695 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), m);
      b.position.set(x + ox, 0.35, z + oz);
      this.root.add(b);
      this.helipadLights.push(m);
    });
  }

  setActiveStoryNode(activeNodeId, stage = 5) {
    for (const [id, grp] of this.storyMarkers) {
      grp.visible = id === activeNodeId;
    }
    const evacReady = stage >= 8;
    this.helipadLights.forEach((m) => {
      m.color.setHex(evacReady ? 0x42e695 : 0xf0b429);
    });
  }

  /**
   * Apply day/night cycle lighting based on dayTime in [0, 1).
   * 0.25 = Morning (start!), 0.5 = Noon, 0.75 = Sunset, 0.0 = Midnight.
   */
  applyDayNight(dayTime, scene) {
    const angle = (dayTime - 0.15) * Math.PI * 2;
    const sunElev = Math.sin(angle); // >0 day, <0 night
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.18) / 0.65, 0, 1);

    if (this.sunLight) {
      this.sunLight.position.set(Math.cos(angle) * 55, Math.max(8, sunElev * 55), 26);
      this.sunLight.intensity = 0.28 + dayFactor * 1.95;
      this.sunLight.color.setHSL(0.08 + dayFactor * 0.03, 0.45 - dayFactor * 0.2, 0.55 + dayFactor * 0.38);
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = 0.32 + dayFactor * 0.85;
    }
    // Streetlamps turn bright at night, dim during morning/day
    const lampInt = (1 - dayFactor) * 18;
    for (const lp of this.lampLights) lp.intensity = lampInt;

    // Sky & fog blend smoothly from crisp foggy morning to dark apocalyptic night
    const sky = new THREE.Color().setRGB(
      0.06 + dayFactor * 0.42,
      0.08 + dayFactor * 0.46,
      0.13 + dayFactor * 0.49
    );
    scene.background = sky;
    if (scene.fog) {
      scene.fog.color.copy(sky);
      scene.fog.density = 0.011 + (1 - dayFactor) * 0.009;
    }
  }

  update(elapsed, dt = 0.016) {
    if (!this.root.visible) return;
    if (this.towerBeacon) {
      const pulse = Math.sin(elapsed * 4.2) > 0.2 ? 1.0 : 0.15;
      this.towerBeacon.light.intensity = 4 + pulse * 18;
      this.towerBeacon.mat.color.setRGB(pulse, 0.08 * pulse, 0.1 * pulse);
    }
    for (const grp of this.storyMarkers.values()) {
      if (grp.visible) {
        grp.children[0].rotation.y = elapsed * 2.2;
        grp.children[1].scale.setScalar(0.9 + Math.sin(elapsed * 4) * 0.15);
      }
    }
    // Animate hinged doors & bash shake
    for (const entry of this.doorMeshes.values()) {
      entry.pivot.rotation.y = THREE.MathUtils.lerp(entry.pivot.rotation.y, entry.targetAngle, Math.min(1, dt * 8));
      if (entry.shake > 0) {
        entry.shake = Math.max(0, entry.shake - dt);
        entry.panel.rotation.z = Math.sin(elapsed * 60) * entry.shake * 0.18;
      } else {
        entry.panel.rotation.z = 0;
      }
    }
  }
}
