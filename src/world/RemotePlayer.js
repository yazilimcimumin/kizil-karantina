import * as THREE from 'three';

export class RemotePlayer {
  constructor(id, name, color = '#38a8f5', textures) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.textures = textures;

    this.group = new THREE.Group();
    this.targetPos = new THREE.Vector3(0, 0, 0);
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.muzzleTimer = 0;
    this.animTime = 0;
    this.isAlive = true;
    this.speaking = false;
    this.hp = 100;

    this.buildModel();
  }

  buildModel() {
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x262d30,
      roughness: 0.78,
      metalness: 0.16
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0x323b38,
      roughness: 0.58,
      metalness: 0.35
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x454e56,
      roughness: 0.38,
      metalness: 0.72
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x16181a,
      roughness: 0.65,
      metalness: 0.2
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: this.color,
      emissive: this.color,
      emissiveIntensity: 0.65,
      roughness: 0.25
    });

    // Articulated Legs with combat boots & knee pads
    const buildLeg = (xOffset) => {
      const leg = new THREE.Group();
      leg.position.set(xOffset, 0.76, 0);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.38, 0.2), suitMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      leg.add(thigh);

      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), armorMat);
      knee.position.set(0, -0.38, -0.09);
      leg.add(knee);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.17), suitMat);
      shin.position.y = -0.52;
      shin.castShadow = true;
      leg.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.28), bootMat);
      boot.position.set(0, -0.7, -0.04);
      boot.castShadow = true;
      leg.add(boot);

      return leg;
    };

    this.leftLeg = buildLeg(-0.14);
    this.rightLeg = buildLeg(0.14);
    this.group.add(this.leftLeg, this.rightLeg);

    // Body root (drops down cleanly when downed!)
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    // Utility Belt & Pouches
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.3), armorMat);
    belt.position.y = 0.80;
    this.bodyRoot.add(belt);
    [-0.18, 0.18].forEach((px) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.1), vestMat);
      pouch.position.set(px, 0.82, 0.16);
      this.bodyRoot.add(pouch);
    });

    // Armored Ballistic Plate Carrier Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.3), vestMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.bodyRoot.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.34), armorMat);
    chestPlate.position.y = 1.14;
    this.bodyRoot.add(chestPlate);

    // Front Magazine Pouches
    [-0.1, 0, 0.1].forEach((mx) => {
      const magP = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.08), suitMat);
      magP.position.set(mx, 1.01, -0.18);
      this.bodyRoot.add(magP);
    });

    // Tactical Backpack + glowing team ID strip
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.16), vestMat);
    pack.position.set(0, 1.14, 0.22);
    pack.castShadow = true;
    this.bodyRoot.add(pack);

    const idStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.04), accentMat);
    idStrip.position.set(0, 1.28, 0.31);
    this.bodyRoot.add(idStrip);

    // Shoulder Pauldrons
    [-0.3, 0.3].forEach((sx) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.22), armorMat);
      p.position.set(sx, 1.32, 0);
      p.castShadow = true;
      this.bodyRoot.add(p);
    });

    // Upper Pivot (Head + Weapon follow aiming pitch)
    this.upperPivot = new THREE.Group();
    this.upperPivot.position.set(0, 1.50, 0);

    // Tactical Helmet + NVG Mount + Glowing Colored Visor
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.26, 0.32), armorMat);
    helmet.position.y = 0.04;
    helmet.castShadow = true;
    this.upperPivot.add(helmet);

    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), bootMat);
    nvgMount.position.set(0, 0.14, -0.17);
    this.upperPivot.add(nvgMount);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.04), accentMat);
    visor.position.set(0, 0.03, -0.165);
    this.upperPivot.add(visor);

    // Arms gripping the tactical rifle
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.42), suitMat);
    rightArm.position.set(0.27, -0.22, -0.16);
    this.upperPivot.add(rightArm);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.50), suitMat);
    leftArm.position.set(-0.08, -0.25, -0.28);
    leftArm.rotation.y = -0.48;
    this.upperPivot.add(leftArm);

    // Detailed Rifle Silhouette
    const rifleGroup = new THREE.Group();
    rifleGroup.position.set(0.24, -0.21, -0.38);
    const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.56), bootMat);
    rifleGroup.add(rBody);
    const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), armorMat);
    rBarrel.rotation.x = Math.PI / 2;
    rBarrel.position.set(0, 0.02, -0.38);
    rifleGroup.add(rBarrel);
    const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.07), armorMat);
    rMag.position.set(0, -0.1, -0.06);
    rMag.rotation.x = -0.2;
    rifleGroup.add(rMag);
    const rOptic = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.09), bootMat);
    rOptic.position.set(0, 0.07, 0.02);
    rifleGroup.add(rOptic);
    this.upperPivot.add(rifleGroup);

    // Teammate real SpotLight + soft volumetric beam cone
    this.flashlight = new THREE.SpotLight(0xe6f4ff, 44, 28, Math.PI * 0.22, 0.55, 1.3);
    this.flashlight.position.set(0.24, -0.18, -0.82);
    this.flashlight.target.position.set(0.24, -0.18, -14);
    this.upperPivot.add(this.flashlight);
    this.upperPivot.add(this.flashlight.target);

    this.beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 6.5, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.beamCone.rotation.x = Math.PI / 2;
    this.beamCone.position.set(0.24, -0.18, -4.1);
    this.upperPivot.add(this.beamCone);

    // Muzzle flash sprite + PointLight
    this.muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.muzzleFlash,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.muzzleSprite.position.set(0.24, -0.19, -0.92);
    this.muzzleSprite.scale.setScalar(0.38);
    this.muzzleSprite.visible = false;
    this.upperPivot.add(this.muzzleSprite);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 14, 1.7);
    this.muzzleLight.position.set(0.24, -0.18, -1.05);
    this.upperPivot.add(this.muzzleLight);

    this.bodyRoot.add(this.upperPivot);

    // Downed SOS red beacon ring
    this.sosRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.78, 24),
      new THREE.MeshBasicMaterial({ color: 0xff2218, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.sosRing.rotation.x = -Math.PI / 2;
    this.sosRing.position.y = 0.05;
    this.sosRing.visible = false;
    this.group.add(this.sosRing);

    // Dynamic Nameplate + Speaking Mic badge
    this.tagCanvas = document.createElement('canvas');
    this.tagCanvas.width = 256;
    this.tagCanvas.height = 68;
    this.tagCtx = this.tagCanvas.getContext('2d');
    this.tagTex = new THREE.CanvasTexture(this.tagCanvas);
    this.tagSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.tagTex, transparent: true, depthTest: false })
    );
    this.tagSprite.position.set(0, 2.08, 0);
    this.tagSprite.scale.set(1.75, 0.46, 1);
    this.group.add(this.tagSprite);
    this.redrawNameplate();
  }

  redrawNameplate() {
    const ctx = this.tagCtx;
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = 'rgba(8,10,14,0.68)';
    ctx.fillRect(14, 10, 228, 44);
    ctx.strokeStyle = this.speaking ? '#42e695' : this.isAlive ? this.color : '#e03526';
    ctx.lineWidth = this.speaking ? 4 : 2.5;
    ctx.strokeRect(14, 10, 228, 44);

    // Health bar embedded along bottom edge of nameplate
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(16, 48, 224, 5);
    ctx.fillStyle = this.hp < 35 ? '#e03526' : this.color;
    ctx.fillRect(16, 48, (Math.max(0, Math.min(100, this.hp)) / 100) * 224, 5);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = !this.isAlive ? `SOS // ${this.name.slice(0, 8)}` : this.speaking ? `◉ ${this.name.slice(0, 10)}` : this.name.slice(0, 12);
    ctx.fillText(label, 128, 29);
    this.tagTex.needsUpdate = true;
  }

  setSpeaking(speaking) {
    if (this.speaking === speaking) return;
    this.speaking = speaking;
    this.redrawNameplate();
  }

  triggerFire() {
    this.muzzleTimer = 0.065;
    this.muzzleSprite.visible = true;
    this.muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
    this.muzzleLight.intensity = 28;
  }

  applyState(state) {
    this.targetPos.set(state.x, 0, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;
    this.flashlight.visible = !!state.flashlight && state.alive !== false;
    this.beamCone.visible = this.flashlight.visible;
    const aliveChanged = this.isAlive !== (state.alive !== false);
    const hpChanged = Math.abs((this.hp || 0) - (state.hp || 0)) >= 4;
    this.isAlive = state.alive !== false;
    this.hp = state.hp ?? 100;
    this.sosRing.visible = !this.isAlive;
    if (aliveChanged || hpChanged) this.redrawNameplate();
  }

  update(dt, elapsed = 0) {
    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    this.group.position.lerp(this.targetPos, Math.min(1, dt * 15));
    const speed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.001);

    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 14);
    this.upperPivot.rotation.x = THREE.MathUtils.lerp(this.upperPivot.rotation.x, this.targetPitch, Math.min(1, dt * 14));

    if (!this.isAlive) {
      // Kneeling downed posture with pulsing SOS ring
      this.bodyRoot.position.y = THREE.MathUtils.lerp(this.bodyRoot.position.y, -0.58, dt * 8);
      this.bodyRoot.rotation.x = THREE.MathUtils.lerp(this.bodyRoot.rotation.x, -0.45, dt * 8);
      this.sosRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.16);
    } else {
      this.bodyRoot.position.y = THREE.MathUtils.lerp(this.bodyRoot.position.y, 0, dt * 10);
      this.bodyRoot.rotation.x = THREE.MathUtils.lerp(this.bodyRoot.rotation.x, 0, dt * 10);
      if (speed > 0.35) {
        this.animTime += dt * 10.5;
        this.leftLeg.rotation.x = Math.sin(this.animTime) * 0.55;
        this.rightLeg.rotation.x = -Math.sin(this.animTime) * 0.55;
      } else {
        this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, dt * 10);
        this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, dt * 10);
      }
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleLight.intensity = Math.max(0, (this.muzzleTimer / 0.065) * 28);
      if (this.muzzleTimer <= 0) {
        this.muzzleSprite.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
  }
}
