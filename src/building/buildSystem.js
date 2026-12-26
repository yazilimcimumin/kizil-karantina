import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

export const BUILD_PIECES = [
  { id: 'wood_wall', label: 'AHŞAP DUVAR', hp: 140, costWood: 2, costScrap: 0, w: 3.6, h: 2.8, d: 0.3, color: 0x7c5434 },
  { id: 'metal_wall', label: 'METAL DUVAR', hp: 280, costWood: 0, costScrap: 3, w: 3.6, h: 2.9, d: 0.32, color: 0x4b555e },
  { id: 'floor', label: 'PLATFORM ZEMİN', hp: 160, costWood: 2, costScrap: 0, w: 4.0, h: 0.28, d: 4.0, color: 0x6e4e35 },
  { id: 'door_barricade', label: 'BARİKAT', hp: 220, costWood: 2, costScrap: 1, w: 3.0, h: 2.2, d: 0.4, color: 0x8a5d36 },
  { id: 'sandbag', label: 'KUM TORBASI + TEL', hp: 240, costWood: 0, costScrap: 2, w: 3.2, h: 1.2, d: 0.9, color: 0x756850 },
  { id: 'base_core', label: 'ÜS ÇEKİRDEĞİ', hp: 500, costWood: 2, costScrap: 4, w: 1.4, h: 4.8, d: 1.4, color: 0x38e8c6 },
  { id: 'turret', label: 'PROJEKTÖR + TARET', hp: 180, costWood: 0, costScrap: 4, w: 0.9, h: 1.8, d: 0.9, color: 0xf0b429 }
];

export class BuildSystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.selectedIndex = 0;
    this.rotationY = 0;
    this.canPlace = false;
    this.previewPos = new THREE.Vector3();

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.meshes = new Map(); // id -> { group, data, mat }
    this.ghostMatValid = new THREE.MeshBasicMaterial({
      color: 0x42e695,
      transparent: true,
      opacity: 0.45,
      wireframe: false
    });
    this.ghostMatInvalid = new THREE.MeshBasicMaterial({
      color: 0xff2a3c,
      transparent: true,
      opacity: 0.45
    });

    this.ghostMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.8, 0.3),
      this.ghostMatValid
    );
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
  }

  get selectedPiece() {
    return BUILD_PIECES[this.selectedIndex] || BUILD_PIECES[0];
  }

  setActive(active) {
    this.active = !!active;
    this.ghostMesh.visible = this.active;
    if (this.active) this.refreshGhostGeometry();
  }

  toggle() {
    this.setActive(!this.active);
    return this.active;
  }

  selectIndex(idx) {
    this.selectedIndex = ((idx % BUILD_PIECES.length) + BUILD_PIECES.length) % BUILD_PIECES.length;
    this.refreshGhostGeometry();
  }

  rotate(deltaRad) {
    this.rotationY += deltaRad;
  }

  refreshGhostGeometry() {
    const p = this.selectedPiece;
    this.ghostMesh.geometry.dispose();
    this.ghostMesh.geometry = new THREE.BoxGeometry(p.w, p.h, p.d);
  }

  updatePreview(camera, supplies) {
    if (!this.active) return;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    dir.normalize();

    const p = this.selectedPiece;
    const x = camera.position.x + dir.x * 5.2;
    const z = camera.position.z + dir.z * 5.2;
    const y = getTerrainHeight(x, z) + p.h * 0.5;

    this.previewPos.set(x, y, z);
    this.ghostMesh.position.copy(this.previewPos);
    this.ghostMesh.rotation.y = this.rotationY;

    const hasWood = (supplies?.wood ?? 0) >= p.costWood;
    const hasScrap = (supplies?.scrap ?? 0) >= p.costScrap;
    this.canPlace = hasWood && hasScrap;
    this.ghostMesh.material = this.canPlace ? this.ghostMatValid : this.ghostMatInvalid;
  }

  buildPieceGroup(st) {
    const cfg = BUILD_PIECES.find((b) => b.id === st.type) || BUILD_PIECES[0];
    const grp = new THREE.Group();
    grp.position.set(st.x, st.y, st.z);
    grp.rotation.y = st.yaw || 0;

    const mat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: st.type === 'metal_wall' || st.type === 'turret' ? 0.45 : 0.85,
      metalness: st.type === 'metal_wall' || st.type === 'turret' ? 0.72 : 0.08
    });

    if (st.type === 'base_core') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x262c32, metalness: 0.75 }));
      base.position.y = -1.8;
      grp.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 4.8, 8), new THREE.MeshStandardMaterial({ color: 0x555e66, metalness: 0.85 }));
      grp.add(pole);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38e8c6 }));
      beacon.position.y = 2.45;
      grp.add(beacon);
      const glow = new THREE.PointLight(0x38e8c6, 28, 28, 1.2);
      glow.position.y = 2.3;
      grp.add(glow);
    } else if (st.type === 'turret') {
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.46, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x252a30, metalness: 0.8 }));
      tripod.position.y = -0.35;
      grp.add(tripod);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.7), mat);
      head.position.y = 0.35;
      grp.add(head);
      const lamp = new THREE.SpotLight(0xfff0c8, 36, 28, Math.PI * 0.28, 0.5, 1.2);
      lamp.position.set(0, 0.4, -0.4);
      lamp.target.position.set(0, 0, -14);
      grp.add(lamp, lamp.target);
    } else if (st.type === 'sandbag') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), mat);
      grp.add(wall);
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 5, 16), new THREE.MeshStandardMaterial({ color: 0x3b4044, wireframe: true, metalness: 0.85 }));
      wire.rotation.x = Math.PI / 2;
      wire.position.set(0, cfg.h * 0.5 + 0.18, 0);
      grp.add(wire);
    } else {
      const main = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), mat);
      main.castShadow = true;
      main.receiveShadow = true;
      grp.add(main);
    }

    return { group: grp, mat, data: { ...st } };
  }

  syncStructures(list = []) {
    const alive = new Set();
    for (const st of list) {
      alive.add(st.id);
      const existing = this.meshes.get(st.id);
      if (existing) {
        existing.data = { ...st };
        // Tint slightly darker/redder when damaged
        const ratio = st.hp / Math.max(1, st.maxHp);
        existing.mat.emissive.setHex(ratio < 0.4 ? 0x330808 : 0x000000);
        continue;
      }
      const built = this.buildPieceGroup(st);
      this.root.add(built.group);
      this.meshes.set(st.id, built);
    }
    for (const [id, entry] of this.meshes) {
      if (!alive.has(id)) {
        this.root.remove(entry.group);
        this.meshes.delete(id);
      }
    }
  }

  findNearestDamaged(x, z, maxDist = 4.2) {
    let best = null;
    let bestD = maxDist;
    for (const entry of this.meshes.values()) {
      const st = entry.data;
      if (st.hp >= st.maxHp) continue;
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  clear() {
    for (const entry of this.meshes.values()) {
      this.root.remove(entry.group);
    }
    this.meshes.clear();
  }
}
