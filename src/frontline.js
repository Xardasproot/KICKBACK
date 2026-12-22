// FRONTLINE (240 × 240 m): Schützengräben für den Realistic-Modus. Das Gelände ist ein Höhenraster aus 2-m-Feldern,
// eine Einheit = 0,4 m (so hoch steigt man ohne Sprung). 4 = Boden, 0 = Grabensohle, 1 = Schützenauftritt.
(() => {
  const { flat } = FPS.util;
  const HALF = 120;
  const CELL = 2;
  const N = (HALF * 2) / CELL;
  const UNIT = 0.4;
  const GROUND = 4;
  const TOP = GROUND * UNIT;   // Höhe der Erdoberfläche über der Grabensohle

  const MUD = [0x6e5d45, 0x77654b, 0x65553f];
  const GRASS = [0x6f7a48, 0x67724a];
  const CRATER = 0x54462f;
  const PLANK = 0x8a6a45;
  const PLANK_DARK = 0x6d5236;
  const BAG = 0xb9a678;
  const STEEL = 0x4a5058;
  const RUST = 0x7a4a2c;
  const BRICK = 0x9a5a45;
  const PLASTER = 0xb8ab90;
  const DECO = { collide: false, solid: false };

  /** Fester Zufall: die Map muss bei allen Spielern gleich aussehen. */
  function dice(seed) {
    return (a = 0, b = 1) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return a + (seed / 4294967296) * (b - a);
    };
  }

  /** Bleibt in den Spaßmodi eben und leer: Fußballplatz und die Plätze der Kanonen (frontline-fun.js). Sonst liegen dort Krater und Deckung. */
  const CANNONS = [[-28, 53], [29, 53]];
  const kept = (x, z) => FPS.fun && ((Math.abs(x) < 14 && Math.abs(z) < 24) || CANNONS.some(([a, b]) => [1, -1].some((s) => Math.hypot(x - s * a, z - s * b) < 4)));

  /** Höhenraster malen. Alles wird punktsymmetrisch gespiegelt: Süden (z > 0) = Rot, Norden = Blau. */
  function layout() {
    const grid = new Uint8Array(N * N).fill(GROUND);
    const cell = (v) => Math.round((v + HALF) / CELL);
    const paint = (x0, z0, x1, z1, h) => {
      for (const s of [1, -1]) {
        const [a, b] = s > 0 ? [x0, x1] : [-x1, -x0];
        const [c, d] = s > 0 ? [z0, z1] : [-z1, -z0];
        for (let j = cell(c); j < cell(d); j++) for (let i = cell(a); i < cell(b); i++) grid[j * N + i] = h;
      }
    };
    const steps = [];   // Schützenauftritte [x0, x1, z] (Süden), z = Kante zum Gegner
    const nests = [];   // MG-Stellungen [x, z]

    // Vorderer Graben im Zickzack: 14 Stücke, abwechselnd bei z 28 und 34
    for (let k = 0; k < 14; k++) {
      const x = -112 + k * 16;
      const z = k % 2 ? 34 : 28;
      paint(x, z, x + 16, z + 2, 0);
      paint(x + 2, z - 2, x + 12, z, 1);
      steps.push([x + 2, x + 12, z - 2]);
      if (k === 4 || k === 9) {
        paint(x + 6, z - 2, x + 8, z, 2);
        nests.push([x + 7, z - 2]);
      }
    }
    for (let k = 0; k < 14; k++) paint(-98 + k * 16, 28, -96 + k * 16, 36, 0);
    // Zweite Linie und hinterer Graben
    paint(-98, 62, 98, 64, 0);
    for (const x of [-90, -46, -8, 34, 82]) {
      paint(x, 60, x + 10, 62, 1);
      steps.push([x, x + 10, 60]);
    }
    paint(-72, 90, 72, 92, 0);
    // Verbindungsgräben mit Knick
    for (const x of [-82, -18, 14, 78]) {
      paint(x, 36, x + 2, 50, 0);
      paint(x, 48, x + 6, 50, 0);
      paint(x + 4, 48, x + 6, 62, 0);
    }
    for (const x of [-52, -20, 20, 48]) {
      paint(x, 64, x + 2, 78, 0);
      paint(x, 76, x + 6, 78, 0);
      paint(x + 4, 76, x + 6, 90, 0);
    }
    // Spawn-Höfe und Geschützstellungen
    for (const x of [-46, -6, 34]) paint(x, 92, x + 12, 104, 0);
    for (const x of [-66, 56]) paint(x, 82, x + 10, 94, 0);
    // Ausstiege nach oben: vier Stufen
    for (const [x, z] of [[-98, 28], [-50, 28], [-2, 28], [46, 28], [94, 28], [-34, 60], [22, 60], [-32, 90], [28, 90]]) {
      paint(x, z - 2, x + 2, z, 1);
      paint(x, z - 4, x + 2, z - 2, 2);
      paint(x, z - 6, x + 2, z - 4, 3);
    }
    // Hohlweg zwischen den vorderen Gräben (beide Flanken)
    paint(62, -28, 66, 28, 0);
    paint(64, 10, 66, 14, 1);
    paint(62, -18, 64, -14, 1);
    paint(30, -34, 32, 28, 0);   // überdachter Gang quer durchs Niemandsland

    // Krater und Hügel, nur auf unberührtem Boden
    const roll = dice(1916);
    const flatAt = (ci, cj, r) => {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1 || grid[j * N + i] !== GROUND || kept((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF)) return false;
      return true;
    };
    const round = (ci, cj, r, height) => {
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          const ring = Math.floor(r + 0.6 - Math.hypot(i, j));   // 0 = Rand
          if (ring < 0) continue;
          const h = height(ring);
          grid[(cj + j) * N + ci + i] = h;
          grid[(N - 1 - cj - j) * N + N - 1 - ci - i] = h;
        }
      }
    };
    // Großer Krater in der Mitte (King of the Hill). Gerades Raster: die Mitte liegt auf einer Feldecke.
    for (let j = -5; j < 5; j++) {
      for (let i = -5; i < 5; i++) {
        const d = Math.hypot(i + 0.5, j + 0.5);
        if (d < 5.2) grid[(N / 2 + j) * N + N / 2 + i] = d < 2.6 ? 1 : d < 3.9 ? 2 : 3;
      }
    }
    const craters = [];
    const scatter = (count, x0, x1, z0, z1, up) => {
      for (let n = 0, tries = 0; n < count && tries < 400; tries++) {
        const r = Math.round(roll(1, up ? 2.4 : 3.4));
        const ci = Math.floor((roll(x0, x1) + HALF) / CELL);
        const cj = Math.floor((roll(z0, z1) + HALF) / CELL);
        if (!flatAt(ci, cj, r + 1)) continue;
        round(ci, cj, r, (ring) => (up ? GROUND + 1 + Math.min(2, ring) : Math.max(1, GROUND - 1 - ring)));
        if (!up && r > 1) craters.push([(ci + 0.5) * CELL - HALF, (cj + 0.5) * CELL - HALF, Math.max(1, GROUND - 1 - r) * UNIT]);
        n++;
      }
    };
    scatter(17, -56, 56, 4, 24, false);
    scatter(6, -56, 56, 5, 22, true);
    scatter(9, -100, 100, 38, 58, false);
    scatter(8, -100, 100, 66, 88, false);
    scatter(5, -100, 100, 66, 88, true);
    return { grid, steps, nests, craters };
  }

  function build(w) {
    const { grid, steps, nests, craters } = layout();
    const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? GROUND : grid[j * N + i]);
    const ground = (x, z) => at(Math.floor((x + HALF) / CELL), Math.floor((z + HALF) / CELL)) * UNIT;
    const roll = dice(77);
    /** Baustein zweimal aufstellen: Süden und um die Mitte gedreht. s = 1 / -1. */
    const both = (build) => { build(1); build(-1); };
    /** Beliebige Form als feste Kulisse; turn = Drehung. */
    const prop = (geometry, color, x, y, z, turn = [0, 0, 0], solid = true) => {
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.userData.still = true;
      w.root.add(mesh);
      if (solid) w.solids.push(mesh);
      return mesh;
    };
    const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const collider = (x, y, z, sx, sy, sz, wire = false) => {
      const box = new THREE.Box3(new THREE.Vector3(x - sx / 2, y, z - sz / 2), new THREE.Vector3(x + sx / 2, y + sy, z + sz / 2));
      box.wire = wire;   // Stacheldraht: hält Spieler auf, aber weder Kugeln noch Blicke
      w.colliders.push(box);
    };

    // ---------- Gelände: gleich hohe Felder zu großen Quadern zusammenfassen ----------
    const done = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const h = at(i, j);
        if (!h || done[j * N + i]) continue;
        let a = 1;
        while (a < 6 && i + a < N && at(i + a, j) === h && !done[j * N + i + a]) a++;
        let b = 1;
        const row = (jj) => { for (let k = 0; k < a; k++) if (jj >= N || at(i + k, jj) !== h || done[jj * N + i + k]) return false; return true; };
        while (b < 6 && row(j + b)) b++;
        for (let q = 0; q < b; q++) for (let k = 0; k < a; k++) done[(j + q) * N + i + k] = 1;
        const pick = Math.floor(roll(0, 97));
        const far = Math.abs(j - N / 2) > 20;   // hinter dem vorderen Graben wächst noch Gras
        const color = h === GROUND ? (far && pick % 3 ? GRASS[pick % 2] : MUD[pick % 3]) : h > GROUND ? MUD[h % 3] : h === 1 ? PLANK_DARK : CRATER;
        w.box((i + a / 2) * CELL - HALF, 0, (j + b / 2) * CELL - HALF, a * CELL, h * UNIT, b * CELL, color);
      }
    }
    w.addFloor(0x5b4c38, 0x4f4230, 0x67724a);

    // Bretterwände an den Grabenkanten (nur Optik)
    const runs = (test, emit) => {
      for (let a = 0; a < N;) {
        if (!test(a)) { a++; continue; }
        let b = a + 1;
        while (b < N && test(b)) b++;
        emit(a * CELL - HALF, b * CELL - HALF);
        a = b;
      }
    };
    for (let q = 0; q < N; q++) {
      for (const d of [-1, 1]) {
        const edge = (q + (d > 0 ? 1 : 0)) * CELL - HALF - d * 0.04;
        const panel = (a, b, along) => {
          for (const [y, h, color] of [[0.12, 0.3, PLANK_DARK], [0.5, 0.3, PLANK], [0.88, 0.3, PLANK_DARK], [1.24, 0.26, PLANK]]) {
            if (along) w.box((a + b) / 2, y, edge, b - a, h, 0.07, color, DECO);
            else w.box(edge, y, (a + b) / 2, 0.07, h, b - a, color, DECO);
          }
          for (let p = a + 1; p < b; p += 4) {
            if (along) w.box(p, 0, edge - d * 0.05, 0.14, 1.62, 0.1, 0x4c3a27, DECO);
            else w.box(edge - d * 0.05, 0, p, 0.1, 1.62, 0.14, 0x4c3a27, DECO);
          }
        };
        runs((i) => at(i, q) === 0 && at(i, q + d) === GROUND, (a, b) => panel(a, b, true));
        runs((j) => at(q, j) === 0 && at(q + d, j) === GROUND, (a, b) => panel(a, b, false));
      }
    }

    // ---------- Bausteine ----------
    /** Sandsack-Mauer. */
    const bags = (x, y, z, sx, sz, h) => {
      w.box(x, y, z, sx, h, sz, BAG);
      const long = sx > sz;
      for (let r = 0; r * 0.28 < h - 0.05; r++) {
        for (let p = -(long ? sx : sz) / 2 + (r % 2 ? 0.7 : 0.35); p < (long ? sx : sz) / 2; p += 0.7) {
          const mesh = w.box(x + (long ? p : 0), y + r * 0.28 + 0.01, z + (long ? 0 : p), long ? 0.64 : sx + 0.14, 0.25, long ? sz + 0.14 : 0.64, r % 2 ? 0xc4b286 : 0xa9966a, DECO);
          mesh.rotation.y = roll(-0.06, 0.06);
        }
      }
    };
    const wire = (x0, x1, z) => {
      for (let x = x0; x < x1; x += CELL) {
        if (ground(x + 1, z) !== TOP) continue;
        for (const lean of [-0.6, 0.6]) prop(B(0.08, 1.3, 0.08), 0x5c4630, x + 1, TOP + 0.5, z, [lean, 0, 0], false);
        for (const [y, dz] of [[0.35, -0.3], [0.35, 0.3], [0.7, 0], [1, -0.22], [1, 0.22]]) prop(B(CELL, 0.03, 0.03), 0x8a8078, x + 1, TOP + y, z + dz, [0, roll(-0.05, 0.05), roll(-0.07, 0.07)], false);
        collider(x + 1, TOP, z, CELL, 0.95, 0.8, true);
      }
    };
    const tree = (x, z) => {
      const y = ground(x, z);
      const h = roll(2.6, 6);
      const lean = roll(-0.12, 0.12);
      prop(new THREE.CylinderGeometry(0.1, 0.26, h, 6), 0x4a3a2a, x, y + h / 2, z, [lean, 0, lean]);
      for (let k = 0; k < 3; k++) {
        const a = roll(0, 6.28);
        prop(new THREE.CylinderGeometry(0.03, 0.08, 1.4, 4), 0x43342a, x + Math.cos(a) * 0.5, y + h * roll(0.55, 0.95), z + Math.sin(a) * 0.5, [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], false);
      }
      collider(x, y, z, 0.44, h, 0.44);
    };
    const hedgehog = (x, z) => {
      const y = ground(x, z);
      const turn = roll(0, 1.5);
      for (const [rx, rz] of [[0.75, 0], [-0.75, 0.5], [0, 0.95]]) prop(B(0.14, 2.1, 0.14), STEEL, x, y + 0.7, z, [rx, turn, rz]);
      collider(x, y, z, 1, 1.2, 1);
    };
    const tank = (x, z, s) => {
      const y = TOP - 0.25;
      const part = (sx, sy, sz, dx, dy, dz, color, turn) => {
        const m = prop(B(sx, sy, sz), color, x + dx * s, y + dy, z + dz * s, turn);
        return m;
      };
      for (const k of [-1, 1]) {
        part(0.8, 1.3, 6.4, k * 1.5, 0.75, 0, 0x33363a);
        for (let i = -2; i <= 2; i++) prop(new THREE.CylinderGeometry(0.42, 0.42, 0.86, 8), 0x24272b, x + k * 1.5, y + 0.6, z + i * 1.2, [0, 0, Math.PI / 2], false);
      }
      part(2.4, 1.2, 5.4, 0, 1.2, 0, RUST);
      part(2, 0.8, 2.4, 0.15, 2.15, 0.3, 0x6b4630, [0, 0.35, 0.06]);
      prop(new THREE.CylinderGeometry(0.1, 0.13, 3, 7), 0x33363a, x - 0.75 * s, y + 2, z - 1.9 * s, [Math.PI / 2 - 0.16, 0, s * 0.35]);
      collider(x, y, z, 3.8, 1.8, 6.4);
      collider(x, y, z + 0.3 * s, 2.2, 2.6, 2.6);
    };
    /** Hausruine: Wände mit Tür und Fenstern, eine Ecke weggeschossen. floor = Obergeschoss mit Treppe. */
    const ruin = (x, z, W, D, H, wall, floor) => {
      const t = 0.35;
      const y = TOP;
      const side = (along, sign, door) => {
        const length = along ? W : D;
        const off = sign * ((along ? D : W) / 2 - t / 2);
        const piece = (a, b, y0, y1) => {
          if (b - a < 0.05 || y1 - y0 < 0.05) return;
          const mid = (a + b) / 2;
          if (along) w.box(x + mid, y + y0, z + off, b - a, y1 - y0, t, wall);
          else w.box(x + off, y + y0, z + mid, t, y1 - y0, b - a - 2 * t, wall);
        };
        const half = length / 2;
        const top = (p) => Math.max(1, H - (p > half * 0.35 && sign > 0 ? H * 0.45 : 0));
        // Öffnungen: Tür in der Mitte, sonst zwei Fenster
        const holes = door ? [[-0.8, 0.8, 0, 2.2]] : [[-half * 0.6, -half * 0.6 + 1.3, 0.95, 2.05], [half * 0.6 - 1.3, half * 0.6, 0.95, 2.05]];
        let a = -half;
        for (const [h0, h1, low, high] of holes) {
          piece(a, h0, 0, top((a + h0) / 2));
          piece(h0, h1, 0, low);
          piece(h0, h1, high, top(h0));
          a = h1;
        }
        piece(a, half, 0, top((a + half) / 2));
        if (floor && !door) {   // Fensterbrüstung oben
          piece(-half, half, H, H + 0.9);
        }
      };
      side(true, -1, false); side(true, 1, true); side(false, -1, true); side(false, 1, false);
      if (floor) {
        w.box(x - W * 0.18, y + H - 0.3, z, W * 0.62, 0.3, D - 0.8, PLANK);
        const n = Math.ceil(H / UNIT);
        for (let k = 0; k < n; k++) w.box(x + W * 0.36, y, z + D / 2 - 1.6 - k * 0.62, 1.5, (k + 1) * H / n, 0.62, PLANK_DARK);
        w.box(x + W * 0.22, y + H - 0.3, z + D / 2 - 1.6 - n * 0.62, W * 0.45, 0.3, 1.5, PLANK);
      }
      for (let k = 0; k < 7; k++) prop(B(roll(0.3, 0.9), roll(0.2, 0.5), roll(0.3, 0.9)), k % 2 ? wall : BRICK, x + W / 2 + roll(-1.5, 1.6), y + 0.12, z + D / 2 + roll(-1.4, 1.4), [roll(-0.4, 0.4), roll(0, 3), 0], false);
    };

    // ---------- Stellungen (Süden und gespiegelt) ----------
    both((s) => {
      const yaw = s > 0 ? 0 : Math.PI;
      const side = s > 0 ? 0 : 1;
      for (const [x0, x1, z] of steps) {
        const nest = nests.find(([nx, nz]) => nz === z && nx > x0 && nx < x1);
        for (let x = x0 + 1; x < x1; x += CELL) {
          if (nest && Math.abs(x - nest[0]) < 1.5) continue;
          w.posts.push([s * x, s * (z + 1), UNIT, yaw, side]);
        }
        const parts = nest ? [[x0, nest[0] - 1.2], [nest[0] + 1.2, x1]] : [[x0, x1]];
        for (const [a, b] of parts) bags(s * (a + b) / 2, TOP, s * (z - 0.3), b - a, 0.5, 0.28);
      }
      for (const [x, z] of nests) {
        w.mgs.push([s * x, UNIT * 2, s * (z + 0.45), yaw]);
        for (const k of [-1, 1]) {
          bags(s * (x + k * 1.75), TOP, s * (z - 0.4), 1.1, 0.9, 1.1);
          for (const e of [-1, 4]) w.box(s * (x + k * 2.6), e < 0 ? TOP : 0, s * (z + e), 0.25, e < 0 ? 1.3 : 2.9, 0.25, 0x4c3a27);
        }
        w.box(s * x, 2.9, s * (z + 1.5), 6, 0.3, 6, PLANK_DARK);
        w.box(s * x, 3.2, s * (z + 1.5), 5.4, 0.35, 5.4, MUD[1]);
        w.crate(s * (x + 4), s * (z + 3.4), 0.7);
      }
      // Unterstände: Dach über der zweiten Linie und den Spawn-Höfen, Schutz vor Artillerie
      for (const [x, z, sx, sz] of [[-58, 63, 14, 4], [4, 63, 10, 4], [60, 63, 14, 4], [-40, 101, 13, 7], [0, 101, 13, 7], [40, 101, 13, 7]]) {
        w.box(s * x, 2.3, s * z, sx, 0.3, sz, PLANK_DARK);
        w.box(s * x, 2.6, s * z, sx - 0.6, 0.4, sz - 0.5, MUD[0]);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) w.box(s * (x + kx * (sx / 2 - 0.2)), ground(s * (x + kx * (sx / 2 - 0.2)), s * (z + kz * (sz / 2 - 0.2))), s * (z + kz * (sz / 2 - 0.2)), 0.25, 2.3 - ground(s * (x + kx * (sx / 2 - 0.2)), s * (z + kz * (sz / 2 - 0.2))), 0.25, 0x4c3a27);
      }
      for (const x of [-61, 61]) {
        w.guns.push([s * x, 0, s * 87, yaw]);
        for (const k of [0, 1, 2]) w.crate(s * (x + 3.8), s * (85 + k * 1.1), 0.8);
        bags(s * x, TOP, s * 81.4, 9, 0.8, 0.56);
      }
      // Hohlweg: Barrikaden mit Lücke, in der Mitte überdacht
      w.box(s * 63, 0, s * 19, 2, 1.2, 0.6, PLANK_DARK);
      w.box(s * 65, 0, s * 7, 2, 1.2, 0.6, PLANK_DARK);
      w.crate(s * 62.8, s * 3, 1.1);
      // Niemandsland
      tank(s * 17, s * 8, s);
      for (const x of [-52, -36, -24, 28, 40, 50]) wire(s > 0 ? x : -x - 8, s > 0 ? x + 8 : -x, s * 21);
      for (const [x, z] of [[-16, 15], [-19, 18], [36, 13], [-44, 11], [55, 15], [-26, 4]]) if (ground(s * x, s * z) === TOP) hedgehog(s * x, s * z);
      for (const [x, z, sx] of [[-20, 11, 4], [25, 5, 4], [-50, 6, 3], [48, 3, 4]]) if (ground(s * x, s * z) === TOP) bags(s * x, TOP, s * z, sx, 0.7, 1.12);
      // Dorf an der Flanke
      ruin(s * 88, s * 9, 11, 9, 3.2, PLASTER, true);
      ruin(s * 104, s * 16, 8, 7, 2.9, BRICK, false);
      ruin(s * 78, s * 20, 7, 6, 2.6, BRICK, false);
      bags(s * 97, TOP, s * 4, 0.7, 5, 1.12);
      w.box(s * 76, TOP, s * 9, 0.4, 1.1, 7, PLASTER);
      // Nachschub hinter den Linien
      for (const [x, z] of [[-30, 70], [12, 82], [66, 74]]) if (ground(s * x, s * z) === TOP) {
        w.crate(s * x, s * z, 1.3, TOP);
        w.crate(s * (x + 1.4), s * (z + 0.2), 1, TOP);
      }
    });
    // Überdachter Gang zwischen den vorderen Gräben: drei Stücke mit Luken dazwischen, oben ein Erdwall als Deckung
    for (const s of [1, -1]) for (const [z, long] of [[-19, 12], [0, 18], [19, 12]]) {
      w.box(s * 31, 2.15, s * z, 3, 0.2, long, PLANK_DARK);
      w.box(s * 31, 2.35, s * z, 2.4, 0.45, long - 0.8, MUD[1]);
      for (const e of [-1, 1]) for (const k of [-1, 1]) w.box(s * 31 + k * 1.3, TOP, s * z + e * (long / 2 - 0.3), 0.3, 0.55, 0.3, 0x4c3a27);
    }
    w.box(64, 2, 0, 5, 0.5, 9, MUD[1]);
    w.box(-64, 2, 0, 5, 0.5, 9, MUD[1]);
    for (const x of [-64, 64]) for (const k of [-1, 1]) for (const z of [-4, 0, 4]) w.box(x + k * 2.3, TOP, z, 0.3, 0.4, 0.3, 0x4c3a27);
    // Deckung in den Kratern taugt auch als Stellung
    for (const [x, z, y] of craters) if (z < 26) for (const s of [1, -1]) w.posts.push([s * x, s * z, y, 0, 2]);

    // Tote Bäume, spiegelbildlich verteilt
    for (let n = 0, tries = 0; n < 46 && tries < 600; tries++) {
      const x = roll(-115, 115);
      const z = roll(3, 116);
      if (kept(x, z) || ground(x, z) !== TOP || ground(x + 1, z) !== TOP || ground(x - 1, z) !== TOP || ground(x, z + 1) !== TOP || ground(x, z - 1) !== TOP) continue;
      if (w.colliders.some((b) => b.min.y >= TOP - 0.3 && x > b.min.x - 1.4 && x < b.max.x + 1.4 && z > b.min.z - 1.4 && z < b.max.z + 1.4)) continue;
      tree(x, z);
      tree(-x, -z);
      n++;
    }

    // Böschung als Grenze, dahinter Hügel
    for (const s of [1, -1]) {
      w.box(0, 0, s * (HALF + 1.5), HALF * 2 + 6, 6, 3, 0x5d4f3b);
      w.box(s * (HALF + 1.5), 0, 0, 3, 6, HALF * 2, 0x5d4f3b);
      w.box(0, 6, s * (HALF + 4), HALF * 2 + 12, 3, 6, 0x66724a, DECO);
      w.box(s * (HALF + 4), 6, 0, 6, 3, HALF * 2 + 12, 0x66724a, DECO);
    }
    w.addScenery([0x6b6f66, 0x5d625c]);
  }

  FPS.frontline = { build, layout, kept, CANNONS, HALF, TOP };
})();
