import * as THREE from 'three';
import {
  SURFACE_BOXES,
  SURFACE_HALF,
  SURFACE_HOUSES,
  SURFACE_LAMPS,
  SURFACE_TREES,
  SURFACE_STORY_NODES
} from '../../server/surfaceMapData.js';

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
  ctx.font = 'bold 38px "Chakra Petch", sans-serif';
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
    this.towerBeacon = null;
    this.helipadLights = [];
    this.lampLights = [];

    this.build();
  }

  setVisible(visible) {
    this.root.visible = visible;
  }

  build() {
    // Ground (damp cracked earth & twilight ash grass)
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x262b24,
      roughness: 0.94,
      metalness: 0.04
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SURFACE_HALF * 2.4, SURFACE_HALF * 2.4), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Asphalt village roads (cross + helipad approach)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f22,
      roughness: 0.86,
      metalness: 0.08
    });
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(7.2, SURFACE_HALF * 2 - 4), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.02, -4);
    roadNS.receiveShadow = true;
    this.root.add(roadNS);

    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(SURFACE_HALF * 2 - 12, 6.2), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.025, -3);
    roadEW.receiveShadow = true;
    this.root.add(roadEW);

    // Dashed yellow center road markings
    const markMat = new THREE.MeshBasicMaterial({ color: 0x9c8230 });
    for (let z = -34; z <= 18; z += 5) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.2), markMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.035, z);
      this.root.add(m);
    }

    // Moonlit twilight directional + soft hemisphere light (local to root so hidden in bunker!)
    const hemi = new THREE.HemisphereLight(0x6d8299, 0x221d1a, 0.85);
    this.root.add(hemi);

    const moon = new THREE.DirectionalLight(0xc2d8f0, 1.35);
    moon.position.set(-28, 42, -24);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 5;
    moon.shadow.camera.far = 110;
    const d = 48;
    moon.shadow.camera.left = -d;
    moon.shadow.camera.right = d;
    moon.shadow.camera.top = d;
    moon.shadow.camera.bottom = -d;
    this.root.add(moon);

    // Build colliders & structures from SURFACE_BOXES
    const wallMaterials = {
      fence: new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.72, metalness: 0.65 }),
      house: new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.9, metalness: 0.04 }),
      bunkerexit: new THREE.MeshStandardMaterial({ color: 0x454c52, roughness: 0.78, metalness: 0.25 }),
      table: new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.82 }),
      shelf: new THREE.MeshStandardMaterial({ color: 0x3b4146, roughness: 0.55, metalness: 0.6 }),
      crate: new THREE.MeshStandardMaterial({ color: 0x625036, roughness: 0.88 }),
      sandbag: new THREE.MeshStandardMaterial({ color: 0x6d6350, roughness: 0.96 }),
      tower: new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.5, metalness: 0.75 }),
      watertower: new THREE.MeshStandardMaterial({ color: 0x3a4044, roughness: 0.55, metalness: 0.7 })
    };

    for (const b of SURFACE_BOXES) {
      if (b.type === 'car') {
        this.buildCar(b);
        continue;
      }
      if (b.type === 'house') {
        // Rendered with custom house colors below
        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(b.w, b.h, b.d),
          new THREE.MeshStandardMaterial({ color: 0x7c7872, roughness: 0.9 })
        );
        proxy.position.set(b.x, b.h * 0.5, b.z);
        proxy.castShadow = true;
        proxy.receiveShadow = true;
        this.root.add(proxy);
        this.colliders.push(proxy);
        continue;
      }
      const mat = wallMaterials[b.type] || wallMaterials.house;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.colliders.push(mesh);
    }

    // House roofs, signage, interior floors & moody interior lamps
    for (const hs of SURFACE_HOUSES) {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(hs.w - 0.5, hs.d - 0.5),
        new THREE.MeshStandardMaterial({ color: 0x33302c, roughness: 0.85 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(hs.cx, 0.04, hs.cz);
      floor.receiveShadow = true;
      this.root.add(floor);

      // Pitched roof slab
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(hs.w + 1.2, 0.45, hs.d + 1.2),
        new THREE.MeshStandardMaterial({ color: hs.roofColor, roughness: 0.82, metalness: 0.16 })
      );
      roof.position.set(hs.cx, hs.h + 0.22, hs.cz);
      roof.castShadow = true;
      this.root.add(roof);

      // Rooftop gable ridge
      const ridge = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(hs.w, hs.d) * 0.62, 1.9, 4),
        new THREE.MeshStandardMaterial({ color: hs.roofColor, roughness: 0.85 })
      );
      ridge.position.set(hs.cx, hs.h + 1.35, hs.cz);
      ridge.rotation.y = Math.PI / 4;
      ridge.scale.set(1.0, 1.0, Math.min(hs.w, hs.d) / Math.max(hs.w, hs.d));
      this.root.add(ridge);

      // Building signboard facing its doorway
      const signTex = makeSignTexture(hs.name, '#' + hs.accent.toString(16).padStart(6, '0'));
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 0.72),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      if (hs.doorSide === 'east') {
        sign.position.set(hs.cx + hs.w * 0.5 + 0.26, hs.h - 0.5, hs.cz);
        sign.rotation.y = Math.PI / 2;
      } else if (hs.doorSide === 'west') {
        sign.position.set(hs.cx - hs.w * 0.5 - 0.26, hs.h - 0.5, hs.cz);
        sign.rotation.y = -Math.PI / 2;
      } else {
        sign.position.set(hs.cx, hs.h - 0.5, hs.cz - hs.d * 0.5 - 0.26);
        sign.rotation.y = Math.PI;
      }
      this.root.add(sign);

      // Subtle warm/teal interior light so enterable houses feel inviting & readable
      const iLight = new THREE.PointLight(hs.accent, 14, 15, 1.5);
      iLight.position.set(hs.cx, hs.h - 0.7, hs.cz);
      this.root.add(iLight);
    }

    // Bunker exit sign above the shaft
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.72),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('SEKTÖR-04 ÇIKIŞ', '#42e695') })
    );
    exitSign.position.set(0, 2.7, 7.95);
    exitSign.rotation.y = Math.PI;
    this.root.add(exitSign);

    // Tall military radio communications tower
    this.buildRadioTower(0, -22);

    // Elevated water tower
    this.buildWaterTower(24, -28);

    // Extraction Helipad
    this.buildHelipad(0, -38);

    // Streetlamps
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.8 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd088 });
    for (const lp of SURFACE_LAMPS) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.8, 8), poleMat);
      pole.position.set(lp.x, 2.9, lp.z);
      pole.castShadow = true;
      this.root.add(pole);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.45), bulbMat);
      bulb.position.set(lp.x, 5.8, lp.z);
      this.root.add(bulb);
      const pt = new THREE.PointLight(0xffb866, 15, 18, 1.5);
      pt.position.set(lp.x, 5.4, lp.z);
      this.root.add(pt);
      this.lampLights.push(pt);
    }

    // Dead twisted trees around village perimeter
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2c241f, roughness: 0.96 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x232d22, roughness: 0.95 });
    for (const tr of SURFACE_TREES) {
      const grp = new THREE.Group();
      grp.position.set(tr.x, 0, tr.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * tr.s, 0.36 * tr.s, 4.6 * tr.s, 7), barkMat);
      trunk.position.y = 2.3 * tr.s;
      trunk.castShadow = true;
      grp.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.9 * tr.s, 4.8 * tr.s, 7), foliageMat);
      crown.position.y = 5.4 * tr.s;
      crown.castShadow = true;
      grp.add(crown);
      this.root.add(grp);
    }

    // Story Objective Markers
    for (const node of SURFACE_STORY_NODES) {
      const grp = new THREE.Group();
      grp.position.set(node.x, node.y, node.z);
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: node.color, wireframe: true })
      );
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshBasicMaterial({ color: node.color })
      );
      const glow = new THREE.PointLight(node.color, 9, 10, 1.5);
      grp.add(diamond, core, glow);
      grp.visible = false;
      this.root.add(grp);
      this.storyMarkers.set(node.id, grp);
    }
  }

  buildCar(b) {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b3228, roughness: 0.72, metalness: 0.48 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a262e, roughness: 0.2, metalness: 0.8 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x151718, roughness: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.72, b.d), bodyMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    grp.add(chassis);
    this.colliders.push(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.88, 0.65, b.d * 0.52),
      glassMat
    );
    cabin.position.y = 1.25;
    cabin.castShadow = true;
    grp.add(cabin);

    const isLongZ = b.d > b.w;
    const wx = isLongZ ? b.w * 0.48 : b.w * 0.34;
    const wz = isLongZ ? b.d * 0.34 : b.d * 0.48;
    [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]].forEach(([ox, oz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), wheelMat);
      wheel.rotation.z = isLongZ ? Math.PI / 2 : 0;
      wheel.rotation.x = isLongZ ? 0 : Math.PI / 2;
      wheel.position.set(ox, 0.32, oz);
      grp.add(wheel);
    });

    this.root.add(grp);
  }

  buildRadioTower(x, z) {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.45, metalness: 0.82 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.3, 18, 4), steelMat);
    mast.position.set(x, 10.5, z);
    mast.castShadow = true;
    this.root.add(mast);

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.3, 0.45, 12), steelMat);
    dish.position.set(x, 12.5, z + 1.0);
    dish.rotation.x = Math.PI / 2.6;
    this.root.add(dish);

    const bMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), bMat);
    bulb.position.set(x, 19.6, z);
    this.root.add(bulb);
    const pt = new THREE.PointLight(0xff2a3c, 16, 26, 1.4);
    pt.position.set(x, 19.6, z);
    this.root.add(pt);
    this.towerBeacon = { mat: bMat, light: pt };
  }

  buildWaterTower(x, z) {
    const steel = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 0.55, metalness: 0.72 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 12), steel);
    tank.position.set(x, 10.5, z);
    tank.castShadow = true;
    this.root.add(tank);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.6, 12), steel);
    roof.position.set(x, 13.0, z);
    this.root.add(roof);
    [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(([ox, oz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9.2, 6), steel);
      leg.position.set(x + ox, 4.6, z + oz);
      this.root.add(leg);
    });
  }

  buildHelipad(x, z) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshStandardMaterial({ map: makeHelipadTexture(), roughness: 0.85 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.04, z);
    pad.receiveShadow = true;
    this.root.add(pad);

    [[-5, -5], [5, -5], [-5, 5], [5, 5]].forEach(([ox, oz]) => {
      const m = new THREE.MeshBasicMaterial({ color: 0x42e695 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), m);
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

  update(elapsed) {
    if (!this.root.visible) return;
    if (this.towerBeacon) {
      const pulse = Math.sin(elapsed * 4.2) > 0.2 ? 1.0 : 0.15;
      this.towerBeacon.light.intensity = 4 + pulse * 16;
      this.towerBeacon.mat.color.setRGB(pulse, 0.08 * pulse, 0.1 * pulse);
    }
    for (const grp of this.storyMarkers.values()) {
      if (grp.visible) {
        grp.children[0].rotation.y = elapsed * 2.2;
        grp.children[1].scale.setScalar(0.9 + Math.sin(elapsed * 4) * 0.15);
      }
    }
  }
}
