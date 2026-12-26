import * as THREE from 'three';

function createHoloReticleTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255, 42, 32, 0.95)';
  ctx.lineWidth = 3;
  // EOTech-style outer ring with 4 hash marks + crisp center dot
  ctx.beginPath();
  ctx.arc(64, 64, 24, 0, Math.PI * 2);
  ctx.stroke();
  // Ticks
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(64, 26); ctx.lineTo(64, 38);
  ctx.moveTo(64, 90); ctx.lineTo(64, 102);
  ctx.moveTo(26, 64); ctx.lineTo(38, 64);
  ctx.moveTo(90, 64); ctx.lineTo(102, 64);
  ctx.stroke();
  // Center dot
  ctx.fillStyle = '#ff2a20';
  ctx.beginPath();
  ctx.arc(64, 64, 3.2, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WeaponViewmodel {
  constructor(camera, textures) {
    this.camera = camera;
    this.textures = textures;
    this.root = new THREE.Group();
    this.gunPivot = new THREE.Group();
    this.root.add(this.gunPivot);
    this.camera.add(this.root);

    this.activeId = 'rifle';
    this.models = {};
    this.muzzlePoints = {};
    this.animParts = {};
    this.poses = {
      rifle: {
        hip: new THREE.Vector3(0.24, -0.22, -0.44),
        // Aligned so holo reticle center (y = 0.118) rests dead-center at screen (0,0)
        ads: new THREE.Vector3(0.0, -0.118, -0.28),
        sprint: new THREE.Vector3(0.16, -0.28, -0.36)
      },
      shotgun: {
        hip: new THREE.Vector3(0.25, -0.24, -0.42),
        ads: new THREE.Vector3(0.0, -0.095, -0.31),
        sprint: new THREE.Vector3(0.17, -0.29, -0.36)
      },
      pistol: {
        hip: new THREE.Vector3(0.2, -0.19, -0.38),
        ads: new THREE.Vector3(0.0, -0.072, -0.31),
        sprint: new THREE.Vector3(0.12, -0.26, -0.32)
      }
    };

    // Motion & recoil state
    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.recoilRoll = 0;
    this.muzzleTimer = 0;
    this.pumpTimer = 0;
    this.slideTimer = 0;
    this.switchAnim = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.bobTime = 0;
    this.reloadProgress = -1;

    // Shared materials with procedural brushed gun metal
    this.gunMetal = new THREE.MeshStandardMaterial({
      map: textures.gunMetal?.map || null,
      roughnessMap: textures.gunMetal?.roughnessMap || null,
      color: 0x262b30,
      metalness: 0.88,
      roughness: 0.36
    });
    this.accentMetal = new THREE.MeshStandardMaterial({
      color: 0x4b5259,
      metalness: 0.92,
      roughness: 0.24
    });
    this.polymer = new THREE.MeshStandardMaterial({
      color: 0x1c1f22,
      metalness: 0.16,
      roughness: 0.78
    });
    this.sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x2b332e,
      roughness: 0.88,
      metalness: 0.05
    });
    this.gloveMat = new THREE.MeshStandardMaterial({
      color: 0x1a1d1f,
      roughness: 0.72,
      metalness: 0.12
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xc99c42,
      metalness: 0.92,
      roughness: 0.24
    });
    this.redTapeMat = new THREE.MeshStandardMaterial({
      color: 0xb82e24,
      roughness: 0.58
    });
    this.reticleTex = createHoloReticleTexture();

    // Diegetic ammo counter screen (on rifle rear)
    this.ammoCanvas = document.createElement('canvas');
    this.ammoCanvas.width = 128;
    this.ammoCanvas.height = 48;
    this.ammoCtx = this.ammoCanvas.getContext('2d');
    this.ammoTex = new THREE.CanvasTexture(this.ammoCanvas);
    this.lastDisplayedAmmo = -1;

    // Build all 3 high-detail weapons
    this.models.rifle = this.buildRifle();
    this.models.shotgun = this.buildShotgun();
    this.models.pistol = this.buildPistol();
    Object.values(this.models).forEach((m) => this.gunPivot.add(m));

    // Shared muzzle flash sprite + dynamic blast light
    this.muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.muzzleFlash,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.muzzleSprite.scale.setScalar(0.32);
    this.muzzleSprite.visible = false;
    this.gunPivot.add(this.muzzleSprite);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 20, 1.5);
    this.muzzleLight.position.set(0.18, -0.06, -1.15);
    this.camera.add(this.muzzleLight);

    // Tactical SpotLight mounted ahead of muzzle so it never blooms the rifle body
    this.flashlight = new THREE.SpotLight(0xf4f9ff, 92, 52, Math.PI * 0.24, 0.56, 1.12);
    this.flashlight.position.set(0.18, -0.1, -1.08);
    this.flashlight.target.position.set(0, -0.06, -20);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    // Subtle red laser sight dot beam
    const laserMat = new THREE.LineBasicMaterial({
      color: 0xff2218,
      transparent: true,
      opacity: 0.28
    });
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.05, 0.01, -0.45),
      new THREE.Vector3(0, 0, -14)
    ]);
    this.laserLine = new THREE.Line(laserGeo, laserMat);
    this.gunPivot.add(this.laserLine);

    this.setWeapon('rifle', false);
    this.updateAmmoDisplay(30, 30);
  }

  addHands(group, leftPos, rightPos) {
    // Stylized tactical gloved hands + forearm sleeves
    const addArm = (p, rotZ) => {
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.088), this.gloveMat);
      glove.position.set(p[0], p[1], p[2]);
      glove.rotation.z = rotZ;
      group.add(glove);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.34, 8), this.sleeveMat);
      arm.rotation.x = Math.PI * 0.44;
      arm.rotation.z = rotZ * 0.6;
      arm.position.set(p[0] + (p[0] < 0 ? -0.06 : 0.04), p[1] - 0.08, p[2] + 0.16);
      group.add(arm);
    };
    addArm(leftPos, 0.25);
    addArm(rightPos, -0.15);
  }

  buildRifle() {
    const g = new THREE.Group();

    // Lower & Upper beveled receivers
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.28), this.gunMetal);
    lower.position.set(0, -0.012, -0.01);
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.052, 0.34), this.gunMetal);
    upper.position.set(0, 0.032, -0.04);
    g.add(upper);

    // Ejection port + brass bolt carrier peeking through
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.095), this.brassMat);
    port.position.set(0.034, 0.032, -0.03);
    g.add(port);

    // Charging handle at rear
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.042), this.accentMetal);
    ch.position.set(0, 0.052, 0.125);
    g.add(ch);

    // Full-length Picatinny rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.56), this.accentMetal);
    rail.position.set(0, 0.064, -0.15);
    g.add(rail);

    // Perforated M-LOK handguard
    const hg = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.062, 0.30), this.polymer);
    hg.position.set(0, 0.024, -0.34);
    g.add(hg);

    // Handguard cooling slots
    for (let i = 0; i < 4; i++) {
      [-0.031, 0.031].forEach((sx) => {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.036), this.accentMetal);
        slot.position.set(sx, 0.028, -0.25 - i * 0.058);
        g.add(slot);
      });
    }

    // Fluted barrel + gas block + muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 12), this.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.52);
    g.add(barrel);

    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.082, 10), this.accentMetal);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.028, -0.68);
    g.add(brake);

    // Angled tactical foregrip
    const fg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.036), this.polymer);
    fg.position.set(0, -0.055, -0.33);
    fg.rotation.x = 0.22;
    g.add(fg);

    // Pistol grip + buffer tube + crane stock
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.05), this.polymer);
    grip.position.set(0, -0.085, 0.085);
    grip.rotation.x = 0.28;
    g.add(grip);

    const buffer = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10), this.accentMetal);
    buffer.rotation.x = Math.PI / 2;
    buffer.position.set(0, 0.028, 0.22);
    g.add(buffer);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.1, 0.18), this.polymer);
    stock.position.set(0, 0.008, 0.28);
    g.add(stock);

    // Magazine group (animates down/up during reload!)
    const magGroup = new THREE.Group();
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.062), this.gunMetal);
    mag.position.set(0, -0.1, -0.1);
    mag.rotation.x = -0.2;
    magGroup.add(mag);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.066), this.redTapeMat);
    tape.position.set(0, -0.145, -0.11);
    tape.rotation.x = -0.2;
    magGroup.add(tape);
    g.add(magGroup);

    // EOTech-style Holographic Sight centered accurately at y = 0.118
    const sight = new THREE.Group();
    sight.position.set(0, 0.084, -0.04);
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.016, 0.095), this.gunMetal);
    sight.add(sBase);
    const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.056, 0.056), this.accentMetal);
    hoodL.position.set(-0.025, 0.034, 0);
    sight.add(hoodL);
    const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.056, 0.056), this.accentMetal);
    hoodR.position.set(0.025, 0.034, 0);
    sight.add(hoodR);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.056), this.accentMetal);
    hoodTop.position.set(0, 0.064, 0);
    sight.add(hoodTop);
    // Subtle dark tinted glass lens
    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.042, 0.052),
      new THREE.MeshBasicMaterial({ color: 0x16383a, transparent: true, opacity: 0.16, depthWrite: false })
    );
    lens.position.set(0, 0.034, 0.006);
    sight.add(lens);
    // Crisp EOTech holographic ring+dot reticle dead-center at y = 0.084 + 0.034 = 0.118
    const reticle = new THREE.Mesh(
      new THREE.PlaneGeometry(0.032, 0.032),
      new THREE.MeshBasicMaterial({
        map: this.reticleTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    reticle.position.set(0, 0.034, 0.008);
    sight.add(reticle);
    g.add(sight);

    // Side tactical flashlight + PEQ laser box
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.115, 10), this.gunMetal);
    fl.rotation.x = Math.PI / 2;
    fl.position.set(0.048, 0.024, -0.37);
    g.add(fl);
    const peq = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.075), this.polymer);
    peq.position.set(-0.045, 0.036, -0.34);
    g.add(peq);

    // Diegetic ammo screen on back of upper receiver
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.044, 0.018),
      new THREE.MeshBasicMaterial({ map: this.ammoTex })
    );
    screen.position.set(0, 0.034, 0.132);
    g.add(screen);

    this.addHands(g, [-0.032, -0.042, -0.31], [0.022, -0.085, 0.09]);

    this.muzzlePoints.rifle = new THREE.Vector3(0, 0.028, -0.82);
    this.animParts.rifle = { magGroup, sight };
    return g;
  }

  buildShotgun() {
    const g = new THREE.Group();

    // Heavy matte receiver
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.078, 0.30), this.gunMetal);
    rec.position.set(0, 0.01, -0.04);
    g.add(rec);

    // Vent-rib heavy 12ga barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.56, 12), this.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.038, -0.45);
    g.add(barrel);

    // Extended tube magazine underneath barrel
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 10), this.accentMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.0, -0.43);
    g.add(tube);

    // Pump forend (slides back on each shot!)
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.22), this.polymer);
    pump.position.set(0, -0.008, -0.36);
    g.add(pump);

    // Side shell saddle with 5 red 12-gauge shells
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.16), this.polymer);
    saddle.position.set(-0.04, 0.01, -0.04);
    g.add(saddle);
    for (let i = 0; i < 5; i++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.054, 8), this.redTapeMat);
      sh.position.set(-0.046, 0.012, -0.098 + i * 0.029);
      g.add(sh);
    }

    // Stock & grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.056), this.polymer);
    grip.position.set(0, -0.08, 0.1);
    grip.rotation.x = 0.3;
    g.add(grip);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.24), this.polymer);
    stock.position.set(0, -0.015, 0.25);
    g.add(stock);

    // Ghost-ring rear sight & fiber-optic front bead (centered at y = 0.095)
    const rearRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0035, 8, 16),
      this.accentMetal
    );
    rearRing.position.set(0, 0.095, 0.02);
    g.add(rearRing);

    const frontBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.0055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b22 })
    );
    frontBead.position.set(0, 0.095, -0.71);
    g.add(frontBead);

    this.addHands(g, [-0.032, -0.038, -0.35], [0.022, -0.075, 0.11]);

    this.muzzlePoints.shotgun = new THREE.Vector3(0, 0.038, -0.84);
    this.animParts.shotgun = { pump };
    return g;
  }

  buildPistol() {
    const g = new THREE.Group();

    // Polymer frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.20), this.polymer);
    frame.position.set(0, 0.006, -0.06);
    g.add(frame);

    // Beveled metal blowback slide (animates backward on fire!)
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.21), this.gunMetal);
    slide.position.set(0, 0.04, -0.06);
    g.add(slide);

    // Flush rear U-notch night sight housing (local to slide top: y = 0.019)
    const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.016), this.accentMetal);
    rearBase.position.set(0, 0.022, 0.088);
    slide.add(rearBase);
    const rearPostL = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.012, 0.014), this.accentMetal);
    rearPostL.position.set(-0.011, 0.030, 0.088);
    slide.add(rearPostL);
    const rearPostR = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.012, 0.014), this.accentMetal);
    rearPostR.position.set(0.011, 0.030, 0.088);
    slide.add(rearPostR);
    const rearDotL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x38ff8c }));
    rearDotL.position.set(-0.011, 0.031, 0.0955);
    slide.add(rearDotL);
    const rearDotR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x38ff8c }));
    rearDotR.position.set(0.011, 0.031, 0.0955);
    slide.add(rearDotR);

    // Flush front post with crisp red fiber-optic dot (aligned at y = 0.04 + 0.032 = 0.072!)
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.014, 0.014), this.accentMetal);
    frontPost.position.set(0, 0.026, -0.094);
    slide.add(frontPost);
    const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0xff2a3c }));
    frontDot.position.set(0, 0.031, -0.0865);
    slide.add(frontDot);

    // Mini slide-mounted RMR reflex sight frame + dead-center glowing red dot (at y = 0.072)
    const rmrBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.006, 0.048), this.accentMetal);
    rmrBase.position.set(0, 0.022, 0.035);
    slide.add(rmrBase);
    const rmrL = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.024, 0.006), this.accentMetal);
    rmrL.position.set(-0.0155, 0.035, 0.035);
    slide.add(rmrL);
    const rmrR = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.024, 0.006), this.accentMetal);
    rmrR.position.set(0.0155, 0.035, 0.035);
    slide.add(rmrR);
    const rmrTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.003, 0.006), this.accentMetal);
    rmrTop.position.set(0, 0.047, 0.035);
    slide.add(rmrTop);
    const rmrGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.028, 0.022),
      new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    rmrGlass.position.set(0, 0.035, 0.035);
    slide.add(rmrGlass);
    const rmrDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0018, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff2a3c })
    );
    rmrDot.position.set(0, 0.032, 0.035);
    slide.add(rmrDot);

    // Matte black cylindrical suppressor
    const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.20, 12), this.accentMetal);
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 0.036, -0.26);
    g.add(supp);

    // Ergonomic grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.115, 0.048), this.polymer);
    grip.position.set(0, -0.055, 0.015);
    grip.rotation.x = 0.22;
    g.add(grip);

    // Mini underbarrel laser/light
    const mini = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.068), this.gunMetal);
    mini.position.set(0, -0.014, -0.12);
    g.add(mini);

    this.addHands(g, [-0.024, -0.068, 0.015], [0.02, -0.062, 0.02]);

    this.muzzlePoints.pistol = new THREE.Vector3(0, 0.036, -0.42);
    this.animParts.pistol = { slide };
    return g;
  }

  setWeapon(id, animate = true) {
    if (!this.models[id]) return;
    this.activeId = id;
    for (const [k, m] of Object.entries(this.models)) {
      m.visible = k === id;
    }
    this.muzzleSprite.position.copy(this.muzzlePoints[id]);
    this.cancelReload();
    if (animate) this.switchAnim = 1.0;
  }

  setFlashlight(on) {
    this.flashlight.visible = on;
    this.laserLine.visible = on;
  }

  triggerFire(weaponId = this.activeId) {
    if (weaponId === 'shotgun') {
      this.recoilZ = 0.16;
      this.recoilPitch = 0.22;
      this.pumpTimer = 0.42;
      this.muzzleLight.intensity = 65;
      this.muzzleSprite.scale.setScalar(0.55);
    } else if (weaponId === 'pistol') {
      this.recoilZ = 0.055;
      this.recoilPitch = 0.075;
      this.slideTimer = 0.11;
      this.muzzleLight.intensity = 14;
      this.muzzleSprite.scale.setScalar(0.14);
    } else {
      this.recoilZ = 0.088;
      this.recoilPitch = 0.095;
      this.muzzleLight.intensity = 42 + Math.random() * 14;
      this.muzzleSprite.scale.setScalar(0.28 + Math.random() * 0.16);
    }
    this.recoilRoll = (Math.random() - 0.5) * 0.04;
    this.muzzleTimer = weaponId === 'pistol' ? 0.03 : 0.055;
    this.muzzleSprite.visible = true;
    this.muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
  }

  triggerReload() {
    this.reloadProgress = 0;
  }

  cancelReload() {
    this.reloadProgress = -1;
    if (this.animParts.rifle?.magGroup) {
      this.animParts.rifle.magGroup.position.set(0, 0, 0);
    }
  }

  addMouseSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00022, -0.05, 0.05);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00022, -0.04, 0.04);
  }

  getMuzzleWorldPosition(target = new THREE.Vector3()) {
    return this.muzzleSprite.getWorldPosition(target);
  }

  updateAmmoDisplay(ammo, maxAmmo) {
    if (ammo === this.lastDisplayedAmmo) return;
    this.lastDisplayedAmmo = ammo;
    const ctx = this.ammoCtx;
    ctx.fillStyle = '#071412';
    ctx.fillRect(0, 0, 128, 48);
    const ratio = ammo / Math.max(1, maxAmmo);
    ctx.fillStyle = ratio <= 0.25 ? '#ff3322' : ratio <= 0.5 ? '#ffaa22' : '#40f5d0';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ammo).padStart(2, '0'), 64, 25);
    this.ammoTex.needsUpdate = true;
  }

  update(dt, { isMoving, isSprinting, isADS, isCrouching = false, reloadDuration = 1.85 }) {
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity * (1 - dt * 26));
      if (this.muzzleTimer <= 0) {
        this.muzzleSprite.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Shotgun pump-action animation
    if (this.pumpTimer > 0) {
      this.pumpTimer -= dt;
      const p = 1 - Math.max(0, this.pumpTimer / 0.42);
      const back = Math.sin(p * Math.PI) * 0.11;
      if (this.animParts.shotgun?.pump) {
        this.animParts.shotgun.pump.position.z = -0.36 + back;
      }
    }

    // Pistol blowback slide animation
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      const p = 1 - Math.max(0, this.slideTimer / 0.11);
      const back = Math.sin(p * Math.PI) * 0.045;
      if (this.animParts.pistol?.slide) {
        this.animParts.pistol.slide.position.z = -0.06 + back;
      }
    }

    // Weapon swap drop-in feel
    this.switchAnim = Math.max(0, this.switchAnim - dt * 3.8);

    // Recoil spring back
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 15));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * 13));
    this.recoilRoll = THREE.MathUtils.lerp(this.recoilRoll, 0, Math.min(1, dt * 14));

    // Sway return
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));

    // Step-synced walk bob + subtle breathing idle
    if (isMoving) {
      this.bobTime += dt * (isSprinting ? 13 : isCrouching ? 5.6 : 8.2);
    } else {
      this.bobTime += dt * 1.5;
    }
    const bobAmt = isMoving
      ? (isSprinting ? 0.02 : isADS ? 0.0018 : isCrouching ? 0.006 : 0.011)
      : (isADS ? 0.0007 : 0.0022);
    const bobX = Math.cos(this.bobTime) * bobAmt;
    const bobY = Math.abs(Math.sin(this.bobTime)) * bobAmt * 1.3;

    // Target pose for active weapon
    const pose = this.poses[this.activeId] || this.poses.rifle;
    const target = isADS ? pose.ads : isSprinting && isMoving ? pose.sprint : pose.hip;
    this.root.position.lerp(target, Math.min(1, dt * 13));

    // Reload animation
    let reloadRotX = 0;
    let reloadRotZ = 0;
    let reloadY = 0;
    if (this.reloadProgress >= 0) {
      this.reloadProgress += dt / reloadDuration;
      const p = this.reloadProgress;
      const mag = this.activeId === 'rifle' ? this.animParts.rifle.magGroup : null;
      if (p < 0.35) {
        const k = p / 0.35;
        reloadRotX = -0.35 * k;
        reloadRotZ = 0.25 * k;
        if (mag) mag.position.y = -0.24 * k;
      } else if (p < 0.72) {
        const k = (p - 0.35) / 0.37;
        reloadRotX = -0.35;
        reloadRotZ = 0.25;
        if (mag) mag.position.y = -0.24 * (1 - k);
      } else if (p < 1.0) {
        const k = (p - 0.72) / 0.28;
        reloadRotX = -0.35 * (1 - k);
        reloadRotZ = 0.25 * (1 - k);
        reloadY = Math.sin(k * Math.PI) * -0.04;
        if (mag) mag.position.y = 0;
      } else {
        this.cancelReload();
      }
    }

    const sprintRotY = isSprinting && isMoving && !isADS ? 0.34 : 0;
    const sprintRotX = isSprinting && isMoving && !isADS ? -0.18 : 0;
    const swapDrop = this.switchAnim * -0.24;

    this.gunPivot.position.set(
      this.swayX * (isADS ? 0.22 : 1) + bobX,
      this.swayY * (isADS ? 0.22 : 1) - bobY + reloadY + swapDrop,
      this.recoilZ
    );
    this.gunPivot.rotation.x = THREE.MathUtils.lerp(
      this.gunPivot.rotation.x,
      this.recoilPitch + sprintRotX + reloadRotX - this.switchAnim * 0.45,
      Math.min(1, dt * 18)
    );
    this.gunPivot.rotation.y = THREE.MathUtils.lerp(this.gunPivot.rotation.y, sprintRotY, Math.min(1, dt * 12));
    this.gunPivot.rotation.z = THREE.MathUtils.lerp(this.gunPivot.rotation.z, reloadRotZ + this.recoilRoll, Math.min(1, dt * 14));
  }
}
