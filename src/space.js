// Raum-Abfragen für alles, was sich bewegt: Kollisionsboxen in einem Raster, Bodenhöhe und Sichtlinien.
(() => {
  const CELL = 4;   // Meter pro Rasterfeld
  const HOLE = 5;   // … im Verzeichnis der Stollen
  const NONE = [];

  class Space {
    /** world: { colliders: Box3[], pits, terrain, caves } – die Arrays bleiben dieselben, der Inhalt wechselt mit der Map. */
    constructor(world) {
      this.world = world;
      this.count = -1;      // Anzahl Boxen beim letzten Aufbau
      this.version = 0;     // steigt mit jedem Aufbau; Zwischenspeicher prüfen damit, ob sie noch gelten
      this.run = 0;
    }

    /** Boxen wurden entfernt oder ausgetauscht: Raster beim nächsten Zugriff neu bauen. */
    dirty() {
      this.count = -1;
    }

    refresh() {
      const { colliders } = this.world;
      if (this.count === colliders.length) return;
      this.count = colliders.length;
      this.version++;
      this.half = Math.ceil(FPS.CONFIG.arena.half) + 8;
      this.size = Math.ceil((this.half * 2) / CELL);
      this.cells = Array.from({ length: this.size * this.size }, () => []);
      this.marks = new Map();
      for (const box of colliders) {
        this.marks.set(box, 0);
        this.each(box.min.x, box.min.z, box.max.x, box.max.z, (list) => { list.push(box); });
      }
    }

    index(v) {
      return Math.min(this.size - 1, Math.max(0, Math.floor((v + this.half) / CELL)));
    }

    each(x0, z0, x1, z1, visit) {
      const i1 = this.index(x1), j1 = this.index(z1);
      for (let j = this.index(z0); j <= j1; j++) for (let i = this.index(x0); i <= i1; i++) visit(this.cells[j * this.size + i]);
    }

    /** Alle Boxen, die das Rechteck berühren (jede einmal). */
    near(x0, z0, x1, z1) {
      this.refresh();
      const run = ++this.run;
      const found = [];
      this.each(x0, z0, x1, z1, (list) => {
        for (const box of list) {
          if (this.marks.get(box) === run) continue;
          this.marks.set(box, run);
          if (box.max.x >= x0 && box.min.x <= x1 && box.max.z >= z0 && box.min.z <= z1) found.push(box);
        }
      });
      return found;
    }

    /** Alle Stollen übereinander an dieser Stelle, der tiefste zuerst. */
    shafts(x, z) {
      const { caves } = this.world;
      if (this.dug !== caves[0] || this.dugCount !== caves.length) {   // Verzeichnis neu anlegen: Ränder liegen auf dem Raster
        Object.assign(this, { dug: caves[0], dugCount: caves.length, holes: new Map() });
        for (const c of [...caves].sort((a, b) => a.top - b.top)) {
          for (let j = Math.floor(c.z0 / HOLE); j <= Math.floor(c.z1 / HOLE); j++) for (let i = Math.floor(c.x0 / HOLE); i <= Math.floor(c.x1 / HOLE); i++) {
            const key = i * 4096 + j;
            if (!this.holes.has(key)) this.holes.set(key, []);
            this.holes.get(key).push(c);
          }
        }
      }
      const list = this.holes.get(Math.floor(x / HOLE) * 4096 + Math.floor(z / HOLE));
      return list ? list.filter((c) => x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) : NONE;
    }

    /** Stollen unter dem Gelände an dieser Stelle, wenn der Punkt unter seiner Decke liegt. */
    cave(x, z, y) {
      return this.shafts(x, z).find((c) => y < c.top);
    }

    /** Höhe des Bodens ohne Boxen: Gelände, Senke oder 0. y = von wo aus man schaut: unter dem Berg zählt der Stollenboden. */
    floor(x, z, y = Infinity) {
      const { pits, terrain, caves } = this.world;
      if (terrain) {
        const cave = caves.length && this.cave(x, z, y);
        return cave ? cave.y : terrain.height(x, z);
      }
      const pit = pits.find((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);   // Ränder zählen mit, sonst Lücke zwischen zwei Stollenstücken
      return pit ? -pit[4] : 0;
    }

    /** Oberste Fläche unter dem Punkt: Boden oder eine Box. */
    ground(x, y, z) {
      this.refresh();
      let best = this.floor(x, z, y);
      for (const { min, max } of this.cells[this.index(z) * this.size + this.index(x)]) {
        if (max.y <= y + 0.3 && max.y > best && x >= min.x && x <= max.x && z >= min.z && z <= max.z) best = max.y;
      }
      return best;
    }

    /** Steht zwischen zwei Punkten eine Wand oder ein Hügel? (viel billiger als ein Raycast auf die Szene) */
    blocked(a, b) {
      this.refresh();
      const dx = b.x - a.x || 1e-9, dy = b.y - a.y || 1e-9, dz = b.z - a.z || 1e-9;
      const { terrain } = this.world;
      const far = Math.hypot(dx, dz);
      if (terrain) {
        const n = Math.ceil(far / 1.5);
        for (let k = 1; k < n; k++) if (terrain.height(a.x + dx * k / n, a.z + dz * k / n) > a.y + dy * k / n && this.floor(a.x + dx * k / n, a.z + dz * k / n, a.y + dy * k / n) > a.y + dy * k / n) return true;
      }
      // Rasterfelder entlang der Strecke, das jeweils nächste ist das mit der kleineren Kreuzung
      const run = ++this.run;
      let i = this.index(a.x), j = this.index(a.z);
      const i1 = this.index(b.x), j1 = this.index(b.z);
      const si = Math.sign(dx), sj = Math.sign(dz);
      const stepX = CELL / Math.abs(dx), stepZ = CELL / Math.abs(dz);
      let nextX = ((i + (si > 0 ? 1 : 0)) * CELL - this.half - a.x) / dx;
      let nextZ = ((j + (sj > 0 ? 1 : 0)) * CELL - this.half - a.z) / dz;
      for (let guard = this.size * 2 + 2; guard > 0; guard--) {
        for (const box of this.cells[j * this.size + i]) {
          if (box.wire || this.marks.get(box) === run) continue;
          this.marks.set(box, run);
          const { min, max } = box;
          const x0 = (min.x - a.x) / dx, x1 = (max.x - a.x) / dx;
          const y0 = (min.y - a.y) / dy, y1 = (max.y - a.y) / dy;
          const z0 = (min.z - a.z) / dz, z1 = (max.z - a.z) / dz;
          const enter = Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1));
          if (enter <= Math.min(1, Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))) return true;
        }
        if (i === i1 && j === j1) return false;
        if (nextX < nextZ) { i += si; nextX += stepX; } else { j += sj; nextZ += stepZ; }
        if (i < 0 || j < 0 || i >= this.size || j >= this.size) return false;
      }
      return false;
    }
  }

  // Selbsttest: Raster liefert dasselbe wie der Vergleich mit jeder einzelnen Box.
  {
    const world = { colliders: [], pits: [[-10, -10, -5, -5, 4]], terrain: null, caves: [] };
    let seed = 7;
    const roll = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
    for (let k = 0; k < 60; k++) {
      const x = roll(-40, 40), z = roll(-40, 40);
      world.colliders.push(new THREE.Box3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + roll(0.3, 9), roll(0.5, 5), z + roll(0.3, 9))));
    }
    const space = new Space(world);
    const plain = (a, b) => {
      const dir = b.clone().sub(a);
      const ray = new THREE.Ray(a, dir.clone().normalize());
      return world.colliders.some((box) => box.containsPoint(a) || (ray.intersectBox(box, new THREE.Vector3())?.distanceTo(a) ?? Infinity) <= dir.length());
    };
    let same = true;
    for (let k = 0; k < 200; k++) {
      const a = new THREE.Vector3(roll(-44, 44), roll(0.2, 4), roll(-44, 44));
      const b = new THREE.Vector3(roll(-44, 44), roll(0.2, 4), roll(-44, 44));
      same = same && space.blocked(a, b) === plain(a, b);
      const x = a.x, z = a.z;
      same = same && space.near(x - 1, z - 1, x + 1, z + 1).length === world.colliders.filter((c) => c.max.x >= x - 1 && c.min.x <= x + 1 && c.max.z >= z - 1 && c.min.z <= z + 1).length;
    }
    console.assert(same && space.floor(-7, -7) === -4 && space.floor(0, 0) === 0, 'space: grid matches brute force');
    // Stollen durch einen 20 m hohen Berg: unten der Boden des Stollens, oben der Berg, daneben Fels
    const hill = new Space({ colliders: [], pits: [], terrain: { height: () => 20 }, caves: [{ x0: -2, z0: -30, x1: 2, z1: 30, y: 10, top: 14 }, { x0: -2, z0: -30, x1: 2, z1: 30, y: 0, top: 5 }] });
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    console.assert(hill.floor(0, 0, 1) === 0 && hill.floor(0, 0, 11) === 10 && hill.floor(0, 0, 15) === 20 && hill.floor(0, 0) === 20 && hill.floor(4, 0, 1) === 20
      && !hill.blocked(v(0, 1, -20), v(0, 1, 20)) && hill.blocked(v(0, 1, 0), v(8, 1, 0)) && !hill.blocked(v(0, 22, 0), v(8, 22, 0)), 'space: tunnel under a hill');
  }

  FPS.Space = Space;
})();
