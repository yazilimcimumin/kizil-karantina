import * as THREE from 'three';
import { PICKUP_SPAWNS } from '../../server/mapData.js';
import { PICKUP_TYPES } from '../../shared/constants.js';

/**
 * Grounded, richly modeled 3D loot props (zero arcade spinning rings or floating labels!).
 * Hover your center crosshair over an item to see its diegetic [E] pickup prompt.
 */
export class PickupSystem {
  constructor(scene) {
    this.scene = scene;
    this.meshes = new Map();
    this.interactableMeshes = [];
    this.buildAll();
  }

  tagInteractable(group, pickupId) {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.pickupId = pickupId;
        obj.castShadow = true;
        obj.receiveShadow = true;
        this.interactableMeshes.push(obj);
      }
    });
  }

  buildAll() {
    PICKUP_SPAWNS.forEach((pk) => {
      const cfg = PICKUP_TYPES[pk.type] || PICKUP_TYPES.ammo;
      const g = new THREE.Group();
      // Grounded naturally on floor/crate level
      g.position.set(pk.x, 0, pk.z);
      g.rotation.y = (pk.x * 1.3 + pk.z * 0.7) % (Math.PI * 2);

      const prop = new THREE.Group();

      if (pk.type === 'ammo') {
        // Olive-drab steel military ammo can with hinged lid, clasps & carry handle
        const odMat = new THREE.MeshStandardMaterial({ color: 0x3b4832, roughness: 0.52, metalness: 0.55 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x222720, roughness: 0.48, metalness: 0.75 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.26), odMat);
        box.position.y = 0.14;
        prop.add(box);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.28), odMat);
        lid.position.y = 0.29;
        prop.add(lid);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.05), darkMat);
        handle.position.y = 0.33;
        prop.add(handle);
        const stencil = new THREE.Mesh(
          new THREE.PlaneGeometry(0.28, 0.08),
          new THREE.MeshBasicMaterial({ color: 0xf0b429 })
        );
        stencil.position.set(0, 0.16, 0.132);
        prop.add(stencil);
        [-0.24, 0.24].forEach((cx) => {
          const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.08), darkMat);
          clasp.position.set(cx, 0.24, 0);
          prop.add(clasp);
        });
      } else if (pk.type === 'bandage') {
        // Realistic hard-shell white/green First-Aid kit with handle & crisp cross
        const caseMat = new THREE.MeshStandardMaterial({ color: 0xe6ece9, roughness: 0.48, metalness: 0.12 });
        const greenMat = new THREE.MeshBasicMaterial({ color: 0x16a34a });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x283034, roughness: 0.6, metalness: 0.4 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.28), caseMat);
        body.position.y = 0.07;
        prop.add(body);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), darkMat);
        handle.position.set(0, 0.07, 0.165);
        prop.add(handle);
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.055), greenMat);
        c1.position.set(0, 0.148, 0);
        prop.add(c1);
        const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.015, 0.16), greenMat);
        c2.position.set(0, 0.148, 0);
        prop.add(c2);
      } else if (pk.type === 'alcohol') {
        // Glass disinfectant bottle with tapered neck, cap & crisp label
        const glassMat = new THREE.MeshStandardMaterial({
          color: 0x38c9f5,
          roughness: 0.18,
          metalness: 0.2,
          transparent: true,
          opacity: 0.86
        });
        const labelMat = new THREE.MeshStandardMaterial({ color: 0xeef3f6, roughness: 0.78 });
        const capMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.28, 12), glassMat);
        body.position.y = 0.14;
        prop.add(body);
        const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.085, 0.09, 12), glassMat);
        shoulder.position.y = 0.32;
        prop.add(shoulder);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 10), capMat);
        cap.position.y = 0.385;
        prop.add(cap);
        const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.091, 0.093, 0.11, 12), labelMat);
        lbl.position.y = 0.14;
        prop.add(lbl);
      } else if (pk.type === 'rag') {
        // Rolled clean cotton gauze / cloth bundle with dark tie strap
        const clothMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.94 });
        const tieMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.85 });
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 12), clothMat);
        roll.rotation.z = Math.PI / 2;
        roll.position.y = 0.09;
        prop.add(roll);
        [-0.08, 0.08].forEach((tx) => {
          const tie = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.012, 6, 14), tieMat);
          tie.rotation.y = Math.PI / 2;
          tie.position.set(tx, 0.09, 0);
          prop.add(tie);
        });
      } else {
        // Red roadside signal flare tube with black strike cap + yellow collar
        const tubeMat = new THREE.MeshStandardMaterial({ color: 0xb82418, roughness: 0.45 });
        const capMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.65 });
        const bandMat = new THREE.MeshBasicMaterial({ color: 0xf0b429 });
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.38, 12), tubeMat);
        tube.rotation.z = Math.PI / 2;
        tube.rotation.y = 0.35;
        tube.position.y = 0.048;
        prop.add(tube);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.07, 12), capMat);
        cap.rotation.z = Math.PI / 2;
        cap.rotation.y = 0.35;
        cap.position.set(0.18, 0.048, -0.065);
        prop.add(cap);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.04, 12), bandMat);
        band.rotation.z = Math.PI / 2;
        band.rotation.y = 0.35;
        band.position.set(0.04, 0.048, -0.015);
        prop.add(band);
      }

      // Very subtle dim contact light so items are spotable in dark rooms without looking arcadey
      const hintLight = new THREE.PointLight(cfg.color, 1.4, 2.4, 2.0);
      hintLight.position.y = 0.4;
      prop.add(hintLight);

      g.add(prop);
      this.tagInteractable(prop, pk.id);
      this.scene.add(g);
      this.meshes.set(pk.id, { group: g, mesh: prop, data: pk, cfg });
    });
  }

  syncActive(activeIds) {
    const active = new Set(activeIds);
    for (const [id, entry] of this.meshes) {
      entry.group.visible = active.has(id);
    }
  }

  getById(id) {
    return this.meshes.get(id) || null;
  }

  getVisibleInteractables() {
    return this.interactableMeshes.filter((m) => {
      const e = this.meshes.get(m.userData.pickupId);
      return e && e.group.visible;
    });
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

  update() {
    // Grounded realistic props sit naturally without arcade spinning
  }
}
