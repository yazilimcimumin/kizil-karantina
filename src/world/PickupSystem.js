import * as THREE from 'three';
import { PICKUP_SPAWNS } from '../../server/mapData.js';
import { PICKUP_TYPES } from '../../shared/constants.js';

export class PickupSystem {
  constructor(scene) {
    this.scene = scene;
    this.meshes = new Map();
    this.buildAll();
  }

  buildAll() {
    PICKUP_SPAWNS.forEach((pk) => {
      const cfg = PICKUP_TYPES[pk.type] || PICKUP_TYPES.ammo;
      const g = new THREE.Group();
      g.position.set(pk.x, 0.35, pk.z);

      let mesh;
      if (pk.type === 'ammo') {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.24, 0.28),
          new THREE.MeshStandardMaterial({ color: 0x3b4432, roughness: 0.55, metalness: 0.45 })
        );
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.06, 0.3),
          new THREE.MeshBasicMaterial({ color: cfg.color })
        );
        mesh.add(stripe);
      } else if (pk.type === 'bandage') {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.22, 0.26),
          new THREE.MeshStandardMaterial({ color: 0xdde6e2, roughness: 0.7 })
        );
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.28), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
        mesh.add(cross1, cross2);
      } else if (pk.type === 'alcohol') {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10),
          new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.color, emissiveIntensity: 0.28, roughness: 0.25, transparent: true, opacity: 0.85 })
        );
      } else if (pk.type === 'rag') {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.12, 0.28),
          new THREE.MeshStandardMaterial({ color: 0xc8cfd4, roughness: 0.9 })
        );
      } else {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8),
          new THREE.MeshStandardMaterial({ color: 0xc4281c, emissive: 0xff2218, emissiveIntensity: 0.45, roughness: 0.4 })
        );
        mesh.rotation.z = Math.PI / 3;
      }

      g.add(mesh);

      // Subtle beacon ring underneath pickup
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.35, 18),
        new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.32;
      g.add(ring);

      this.scene.add(g);
      this.meshes.set(pk.id, { group: g, mesh, data: pk, cfg });
    });
  }

  syncActive(activeIds) {
    const active = new Set(activeIds);
    for (const [id, entry] of this.meshes) {
      entry.group.visible = active.has(id);
    }
  }

  findNearest(x, z, maxDist = 2.4) {
    let best = null;
    let bestD = maxDist;
    for (const entry of this.meshes.values()) {
      if (!entry.group.visible) continue;
      const d = Math.hypot(entry.data.x - x, entry.data.z - z);
      if (d < bestD) {
        bestD = d;
        best = entry;
      }
    }
    return best;
  }

  update(elapsed) {
    for (const entry of this.meshes.values()) {
      if (!entry.group.visible) continue;
      entry.mesh.rotation.y = elapsed * 1.4;
      entry.mesh.position.y = Math.sin(elapsed * 2.6 + entry.data.x) * 0.06;
    }
  }
}
