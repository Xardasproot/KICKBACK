// Zerstörbares: Hauswände, Zäune und Bäume. Jede Explosion, die ein Spieler sieht, bricht bei ihm dieselben Teile;
// der Host gleicht die Liste alle paar Sekunden ab, damit niemand gegen eine Wand läuft, die es nur bei ihm noch gibt.
(() => {
  const { flat, rand, smooth } = FPS.util;
  const SYNC = 4;
  const GEOMETRY = {
    box: () => new THREE.BoxGeometry(1, 1, 1),
    trunk: () => new THREE.CylinderGeometry(0.7, 1, 1, 6).translate(0, 0.5, 0),
    cone: () => new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0),
    ball: () => new THREE.IcosahedronGeometry(1, 0)
  };

  class Breakables {
    constructor(world) {
      this.world = world;
      this.list = [];
      this.pools = new Map();   // Form + Farbe → { matrices, mesh }
      this.falling = [];
      this.timer = 0;
      this.changed = false;
    }

    clear() {
      this.list = [];
      this.pools.clear();
      this.falling = [];
      this.changed = false;
      this.shut = new Set();   // Wegfelder (1 m, wie in nav.js) auf gebrochenem Eis: Bots gehen außen herum
    }

    /**
     * kind: 'wall' | 'tree' | 'ice'. parts: [{ shape, color, matrix }], hits: Meshes für Kugeln (unsichtbar), boxes: Kollision.
     * at: Mittelpunkt, size: halbe Ausdehnung (für die Druckwelle), tough: nur Explosionen ab diesem Radius.
     */
    add({ kind, parts, boxes, at, size = 1, tough = 0, color = parts[0].color }) {
      const item = { id: this.list.length, kind, at, size, tough, color, broken: false, boxes, hits: [], slots: [] };
      for (const { shape, color: c, matrix } of parts) {
        const key = `${shape}${c}`;
        if (!this.pools.has(key)) this.pools.set(key, { shape, color: c, matrices: [] });
        const pool = this.pools.get(key);
        item.slots.push([pool, pool.matrices.push(matrix) - 1]);
      }
      const { world } = this;
      for (const box of boxes) {
        world.colliders.push(box);
        const size3 = box.getSize(new THREE.Vector3());
        const hit = new THREE.Mesh(new THREE.BoxGeometry(size3.x, size3.y, size3.z), flat(color));
        box.getCenter(hit.position);
        hit.visible = false;                 // zu sehen ist das InstancedMesh, dieses hier fängt nur Kugeln
        hit.userData.breakable = item;
        world.root.add(hit);
        world.solids.push(hit);
        item.hits.push(hit);
      }
      this.list.push(item);
      return item;
    }

    /** Achsparalleler Block als zerstörbares Teil. boxes: [[x, y, z, w, h, d], …], y = Unterkante. */
    wall(boxes, color, tough = 0) {
      const all = new THREE.Box3();
      const parts = [], shapes = [];
      for (const [x, y, z, w, h, d] of boxes) {
        const box = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
        all.union(box);
        shapes.push(box);
        parts.push({ shape: 'box', color, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)) });
      }
      const size = all.getSize(new THREE.Vector3());
      return this.add({ kind: 'wall', parts, boxes: shapes, at: all.getCenter(new THREE.Vector3()), size: Math.max(size.x, size.z) / 2, tough });
    }

    /** Baum: Stamm und Krone, fällt vom Einschlag weg um. */
    tree(x, y, z, s, turn, { pine = true, trunk = 0x5a4330, crown = 0x3f6b3a } = {}) {
      const base = new THREE.Vector3(x, y - 0.2, z);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      const part = (shape, color, dy, w, h) => ({ shape, color, matrix: new THREE.Matrix4().compose(base.clone().setY(base.y + dy), q, new THREE.Vector3(w, h, w)) });
      const parts = [part('trunk', trunk, 0, 0.24 * s, (pine ? 3.4 : 2.8) * s)];
      if (pine) parts.push(part('cone', crown, 1.5 * s, 1.7 * s, 3 * s), part('cone', crown, 3.3 * s, 1.25 * s, 2.6 * s));
      else parts.push(part('ball', crown, 3.5 * s, 1.7 * s, 1.5 * s), part('ball', crown, 4.6 * s, 1.1 * s, 1 * s));
      const r = 0.24 * s;
      const box = new THREE.Box3(new THREE.Vector3(x - r, y - 0.2, z - r), new THREE.Vector3(x + r, y + 3 * s, z + r));
      const item = this.add({ kind: 'tree', parts, boxes: [box], at: new THREE.Vector3(x, y + 1, z), size: r });
      item.base = base;
      item.height = 5 * s;
      return item;
    }

    /** Nach dem Aufbau der Map: alle Teile gleicher Form und Farbe in ein InstancedMesh. */
    bake() {
      for (const pool of this.pools.values()) {
        pool.mesh = new THREE.InstancedMesh(GEOMETRY[pool.shape](), flat(pool.color), pool.matrices.length);
        pool.matrices.forEach((m, i) => pool.mesh.setMatrixAt(i, m));
        pool.mesh.castShadow = pool.mesh.receiveShadow = true;
        pool.mesh.userData.pool = true;
        this.world.root.add(pool.mesh);
      }
    }

    /** Teil zerstören. from: Punkt der Explosion (Bäume fallen davon weg), quiet: ohne Splitter (Abgleich). */
    break(item, from = null, quiet = false) {
      if (item.broken) return;
      item.broken = this.changed = true;
      const { world } = this;
      for (const box of item.boxes) world.colliders.splice(world.colliders.indexOf(box), 1);
      world.space.dirty();
      for (const hit of item.hits) {
        world.solids.splice(world.solids.indexOf(hit), 1);
        hit.removeFromParent();
        hit.geometry.dispose();
      }
      if (item.kind === 'tree') {
        const away = from ? item.at.clone().sub(from).setY(0) : new THREE.Vector3(1, 0, 0);
        if (away.lengthSq() < 0.01) away.set(1, 0, 0);
        const axis = new THREE.Vector3(away.z, 0, -away.x).normalize();
        this.falling.push({ item, axis, t: quiet ? 1 : 0, start: item.slots.map(([pool, i]) => pool.matrices[i].clone()) });
      } else {
        if (item.kind === 'ice') {
          const { half } = FPS.CONFIG.arena, size = Math.floor(half * 2);
          for (const { min, max } of item.boxes) for (let z = min.z - 0.4; z < max.z + 0.9; z++) for (let x = min.x - 0.4; x < max.x + 0.9; x++) this.shut.add(Math.floor(z + half) * size + Math.floor(x + half));
        }
        for (const [pool, i] of item.slots) {
          pool.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
          pool.mesh.instanceMatrix.needsUpdate = true;
        }
      }
      if (!quiet && this.onBreak) this.onBreak(item, from);
    }

    /** Explosion: bricht alles in Reichweite. */
    blast(point, radius) {
      if (radius < 3) return;
      const reach = Math.min(radius, 14) * 0.55;
      for (const item of this.list) {
        if (item.broken || radius < item.tough) continue;
        const dx = item.at.x - point.x, dz = item.at.z - point.z, dy = item.at.y - point.y;
        if (Math.hypot(dx, dy, dz) < reach + item.size) this.break(item, point);
      }
    }

    /** Fahrzeuge walzen nieder, was im Umkreis steht. power 0: nur Zäune, 1: auch Bäume, 2: auch Hauswände. */
    crush(x, y, z, r, power) {
      for (const item of this.list) {
        if (item.broken || (!item.soft && (item.kind === 'tree' || item.kind === 'ice' ? power < 1 : power < 2 || item.tough > 4))) continue;
        if (Math.hypot(item.at.x - x, item.at.z - z) < r + item.size && Math.abs(item.at.y - y) < 3) this.break(item, new THREE.Vector3(x, y, z));
      }
    }

    get brokenIds() {
      return this.list.filter((i) => i.broken).map((i) => i.id);
    }

    /** Liste vom Host (aus dem Netz: prüfen). */
    receive(ids) {
      if (!Array.isArray(ids) || ids.length > this.list.length) return;
      for (const id of ids) if (Number.isInteger(id) && this.list[id]) this.break(this.list[id], null, true);
    }

    /** share(ids): Host schickt die Liste an alle. */
    update(dt, share) {
      const m = new THREE.Matrix4();
      const turn = new THREE.Matrix4();
      for (const f of [...this.falling]) {
        f.t = Math.min(1, f.t + dt / 1.5);
        const angle = smooth(f.t) * f.t * 1.5;    // langsam los, dann schneller
        const { x, y, z } = f.item.base;
        turn.makeTranslation(x, y, z).multiply(m.makeRotationAxis(f.axis, angle)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
        f.item.slots.forEach(([pool, i], k) => {
          pool.mesh.setMatrixAt(i, m.multiplyMatrices(turn, f.start[k]));
          pool.mesh.instanceMatrix.needsUpdate = true;
        });
        if (f.t >= 1) this.falling.splice(this.falling.indexOf(f), 1);
      }
      this.timer -= dt;
      if (share && this.timer <= 0) {
        this.timer = SYNC;
        const ids = this.brokenIds;
        if (ids.length) share(ids);
      }
    }
  }

  FPS.Breakables = Breakables;
})();
