import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.particles = [];
    this.decals = [];
    this.tracers = [];
    this.maxDecals = 48;

    this.sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.09);
    this.chunkGeo = new THREE.DodecahedronGeometry(0.085, 0);
    this.shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.048, 6);
    this.shellMat = new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      metalness: 0.92,
      roughness: 0.22
    });
    this.bloodMat = new THREE.MeshStandardMaterial({
      color: 0x6b0b0b,
      roughness: 0.35,
      metalness: 0.08
    });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc668 });
    this.decalGeo = new THREE.PlaneGeometry(1.1, 1.1);
  }

  spawnBloodBurst(pos, dir, count = 10, heavy = false) {
    const num = heavy ? count * 2 : count;
    for (let i = 0; i < num; i++) {
      const mat = this.bloodMat;
      const geo = heavy && i % 3 === 0 ? this.chunkGeo : this.sparkGeo;
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const speed = (heavy ? 5.5 : 3.2) * (0.4 + Math.random() * 0.9);
      const vel = new THREE.Vector3(
        dir.x * speed + (Math.random() - 0.5) * 4.2,
        Math.random() * (heavy ? 4.4 : 2.8) + 0.8,
        dir.z * speed + (Math.random() - 0.5) * 4.2
      );
      if (heavy && i % 3 === 0) {
        m.scale.setScalar(0.8 + Math.random() * 1.1);
      } else {
        m.scale.setScalar(0.9 + Math.random() * 0.8);
      }
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel,
        rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: heavy ? 0.95 + Math.random() * 0.45 : 0.42 + Math.random() * 0.25,
        gravity: 16,
        bounce: 0.28,
        floorY: 0.03
      });
    }

    // Leave persistent blood puddle decal on the floor
    if (Math.random() < (heavy ? 1.0 : 0.45)) {
      this.spawnBloodDecal(pos.x, pos.z, heavy ? 1.25 : 0.72);
    }
  }

  spawnBloodDecal(x, z, scale = 1.0) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.bloodDecal,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const m = new THREE.Mesh(this.decalGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(x + (Math.random() - 0.5) * 0.4, 0.018 + Math.random() * 0.005, z + (Math.random() - 0.5) * 0.4);
    m.scale.setScalar(scale * (0.85 + Math.random() * 0.45));
    this.scene.add(m);
    this.decals.push(m);
    if (this.decals.length > this.maxDecals) {
      const old = this.decals.shift();
      this.scene.remove(old);
      old.material.dispose();
    }
  }

  spawnWallSparks(pos, normal, count = 6) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      m.position.copy(pos);
      const v = new THREE.Vector3(
        normal.x * 2.5 + (Math.random() - 0.5) * 4.5,
        normal.y * 2.0 + Math.random() * 3.0,
        normal.z * 2.5 + (Math.random() - 0.5) * 4.5
      );
      m.scale.setScalar(0.5 + Math.random() * 0.6);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: v,
        rot: new THREE.Vector3(10, 8, 6),
        life: 0.22 + Math.random() * 0.14,
        gravity: 12,
        bounce: 0.45,
        floorY: 0.02
      });
    }
  }

  spawnShellCasing(pos, rightVec) {
    const m = new THREE.Mesh(this.shellGeo, this.shellMat);
    m.position.copy(pos);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.PI / 2);
    const vel = rightVec
      .clone()
      .multiplyScalar(2.4 + Math.random() * 1.1)
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.8 + Math.random() * 0.8, (Math.random() - 0.5) * 0.5));
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vel,
      rot: new THREE.Vector3(14, 18, 9),
      life: 1.8,
      gravity: 17,
      bounce: 0.42,
      floorY: 0.02
    });
  }

  spawnTracer(start, end, color = 0xffcf78) {
    const geom = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72
    });
    const line = new THREE.Line(geom, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.055 });
  }

  spawnSmokePuff(pos, color = 0xff6a55, scale = 0.65) {
    const mat = new THREE.SpriteMaterial({
      map: this.textures.smokeSprite,
      color,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.setScalar(scale);
    this.scene.add(s);
    this.particles.push({
      mesh: s,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.7, (Math.random() - 0.5) * 0.4),
      rot: null,
      life: 1.1 + Math.random() * 0.6,
      maxLife: 1.4,
      gravity: -0.25,
      bounce: 0,
      floorY: -10,
      isSmoke: true
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.isSmoke) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.rot) {
        p.mesh.rotation.x += p.rot.x * dt;
        p.mesh.rotation.y += p.rot.y * dt;
        p.mesh.rotation.z += p.rot.z * dt;
      }

      if (p.isSmoke) {
        p.mesh.scale.addScalar(dt * 0.9);
        p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * 0.34);
      } else if (p.mesh.position.y < p.floorY) {
        p.mesh.position.y = p.floorY;
        p.vel.y = Math.abs(p.vel.y) * p.bounce;
        p.vel.x *= 0.65;
        p.vel.z *= 0.65;
        if (p.rot) p.rot.multiplyScalar(0.55);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        t.line.material.opacity = (t.life / 0.055) * 0.72;
      }
    }
  }
}
