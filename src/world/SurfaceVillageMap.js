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
import { CityTextures } from '../engine/CityTextures.js';
import { RescueHelicopter } from './RescueHelicopter.js';
import { buildOpenWorldBiomes, CABIN_DOORS_INIT } from './mapGen.js';
import { getTerrainHeight } from './terrain.js';

function makeSignTexture(title, accent = '#f0b429', subtitle = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1014';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 104);
  ctx.fillStyle = '#f2f5f7';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 44 : 56);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 256, 82);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class SurfaceVillageMap {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.cityTex = new CityTextures();

    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    this.colliders = [];
    this.storyMarkers = new Map();
    this.doorMeshes = new Map();
    this.vehicleMeshes = new Map();
    this.defenseMeshes = new Map();
    this.towerBeacon = null;
    this.policeBeacon = null;
    this.helipadLights = [];
    this.lampLights = [];
    this.flickerLamps = [];
    this.sunLight = null;
    this.hemiLight = null;
    this.ashPoints = null;

    this.helicopter = new RescueHelicopter(this.root);
    this.openWorld = buildOpenWorldBiomes(this.scene, this.cityTex);

    this.build();
  }

  setVisible(visible) {
    this.root.visible = visible;
    if (this.openWorld?.root) this.openWorld.root.visible = visible;
  }

  build() {
    // 1. Hide flat small ground plane since 1200m x 1200m open-world terrain replaces it!
    // Keep damp asphalt roads & city structures on top of the flat central basin (y = 0).

    // 2. Wide Wet-Puddle Cracked Asphalt Highways + Concrete Sidewalks
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.cityTex.asphalt.map,
      roughnessMap: this.cityTex.asphalt.roughnessMap,
      bumpMap: this.cityTex.asphalt.bumpMap,
      bumpScale: 0.08,
      roughness: 0.95,
      metalness: 0.12
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.cityTex.sidewalk.map,
      bumpMap: this.cityTex.sidewalk.bumpMap,
      bumpScale: 0.06,
      roughness: 0.92
    });

    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14.5, SURFACE_HALF * 2 - 4), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.02, -6);
    roadNS.receiveShadow = true;
    this.root.add(roadNS);

    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(SURFACE_HALF * 2 - 10, 12.0), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.024, -5);
    roadEW.receiveShadow = true;
    this.root.add(roadEW);

    [-8.9, 8.9].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, SURFACE_HALF * 2 - 6), sidewalkMat);
      sw.position.set(sx, 0.07, -6);
      sw.receiveShadow = true;
      this.root.add(sw);
    });

    // Double yellow highway markings + crosswalk stripes
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xc49c32 });
    [-0.22, 0.22].forEach((off) => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 128), yellowMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(off, 0.036, -6);
      this.root.add(line);
    });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xc8cdd2 });
    for (let x = -5.8; x <= 5.8; x += 1.45) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.5), whiteMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.038, 2.5);
      this.root.add(s);
    }

    // Instanced curb stones along main avenue (high detail, 1 draw call!)
    const curbGeo = new THREE.BoxGeometry(0.28, 0.22, 1.35);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x6b7075, roughness: 0.9 });
    const curbCount = 120;
    const curbs = new THREE.InstancedMesh(curbGeo, curbMat, curbCount);
    const dummy = new THREE.Object3D();
    let ci = 0;
    for (let side of [-7.35, 7.35]) {
      for (let z = -64; z < 26 && ci < curbCount; z += 1.52) {
        dummy.position.set(side, 0.11, z);
        dummy.rotation.set(0, (ci % 7 === 0 ? 0.04 : 0), 0);
        dummy.updateMatrix();
        curbs.setMatrixAt(ci++, dummy.matrix);
      }
    }
    curbs.count = ci;
    curbs.receiveShadow = true;
    this.root.add(curbs);

    // Instanced perimeter barbed-wire posts
    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 3.8, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, metalness: 0.8, roughness: 0.5 });
    const posts = new THREE.InstancedMesh(postGeo, postMat, 64);
    let pi = 0;
    for (let p = -SURFACE_HALF + 6; p <= SURFACE_HALF - 6; p += 14) {
      if (pi + 4 > 64) break;
      [[p, -SURFACE_HALF + 0.8], [p, SURFACE_HALF - 0.8], [-SURFACE_HALF + 0.8, p], [SURFACE_HALF - 0.8, p]].forEach(([px, pz]) => {
        dummy.position.set(px, 1.9, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        posts.setMatrixAt(pi++, dummy.matrix);
      });
    }
    posts.count = pi;
    this.root.add(posts);

    // 3. Dynamic Sun/Moon + Hemisphere Lights
    this.hemiLight = new THREE.HemisphereLight(0xaec6df, 0x3b352c, 0.95);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8c2, 1.85);
    this.sunLight.position.set(36, 48, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 175;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.root.add(this.sunLight);

    // 4. Multi-part Ruined Skyscraper Skyline Towers (PBR bump + emissive lit windows)
    for (let i = 0; i < CITY_TOWERS.length; i++) {
      const tw = CITY_TOWERS[i];
      const hex = '#' + tw.color.toString(16).padStart(6, '0');
      const fTex = this.cityTex.createTowerFacadePBR(hex, Math.max(5, Math.floor(tw.h / 3.4)), 4, i + 1);
      const facadeMat = new THREE.MeshStandardMaterial({
        map: fTex.map,
        bumpMap: fTex.bumpMap,
        bumpScale: 0.14,
        emissive: new THREE.Color(0xffb454),
        emissiveMap: fTex.emissiveMap,
        emissiveIntensity: 0.45,
        roughness: 0.85,
        metalness: 0.14
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(tw.w, tw.h, tw.d), facadeMat);
      body.position.set(tw.x, tw.h * 0.5, tw.z);
      body.castShadow = true;
      body.receiveShadow = true;
      this.root.add(body);
      this.colliders.push(body);

      // Multi-tiered roof parapet, HVAC units & antenna mast
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(tw.w + 0.9, 1.0, tw.d + 0.9),
        new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.85 })
      );
      cap.position.set(tw.x, tw.h + 0.5, tw.z);
      this.root.add(cap);

      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(tw.w * 0.34, 2.5, tw.d * 0.3),
        new THREE.MeshStandardMaterial({ map: this.cityTex.rust.map, roughnessMap: this.cityTex.rust.roughnessMap, metalness: 0.5 })
      );
      hvac.position.set(tw.x + tw.w * 0.16, tw.h + 1.75, tw.z - tw.d * 0.14);
      this.root.add(hvac);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.16, 6.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x33383e, metalness: 0.8 })
      );
      mast.position.set(tw.x - tw.w * 0.2, tw.h + 3.8, tw.z + tw.d * 0.18);
      this.root.add(mast);
    }

    // 5. Build Static Colliders with style-matched PBR materials
    const wallMats = {
      fence: new THREE.MeshStandardMaterial({ map: this.cityTex.corrugated.map, bumpMap: this.cityTex.corrugated.bumpMap, bumpScale: 0.12, metalness: 0.65, roughness: 0.65 }),
      bunkerexit: new THREE.MeshStandardMaterial({ map: this.cityTex.plaster.map, bumpMap: this.cityTex.plaster.bumpMap, bumpScale: 0.1, color: 0x5c646c, roughness: 0.8 }),
      table: new THREE.MeshStandardMaterial({ map: this.cityTex.wood.map, bumpMap: this.cityTex.wood.bumpMap, bumpScale: 0.08, roughness: 0.82 }),
      shelf: new THREE.MeshStandardMaterial({ map: this.cityTex.rust.map, roughnessMap: this.cityTex.rust.roughnessMap, metalness: 0.65 }),
      crate: new THREE.MeshStandardMaterial({ map: this.cityTex.wood.map, bumpMap: this.cityTex.wood.bumpMap, bumpScale: 0.1, roughness: 0.88 }),
      sandbag: new THREE.MeshStandardMaterial({ color: 0x726752, roughness: 0.98 }),
      tower: new THREE.MeshStandardMaterial({ map: this.cityTex.rust.map, metalness: 0.78 })
    };

    const houseStyleMat = {
      hospital: new THREE.MeshStandardMaterial({ map: this.cityTex.plaster.map, bumpMap: this.cityTex.plaster.bumpMap, bumpScale: 0.1, color: 0xd0d6d2, roughness: 0.86 }),
      market: new THREE.MeshStandardMaterial({ map: this.cityTex.brick.map, bumpMap: this.cityTex.brick.bumpMap, bumpScale: 0.14, color: 0xc2b29c, roughness: 0.88 }),
      warehouse: new THREE.MeshStandardMaterial({ map: this.cityTex.corrugated.map, bumpMap: this.cityTex.corrugated.bumpMap, bumpScale: 0.16, roughnessMap: this.cityTex.corrugated.roughnessMap, color: 0x7c746c, metalness: 0.45 }),
      police: new THREE.MeshStandardMaterial({ map: this.cityTex.brick.map, bumpMap: this.cityTex.brick.bumpMap, bumpScale: 0.14, color: 0x8e9296, roughness: 0.86 })
    };

    const getHouseMatAt = (x, z) => {
      for (const hs of SURFACE_HOUSES) {
        if (Math.abs(x - hs.cx) < hs.w * 0.55 && Math.abs(z - hs.cz) < hs.d * 0.55) {
          return houseStyleMat[hs.style] || houseStyleMat.market;
        }
      }
      return houseStyleMat.market;
    };

    for (const b of SURFACE_BOXES) {
      if (b.type === 'towerblock') continue;
      const mat = b.type === 'house' ? getHouseMatAt(b.x, b.z) : (wallMats[b.type] || houseStyleMat.market);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.colliders.push(mesh);
    }

    // 6. Layered Architectural Details for the 4 Enterable City Buildings
    for (const hs of SURFACE_HOUSES) {
      this.decorateBuilding(hs);
    }

    // 7. Interactive Hinged Destructible Doors (city buildings + mountain cabins!)
    for (const d of [...SURFACE_DOORS_INIT, ...CABIN_DOORS_INIT]) {
      this.buildDoor(d);
    }

    // 8. Drivable Vehicles + Rusted Roadside Wrecks
    for (const v of SURFACE_VEHICLES_INIT) {
      this.buildDrivableVehicle(v);
    }
    this.buildWreckCar(-12.5, -18.5, 0.42);
    this.buildWreckCar(12.2, 2.5, -0.58);

    // Bunker exit sign
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.85),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('SEKTÖR-04', '#42e695', 'YERALTI ÇIKIŞ') })
    );
    exitSign.position.set(0, 2.9, 9.85);
    exitSign.rotation.y = Math.PI;
    this.root.add(exitSign);

    // Radio Communications Tower
    this.buildRadioTower(0, -32);

    // Detailed Helipad (H-lights, sandbag nests, windsock mast!)
    this.buildHelipad(0, -56);

    // Streetlamps (some flicker atmospherically at night!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.8 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd088 });
    SURFACE_LAMPS.forEach((lp, idx) => {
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
      const pt = new THREE.PointLight(0xffb866, 12, 24, 1.4);
      pt.position.set(lp.x + (lp.x < 0 ? 1.5 : -1.5), 5.6, lp.z);
      this.root.add(pt);
      this.lampLights.push(pt);
      if (idx % 3 === 1) this.flickerLamps.push({ light: pt, phase: idx * 2.1 });
    });

    // Dead twisted trees
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2c241f, roughness: 0.96 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x232d21, roughness: 0.95 });
    for (const tr of SURFACE_TREES) {
      const grp = new THREE.Group();
      grp.position.set(tr.x, 0, tr.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * tr.s, 0.38 * tr.s, 4.8 * tr.s, 7), barkMat);
      trunk.position.y = 2.4 * tr.s;
      trunk.castShadow = true;
      grp.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.1 * tr.s, 5.2 * tr.s, 7), foliageMat);
      crown.position.y = 5.6 * tr.s;
      crown.castShadow = true;
      grp.add(crown);
      this.root.add(grp);
    }

    // Floating atmospheric ash/dust particles
    const ashCount = 420;
    const ashPos = new Float32Array(ashCount * 3);
    for (let i = 0; i < ashCount; i++) {
      ashPos[i * 3] = (Math.random() - 0.5) * 140;
      ashPos[i * 3 + 1] = 0.5 + Math.random() * 22;
      ashPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    const ashMat = new THREE.PointsMaterial({
      color: 0xc8ccd0,
      size: 0.16,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.ashPoints = new THREE.Points(ashGeo, ashMat);
    this.root.add(this.ashPoints);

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

  decorateBuilding(hs) {
    // Interior tiled/concrete floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(hs.w - 0.6, hs.d - 0.6),
      new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(hs.cx, 0.05, hs.cz);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Eaves roof + concrete cornice parapet + corner pilasters
    const roofMat = new THREE.MeshStandardMaterial({ color: hs.roofColor, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.78 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(hs.w + 1.4, 0.45, hs.d + 1.4), roofMat);
    roof.position.set(hs.cx, hs.h + 0.22, hs.cz);
    roof.castShadow = true;
    this.root.add(roof);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(hs.w + 1.6, 0.24, hs.d + 1.6), trimMat);
    trim.position.set(hs.cx, hs.h - 0.06, hs.cz);
    this.root.add(trim);

    // Corner concrete structural pillars
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, hs.h + 0.2, 0.75), trimMat);
      col.position.set(hs.cx + sx * (hs.w * 0.5), hs.h * 0.5, hs.cz + sz * (hs.d * 0.5));
      col.castShadow = true;
      this.root.add(col);
    });

    // Broken framed exterior windows along side walls
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, metalness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b2d38, roughness: 0.15, metalness: 0.85, transparent: true, opacity: 0.65 });
    [-hs.w * 0.28, hs.w * 0.28].forEach((ox) => {
      [hs.cz - hs.d * 0.5 - 0.27, hs.cz + hs.d * 0.5 + 0.27].forEach((wz) => {
        const frm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 0.14), frameMat);
        frm.position.set(hs.cx + ox, 2.3, wz);
        this.root.add(frm);
        const gls = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), glassMat);
        gls.position.set(hs.cx + ox, 2.3, wz + (wz > hs.cz ? 0.08 : -0.08));
        gls.rotation.y = wz > hs.cz ? 0 : Math.PI;
        this.root.add(gls);
      });
    });

    // Rooftop AC unit & vent pipe
    const ac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.6), new THREE.MeshStandardMaterial({ map: this.cityTex.rust.map, metalness: 0.5 }));
    ac.position.set(hs.cx - hs.w * 0.22, hs.h + 1.0, hs.cz - hs.d * 0.15);
    this.root.add(ac);

    // Police Station flashing rooftop beacon
    if (hs.style === 'police') {
      const pMat = new THREE.MeshBasicMaterial({ color: 0x2d8cff });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), pMat);
      bulb.position.set(hs.cx + hs.w * 0.35, hs.h + 0.9, hs.cz);
      this.root.add(bulb);
      const pt = new THREE.PointLight(0x2d8cff, 16, 20, 1.4);
      pt.position.copy(bulb.position);
      this.root.add(pt);
      this.policeBeacon = { mat: pMat, light: pt };
    }

    // Entrance Awning + Glowing Sign
    const awningMat = new THREE.MeshStandardMaterial({ color: hs.accent, roughness: 0.65 });
    const subLabel = hs.style === 'hospital' ? 'MEDİKAL & BATARYA' : hs.style === 'market' ? 'YAKIT & ERZAK' : hs.style === 'police' ? 'SİLAH & HURDA' : 'MÜHİMMAT DEPOSU';
    const signTex = makeSignTexture(hs.name, '#' + hs.accent.toString(16).padStart(6, '0'), subLabel);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.0), new THREE.MeshBasicMaterial({ map: signTex }));

    if (hs.doorSide === 'east' || hs.doorSide === 'west') {
      const sgn = hs.doorSide === 'east' ? 1 : -1;
      const aw = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, hs.doorW + 1.6), awningMat);
      aw.position.set(hs.cx + sgn * (hs.w * 0.5 + 0.95), 3.18, hs.cz);
      aw.rotation.z = sgn * -0.18;
      this.root.add(aw);
      sign.position.set(hs.cx + sgn * (hs.w * 0.5 + 0.29), hs.h - 0.72, hs.cz);
      sign.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      const aw = new THREE.Mesh(new THREE.BoxGeometry(hs.doorW + 1.8, 0.16, 1.9), awningMat);
      aw.position.set(hs.cx, 3.18, hs.cz - (hs.d * 0.5 + 0.95));
      aw.rotation.x = 0.18;
      this.root.add(aw);
      sign.position.set(hs.cx, hs.h - 0.72, hs.cz - hs.d * 0.5 - 0.29);
      sign.rotation.y = Math.PI;
    }
    this.root.add(sign);

    // Interior warm/teal lamp
    const iLight = new THREE.PointLight(hs.accent, 14, 18, 1.5);
    iLight.position.set(hs.cx, hs.h - 0.7, hs.cz);
    this.root.add(iLight);
  }

  buildDoor(d) {
    const isNS = d.doorSide === 'north' || d.doorSide === 'south';
    const pivot = new THREE.Group();
    const baseY = getTerrainHeight(d.x, d.z) + (d.id.startsWith('door_cabin_') ? 0.42 : 0);
    if (isNS) {
      pivot.position.set(d.x - d.width * 0.5, baseY, d.z);
    } else {
      pivot.position.set(d.x, baseY, d.z - d.width * 0.5);
    }

    const woodMat = new THREE.MeshStandardMaterial({
      map: this.cityTex.wood.map,
      bumpMap: this.cityTex.wood.bumpMap,
      bumpScale: 0.1,
      roughness: 0.8
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.45, metalness: 0.75 });

    const w = isNS ? d.width : 0.16;
    const dp = isNS ? 0.16 : d.width;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, d.height, dp), woodMat);
    panel.position.set(isNS ? d.width * 0.5 : 0, d.height * 0.5, isNS ? 0 : d.width * 0.5);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);

    // Reinforcement steel bars
    [0.7, 2.1].forEach((by) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(isNS ? d.width * 0.94 : 0.2, 0.16, isNS ? 0.2 : d.width * 0.94), steelMat);
      bar.position.set(isNS ? d.width * 0.5 : 0, by, isNS ? 0 : d.width * 0.5);
      pivot.add(bar);
    });

    // Optional Wood Barricade Planks (visible when player fortifies door with [B]!)
    const barricadeGrp = new THREE.Group();
    [0.85, 1.45, 2.0].forEach((py, idx) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(isNS ? d.width * 1.06 : 0.26, 0.2, isNS ? 0.26 : d.width * 1.06), woodMat);
      plank.position.set(isNS ? d.width * 0.5 : 0, py, isNS ? 0 : d.width * 0.5);
      plank.rotation.x = isNS ? 0 : (idx % 2 === 0 ? 0.08 : -0.09);
      plank.rotation.z = isNS ? (idx % 2 === 0 ? 0.08 : -0.09) : 0;
      barricadeGrp.add(plank);
    });
    barricadeGrp.visible = false;
    pivot.add(barricadeGrp);

    this.root.add(pivot);
    this.doorMeshes.set(d.id, {
      pivot,
      panel,
      barricadeGrp,
      data: { ...d },
      targetAngle: 0,
      shake: 0
    });
  }

  syncDoors(doorsState = []) {
    for (const ds of doorsState) {
      const entry = this.doorMeshes.get(ds.id);
      if (!entry) continue;
      if (ds.hp < entry.data.hp) entry.shake = 0.24;
      entry.data = { ...ds };
      entry.pivot.visible = !ds.broken;
      entry.barricadeGrp.visible = !!ds.barricaded && !ds.broken;
      entry.targetAngle = ds.open ? Math.PI * 0.52 : 0;
    }
  }

  syncDefenses(defenses = []) {
    const alive = new Set();
    for (const df of defenses) {
      alive.add(df.id);
      if (this.defenseMeshes.has(df.id)) continue;
      const grp = new THREE.Group();
      grp.position.set(df.x, 0, df.z);
      if (df.type === 'turret') {
        const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x262b30, metalness: 0.75 }));
        tripod.position.y = 0.45;
        grp.add(tripod);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.68), new THREE.MeshStandardMaterial({ color: 0x3b444a, metalness: 0.8 }));
        head.position.y = 1.05;
        grp.add(head);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0x38e8c6 }));
        led.position.set(0, 1.28, 0);
        grp.add(led);
        const pt = new THREE.PointLight(0x38e8c6, 10, 10, 1.4);
        pt.position.set(0, 1.4, 0);
        grp.add(pt);
      } else {
        // Barbed wire coil trap
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 6, 18), new THREE.MeshStandardMaterial({ color: 0x454a4e, metalness: 0.85, wireframe: true }));
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.32;
        grp.add(coil);
      }
      this.root.add(grp);
      this.defenseMeshes.set(df.id, grp);
    }
    for (const [id, grp] of this.defenseMeshes) {
      if (!alive.has(id)) {
        this.root.remove(grp);
        this.defenseMeshes.delete(id);
      }
    }
  }

  buildDrivableVehicle(v) {
    const grp = new THREE.Group();
    grp.position.set(v.x, 0, v.z);
    grp.rotation.y = v.yaw || 0;

    const bodyMat = new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.38, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.65, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2834, roughness: 0.12, metalness: 0.88, transparent: true, opacity: 0.86 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xaab2b8, roughness: 0.32, metalness: 0.88 });

    const isSuv = v.type === 'suv';
    const isPickup = v.type === 'pickup';
    const len = isPickup ? 5.2 : 4.65;
    const wid = isSuv ? 2.18 : 2.02;

    const body = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.72, len), bodyMat);
    body.position.y = 0.68;
    body.castShadow = true;
    grp.add(body);

    const cabLen = isSuv ? 2.95 : isPickup ? 1.75 : 2.2;
    const cabZ = isPickup ? -0.35 : 0.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.66, cabLen), glassMat);
    cabin.position.set(0, 1.32, cabZ);
    cabin.castShadow = true;
    grp.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.1, cabLen * 0.96), bodyMat);
    roof.position.set(0, 1.66, cabZ);
    grp.add(roof);

    // Front grille + bumpers + side mirrors
    const grille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.52, 0.28, 0.08), trimMat);
    grille.position.set(0, 0.64, -len * 0.5 - 0.01);
    grp.add(grille);

    [-wid * 0.54, wid * 0.54].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), trimMat);
      mirror.position.set(mx, 1.12, -0.55);
      grp.add(mirror);
    });

    [-len * 0.51, len * 0.51].forEach((bz) => {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.08, 0.24, 0.2), trimMat);
      bmp.position.set(0, 0.42, bz);
      grp.add(bmp);
    });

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

    const headBeam = new THREE.SpotLight(0xfff2d6, v.lights ? 38 : 0, 32, Math.PI * 0.24, 0.55, 1.3);
    headBeam.position.set(0, 0.85, -len * 0.52);
    headBeam.target.position.set(0, 0.4, -18);
    grp.add(headBeam);
    grp.add(headBeam.target);

    this.root.add(grp);
    this.vehicleMeshes.set(v.id, { group: grp, headBeam, data: { ...v } });
  }

  buildWreckCar(x, z, rotY) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;
    const rustMat = new THREE.MeshStandardMaterial({
      map: this.cityTex.rust.map,
      roughnessMap: this.cityTex.rust.roughnessMap,
      metalness: 0.55,
      color: 0x6b4738
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.68, 4.4), rustMat);
    hull.position.y = 0.56;
    hull.rotation.z = 0.06;
    hull.castShadow = true;
    grp.add(hull);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.58, 2.0), rustMat);
    roof.position.set(0, 1.15, 0.1);
    roof.rotation.x = 0.08;
    grp.add(roof);
    this.root.add(grp);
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
      new THREE.PlaneGeometry(15, 15),
      new THREE.MeshStandardMaterial({ map: this.cityTex.helipad, roughness: 0.86 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.04, z);
    pad.receiveShadow = true;
    this.root.add(pad);

    // 8 perimeter blinking warning lights
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const m = new THREE.MeshBasicMaterial({ color: 0xf0b429 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), m);
      b.position.set(x + Math.cos(a) * 8.2, 0.35, z + Math.sin(a) * 8.2);
      this.root.add(b);
      this.helipadLights.push(m);
    }

    // Perimeter sandbag bunkers around landing zone
    const sbMat = new THREE.MeshStandardMaterial({ color: 0x6f644e, roughness: 0.96 });
    [[-9.5, -4], [9.5, -4], [-9.5, 4], [9.5, 4]].forEach(([ox, oz]) => {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 4.2), sbMat);
      sb.position.set(x + ox, 0.5, z + oz);
      sb.castShadow = true;
      this.root.add(sb);
    });

    // Orange windsock beacon mast beside pad
    const wMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6), new THREE.MeshStandardMaterial({ color: 0x2c3034, metalness: 0.8 }));
    wMast.position.set(x + 9.2, 2.6, z - 8.2);
    this.root.add(wMast);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0xff5a2a }));
    sock.rotation.z = -Math.PI / 2;
    sock.position.set(x + 10.1, 5.0, z - 8.2);
    this.root.add(sock);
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

  applyDayNight(dayTime, scene) {
    const angle = (dayTime - 0.15) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.18) / 0.65, 0, 1);
    const sunset = Math.max(0, 1 - Math.abs(sunElev - 0.08) * 5.2);

    if (this.sunLight) {
      this.sunLight.position.set(Math.cos(angle) * 58, Math.max(8, sunElev * 58), 26);
      this.sunLight.intensity = 0.24 + dayFactor * 1.95;
      this.sunLight.color.setRGB(
        0.92 + sunset * 0.08,
        0.84 - sunset * 0.34,
        0.72 - sunset * 0.42
      );
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = 0.28 + dayFactor * 0.85;
    }

    const lampInt = (1 - dayFactor) * 18;
    for (const lp of this.lampLights) lp.intensity = lampInt;

    const sky = new THREE.Color().setRGB(
      0.04 + dayFactor * 0.38 + sunset * 0.32,
      0.06 + dayFactor * 0.44 + sunset * 0.10,
      0.11 + dayFactor * 0.48
    );
    scene.background = sky;
    if (scene.fog) {
      scene.fog.color.copy(sky);
      scene.fog.density = 0.009 + (1 - dayFactor) * 0.011;
    }
  }

  update(elapsed, dt = 0.016) {
    if (!this.root.visible) return;
    if (this.towerBeacon) {
      const pulse = Math.sin(elapsed * 4.2) > 0.2 ? 1.0 : 0.15;
      this.towerBeacon.light.intensity = 4 + pulse * 18;
      this.towerBeacon.mat.color.setRGB(pulse, 0.08 * pulse, 0.1 * pulse);
    }
    if (this.policeBeacon) {
      const flip = Math.sin(elapsed * 9.0) > 0;
      this.policeBeacon.mat.color.setHex(flip ? 0x2d8cff : 0xff2233);
      this.policeBeacon.light.color.setHex(flip ? 0x2d8cff : 0xff2233);
    }
    for (const fl of this.flickerLamps) {
      if (fl.light.intensity > 1) {
        const flick = Math.sin(elapsed * 18 + fl.phase) > -0.75 ? 1 : 0.18;
        fl.light.intensity *= flick;
      }
    }
    for (const grp of this.storyMarkers.values()) {
      if (grp.visible) {
        grp.children[0].rotation.y = elapsed * 2.2;
        grp.children[1].scale.setScalar(0.9 + Math.sin(elapsed * 4) * 0.15);
      }
    }
    // Gentle ash particle drift
    if (this.ashPoints) {
      this.ashPoints.rotation.y = elapsed * 0.012;
      this.ashPoints.position.y = Math.sin(elapsed * 0.35) * 0.6;
    }
    // Door hinges & bash shake
    for (const entry of this.doorMeshes.values()) {
      entry.pivot.rotation.y = THREE.MathUtils.lerp(entry.pivot.rotation.y, entry.targetAngle, Math.min(1, dt * 8));
      if (entry.shake > 0) {
        entry.shake = Math.max(0, entry.shake - dt);
        entry.panel.rotation.z = Math.sin(elapsed * 60) * entry.shake * 0.18;
      } else {
        entry.panel.rotation.z = 0;
      }
    }
    // Animate cozy survivor campfires
    if (this.openWorld?.animatedCampfires) {
      for (const cf of this.openWorld.animatedCampfires) {
        const flick = 0.84 + Math.sin(elapsed * 14) * 0.14 + Math.sin(elapsed * 23) * 0.08;
        cf.flame.scale.set(flick * 0.96, 0.85 + Math.sin(elapsed * 18) * 0.25, flick * 0.96);
        cf.light.intensity = 22 * flick;
      }
    }
    // Update rescue helicopter
    this.helicopter.update(elapsed, dt);
  }
}
