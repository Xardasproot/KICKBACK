// Wegenetz für die Bots: aus den Kollisionsboxen der Map, ein Feld pro Meter, beliebig viele Ebenen übereinander.
(() => {
  const REACH = 0.36;       // halbe Körperbreite
  const BODY = 1.8;
  const STEP = 0.45;        // so hoch läuft man ohne Sprung
  const CLIMB = 1.9;        // so hoch zieht man sich hoch
  const DROP = 6;
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  class Nav {
    /** starts: Punkte [x, z], von denen aus das Netz erreichbar sein muss. low: darunter gilt ein Feld als Graben (oder undefined). */
    constructor(world, starts, low) {
      this.half = FPS.CONFIG.arena.half;
      this.size = Math.round(this.half * 2);
      this.colliders = world.colliders;
      this.low = low;
      this.boxes = Array.from({ length: this.size * this.size }, () => []);   // Boxen, die ein Körper in der Feldmitte berührt
      for (const box of world.colliders) {
        const [i0, i1] = this.range(box.min.x, box.max.x);
        const [j0, j1] = this.range(box.min.z, box.max.z);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.boxes[j * this.size + i].push(box);
      }
      this.first = new Int32Array(this.size * this.size + 1);   // Feld → erster Knoten
      this.cell = [];
      this.y = [];
      for (let c = 0; c < this.boxes.length; c++) {
        this.first[c] = this.y.length;
        const x = this.x(c), z = this.z(c);
        const pit = world.pits.find((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
        const tops = [pit ? -pit[4] : 0];
        for (const b of this.boxes[c]) if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) tops.push(b.max.y);
        tops.sort((a, b) => a - b);
        tops.forEach((y, k) => {
          if ((k && y - tops[k - 1] < 0.05) || !this.clear(c, y, y + BODY)) return;
          this.cell.push(c);
          this.y.push(y);
        });
      }
      this.first[this.boxes.length] = this.y.length;
      this.links = [];
      this.cost = new Float64Array(this.y.length);   // 32 Bit runden: gleiche Wege sähen kürzer aus und kämen endlos wieder dran
      this.from = new Int32Array(this.y.length);
      this.mark = new Int32Array(this.y.length);
      this.run = 0;
      this.open = this.flood(starts.map(([x, z]) => this.near(x, 0, z)).filter((n) => n >= 0));
    }

    range(min, max) {
      const top = this.size - 1;
      return [Math.max(0, Math.ceil(min - REACH + this.half - 0.5)), Math.min(top, Math.floor(max + REACH + this.half - 0.5))];
    }

    x(c) { return (c % this.size) - this.half + 0.5; }
    z(c) { return Math.floor(c / this.size) - this.half + 0.5; }
    /** Weltposition eines Knotens. */
    at(n) { return new THREE.Vector3(this.x(this.cell[n]), this.y[n], this.z(this.cell[n])); }

    /** Passt ein Körper zwischen y und top in das Feld? Niedrige Stufen zählen nicht. */
    clear(c, y, top) {
      return !this.boxes[c].some((b) => b.min.y < top - 0.01 && b.max.y > y + STEP);
    }

    /** Knoten im Feld c nahe der Höhe y (oder -1). */
    level(c, y, slack = STEP) {
      let best = -1;
      for (let n = this.first[c]; n < this.first[c + 1]; n++) if (Math.abs(this.y[n] - y) <= slack && (best < 0 || Math.abs(this.y[n] - y) < Math.abs(this.y[best] - y))) best = n;
      return best;
    }

    /** Nächster Knoten zu einem Punkt, notfalls ein paar Felder weiter. */
    near(x, y, z) {
      const ci = Math.floor(x + this.half), cj = Math.floor(z + this.half);
      let best = -1, least = Infinity;
      for (let r = 0; r <= 4 && best < 0; r++) {
        for (let j = cj - r; j <= cj + r; j++) {
          for (let i = ci - r; i <= ci + r; i++) {
            if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.size || j >= this.size) continue;
            const c = j * this.size + i;
            for (let n = this.first[c]; n < this.first[c + 1]; n++) {
              if (this.seen && !this.seen[n]) continue;   // unerreichbar, z. B. in einer Wand eingeschlossen
              const up = this.y[n] - y;
              if (up > 1 || up < -DROP) continue;
              const d = Math.hypot(this.x(c) - x, this.z(c) - z) + Math.abs(up) * 2;
              if (d < least) { least = d; best = n; }
            }
          }
        }
      }
      return best;
    }

    /** Nachbarn als [Knoten, Kosten, …], beim ersten Mal berechnet. */
    around(n) {
      if (this.links[n]) return this.links[n];
      const list = [];
      const c = this.cell[n], y = this.y[n];
      const i = c % this.size, j = Math.floor(c / this.size);
      const walk = [];
      SIDES.forEach(([di, dj], k) => {
        const a = i + di, b = j + dj;
        walk[k] = -1;
        if (a < 0 || b < 0 || a >= this.size || b >= this.size) return;
        const next = b * this.size + a;
        for (let m = this.first[next]; m < this.first[next + 1]; m++) {
          const up = this.y[m] - y;
          if (Math.abs(up) <= STEP) { walk[k] = m; list.push(m, 1); }
          else if (up > 0 && up <= CLIMB && this.clear(c, this.y[m], this.y[m] + BODY) && this.clear(c, y, this.y[m] + BODY)) list.push(m, 5 + up);
          else if (up < 0 && up >= -DROP && this.clear(next, this.y[m], y + BODY)) list.push(m, 1.5 - up * 0.4);
        }
      });
      for (const [p, q] of [[0, 2], [0, 3], [1, 2], [1, 3]]) {   // schräg nur, wenn beide Seiten frei sind
        if (walk[p] < 0 || walk[q] < 0) continue;
        const m = this.level(c + SIDES[p][0] + SIDES[q][1] * this.size, y);
        if (m >= 0) list.push(m, 1.42);
      }
      return (this.links[n] = list);
    }

    flood(queue) {
      const seen = this.seen = new Uint8Array(this.y.length);
      for (const n of queue) seen[n] = 1;
      for (let k = 0; k < queue.length; k++) {
        const links = this.around(queue[k]);
        for (let e = 0; e < links.length; e += 2) if (!seen[links[e]]) { seen[links[e]] = 1; queue.push(links[e]); }
      }
      return queue;
    }

    /** Zufälliger erreichbarer Punkt. */
    random() {
      return this.open[Math.floor(Math.random() * this.open.length)];
    }

    /** Weg von Knoten a nach b als Liste von Punkten (A*), null wenn es keinen gibt. */
    path(a, b) {
      if (a < 0 || b < 0) return null;
      const { cost, from, mark } = this;
      const run = ++this.run;
      const gx = this.x(this.cell[b]), gz = this.z(this.cell[b]);
      const guess = (n) => Math.hypot(this.x(this.cell[n]) - gx, this.z(this.cell[n]) - gz) * 1.15;
      const heap = [], rank = [];   // binärer Heap: Knoten und ihr Wert
      const put = (n, r) => {
        let k = heap.length;
        while (k > 0) {
          const up = (k - 1) >> 1;
          if (rank[up] <= r) break;
          heap[k] = heap[up]; rank[k] = rank[up];
          k = up;
        }
        heap[k] = n; rank[k] = r;
      };
      const take = () => {
        const top = heap[0], n = heap.pop(), r = rank.pop();
        if (heap.length) {
          let k = 0;
          for (;;) {
            let kid = 2 * k + 1;
            if (kid >= heap.length) break;
            if (kid + 1 < heap.length && rank[kid + 1] < rank[kid]) kid++;
            if (rank[kid] >= r) break;
            heap[k] = heap[kid]; rank[k] = rank[kid];
            k = kid;
          }
          heap[k] = n; rank[k] = r;
        }
        return top;
      };
      mark[a] = run; cost[a] = 0; from[a] = -1;
      put(a, 0);
      while (heap.length) {
        const n = take();
        if (n === b) {
          const list = [];
          for (let k = b; k >= 0; k = from[k]) list.push(this.at(k));
          return list.reverse();
        }
        const links = this.around(n);
        for (let e = 0; e < links.length; e += 2) {
          const m = links[e];
          const c = cost[n] + links[e + 1] * (this.low !== undefined && this.y[m] > this.low ? 2.2 : 1);   // offenes Feld meiden
          if (mark[m] === run && cost[m] <= c) continue;
          mark[m] = run; cost[m] = c; from[m] = n;
          put(m, c + guess(m));
        }
      }
      return null;
    }

    /** Steht zwischen zwei Punkten eine Wand? (nur Kollisionsboxen, viel billiger als ein Raycast auf die Szene) */
    blocked(a, b) {
      const dx = b.x - a.x || 1e-9, dy = b.y - a.y || 1e-9, dz = b.z - a.z || 1e-9;
      for (const box of this.colliders) {
        if (box.wire) continue;
        const { min, max } = box;
        const x0 = (min.x - a.x) / dx, x1 = (max.x - a.x) / dx;
        const y0 = (min.y - a.y) / dy, y1 = (max.y - a.y) / dy;
        const z0 = (min.z - a.z) / dz, z1 = (max.z - a.z) / dz;
        const near = Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1));
        if (near <= Math.min(1, Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))) return true;
      }
      return false;
    }
  }

  // Selbsttest: um eine hohe Mauer herum, über eine niedrige Kiste drüber.
  {
    const half = FPS.CONFIG.arena.half;
    FPS.CONFIG.arena.half = 5;
    const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    const nav = new Nav({ colliders: [box(-0.3, 0, -5, 0.3, 4, 3)], pits: [] }, [[-4, 0]]);
    const way = nav.path(nav.near(-3, 0, 0), nav.near(3, 0, 0));
    console.assert(way && way.some((p) => p.z > 3) && nav.blocked(new THREE.Vector3(-3, 1, 0), new THREE.Vector3(3, 1, 0)), 'nav: around a wall');
    const low = new Nav({ colliders: [box(-1, 0, -5, 1, 1, 5)], pits: [] }, [[-4, 0]]);
    console.assert(low.path(low.near(-3, 0, 0), low.near(3, 0, 0)).some((p) => p.y === 1), 'nav: over a crate');
    FPS.CONFIG.arena.half = half;
  }

  FPS.Nav = Nav;
})();
