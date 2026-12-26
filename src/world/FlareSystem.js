import * as THREE from 'three';
import { resolveCircleCollisions } from '../../server/mapData.js';

export class FlareSystem {
  constructor(scene, textures, particles) {
    this.scene = scene;
    this.textures = textures;
    this.particles = particles;
    this.flares = [];
    this.tubeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8);
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xa61f1a,
      roughness: 0.45,
      metalness: 0.2
    });
    this.tipMat = new THREE.MeshBasicMaterial({ color: 0xff3b22 });
  }

  spawnFlare(id, pos, vel, life = 22) {
    const existing = this.flares.find((f) => f.id === id);
    if (existing) return;

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);

    const body = new THREE.Mesh(this.tubeGeo, this.bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), this.tipMat);
    tip.position.x = 0.14;
    group.add(tip);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.particleGlow,
        color: 0xff3322,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sprite.position.x = 0.16;
    sprite.scale.setScalar(0.85);
    group.add(sprite);

    const light = new THREE.PointLight(0xff2211, 34, 22, 1.35);
    light.position.y = 0.28;
    group.add(light);

    this.scene.add(group);
    this.flares.push({
      id,
      group,
      light,
      sprite,
      vel: new THREE.Vector3(vel.x, vel.y, vel.z),
      life,
      maxLife: life,
      smokeTimer: 0
    });
  }

  update(dt, elapsed) {
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.group);
        f.sprite.material.dispose();
        this.flares.splice(i, 1);
        continue;
      }

      // Simple bounce physics on bunker floor & walls
      f.vel.y -= 17 * dt;
      f.group.position.addScaledVector(f.vel, dt);

      const resolved = resolveCircleCollisions(f.group.position.x, f.group.position.z, 0.16);
      if (resolved.x !== f.group.position.x) f.vel.x *= -0.45;
      if (resolved.z !== f.group.position.z) f.vel.z *= -0.45;
      f.group.position.x = resolved.x;
      f.group.position.z = resolved.z;

      if (f.group.position.y < 0.06) {
        f.group.position.y = 0.06;
        if (Math.abs(f.vel.y) > 0.6) {
          f.vel.y = Math.abs(f.vel.y) * 0.36;
          f.vel.x *= 0.68;
          f.vel.z *= 0.68;
        } else {
          f.vel.y = 0;
          f.vel.x *= Math.max(0, 1 - dt * 6);
          f.vel.z *= Math.max(0, 1 - dt * 6);
        }
      } else {
        f.group.rotation.x += dt * 7;
        f.group.rotation.y += dt * 5;
      }

      // Sizzling red glow flicker
      const fade = Math.min(1, f.life / 3.0);
      const flicker = 0.78 + Math.sin(elapsed * 29 + i * 3) * 0.14 + Math.random() * 0.18;
      f.light.intensity = 34 * flicker * fade;
      f.sprite.scale.setScalar((0.68 + Math.random() * 0.36) * fade);

      // Rising red smoke puffs
      f.smokeTimer -= dt;
      if (f.smokeTimer <= 0) {
        f.smokeTimer = 0.12;
        this.particles.spawnSmokePuff(
          f.group.position.clone().add(new THREE.Vector3(0, 0.12, 0)),
          0xff4538,
          0.52
        );
      }
    }
  }
}
