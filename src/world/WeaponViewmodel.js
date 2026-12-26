import * as THREE from 'three';

export class WeaponViewmodel {
  constructor(camera, textures) {
    this.camera = camera;
    this.textures = textures;
    this.root = new THREE.Group();
    this.gun = new THREE.Group();
    this.root.add(this.gun);
    this.camera.add(this.root);

    this.basePos = new THREE.Vector3(0.24, -0.22, -0.44);
    this.adsPos = new THREE.Vector3(0.0, -0.146, -0.34);
    this.sprintPos = new THREE.Vector3(0.16, -0.28, -0.38);

    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.muzzleTimer = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.bobTime = 0;
    this.reloadProgress = -1; // -1 inactive, 0..1 active

    // Diegetic ammo canvas on the back of the receiver
    this.ammoCanvas = document.createElement('canvas');
    this.ammoCanvas.width = 128;
    this.ammoCanvas.height = 48;
    this.ammoCtx = this.ammoCanvas.getContext('2d');
    this.ammoTex = new THREE.CanvasTexture(this.ammoCanvas);
    this.lastDisplayedAmmo = -1;

    this.buildWeapon();
    this.updateAmmoDisplay(30, 30);
  }

  buildWeapon() {
    const gunMetal = new THREE.MeshStandardMaterial({
      color: 0x1b1f23,
      metalness: 0.85,
      roughness: 0.32
    });
    const gunPolymer = new THREE.MeshStandardMaterial({
      color: 0x26292c,
      metalness: 0.2,
      roughness: 0.72
    });
    const accentMetal = new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      metalness: 0.9,
      roughness: 0.26
    });
    const opticGlass = new THREE.MeshBasicMaterial({
      color: 0x25484a,
      transparent: true,
      opacity: 0.28
    });

    // Main upper & lower receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.085, 0.34), gunMetal);
    receiver.position.set(0, 0, -0.02);
    this.gun.add(receiver);

    // Top picatinny rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.56), accentMetal);
    rail.position.set(0, 0.052, -0.14);
    this.gun.add(rail);

    // Perforated tactical handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.068, 0.28), gunPolymer);
    handguard.position.set(0, 0.005, -0.32);
    this.gun.add(handguard);

    // Side rails
    [-0.038, 0.038].forEach((sx) => {
      const sr = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.22), accentMetal);
      sr.position.set(sx, 0.005, -0.34);
      this.gun.add(sr);
    });

    // Barrel + muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.34, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.5);
    this.gun.add(barrel);

    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.075, 10), accentMetal);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.012, -0.66);
    this.gun.add(brake);

    // Vertical foregrip
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.038), gunPolymer);
    foregrip.position.set(0, -0.068, -0.31);
    foregrip.rotation.x = 0.1;
    this.gun.add(foregrip);

    // Pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.052), gunPolymer);
    grip.position.set(0, -0.085, 0.08);
    grip.rotation.x = 0.28;
    this.gun.add(grip);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.2), gunPolymer);
    stock.position.set(0, -0.012, 0.24);
    this.gun.add(stock);

    // Magazine (separate mesh for reload animation)
    this.magGroup = new THREE.Group();
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.16, 0.064), gunMetal);
    mag.position.set(0, -0.095, -0.1);
    mag.rotation.x = -0.18;
    this.magGroup.add(mag);
    const magBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.016, 0.068),
      new THREE.MeshStandardMaterial({ color: 0xb83025, roughness: 0.5 })
    );
    magBand.position.set(0, -0.135, -0.106);
    magBand.rotation.x = -0.18;
    this.magGroup.add(magBand);
    this.gun.add(this.magGroup);

    // Holographic sight housing
    const sightGroup = new THREE.Group();
    sightGroup.position.set(0, 0.082, -0.04);
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.09), gunMetal);
    sightGroup.add(sBase);
    const sFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.052, 0.05), gunMetal);
    sFrameL.position.set(-0.022, 0.03, 0);
    sightGroup.add(sFrameL);
    const sFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.052, 0.05), gunMetal);
    sFrameR.position.set(0.022, 0.03, 0);
    sightGroup.add(sFrameR);
    const sFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.05), gunMetal);
    sFrameTop.position.set(0, 0.056, 0);
    sightGroup.add(sFrameTop);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.044), opticGlass);
    lens.position.set(0, 0.03, 0.01);
    sightGroup.add(lens);

    // Glowing red holo dot
    const holoDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0032, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2b20 })
    );
    holoDot.position.set(0, 0.03, 0.012);
    sightGroup.add(holoDot);
    this.gun.add(sightGroup);

    // Side tactical flashlight module
    const lightBody = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 10), gunMetal);
    lightBody.rotation.x = Math.PI / 2;
    lightBody.position.set(0.052, 0.005, -0.36);
    this.gun.add(lightBody);

    this.flashlightLensMat = new THREE.MeshBasicMaterial({ color: 0xeeffff });
    const lightLens = new THREE.Mesh(new THREE.CircleGeometry(0.015, 10), this.flashlightLensMat);
    lightLens.position.set(0.052, 0.005, -0.416);
    lightLens.rotation.y = Math.PI;
    this.gun.add(lightLens);

    // Tactical SpotLight mounted ahead of rifle muzzle so it never washes out the viewmodel
    this.flashlight = new THREE.SpotLight(0xf2f8ff, 88, 48, Math.PI * 0.24, 0.58, 1.15);
    this.flashlight.position.set(0.18, -0.1, -1.05);
    this.flashlight.target.position.set(0, -0.06, -18);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    // Diegetic ammo counter screen mounted at rear of receiver
    const screenMat = new THREE.MeshBasicMaterial({ map: this.ammoTex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.02), screenMat);
    screen.position.set(0, 0.028, 0.152);
    this.gun.add(screen);

    // Muzzle flash sprite + dynamic blast PointLight (illuminates bunker walls & floor!)
    this.muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.muzzleFlash,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.muzzleSprite.position.set(0, 0.015, -0.78);
    this.muzzleSprite.scale.setScalar(0.32);
    this.muzzleSprite.visible = false;
    this.gun.add(this.muzzleSprite);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 18, 1.6);
    this.muzzleLight.position.set(0.18, -0.08, -1.15);
    this.camera.add(this.muzzleLight);
  }

  setFlashlight(on) {
    this.flashlight.visible = on;
    this.flashlightLensMat.color.setHex(on ? 0xeeffff : 0x22262a);
  }

  triggerFire() {
    this.recoilZ = 0.085;
    this.recoilPitch = 0.095;
    this.muzzleTimer = 0.055;
    this.muzzleSprite.visible = true;
    this.muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
    this.muzzleSprite.scale.setScalar(0.28 + Math.random() * 0.18);
    this.muzzleLight.intensity = 42 + Math.random() * 14;
  }

  triggerReload() {
    this.reloadProgress = 0;
  }

  cancelReload() {
    this.reloadProgress = -1;
    this.magGroup.position.set(0, 0, 0);
  }

  addMouseSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00018, -0.045, 0.045);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00018, -0.035, 0.035);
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
    const ratio = ammo / maxAmmo;
    ctx.fillStyle = ratio <= 0.25 ? '#ff3322' : ratio <= 0.5 ? '#ffaa22' : '#40f5d0';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ammo).padStart(2, '0'), 64, 25);
    this.ammoTex.needsUpdate = true;
  }

  update(dt, { isMoving, isSprinting, isADS, reloadDuration = 1.85 }) {
    // Muzzle flash decay
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleLight.intensity = Math.max(0, (this.muzzleTimer / 0.055) * 44);
      if (this.muzzleTimer <= 0) {
        this.muzzleSprite.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Recoil spring back
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 16));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * 14));

    // Sway return
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));

    // Walk / sprint bob
    if (isMoving) {
      this.bobTime += dt * (isSprinting ? 13 : 8.2);
    } else {
      this.bobTime += dt * 1.6;
    }
    const bobAmt = isMoving ? (isSprinting ? 0.02 : isADS ? 0.003 : 0.011) : 0.0022;
    const bobX = Math.cos(this.bobTime) * bobAmt;
    const bobY = Math.abs(Math.sin(this.bobTime)) * bobAmt * 1.3;

    // Target pose
    const target = isADS ? this.adsPos : isSprinting && isMoving ? this.sprintPos : this.basePos;
    this.root.position.lerp(target, Math.min(1, dt * 12));

    // Reload animation curve
    let reloadRotX = 0;
    let reloadRotZ = 0;
    let reloadY = 0;
    if (this.reloadProgress >= 0) {
      this.reloadProgress += dt / reloadDuration;
      const p = this.reloadProgress;
      if (p < 0.35) {
        const k = p / 0.35;
        reloadRotX = -0.35 * k;
        reloadRotZ = 0.25 * k;
        this.magGroup.position.y = -0.22 * k;
      } else if (p < 0.72) {
        const k = (p - 0.35) / 0.37;
        reloadRotX = -0.35;
        reloadRotZ = 0.25;
        this.magGroup.position.y = -0.22 * (1 - k);
      } else if (p < 1.0) {
        const k = (p - 0.72) / 0.28;
        reloadRotX = -0.35 * (1 - k);
        reloadRotZ = 0.25 * (1 - k);
        reloadY = Math.sin(k * Math.PI) * -0.04;
        this.magGroup.position.y = 0;
      } else {
        this.cancelReload();
      }
    }

    const sprintRotY = isSprinting && isMoving && !isADS ? 0.32 : 0;
    const sprintRotX = isSprinting && isMoving && !isADS ? -0.18 : 0;

    this.gun.position.set(this.swayX + bobX, this.swayY - bobY + reloadY, this.recoilZ);
    this.gun.rotation.x = THREE.MathUtils.lerp(
      this.gun.rotation.x,
      this.recoilPitch + sprintRotX + reloadRotX,
      Math.min(1, dt * 18)
    );
    this.gun.rotation.y = THREE.MathUtils.lerp(this.gun.rotation.y, sprintRotY, Math.min(1, dt * 12));
    this.gun.rotation.z = THREE.MathUtils.lerp(this.gun.rotation.z, reloadRotZ, Math.min(1, dt * 14));
  }
}
