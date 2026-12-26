import * as THREE from 'three';
import { ENEMY_TYPES } from '../../shared/constants.js';

export class EnemyMesh {
  constructor(id, type = 'runner') {
    this.id = id;
    this.type = type;
    const cfg = ENEMY_TYPES[type] || ENEMY_TYPES.runner;
    this.cfg = cfg;
    this.scale = type === 'brute' ? 1.32 : type === 'stalker' ? 0.92 : 1.0;

    this.group = new THREE.Group();
    this.targetPos = new THREE.Vector3();
    this.targetYaw = 0;
    this.animTime = Math.random() * 10;
    this.hitFlash = 0;
    this.inListenMode = false;

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: 0.65,
      metalness: 0.12,
      emissive: 0x000000
    });
    this.listenMat = new THREE.MeshBasicMaterial({
      color: 0xe8f0ff,
      transparent: true,
      opacity: 0.72,
      depthTest: false
    });
    this.boneMat = new THREE.MeshStandardMaterial({
      color: 0xb7a79a,
      roughness: 0.55
    });
    this.eyeMat = new THREE.MeshBasicMaterial({
      color: cfg.eyeColor
    });

    this.bodyMeshes = [];
    this.buildModel();
  }

  buildModel() {
    const s = this.scale;
    const m = this.bodyMat;

    const reg = (mesh) => {
      this.bodyMeshes.push(mesh);
      return mesh;
    };

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.16 * s, 0.72 * s, 0);
    const legGeo = new THREE.CylinderGeometry(0.08 * s, 0.06 * s, 0.74 * s, 7);
    const llMesh = reg(new THREE.Mesh(legGeo, m));
    llMesh.position.y = -0.36 * s;
    llMesh.castShadow = true;
    this.leftLeg.add(llMesh);
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.16 * s, 0.72 * s, 0);
    const rlMesh = reg(new THREE.Mesh(legGeo, m));
    rlMesh.position.y = -0.36 * s;
    rlMesh.castShadow = true;
    this.rightLeg.add(rlMesh);
    this.group.add(this.rightLeg);

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.76 * s, 0);
    this.torso.rotation.x = this.type === 'stalker' ? 0.42 : 0.24;

    const chest = reg(new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.58 * s, 0.28 * s), m));
    chest.position.y = 0.32 * s;
    chest.castShadow = true;
    chest.userData = { enemyId: this.id, part: 'body' };
    this.torso.add(chest);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.045 * s, 0.31 * s), this.boneMat);
      rib.position.y = (0.18 + r * 0.13) * s;
      this.torso.add(rib);
    }

    if (this.type === 'brute') {
      [-0.3, 0.3].forEach((ox) => {
        const sp = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * s, 0), m));
        sp.position.set(ox * s, 0.55 * s, 0.02);
        sp.castShadow = true;
        this.torso.add(sp);
      });
    }

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.72 * s, 0.08 * s);
    const head = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 * s, 1), m));
    head.castShadow = true;
    head.userData = { enemyId: this.id, part: 'head' };
    this.headGroup.add(head);

    [-0.065, 0.065].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032 * s, 8, 8), this.eyeMat);
      eye.position.set(ex * s, 0.03 * s, 0.155 * s);
      this.headGroup.add(eye);
    });
    this.torso.add(this.headGroup);

    const armGeo = new THREE.CylinderGeometry(0.06 * s, 0.04 * s, 0.68 * s, 7);
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.3 * s, 0.52 * s, 0.05 * s);
    const la = reg(new THREE.Mesh(armGeo, m));
    la.position.y = -0.3 * s;
    la.rotation.x = -0.95;
    la.castShadow = true;
    this.leftArm.add(la);
    this.torso.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.3 * s, 0.52 * s, 0.05 * s);
    const ra = reg(new THREE.Mesh(armGeo, m));
    ra.position.y = -0.3 * s;
    ra.rotation.x = -0.95;
    ra.castShadow = true;
    this.rightArm.add(ra);
    this.torso.add(this.rightArm);

    this.group.add(this.torso);

    this.group.traverse((obj) => {
      if (obj.isMesh && !obj.userData.enemyId) {
        obj.userData = { enemyId: this.id, part: 'body' };
      }
    });
  }

  setListenMode(active) {
    if (this.inListenMode === active) return;
    this.inListenMode = active;
    const mat = active ? this.listenMat : this.bodyMat;
    this.bodyMeshes.forEach((m) => {
      m.material = mat;
      m.renderOrder = active ? 99 : 0;
    });
  }

  triggerHitFlash() {
    this.hitFlash = 0.14;
    this.bodyMat.emissive.setHex(0x881111);
  }

  setState(x, z, yaw) {
    this.targetPos.set(x, 0, z);
    this.targetYaw = yaw;
  }

  update(dt) {
    this.group.position.lerp(this.targetPos, Math.min(1, dt * 14));
    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 12);

    const spd = this.type === 'stalker' ? 13 : this.type === 'brute' ? 6.5 : 10.5;
    this.animTime += dt * spd;
    const swing = Math.sin(this.animTime) * 0.65;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -0.35 + Math.cos(this.animTime) * 0.35;
    this.rightArm.rotation.x = -0.35 - Math.cos(this.animTime) * 0.35;
    this.torso.position.y = (0.76 + Math.abs(Math.sin(this.animTime)) * 0.06) * this.scale;

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      if (this.hitFlash <= 0) {
        this.bodyMat.emissive.setHex(0x000000);
      }
    }
  }
}
