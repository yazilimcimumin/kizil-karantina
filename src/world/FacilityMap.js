import * as THREE from 'three';
import {
  MAP_BOXES,
  MAP_HALF,
  WALL_HEIGHT,
  SIREN_POSITIONS,
  CEILING_LIGHTS,
  WATER_PUDDLES,
  CEILING_FANS,
  STORY_NODES,
  LORE_PADS
} from '../../server/mapData.js';

export class FacilityMap {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.colliders = [];
    this.sirens = [];
    this.flickerLights = [];
    this.fans = [];
    this.rotors = [];
    this.ripples = [];
    this.drops = [];
    this.bubbles = [];
    this.storyMarkers = new Map();
    this.loreMarkers = new Map();
    this.evacBeacons = [];
    this.dustPoints = null;
    this.powerOn = false;

    this.build();
  }

  build() {
    const floorSize = MAP_HALF * 2 + 2;

    // Materials sharing the procedural PMREM environment reflections
    this.wallMatBase = new THREE.MeshStandardMaterial({
      map: this.textures.wall.map,
      bumpMap: this.textures.wall.bumpMap,
      bumpScale: 0.055,
      roughnessMap: this.textures.wall.roughnessMap,
      roughness: 0.78,
      metalness: 0.14
    });

    this.metalMat = new THREE.MeshStandardMaterial({
      map: this.textures.metal.map,
      bumpMap: this.textures.metal.bumpMap,
      bumpScale: 0.035,
      roughnessMap: this.textures.metal.roughnessMap,
      roughness: 0.42,
      metalness: 0.82
    });

    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0x8a959e,
      roughness: 0.22,
      metalness: 0.92
    });

    this.hazardMat = new THREE.MeshStandardMaterial({
      map: this.textures.hazard,
      roughness: 0.62,
      metalness: 0.22
    });

    this.crateMat = new THREE.MeshStandardMaterial({
      map: this.textures.crate.map,
      bumpMap: this.textures.crate.bumpMap,
      bumpScale: 0.04,
      roughness: 0.6,
      metalness: 0.36
    });

    this.grateMat = new THREE.MeshStandardMaterial({
      map: this.textures.grating,
      roughness: 0.38,
      metalness: 0.78
    });

    this.screenMat = new THREE.MeshStandardMaterial({
      map: this.textures.terminalScreen,
      emissive: 0x1a9978,
      emissiveMap: this.textures.terminalScreen,
      emissiveIntensity: 0.72,
      roughness: 0.2
    });

    // 1. Wet reflective concrete floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.MeshStandardMaterial({
        map: this.textures.floor.map,
        roughnessMap: this.textures.floor.roughnessMap,
        bumpMap: this.textures.floor.bumpMap,
        bumpScale: 0.045,
        roughness: 0.44,
        metalness: 0.34,
        envMapIntensity: 1.4
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.colliders.push(floor);

    // 2. Industrial acoustic ceiling
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.MeshStandardMaterial({
        map: this.textures.ceiling,
        roughness: 0.88,
        metalness: 0.16,
        color: 0x8a929a
      })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = WALL_HEIGHT;
    this.scene.add(ceil);

    // 3. Build architectural walls, rooms, and custom multi-part equipment
    for (const b of MAP_BOXES) {
      if (b.type === 'generator') {
        this.buildGenerator(b);
        continue;
      }
      if (b.type === 'biocapsule') {
        this.buildBioCapsule(b);
        continue;
      }
      if (b.type === 'labtable') {
        this.buildLabTable(b);
        continue;
      }
      if (b.type === 'rack') {
        this.buildStorageRack(b);
        continue;
      }
      if (b.type === 'breaker') {
        this.buildBreakerCabinet(b);
        continue;
      }
      if (b.type === 'evacdoor') {
        this.buildEvacDoor(b);
        continue;
      }

      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      let mat = this.wallMatBase;
      if (b.type === 'crate') mat = this.crateMat;
      else if (b.type === 'barricade' || b.type === 'console') mat = this.metalMat;
      else if (b.type === 'wall' || b.type === 'outer') {
        const texScale = Math.max(1, Math.round(Math.max(b.w, b.d) / 5.5));
        if (texScale > 1) {
          mat = this.wallMatBase.clone();
          mat.map = this.textures.wall.map.clone();
          mat.map.needsUpdate = true;
          mat.map.repeat.set(texScale, 1);
          mat.bumpMap = this.textures.wall.bumpMap.clone();
          mat.bumpMap.needsUpdate = true;
          mat.bumpMap.repeat.set(texScale, 1);
        }
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.colliders.push(mesh);

      if (b.type === 'pillar') {
        const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.26, b.d + 0.08), this.hazardMat);
        band.position.set(b.x, 1.15, b.z);
        this.scene.add(band);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.26, 0.38, b.d + 0.26), this.metalMat);
        cap.position.set(b.x, b.h - 0.19, b.z);
        this.scene.add(cap);

        const base = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.22, 0.32, b.d + 0.22), this.metalMat);
        base.position.set(b.x, 0.16, b.z);
        this.scene.add(base);

        // Vertical corner light strips on pillars for dramatic depth
        const stripMat = new THREE.MeshBasicMaterial({ color: 0xe03526 });
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), stripMat);
        strip.position.set(b.x - Math.sign(b.x) * (b.w * 0.5 + 0.03), 2.8, b.z - Math.sign(b.z) * (b.d * 0.5 + 0.03));
        this.scene.add(strip);
      }

      if (b.type === 'barricade') {
        const topStrip = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.16, b.d + 0.04), this.hazardMat);
        topStrip.position.set(b.x, b.h - 0.12, b.z);
        this.scene.add(topStrip);
      }

      if (b.type === 'console') {
        // Dual angled surgical/tactical monitors
        const mOffsets = b.w > b.d ? [[-0.65, 0], [0.65, 0]] : [[0, -0.7], [0, 0.7]];
        mOffsets.forEach(([ox, oz]) => {
          const bezel = new THREE.Mesh(new THREE.BoxGeometry(b.w > b.d ? 1.05 : 0.12, 0.62, b.w > b.d ? 0.12 : 1.05), this.metalMat);
          bezel.position.set(b.x + ox, b.h + 0.34, b.z + oz);
          const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.5), this.screenMat);
          if (b.w > b.d) {
            bezel.rotation.x = -0.28;
            screen.position.set(0, 0, 0.065);
          } else {
            bezel.rotation.z = 0.28;
            screen.rotation.y = -Math.PI / 2;
            screen.position.set(-0.065, 0, 0);
          }
          bezel.add(screen);
          this.scene.add(bezel);
        });
      }
    }

    // 4. Central Decontamination Atrium platform & overhead gantry ring
    this.buildCenterAtrium();

    // 5. Sector Doorway Archways & Signage
    this.buildSectorSign(0, 4.3, -15.5, 0, 'TAHLİYE', 'KUZEY SEKTÖR // ACİL ÇIKIŞ', '#42e695');
    this.buildSectorSign(0, 4.3, 15.5, Math.PI, 'DEPO & SİLAH', 'GÜNEY // MÜHİMMAT VE EKİPMAN', '#f0b429');
    this.buildSectorSign(-15.5, 4.3, 0, Math.PI / 2, 'JENERATÖR', 'BATI // ANA GÜÇ ÜNİTESİ', '#ff9d2e');
    this.buildSectorSign(15.5, 4.3, 0, -Math.PI / 2, 'LAB-A', 'DOĞU // BİYOLOJİK ARAŞTIRMA', '#38f2c0');

    // 6. Scatter hazmat oil drums & small decorative debris
    this.buildOilDrums();

    // 7. Overhead industrial steel trusses, conduits & pipes
    this.buildOverheadStructure(floorSize);

    // 8. Mirror-like wet water puddles + animated falling drops & ripple rings
    this.buildWaterPuddles();

    // 9. Spinning ceiling fans
    this.buildCeilingFans();

    // 10. Overhead lights & rotating red sirens
    this.buildLightsAndSirens();

    // 11. Floating atmospheric dust motes
    this.buildDustParticles();

    // 12. Interactive Story Nodes & Lore Datapads
    this.buildStoryMarkers();
  }

  buildCenterAtrium() {
    // Low raised steel grating deck (walkable visual only)
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.04, 32), this.grateMat);
    deck.position.set(0, 0.02, 0);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Glowing red biohazard floor ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.9, 5.22, 48),
      new THREE.MeshStandardMaterial({
        color: 0xcc2218,
        emissive: 0x6b0b07,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        side: THREE.DoubleSide
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    this.scene.add(ring);

    // Overhead steel decontamination gantry ring
    const gantry = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 10, 36), this.metalMat);
    gantry.rotation.x = Math.PI / 2;
    gantry.position.y = WALL_HEIGHT - 0.8;
    this.scene.add(gantry);
  }

  buildGenerator(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Heavy concrete pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.35, b.d), this.metalMat);
    pad.position.y = 0.175;
    pad.receiveShadow = true;
    pad.castShadow = true;
    g.add(pad);
    this.colliders.push(pad);

    // Main cylindrical turbine housing
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, b.d - 1.2, 16), this.metalMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.45;
    body.castShadow = true;
    g.add(body);
    this.colliders.push(body);

    // Warning stripe collar
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.38, 16), this.hazardMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, 1.45, 0);
    g.add(stripe);

    // Spinning copper cooling rotor visible at the front
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.45, b.d * 0.5 - 0.45);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.25 })
    );
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.08), this.steelMat);
      blade.rotation.z = (i * Math.PI) / 3;
      blade.position.set(Math.sin(-(i * Math.PI) / 3) * 0.45, Math.cos((i * Math.PI) / 3) * 0.45, 0.05);
      rotor.add(blade);
    }
    g.add(rotor);
    this.rotors.push(rotor);

    // Exhaust chimney pipes rising into ceiling
    [-0.75, 0.75].forEach((ox) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, WALL_HEIGHT - 2.2, 10), this.metalMat);
      pipe.position.set(ox, 3.6, -1.2);
      g.add(pipe);
    });

    // Invisible collision proxy
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(b.x, b.h * 0.5, b.z);
    this.scene.add(proxy);
    this.colliders.push(proxy);

    this.scene.add(g);
  }

  buildBreakerCabinet(b) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), this.metalMat);
    cab.position.set(b.x, b.h * 0.5, b.z);
    cab.castShadow = true;
    this.scene.add(cab);
    this.colliders.push(cab);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.05, 0.22, b.d + 0.05), this.hazardMat);
    stripe.position.set(b.x, 1.9, b.z);
    this.scene.add(stripe);

    // Indicator LED panel
    [-1.1, 0, 1.1].forEach((oz, i) => {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.16, 0.22),
        new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffaa22 : 0xff2211 })
      );
      led.position.set(b.x + b.w * 0.5 + 0.04, 1.45, b.z + oz);
      this.scene.add(led);
    });
  }

  buildBioCapsule(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.96, 0.55, 18), this.metalMat);
    base.position.y = 0.275;
    base.castShadow = true;
    g.add(base);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.88, 0.5, 18), this.metalMat);
    cap.position.y = b.h - 0.25;
    g.add(cap);

    // Glowing translucent bio-containment glass tube
    const isRed = b.z < 0;
    const liquidColor = isRed ? 0xff2a1e : 0x22e8b0;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.74, b.h - 1.0, 20, 1, false),
      new THREE.MeshPhysicalMaterial({
        color: liquidColor,
        emissive: liquidColor,
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.36
      })
    );
    glass.position.y = b.h * 0.5;
    g.add(glass);

    // Suspended organic specimen silhouette inside the tank
    const specimen = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.95, 6, 10),
      new THREE.MeshStandardMaterial({
        color: isRed ? 0x3b1212 : 0x163830,
        roughness: 0.45
      })
    );
    specimen.position.y = 1.75;
    specimen.rotation.z = 0.14;
    g.add(specimen);

    // Floating bubbles inside tank
    for (let i = 0; i < 6; i++) {
      const bub = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: liquidColor })
      );
      bub.position.set((Math.random() - 0.5) * 0.7, 0.7 + Math.random() * 2.1, (Math.random() - 0.5) * 0.7);
      g.add(bub);
      this.bubbles.push({ mesh: bub, speed: 0.5 + Math.random() * 0.6 });
    }

    const pt = new THREE.PointLight(liquidColor, 18, 12, 1.5);
    pt.position.y = 1.9;
    g.add(pt);

    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(b.x, b.h * 0.5, b.z);
    this.scene.add(proxy);
    this.colliders.push(proxy);

    this.scene.add(g);
  }

  buildLabTable(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Stainless steel tabletop
    const top = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.09, b.d), this.steelMat);
    top.position.y = b.h;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    // 4 steel legs
    [
      [-b.w * 0.42, -b.d * 0.38],
      [b.w * 0.42, -b.d * 0.38],
      [-b.w * 0.42, b.d * 0.38],
      [b.w * 0.42, b.d * 0.38]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, b.h, 8), this.steelMat);
      leg.position.set(lx, b.h * 0.5, lz);
      g.add(leg);
    });

    // Small glowing sample vials & surgical tray
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.45), this.metalMat);
    tray.position.set(-0.6, b.h + 0.06, 0);
    g.add(tray);

    for (let i = 0; i < 4; i++) {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38f2c0 : 0xff3b2a })
      );
      vial.position.set(0.4 + i * 0.16, b.h + 0.15, (i % 2 - 0.5) * 0.15);
      g.add(vial);
    }

    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(b.x, b.h * 0.5, b.z);
    this.scene.add(proxy);
    this.colliders.push(proxy);

    this.scene.add(g);
  }

  buildStorageRack(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // 4 upright beams
    [-b.w * 0.46, b.w * 0.46].forEach((rx) => {
      [-b.d * 0.42, b.d * 0.42].forEach((rz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, b.h, 0.12), this.metalMat);
        post.position.set(rx, b.h * 0.5, rz);
        post.castShadow = true;
        g.add(post);
      });
    });

    // 3 shelves loaded with crates
    [0.55, 1.55, 2.5].forEach((sy, idx) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.08, b.d), this.metalMat);
      shelf.position.y = sy;
      g.add(shelf);
      if (idx < 2) {
        [-1.2, 0.4, 1.5].forEach((cx, ci) => {
          if ((idx + ci) % 2 === 0) {
            const c = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), this.crateMat);
            c.position.set(cx, sy + 0.4, 0);
            c.castShadow = true;
            g.add(c);
          }
        });
      }
    });

    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(b.x, b.h * 0.5, b.z);
    this.scene.add(proxy);
    this.colliders.push(proxy);

    this.scene.add(g);
  }

  buildEvacDoor(b) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), this.metalMat);
    door.position.set(b.x, b.h * 0.5, b.z);
    door.castShadow = true;
    this.scene.add(door);
    this.colliders.push(door);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.35, b.d + 0.4), this.hazardMat);
    frame.position.set(b.x, b.h + 0.15, b.z);
    this.scene.add(frame);

    // Dual vertical evacuation status lights (red until Stage 4 -> turns bright green!)
    [-b.w * 0.5 - 0.35, b.w * 0.5 + 0.35].forEach((ox) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), mat);
      strip.position.set(b.x + ox, 2.0, b.z + 0.55);
      this.scene.add(strip);
      this.evacBeacons.push(mat);
    });
  }

  buildSectorSign(x, y, z, rotY, title, sub, color) {
    const tex = this.textures.createSignTexture(title, sub, color);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.05, 0.14),
      [
        this.metalMat, this.metalMat, this.metalMat, this.metalMat,
        new THREE.MeshBasicMaterial({ map: tex }),
        new THREE.MeshBasicMaterial({ map: tex })
      ]
    );
    panel.position.set(x, y, z);
    panel.rotation.y = rotY;
    this.scene.add(panel);
  }

  buildOilDrums() {
    const drumCoords = [
      [-13.2, -13.2, 0xa8241a], [-12.4, -13.6, 0x2f3b31],
      [13.4, 13.0, 0xc2921d], [12.5, 13.5, 0xa8241a],
      [-28.2, 9.8, 0xa8241a], [-27.4, 10.6, 0xc2921d],
      [18.8, -11.5, 0x2d4842], [-2.8, 25.5, 0xa8241a], [2.8, 25.5, 0x2f3b31]
    ];
    const geo = new THREE.CylinderGeometry(0.36, 0.36, 1.02, 12);
    drumCoords.forEach(([x, z, col]) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.48, metalness: 0.65 })
      );
      m.position.set(x, 0.51, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    });
  }

  buildOverheadStructure(floorSize) {
    const pipeGeo = new THREE.CylinderGeometry(0.14, 0.14, floorSize - 2, 10);
    [-12, -4, 4, 12].forEach((px) => {
      const pipe = new THREE.Mesh(pipeGeo, this.metalMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, WALL_HEIGHT - 0.4, px);
      this.scene.add(pipe);
    });
    [-15, 15].forEach((pz) => {
      const pipe = new THREE.Mesh(pipeGeo, this.metalMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(pz, WALL_HEIGHT - 0.72, 0);
      this.scene.add(pipe);
    });

    // Overhead structural steel I-beam ribs
    const beamGeo = new THREE.BoxGeometry(floorSize - 2, 0.28, 0.38);
    [-22, -10, 10, 22].forEach((bz) => {
      const beam = new THREE.Mesh(beamGeo, this.metalMat);
      beam.position.set(0, WALL_HEIGHT - 0.14, bz);
      this.scene.add(beam);
    });
  }

  buildWaterPuddles() {
    const puddleMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1016,
      roughness: 0.04,
      metalness: 0.85,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 2.2
    });
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0x8cc2e8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide
    });
    const dropGeo = new THREE.SphereGeometry(0.032, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xaaddff });

    WATER_PUDDLES.forEach((p, idx) => {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(p.r, 24), puddleMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(p.x, 0.012, p.z);
      this.scene.add(disc);

      // Expanding drip ripple ring
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.16, 20), rippleMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.016, p.z);
      this.scene.add(ring);
      this.ripples.push({ mesh: ring, t: (idx * 0.43) % 1.0 });

      // Falling water drop
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.position.set(p.x, WALL_HEIGHT - 0.3, p.z);
      this.scene.add(drop);
      this.drops.push({ mesh: drop, x: p.x, z: p.z, t: (idx * 0.43) % 1.0 });
    });
  }

  buildCeilingFans() {
    CEILING_FANS.forEach((cf) => {
      const group = new THREE.Group();
      group.position.set(cf.x, WALL_HEIGHT - 0.35, cf.z);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10), this.metalMat);
      group.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.24), this.metalMat);
        blade.rotation.y = (i * Math.PI) / 2;
        blade.position.y = -0.08;
        group.add(blade);
      }
      this.scene.add(group);
      this.fans.push(group);
    });
  }

  buildLightsAndSirens() {
    const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x20252a, metalness: 0.85, roughness: 0.38 });
    CEILING_LIGHTS.forEach((l, i) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.44), fixtureMat);
      housing.position.set(l.x, WALL_HEIGHT - 0.06, l.z);
      this.scene.add(housing);

      const tubeMat = new THREE.MeshBasicMaterial({ color: l.color });
      const tube = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.18), tubeMat);
      tube.position.set(l.x, WALL_HEIGHT - 0.13, l.z);
      this.scene.add(tube);

      const light = new THREE.PointLight(l.color, l.intensity, l.dist || 26, 1.35);
      light.position.set(l.x, WALL_HEIGHT - 0.35, l.z);
      if (i === 0) {
        light.castShadow = true;
        light.shadow.mapSize.set(1024, 1024);
        light.shadow.bias = -0.0005;
      }
      this.scene.add(light);

      if (l.flicker) {
        this.flickerLights.push({
          light,
          tubeMat,
          baseIntensity: l.intensity,
          phase: i * 1.93
        });
      }
    });

    const beaconGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.34, 12);
    SIREN_POSITIONS.forEach((sp, i) => {
      const group = new THREE.Group();
      group.position.set(sp.x, sp.y, sp.z);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 12), fixtureMat);
      base.position.y = 0.22;
      group.add(base);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
      const bulb = new THREE.Mesh(beaconGeo, bulbMat);
      group.add(bulb);

      const redLight = new THREE.PointLight(0xff1e10, 14, 20, 1.5);
      redLight.position.y = -0.25;
      group.add(redLight);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.8, 9.0, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff1e10,
          transparent: true,
          opacity: 0.085,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      beam.position.set(0, -1.8, 3.2);
      beam.rotation.x = Math.PI * 0.62;
      group.add(beam);

      this.scene.add(group);
      this.sirens.push({ group, redLight, bulbMat, speed: 3.1 + (i % 2) * 0.45, phase: i * 1.5 });
    });

    const hemi = new THREE.HemisphereLight(0x607c94, 0x2b1212, 1.35);
    this.scene.add(hemi);
  }

  buildDustParticles() {
    const count = 340;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = 0.3 + Math.random() * 4.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfd4e8,
      size: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  buildStoryMarkers() {
    STORY_NODES.forEach((node) => {
      const group = new THREE.Group();
      group.position.set(node.x, node.y, node.z);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: node.color })
      );
      group.add(core);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 24),
        new THREE.MeshBasicMaterial({ color: node.color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -node.y + 0.06;
      group.add(ring);

      const glow = new THREE.PointLight(node.color, 10, 9, 1.4);
      group.add(glow);

      group.visible = false;
      this.scene.add(group);
      this.storyMarkers.set(node.id, group);
    });

    // Lore datapads (subtle glowing cyan tablets)
    LORE_PADS.forEach((pad) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.04, 0.38),
        new THREE.MeshBasicMaterial({ color: 0x38d8f5 })
      );
      m.position.set(pad.x, 1.12, pad.z);
      m.rotation.y = 0.4;
      this.scene.add(m);
      this.loreMarkers.set(pad.id, m);
    });
  }

  setActiveStoryNode(activeNodeId, stage = 0) {
    for (const [id, grp] of this.storyMarkers) {
      grp.visible = id === activeNodeId;
    }
    const evacReady = stage >= 4;
    this.evacBeacons.forEach((mat) => {
      mat.color.setHex(evacReady ? 0x38ff8c : 0xff2211);
    });
  }

  update(elapsed, dt = 0.016) {
    for (const s of this.sirens) {
      s.group.rotation.y = elapsed * s.speed + s.phase;
      const pulse = 0.52 + 0.48 * Math.sin(elapsed * 4.4 + s.phase);
      s.redLight.intensity = 7 + pulse * 14;
      s.bulbMat.color.setRGB(0.95, 0.06 + pulse * 0.07, 0.03);
    }

    for (const fl of this.flickerLights) {
      const n = Math.sin(elapsed * 19 + fl.phase) * Math.sin(elapsed * 7.3 + fl.phase * 2.1);
      const on = n > -0.68;
      fl.light.intensity = on ? fl.baseIntensity * (0.86 + Math.sin(elapsed * 33) * 0.14) : fl.baseIntensity * 0.16;
      fl.tubeMat.color.setScalar(on ? 0.94 : 0.22);
    }

    // Spin fans & generator copper rotors
    this.fans.forEach((f, i) => {
      f.rotation.y += dt * (1.2 + i * 0.15);
    });
    this.rotors.forEach((r) => {
      r.rotation.z += dt * (this.powerOn ? 9.5 : 1.4);
    });

    // Bubble animation inside LAB-A bio-capsules
    this.bubbles.forEach((b) => {
      b.mesh.position.y += b.speed * dt;
      if (b.mesh.position.y > 2.9) b.mesh.position.y = 0.7;
    });

    // Animated water drips + floor puddle ripples
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      const r = this.ripples[i];
      d.t = (d.t + dt * 0.55) % 1.0;
      const fallY = WALL_HEIGHT - 0.3 - d.t * d.t * (WALL_HEIGHT - 0.3);
      d.mesh.position.y = Math.max(0.02, fallY);

      r.t = (r.t + dt * 0.55) % 1.0;
      const s = 0.35 + r.t * 4.2;
      r.mesh.scale.setScalar(s);
      r.mesh.material.opacity = Math.max(0, (1 - r.t) * 0.42);
    }

    // Floating dust drift
    if (this.dustPoints) {
      this.dustPoints.rotation.y = elapsed * 0.015;
    }

    // Spin visible story objective marker
    for (const grp of this.storyMarkers.values()) {
      if (grp.visible) {
        grp.children[0].rotation.y = elapsed * 2.2;
        grp.children[0].rotation.x = Math.sin(elapsed * 1.8) * 0.35;
        grp.children[1].scale.setScalar(0.92 + Math.sin(elapsed * 4) * 0.14);
      }
    }
  }
}
