import * as THREE from 'three';

/**
 * Detailed procedural 3D Rescue Helicopter (UH-60 / Blackhawk style).
 * Supports smooth server-synchronized phases:
 *   idle -> approaching -> scanning -> landing -> landed (doors open!)
 */
export class RescueHelicopter {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.phase = 'idle';
    this.mainRotor = null;
    this.tailRotor = null;
    this.doorL = null;
    this.doorR = null;
    this.searchLight = null;
    this.searchTarget = null;
    this.beamCone = null;
    this.navLights = [];

    this.buildModel();
  }

  buildModel() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2c3430,
      roughness: 0.48,
      metalness: 0.58
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x16191b,
      roughness: 0.62,
      metalness: 0.65
    });
    const rescueMat = new THREE.MeshStandardMaterial({
      color: 0xd94826,
      roughness: 0.42,
      metalness: 0.25
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1a3040,
      roughness: 0.12,
      metalness: 0.85,
      transparent: true,
      opacity: 0.72
    });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fa });

    // Main cabin fuselage
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.95, 5.4), bodyMat);
    cabin.position.set(0, 1.65, 0);
    cabin.castShadow = true;
    this.group.add(cabin);

    // Rescue orange side stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.34, 4.9), rescueMat);
    stripe.position.set(0, 1.4, -0.05);
    this.group.add(stripe);

    // Tapered nose cone & armored cockpit windshield
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.25, 2.2), bodyMat);
    nose.position.set(0, 1.38, -3.55);
    nose.rotation.x = 0.22;
    nose.castShadow = true;
    this.group.add(nose);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.92, 1.55), glassMat);
    glass.position.set(0, 1.98, -2.9);
    glass.rotation.x = -0.35;
    this.group.add(glass);

    // Engine cowling / turbine hump on roof
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 3.2), darkMat);
    engine.position.set(0, 2.9, -0.2);
    engine.castShadow = true;
    this.group.add(engine);

    // Exhaust ports
    [-0.95, 0.95].forEach((ex) => {
      const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.7, 10), darkMat);
      exh.rotation.x = Math.PI / 2;
      exh.position.set(ex, 2.86, 0.65);
      this.group.add(exh);
    });

    // Tail boom & angled vertical stabilizer fin
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 6.4, 8), bodyMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 2.0, 5.4);
    boom.castShadow = true;
    this.group.add(boom);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.15, 1.35), rescueMat);
    fin.position.set(0, 2.9, 8.35);
    fin.rotation.x = -0.32;
    fin.castShadow = true;
    this.group.add(fin);

    // Horizontal tail stabilizer
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.8), bodyMat);
    hStab.position.set(0, 2.1, 7.6);
    this.group.add(hStab);

    // Landing skids + struts
    [-1.45, 1.45].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.6, 8), darkMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.16, -0.3);
      this.group.add(skid);

      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 8), darkMat);
      tip.rotation.x = Math.PI / 2 + 0.45;
      tip.position.set(sx, 0.34, -3.35);
      this.group.add(tip);

      [-1.3, 1.2].forEach((sz) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), darkMat);
        strut.position.set(sx * 0.82, 0.62, sz);
        strut.rotation.z = sx > 0 ? 0.36 : -0.36;
        this.group.add(strut);
      });
    });

    // Sliding side boarding doors (open when landed!)
    this.doorL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.85), darkMat);
    this.doorL.position.set(-1.38, 1.56, 0.1);
    this.group.add(this.doorL);

    this.doorR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.85), darkMat);
    this.doorR.position.set(1.38, 1.56, 0.1);
    this.group.add(this.doorR);

    // Interior warm green evacuation cabin glow visible when doors open
    const cabinGlow = new THREE.PointLight(0x42e695, 16, 10, 1.4);
    cabinGlow.position.set(0, 1.65, 0.1);
    this.group.add(cabinGlow);

    // Rescue cross decal badge on nose
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), whiteMat);
    badge.position.set(0, 1.45, -4.64);
    this.group.add(badge);

    // Main 4-blade rotor assembly
    this.mainRotor = new THREE.Group();
    this.mainRotor.position.set(0, 3.62, -0.2);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 10), darkMat);
    this.mainRotor.add(hub);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.06, 0.34), darkMat);
      blade.rotation.y = (i * Math.PI) / 2;
      blade.position.y = 0.16;
      this.mainRotor.add(blade);
    }
    this.group.add(this.mainRotor);

    // Spinning Tail Rotor
    this.tailRotor = new THREE.Group();
    this.tailRotor.position.set(0.34, 3.15, 8.6);
    for (let i = 0; i < 4; i++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.18), darkMat);
      tb.rotation.x = (i * Math.PI) / 2;
      this.tailRotor.add(tb);
    }
    this.group.add(this.tailRotor);

    // Navigation & Anti-collision Strobe Lights
    const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    navRed.position.set(-1.55, 1.4, -0.4);
    this.group.add(navRed);
    const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38ff8c }));
    navGreen.position.set(1.55, 1.4, -0.4);
    this.group.add(navGreen);
    const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3c }));
    tailStrobe.position.set(0, 4.02, 8.55);
    this.group.add(tailStrobe);
    this.navLights.push(navRed, navGreen, tailStrobe);

    // Powerful sweeping Searchlight (SpotLight) + soft volumetric light cone
    this.searchLight = new THREE.SpotLight(0xeef6ff, 95, 65, Math.PI * 0.22, 0.55, 1.1);
    this.searchLight.position.set(0, 0.8, -3.2);
    this.searchTarget = new THREE.Object3D();
    this.searchTarget.position.set(0, -18, -12);
    this.group.add(this.searchLight);
    this.group.add(this.searchTarget);
    this.searchLight.target = this.searchTarget;

    this.beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(5.5, 22, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.beamCone.position.set(0, -10, -4.5);
    this.beamCone.rotation.x = 0.22;
    this.group.add(this.beamCone);
  }

  syncState(state) {
    if (!state || state.phase === 'idle') {
      this.phase = 'idle';
      this.group.visible = false;
      return;
    }
    this.phase = state.phase;
    this.group.visible = true;
    this.group.position.x = THREE.MathUtils.lerp(this.group.position.x, state.x ?? 0, 0.25);
    this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, state.y ?? 0, 0.25);
    this.group.position.z = THREE.MathUtils.lerp(this.group.position.z, state.z ?? -56, 0.25);
    this.group.rotation.y = state.yaw ?? 0;
  }

  update(elapsed, dt = 0.016) {
    if (!this.group.visible) return;

    // Spin rotors fast in flight, slightly slower when idling on pad
    const rpm = this.phase === 'landed' ? 16 : 34;
    if (this.mainRotor) this.mainRotor.rotation.y += dt * rpm;
    if (this.tailRotor) this.tailRotor.rotation.x += dt * (rpm * 1.45);

    // Subtle pitch/roll tilt during approach & hover
    if (this.phase === 'approaching') {
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0.14, dt * 3);
      this.group.rotation.z = Math.sin(elapsed * 1.6) * 0.04;
    } else if (this.phase === 'scanning' || this.phase === 'landing') {
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0.04, dt * 3);
      this.group.rotation.z = Math.sin(elapsed * 2.2) * 0.03;
    } else {
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, dt * 4);
      this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, dt * 4);
    }

    // Sweeping searchlight scans the helipad while approaching/scanning/landing
    const showBeam = this.phase !== 'landed';
    this.beamCone.visible = showBeam;
    this.searchLight.intensity = showBeam ? 95 : 18;
    if (this.searchTarget) {
      const scanX = Math.sin(elapsed * 1.45) * 9;
      const scanZ = -8 + Math.cos(elapsed * 0.95) * 6;
      this.searchTarget.position.set(scanX, -Math.max(6, this.group.position.y), scanZ);
    }

    // Open side boarding doors smoothly when landed!
    const doorTargetZ = this.phase === 'landed' ? 1.85 : 0.1;
    if (this.doorL) this.doorL.position.z = THREE.MathUtils.lerp(this.doorL.position.z, doorTargetZ, dt * 4);
    if (this.doorR) this.doorR.position.z = THREE.MathUtils.lerp(this.doorR.position.z, doorTargetZ, dt * 4);

    // Blink tail anti-collision strobe
    if (this.navLights[2]) {
      this.navLights[2].visible = Math.sin(elapsed * 8.5) > 0.25;
    }
  }
}
