import * as THREE from 'three';
import {
  MAP_BOXES,
  MAP_HALF,
  WALL_HEIGHT,
  SIREN_POSITIONS,
  CEILING_LIGHTS
} from '../../server/mapData.js';

export class FacilityMap {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.colliders = []; // meshes for bullet raycasting
    this.sirens = [];
    this.flickerLights = [];

    this.build();
  }

  build() {
    const floorSize = MAP_HALF * 2 + 2;

    // 1. Wet reflective concrete floor
    const floorGeo = new THREE.PlaneGeometry(floorSize, floorSize);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.floor.map,
      roughnessMap: this.textures.floor.roughnessMap,
      bumpMap: this.textures.floor.bumpMap,
      bumpScale: 0.04,
      roughness: 0.52,
      metalness: 0.24
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.colliders.push(floor);

    // 2. Industrial acoustic ceiling
    const ceilGeo = new THREE.PlaneGeometry(floorSize, floorSize);
    const ceilMat = new THREE.MeshStandardMaterial({
      map: this.textures.ceiling,
      roughness: 0.9,
      metalness: 0.15,
      color: 0x808890
    });
    const ceil = new THREE.Mesh(ceilGeo, ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = WALL_HEIGHT;
    this.scene.add(ceil);

    // Shared materials
    const wallMatBase = new THREE.MeshStandardMaterial({
      map: this.textures.wall.map,
      bumpMap: this.textures.wall.bumpMap,
      bumpScale: 0.055,
      roughnessMap: this.textures.wall.roughnessMap,
      roughness: 0.78,
      metalness: 0.14
    });

    const metalMat = new THREE.MeshStandardMaterial({
      map: this.textures.metal.map,
      bumpMap: this.textures.metal.bumpMap,
      bumpScale: 0.035,
      roughnessMap: this.textures.metal.roughnessMap,
      roughness: 0.45,
      metalness: 0.78
    });

    const hazardMat = new THREE.MeshStandardMaterial({
      map: this.textures.hazard,
      roughness: 0.65,
      metalness: 0.2
    });

    const crateMat = new THREE.MeshStandardMaterial({
      map: this.textures.crate.map,
      bumpMap: this.textures.crate.bumpMap,
      bumpScale: 0.04,
      roughness: 0.62,
      metalness: 0.38
    });

    const consoleScreenMat = new THREE.MeshStandardMaterial({
      color: 0x102822,
      emissive: 0x15a377,
      emissiveIntensity: 0.65,
      roughness: 0.2
    });

    // 3. Build all walls, pillars, crates, barricades, consoles from MAP_BOXES
    for (const b of MAP_BOXES) {
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      let mat = wallMatBase;

      if (b.type === 'crate') {
        mat = crateMat;
      } else if (b.type === 'barricade' || b.type === 'console') {
        mat = metalMat;
      } else if (b.type === 'wall' || b.type === 'outer') {
        // Clone material only to scale UV cleanly to wall width
        const texScale = Math.max(1, Math.round(Math.max(b.w, b.d) / 5.5));
        if (texScale > 1) {
          mat = wallMatBase.clone();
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

      // Decorative rusted metal trim & hazard accents
      if (b.type === 'pillar') {
        const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.26, b.d + 0.08), hazardMat);
        band.position.set(b.x, 1.15, b.z);
        this.scene.add(band);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.22, 0.35, b.d + 0.22), metalMat);
        cap.position.set(b.x, b.h - 0.2, b.z);
        this.scene.add(cap);

        const base = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.32, b.d + 0.2), metalMat);
        base.position.set(b.x, 0.16, b.z);
        this.scene.add(base);
      }

      if (b.type === 'barricade') {
        const topStrip = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.18, b.d + 0.04), hazardMat);
        topStrip.position.set(b.x, b.h - 0.14, b.z);
        this.scene.add(topStrip);
      }

      if (b.type === 'console') {
        const screen = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.45, 0.08), consoleScreenMat);
        screen.position.set(b.x, b.h + 0.28, b.z + 0.18);
        screen.rotation.x = -0.35;
        this.scene.add(screen);
      }
    }

    // 4. Overhead industrial pipes & steel trusses
    const pipeGeo = new THREE.CylinderGeometry(0.14, 0.14, floorSize - 2, 10);
    [-12, -4, 4, 12].forEach((px) => {
      const pipe = new THREE.Mesh(pipeGeo, metalMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, WALL_HEIGHT - 0.42, px);
      this.scene.add(pipe);
    });
    [-14, 14].forEach((pz) => {
      const pipe = new THREE.Mesh(pipeGeo, metalMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(pz, WALL_HEIGHT - 0.75, 0);
      this.scene.add(pipe);
    });

    // Central red biohazard quarantine floor ring
    const ringGeo = new THREE.RingGeometry(4.4, 4.78, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xa62119,
      emissive: 0x3b0805,
      roughness: 0.4,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    this.scene.add(ring);

    // 5. Overhead bunker fluorescent tubes
    const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.8, roughness: 0.4 });
    CEILING_LIGHTS.forEach((l, i) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.42), fixtureMat);
      housing.position.set(l.x, WALL_HEIGHT - 0.06, l.z);
      this.scene.add(housing);

      const tubeMat = new THREE.MeshBasicMaterial({ color: l.color });
      const tube = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.18), tubeMat);
      tube.position.set(l.x, WALL_HEIGHT - 0.13, l.z);
      this.scene.add(tube);

      const light = new THREE.PointLight(l.color, l.intensity * 1.9, 28, 1.35);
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
          baseIntensity: l.intensity * 1.9,
          phase: i * 1.93
        });
      }
    });

    // 6. Rotating emergency red quarantine sirens (strong Bloom + dynamic atmosphere!)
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

      const redLight = new THREE.PointLight(0xff1e10, 32, 24, 1.45);
      redLight.position.y = -0.25;
      group.add(redLight);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 8.5, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff1e10,
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      beam.position.set(0, -1.8, 3.2);
      beam.rotation.x = Math.PI * 0.62;
      group.add(beam);

      this.scene.add(group);
      this.sirens.push({
        group,
        redLight,
        bulbMat,
        speed: 3.1 + (i % 2) * 0.45,
        phase: i * 1.5
      });
    });

    // 7. Ambient hemisphere bounce (subtle cold-steel vs damp-red)
    const hemi = new THREE.HemisphereLight(0x567085, 0x2b1212, 1.25);
    this.scene.add(hemi);
  }

  update(elapsed) {
    // Rotate sirens and pulse crimson light intensity
    for (const s of this.sirens) {
      s.group.rotation.y = elapsed * s.speed + s.phase;
      const pulse = 0.52 + 0.48 * Math.sin(elapsed * 4.4 + s.phase);
      s.redLight.intensity = 16 + pulse * 30;
      s.bulbMat.color.setRGB(1.0, 0.08 + pulse * 0.08, 0.04);
    }

    // Flicker damaged ceiling fluorescent tubes
    for (const fl of this.flickerLights) {
      const n = Math.sin(elapsed * 19 + fl.phase) * Math.sin(elapsed * 7.3 + fl.phase * 2.1);
      const on = n > -0.68;
      fl.light.intensity = on ? fl.baseIntensity * (0.86 + Math.sin(elapsed * 33) * 0.14) : fl.baseIntensity * 0.12;
      fl.tubeMat.color.setScalar(on ? 0.92 : 0.18);
    }
  }
}
