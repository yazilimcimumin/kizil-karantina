import * as THREE from 'three';

export class RemotePlayer {
  constructor(id, name, color = '#3fa9f5', textures) {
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

    this.buildModel();
  }

  buildModel() {
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x262d32,
      roughness: 0.72,
      metalness: 0.25
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x3b444a,
      roughness: 0.45,
      metalness: 0.6
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: this.color,
      emissive: this.color,
      emissiveIntensity: 0.45,
      roughness: 0.3
    });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.18, 0.72, 0.18);
    this.leftLeg = new THREE.Mesh(legGeo, suitMat);
    this.leftLeg.position.set(-0.14, 0.36, 0);
    this.leftLeg.castShadow = true;
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, suitMat);
    this.rightLeg.position.set(0.14, 0.36, 0);
    this.rightLeg.castShadow = true;
    this.group.add(this.rightLeg);

    // Armored torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.3), armorMat);
    torso.position.y = 1.04;
    torso.castShadow = true;
    this.group.add(torso);

    // Shoulder ID beacon strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.32), accentMat);
    strip.position.y = 1.24;
    this.group.add(strip);

    // Upper pivot (follows player pitch)
    this.upperPivot = new THREE.Group();
    this.upperPivot.position.set(0, 1.48, 0);

    // Tactical helmet + glowing visor
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.34), armorMat);
    helmet.castShadow = true;
    this.upperPivot.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.05), accentMat);
    visor.position.set(0, 0.02, -0.17);
    this.upperPivot.add(visor);

    // Weapon rifle silhouette
    const rifle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.11, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x15181a, metalness: 0.85, roughness: 0.3 })
    );
    rifle.position.set(0.24, -0.22, -0.36);
    this.upperPivot.add(rifle);

    // Teammate flashlight beam
    this.flashlight = new THREE.SpotLight(0xdff0ff, 28, 22, Math.PI * 0.2, 0.55, 1.4);
    this.flashlight.position.set(0.24, -0.2, -0.6);
    this.flashlight.target.position.set(0.24, -0.2, -10);
    this.upperPivot.add(this.flashlight);
    this.upperPivot.add(this.flashlight.target);

    // Teammate muzzle flash sprite & point light
    this.muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.muzzleFlash,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.muzzleSprite.position.set(0.24, -0.2, -0.78);
    this.muzzleSprite.scale.setScalar(0.38);
    this.muzzleSprite.visible = false;
    this.upperPivot.add(this.muzzleSprite);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 12, 1.8);
    this.muzzleLight.position.set(0.24, -0.2, -0.95);
    this.upperPivot.add(this.muzzleLight);

    this.group.add(this.upperPivot);

    // Name tag above head
    const tagTex = this.createNameSprite(this.name, this.color);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false }));
    tag.position.set(0, 2.02, 0);
    tag.scale.set(1.6, 0.4, 1);
    this.group.add(tag);
  }

  createNameSprite(text, color) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(16, 12, 224, 40);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 12, 224, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 12), 128, 33);
    return new THREE.CanvasTexture(c);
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
    this.flashlight.visible = !!state.flashlight;
    this.group.visible = state.alive !== false;
  }

  update(dt) {
    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    this.group.position.lerp(this.targetPos, Math.min(1, dt * 15));
    const speed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.001);

    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 14);
    this.upperPivot.rotation.x = THREE.MathUtils.lerp(this.upperPivot.rotation.x, this.targetPitch, Math.min(1, dt * 14));

    if (speed > 0.4) {
      this.animTime += dt * 10;
      this.leftLeg.rotation.x = Math.sin(this.animTime) * 0.5;
      this.rightLeg.rotation.x = -Math.sin(this.animTime) * 0.5;
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, dt * 10);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, dt * 10);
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
