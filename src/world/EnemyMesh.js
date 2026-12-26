import * as THREE from 'three';
import { ENEMY_TYPES } from '../../shared/constants.js';

// Shared procedural decaying skin & bloodied cloth textures (generated once)
let _skinTex = null;
let _clothTex = null;

function getSkinTexture() {
  if (_skinTex) return _skinTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Pale necrotic grey-green base
  ctx.fillStyle = '#6f7769';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle bruising / mottled decay patches
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 8 + Math.random() * 28;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = i % 3 === 0 ? 'rgba(62, 42, 44, 0.28)' : i % 3 === 1 ? 'rgba(46, 56, 48, 0.26)' : 'rgba(130, 124, 108, 0.16)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark veins
  ctx.strokeStyle = 'rgba(44, 30, 38, 0.28)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    let vx = Math.random() * 256;
    let vy = Math.random() * 256;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (Math.random() - 0.5) * 28;
      vy += (Math.random() - 0.5) * 28;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  // Dried blood flecks
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = `rgba(92, 14, 14, ${0.25 + Math.random() * 0.45})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  _skinTex = new THREE.CanvasTexture(c);
  _skinTex.colorSpace = THREE.SRGBColorSpace;
  return _skinTex;
}

function getClothTexture() {
  if (_clothTex) return _clothTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#383f3d';
  ctx.fillRect(0, 0, 256, 256);

  // Woven fabric grain
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 256; y += 3) {
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let x = 0; x < 256; x += 4) {
    ctx.fillRect(x, 0, 1, 256);
  }

  // Grime & dried blood stains
  for (let i = 0; i < 38; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 34;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(72, 10, 12, 0.48)' : 'rgba(18, 20, 18, 0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  _clothTex = new THREE.CanvasTexture(c);
  _clothTex.colorSpace = THREE.SRGBColorSpace;
  return _clothTex;
}

export class EnemyMesh {
  constructor(id, type = 'runner') {
    this.id = id;
    this.type = type;
    const cfg = ENEMY_TYPES[type] || ENEMY_TYPES.runner;
    this.cfg = cfg;
    this.scale = type === 'brute' ? 1.24 : type === 'stalker' ? 0.96 : 1.0;

    this.group = new THREE.Group();
    this.targetPos = new THREE.Vector3();
    this.targetYaw = 0;
    this.animTime = Math.random() * 12;
    this.limpPhase = Math.random() * Math.PI * 2;
    this.hitFlash = 0;
    this.inListenMode = false;

    const skinTex = getSkinTexture();
    const clothTex = getClothTexture();

    this.skinMat = new THREE.MeshStandardMaterial({
      color: type === 'stalker' ? 0x606b65 : type === 'brute' ? 0x70645e : 0x7b8373,
      map: skinTex,
      roughness: 0.72,
      metalness: 0.04,
      emissive: 0x000000
    });

    this.clothMat = new THREE.MeshStandardMaterial({
      color: type === 'runner' ? 0x4c5450 : type === 'stalker' ? 0x262d32 : 0x2e2524,
      map: clothTex,
      roughness: 0.88,
      metalness: 0.06,
      emissive: 0x000000
    });

    this.pantsMat = new THREE.MeshStandardMaterial({
      color: type === 'runner' ? 0x292d2c : type === 'stalker' ? 0x1e2226 : 0x211e1d,
      map: clothTex,
      roughness: 0.9,
      metalness: 0.05
    });

    this.armorMat = new THREE.MeshStandardMaterial({
      color: 0x2c3236,
      roughness: 0.48,
      metalness: 0.62
    });

    this.bloodMat = new THREE.MeshStandardMaterial({
      color: 0x5c0a0d,
      roughness: 0.32,
      metalness: 0.08
    });

    this.boneMat = new THREE.MeshStandardMaterial({
      color: 0xc2b6a4,
      roughness: 0.58
    });

    this.hairMat = new THREE.MeshStandardMaterial({
      color: 0x1c1816,
      roughness: 0.95
    });

    this.bootMat = new THREE.MeshStandardMaterial({
      color: 0x141516,
      roughness: 0.68,
      metalness: 0.16
    });

    this.socketMat = new THREE.MeshStandardMaterial({
      color: 0x181313,
      roughness: 0.9
    });

    this.eyeMat = new THREE.MeshBasicMaterial({
      color: cfg.eyeColor
    });

    this.listenMat = new THREE.MeshBasicMaterial({
      color: 0xe6f0ff,
      transparent: true,
      opacity: 0.72,
      depthTest: false
    });

    // Save original materials for clean Listen Mode restore
    this.trackedMeshes = [];
    this.buildModel();
  }

  reg(mesh, part = 'body') {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { enemyId: this.id, part };
    this.trackedMeshes.push({ mesh, origMat: mesh.material });
    return mesh;
  }

  buildLeg(xOffset, s) {
    const hip = new THREE.Group();
    hip.position.set(xOffset * s, 0.88 * s, 0);

    // Thigh (muscular tapered cylinder)
    const thigh = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.095 * s, 0.075 * s, 0.42 * s, 10),
      this.pantsMat
    ));
    thigh.position.y = -0.21 * s;
    hip.add(thigh);

    // Knee joint
    const knee = new THREE.Group();
    knee.position.set(0, -0.42 * s, 0);
    const kneeCap = this.reg(new THREE.Mesh(
      new THREE.SphereGeometry(0.074 * s, 9, 8),
      this.type === 'brute' ? this.armorMat : this.pantsMat
    ));
    knee.add(kneeCap);

    // Torn pants revealing flesh on one leg for authentic zombie detail
    const exposedShin = xOffset > 0 && this.type === 'runner';
    const shin = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.072 * s, 0.056 * s, 0.40 * s, 10),
      exposedShin ? this.skinMat : this.pantsMat
    ));
    shin.position.y = -0.20 * s;
    knee.add(shin);

    // Boot / Shoe with sole & heel
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.41 * s, 0.04 * s);
    const ankle = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * s, 0.11 * s, 0.13 * s),
      this.bootMat
    ));
    bootGroup.add(ankle);
    const foot = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.115 * s, 0.075 * s, 0.25 * s),
      this.bootMat
    ));
    foot.position.set(0, -0.025 * s, 0.065 * s);
    bootGroup.add(foot);
    knee.add(bootGroup);

    hip.add(knee);
    return { hip, knee };
  }

  buildArm(side, s) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255 * s, 0.48 * s, 0.01 * s);

    // Deltoid shoulder muscle
    const delt = this.reg(new THREE.Mesh(
      new THREE.SphereGeometry(0.082 * s, 9, 8),
      this.type === 'brute' ? this.armorMat : this.clothMat
    ));
    shoulder.add(delt);

    // Upper arm (torn sleeve or bare necrotic arm)
    const sleeveMat = this.type === 'runner' && side < 0 ? this.skinMat : this.clothMat;
    const upper = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * s, 0.056 * s, 0.31 * s, 9),
      sleeveMat
    ));
    upper.position.y = -0.155 * s;
    shoulder.add(upper);

    // Elbow joint
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.30 * s, 0);
    const elbowSph = this.reg(new THREE.Mesh(
      new THREE.SphereGeometry(0.054 * s, 8, 8),
      this.skinMat
    ));
    elbow.add(elbowSph);

    // Forearm (mostly bare pale zombie skin)
    const forearm = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * s, 0.042 * s, 0.28 * s, 9),
      this.skinMat
    ));
    forearm.position.y = -0.14 * s;
    elbow.add(forearm);

    // Hand + splayed claw-like fingers
    const hand = new THREE.Group();
    hand.position.set(0, -0.29 * s, 0);
    const palm = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.045 * s, 0.095 * s, 0.082 * s),
      this.bloodMat
    ));
    palm.position.y = -0.04 * s;
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const fz = (-0.03 + f * 0.02) * s;
      const finger = this.reg(new THREE.Mesh(
        new THREE.CylinderGeometry(0.009 * s, 0.006 * s, 0.075 * s, 5),
        this.skinMat
      ));
      finger.position.set(side * -0.008 * s, -0.105 * s, fz);
      finger.rotation.z = side * 0.22;
      finger.rotation.x = 0.2 + (f === 1 || f === 2 ? 0.1 : -0.05);
      hand.add(finger);
    }

    elbow.add(hand);
    shoulder.add(elbow);
    return { shoulder, elbow };
  }

  buildHead(s) {
    const headRoot = new THREE.Group();
    headRoot.position.set(0, 0.63 * s, 0.05 * s);

    // Neck with tendons
    const neck = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * s, 0.082 * s, 0.14 * s, 10),
      this.skinMat
    ), 'head');
    neck.position.set(0, -0.04 * s, -0.01 * s);
    headRoot.add(neck);

    // Cranium (human ovoid proportions)
    const cranium = this.reg(new THREE.Mesh(
      new THREE.SphereGeometry(0.132 * s, 14, 12),
      this.skinMat
    ), 'head');
    cranium.scale.set(0.9, 1.08, 1.02);
    cranium.position.set(0, 0.10 * s, 0.01 * s);
    headRoot.add(cranium);

    // Pronounced brow ridge
    const brow = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.175 * s, 0.036 * s, 0.055 * s),
      this.skinMat
    ), 'head');
    brow.position.set(0, 0.135 * s, 0.112 * s);
    headRoot.add(brow);

    // Cheekbones
    [-0.072, 0.072].forEach((cx) => {
      const cheek = this.reg(new THREE.Mesh(
        new THREE.SphereGeometry(0.042 * s, 8, 8),
        this.skinMat
      ), 'head');
      cheek.position.set(cx * s, 0.065 * s, 0.095 * s);
      headRoot.add(cheek);
    });

    // Nose bridge
    const nose = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.032 * s, 0.055 * s, 0.048 * s),
      this.skinMat
    ), 'head');
    nose.position.set(0, 0.088 * s, 0.132 * s);
    nose.rotation.x = 0.2;
    headRoot.add(nose);

    // Lower jaw (slightly slack/open zombie mouth!)
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, 0.02 * s, 0.045 * s);
    const chin = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.118 * s, 0.072 * s, 0.125 * s),
      this.skinMat
    ), 'head');
    chin.position.set(0, -0.028 * s, 0.025 * s);
    this.jaw.add(chin);

    // Bloodied chin smear
    const mouthBlood = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.092 * s, 0.048 * s, 0.015 * s),
      this.bloodMat
    ), 'head');
    mouthBlood.position.set(0, -0.022 * s, 0.092 * s);
    this.jaw.add(mouthBlood);
    headRoot.add(this.jaw);

    // Dark recessed mouth cavity + upper teeth row
    const mouthCav = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * s, 0.034 * s, 0.035 * s),
      this.socketMat
    ), 'head');
    mouthCav.position.set(0, 0.032 * s, 0.116 * s);
    headRoot.add(mouthCav);

    const teeth = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.074 * s, 0.012 * s, 0.018 * s),
      this.boneMat
    ), 'head');
    teeth.position.set(0, 0.042 * s, 0.128 * s);
    headRoot.add(teeth);

    // Ears
    [-0.122, 0.122].forEach((ex) => {
      const ear = this.reg(new THREE.Mesh(
        new THREE.BoxGeometry(0.022 * s, 0.056 * s, 0.036 * s),
        this.skinMat
      ), 'head');
      ear.position.set(ex * s, 0.095 * s, 0.005 * s);
      headRoot.add(ear);
    });

    // Sunken eye sockets + small glowing infected eyes
    [-0.046, 0.046].forEach((ex) => {
      const socket = this.reg(new THREE.Mesh(
        new THREE.SphereGeometry(0.028 * s, 8, 8),
        this.socketMat
      ), 'head');
      socket.scale.set(1.1, 0.85, 0.65);
      socket.position.set(ex * s, 0.112 * s, 0.118 * s);
      headRoot.add(socket);

      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.013 * s, 8, 8),
        this.eyeMat
      );
      eye.position.set(ex * s, 0.112 * s, 0.132 * s);
      eye.userData = { enemyId: this.id, part: 'head' };
      headRoot.add(eye);
    });

    // Hair / Riot Helmet / Hood
    if (this.type === 'brute') {
      const helmet = this.reg(new THREE.Mesh(
        new THREE.SphereGeometry(0.148 * s, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        this.armorMat
      ), 'head');
      helmet.position.set(0, 0.118 * s, 0.005 * s);
      headRoot.add(helmet);
    } else if (this.type === 'stalker') {
      const hood = this.reg(new THREE.Mesh(
        new THREE.SphereGeometry(0.152 * s, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
        this.clothMat
      ), 'head');
      hood.position.set(0, 0.112 * s, -0.025 * s);
      headRoot.add(hood);
    } else {
      // Sparse messy dark hair on back & crown
      const hair = this.reg(new THREE.Mesh(
        new THREE.SphereGeometry(0.136 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.hairMat
      ), 'head');
      hair.position.set(0, 0.118 * s, -0.015 * s);
      headRoot.add(hair);
    }

    return headRoot;
  }

  buildModel() {
    const s = this.scale;

    // Articulated human legs
    const lLeg = this.buildLeg(-0.125, s);
    const rLeg = this.buildLeg(0.125, s);
    this.leftHip = lLeg.hip;
    this.leftKnee = lLeg.knee;
    this.rightHip = rLeg.hip;
    this.rightKnee = rLeg.knee;
    this.group.add(this.leftHip, this.rightHip);

    // Pelvis / Waist / Belt
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.88 * s, 0);
    this.torso.rotation.x = this.type === 'stalker' ? 0.34 : 0.16;

    const pelvis = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * s, 0.195 * s, 0.18 * s, 12),
      this.pantsMat
    ));
    pelvis.scale.set(1.12, 1.0, 0.72);
    pelvis.position.y = 0.04 * s;
    this.torso.add(pelvis);

    const belt = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.39 * s, 0.055 * s, 0.25 * s),
      this.bootMat
    ));
    belt.position.y = 0.105 * s;
    this.torso.add(belt);

    // Tapered abdomen (slimmer waist like a real human!)
    const waist = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.195 * s, 0.168 * s, 0.22 * s, 12),
      this.clothMat
    ));
    waist.scale.set(1.15, 1.0, 0.72);
    waist.position.y = 0.21 * s;
    this.torso.add(waist);

    // Upper ribcage / chest (broader shoulders)
    const chest = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.245 * s, 0.195 * s, 0.34 * s, 12),
      this.clothMat
    ));
    chest.scale.set(1.16, 1.0, 0.70);
    chest.position.y = 0.43 * s;
    this.torso.add(chest);

    // Trapezius / collar slope
    const traps = this.reg(new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * s, 0.23 * s, 0.12 * s, 10),
      this.clothMat
    ));
    traps.scale.set(1.22, 1.0, 0.65);
    traps.position.y = 0.59 * s;
    this.torso.add(traps);

    // Bloodied chest tear / exposed rib detail
    const wound = this.reg(new THREE.Mesh(
      new THREE.BoxGeometry(0.17 * s, 0.20 * s, 0.03 * s),
      this.bloodMat
    ));
    wound.position.set(0.02 * s, 0.41 * s, 0.162 * s);
    this.torso.add(wound);

    for (let r = 0; r < 2; r++) {
      const rib = this.reg(new THREE.Mesh(
        new THREE.BoxGeometry(0.13 * s, 0.022 * s, 0.026 * s),
        this.boneMat
      ));
      rib.position.set(0.02 * s, (0.37 + r * 0.055) * s, 0.176 * s);
      this.torso.add(rib);
    }

    // Heavy armor plates for Brute
    if (this.type === 'brute') {
      const vest = this.reg(new THREE.Mesh(
        new THREE.BoxGeometry(0.46 * s, 0.38 * s, 0.34 * s),
        this.armorMat
      ));
      vest.position.set(0, 0.42 * s, 0.01 * s);
      this.torso.add(vest);

      [-0.31, 0.31].forEach((ox) => {
        const pauldron = this.reg(new THREE.Mesh(
          new THREE.BoxGeometry(0.16 * s, 0.16 * s, 0.24 * s),
          this.armorMat
        ));
        pauldron.position.set(ox * s, 0.53 * s, 0);
        this.torso.add(pauldron);
      });
    }

    // Head
    this.headGroup = this.buildHead(s);
    this.torso.add(this.headGroup);

    // Arms
    const lArm = this.buildArm(-1, s);
    const rArm = this.buildArm(1, s);
    this.leftShoulder = lArm.shoulder;
    this.leftElbow = lArm.elbow;
    this.rightShoulder = rArm.shoulder;
    this.rightElbow = rArm.elbow;
    this.torso.add(this.leftShoulder, this.rightShoulder);

    this.group.add(this.torso);
  }

  setListenMode(active) {
    if (this.inListenMode === active) return;
    this.inListenMode = active;
    for (const entry of this.trackedMeshes) {
      entry.mesh.material = active ? this.listenMat : entry.origMat;
      entry.mesh.renderOrder = active ? 99 : 0;
    }
  }

  triggerHitFlash() {
    this.hitFlash = 0.14;
    this.skinMat.emissive.setHex(0x881111);
    this.clothMat.emissive.setHex(0x661111);
  }

  setState(x, z, yaw) {
    this.targetPos.set(x, 0, z);
    this.targetYaw = yaw;
  }

  update(dt) {
    this.group.position.lerp(this.targetPos, Math.min(1, dt * 12));
    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 9);

    // Slow, creepy shambling/limping human zombie walk cycle
    const spd = this.type === 'stalker' ? 5.6 : this.type === 'brute' ? 3.2 : 4.2;
    this.animTime += dt * spd;
    const stride = Math.sin(this.animTime);
    const limp = Math.sin(this.animTime + 0.5) * 0.08;

    // Leg articulation (bent knees while shambling)
    this.leftHip.rotation.x = stride * 0.42;
    this.leftKnee.rotation.x = Math.max(0.08, -stride * 0.36 + 0.14);
    this.rightHip.rotation.x = -stride * 0.34;
    this.rightKnee.rotation.x = Math.max(0.14, stride * 0.3 + 0.18);

    // Reaching outstretched zombie arms with subtle sway
    this.leftShoulder.rotation.x = -1.25 + Math.cos(this.animTime) * 0.18;
    this.leftShoulder.rotation.z = 0.14;
    this.leftElbow.rotation.x = -0.35 + Math.sin(this.animTime * 0.8) * 0.14;

    this.rightShoulder.rotation.x = -1.08 - Math.cos(this.animTime) * 0.18;
    this.rightShoulder.rotation.z = -0.14;
    this.rightElbow.rotation.x = -0.45 - Math.sin(this.animTime * 0.8) * 0.14;

    // Torso hunch + limping roll + subtle head twitch
    this.torso.position.y = (0.88 + Math.abs(stride) * 0.035) * this.scale;
    this.torso.rotation.z = limp;
    this.headGroup.rotation.z = Math.sin(this.animTime * 0.6 + this.limpPhase) * 0.14;
    this.headGroup.rotation.x = Math.sin(this.animTime * 0.45) * 0.08 - 0.08;
    if (this.jaw) {
      this.jaw.rotation.x = 0.18 + Math.abs(Math.sin(this.animTime * 0.9)) * 0.16;
    }

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      if (this.hitFlash <= 0) {
        this.skinMat.emissive.setHex(0x000000);
        this.clothMat.emissive.setHex(0x000000);
      }
    }
  }
}
