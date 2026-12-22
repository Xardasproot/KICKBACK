// COLD SUMMIT (480 × 480 m, nur Kriegssimulation und CONQUEST/BREAKTHROUGH): verschneites Bergmassiv, darunter eine Festung.
// Drei Ebenen: Stollen (0 m), Batterien an den Hängen (12 m, Treppen aus dem Stollen), Gipfelstellung (30 m).
// Punktsymmetrisch: Süden (z > 0) = Rot. Stollen liegen auf dem Geländeraster (2,5 m), damit ihre Eingänge genau in die Löcher passen.
(() => {
  const { flat, clamp, smooth, lerp } = FPS.util;
  const { kit, drums } = FPS.warkit;
  const HALF = 240, EDGE = 300, CELL = 2.5;
  const UP = 12, TOP = 30;                      // Batterien, Gipfel
  const GATE = 55, EXIT = 40, BAT = 32.5, SIDE = 67.5;   // z der Tore, z der Batterietore, x der Batterien, x der Seitenstollen
  const noise = FPS.terrainNoise;
  const CONCRETE = 0x73777a, DARK = 0x4d5154, ROCK = 0x5b5f64, STEEL = 0x4a5058, WOOD = 0x6d5236, SNOW = 0xe6edf3;
  const LIT = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  const mirrorX = (list) => list.flatMap((points) => [points, points.map(([x, ...rest]) => [-x, ...rest])]);

  // ---------- Stollen: [x0, z0, x1, z1, Boden, Decke], halbe Liste, der Rest gespiegelt ----------
  const CAVES = (() => {
    const list = [[-17.5, -12.5, 17.5, 12.5, 0, 10]];                  // Halle
    for (const s of [1, -1]) list.push([Math.min(57.5 * s, 80 * s), -10, Math.max(57.5 * s, 80 * s), 10, 0, 7]);   // Depots
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const put = (x0, z0, x1, z1, y, top) => list.push([x0, Math.min(z0 * sz, z1 * sz), x1, Math.max(z0 * sz, z1 * sz), y, top]);
      put(BAT * sx - 2.5, 2.5, BAT * sx + 2.5, 32.5, 0, 17);           // Treppenhaus
      put(BAT * sx - 2.5, 32.5, BAT * sx + 2.5, EXIT, UP, UP + 3.5);   // Ausgang zur Batterie
      put(SIDE * sx - 2.5, 10, SIDE * sx + 2.5, GATE, 0, 4.5);         // Seitenstollen
    }
    list.push([-5, -GATE, 5, GATE, 0, 5.5], [-80, -2.5, 80, 2.5, 0, 4.5]);   // Haupttunnel, Querstollen
    return list.map(([x0, z0, x1, z1, y, top]) => ({ x0, z0, x1, z1, y, top }));
  })();

  // ---------- Gelände ----------
  // Einschnitte vor den Toren: [x-Mitte, halbe Breite, z am Tor, z am Ende, Höhe, Auslauf]. Am Tor bricht der Hang senkrecht ab.
  const CUTS = [[0, 6, GATE, 92, 0, 14], ...[1, -1].flatMap((s) => [[SIDE * s, 4, GATE, 88, 0, 14], [BAT * s, 11, EXIT, 58, UP, 9]])];
  const PADS = [[0, 0, 23, TOP, 14], [0, 178, 26, 0, 22], [-42, 134, 11, 2, 14], [46, 130, 11, 2, 14], [0, 116, 15, 0, 14], [-138, 0, 12, 17, 12]];   // [x, z, Radius, Höhe, Übergang]
  const PATHS = [   // [x, z, Höhe]: Wege, auf denen man jeden Hang hinaufkommt
    ...mirrorX([[[22, 50, UP], [15, 72, 6], [14, 100, 0.5]], [[42, 50, UP], [59, 36, 18], [47, 10, 26], [20, 0, TOP]], [[0, 118, 0], [40, 104, 0.5], [SIDE, 92, 0]]]),
    [[0, 178, 0], [0, 118, 0], [0, 92, 0]],
    [[0, 160, 0], [-60, 142, 2], [-95, 112, 2], [-128, 78, 8], [-138, 30, 16], [-138, 0, 17], [-138, -30, 16], [-128, -78, 8], [-95, -112, 2], [-60, -142, 2], [0, -160, 0]]
  ];
  // Schützengräben: Gipfel und Talfront
  const DITCHES = [[-24, 19, -4, 19], [4, 19, 24, 19], [-54, 106, -22, 101], [22, 101, 52, 108], [-126, 16, -150, 16]];
  const PEAKS = [[92, 6, 27, 25], [-60, 118, 13, 17], [104, 140, 24, 24], [-150, 118, 26, 26], [-196, 60, 40, 34], [190, 40, 34, 30], [-92, 188, 18, 24], [70, 192, 16, 20]];   // [x, z, Höhe, Radius]

  /** Abstand zu einer Strecke und Höhe darauf: [Abstand, Anteil]. */
  function gap(x, z, x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
    return [Math.hypot(x - x0 - dx * t, z - z0 - dz * t), t];
  }
  /** Nächster Weg: [Abstand, Höhe]. */
  function path(x, z) {
    let best = Infinity, y = 0;
    for (const s of [1, -1]) for (const points of PATHS) for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i];
      const [d, t] = gap(x * s, z * s, p[0], p[1], q[0], q[1]);
      if (d < best) { best = d; y = lerp(p[2], q[2], t); }
    }
    return [best, y];
  }
  const both = (f) => (x, z) => (f(x, z) + f(-x, -z)) / 2;
  const swell = both((x, z) => noise(x, z, 64, 11) * 7 + noise(x, z, 24, 12) * 3);
  const crags = both((x, z) => noise(x, z, 9, 13) * 1.1);

  function shape(x, z) {
    const ax = Math.abs(x), az = Math.abs(z);
    const pass = 1 - 0.45 * Math.exp(-(((ax - 138) / 20) ** 2));
    const ridge = 1 - smooth(clamp((az - 14) / 62, 0, 1));
    let h = TOP * pass * ridge + swell(x, z) * (0.45 + 0.35 * (1 - ridge)) + crags(x, z);
    for (const s of [1, -1]) for (const [px, pz, up, r] of PEAKS) h += up * Math.exp(-((x - px * s) ** 2 + (z - pz * s) ** 2) / (r * r));
    h += smooth(clamp((ax - 160) / 60, 0, 1)) * 26 * ridge;
    for (const s of [1, -1]) for (const [px, pz, r, y, fall] of PADS) h = lerp(h, y, 1 - smooth(clamp((Math.hypot(x - px * s, z - pz * s) - r) / fall, 0, 1)));
    const [d, y] = path(x, z);
    h = lerp(h, y, 1 - smooth(clamp((d - 2.6) / 6, 0, 1)));
    for (const s of [1, -1]) {
      for (const [x0, z0, x1, z1] of DITCHES) {
        const [far] = gap(x * s, z * s, x0, z0, x1, z1);
        if (far < 5) h += far < 1.6 ? -1.5 : far < 2.9 ? -1.5 * (2.9 - far) / 1.3 : 0.5 * (1 - Math.abs(far - 3.7) / 1.3);
      }
      for (const [cx, half, gate, end, y, fall] of CUTS) {
        const u = Math.abs(x * s - cx), v = z * s;
        if (v < gate - 0.01 || v > end + fall) continue;
        h = lerp(h, y, (1 - smooth(clamp((u - half) / 6, 0, 1))) * (1 - smooth(clamp((v - end) / fall, 0, 1))));
      }
    }
    const out = Math.max(ax, az) - 212;
    if (out > 0) h += smooth(clamp(out / 80, 0, 1)) * (52 + noise(x, z, 30, 14) * 18);
    return h;
  }

  const FLAGS = [
    { name: 'A', title: 'WEST PASS', x: -138, z: 0, r: 14 },
    { name: 'B', title: 'SOUTH BATTERY', x: BAT, z: 49, r: 11 },
    { name: 'C', title: 'FORTRESS (UNDERGROUND)', x: 0, z: 0, y: 0, r: 13 },
    { name: 'D', title: 'NORTH BATTERY', x: -BAT, z: -49, r: 11 },
    { name: 'E', title: 'EAST PASS', x: 138, z: 0, r: 14 }
  ];

  /** Stollen auskleiden: Boden, Decke und Wände, wo kein weiterer Stollen anschließt. */
  function line(w, k) {
    const N = 80, off = 100;   // Raster über das ganze Festungsgebiet: 80 Felder zu 2,5 m
    const owner = (i, j) => CAVES.findIndex((c) => { const x = (i + 0.5) * CELL - off, z = (j + 0.5) * CELL - off; return x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1; });
    const map = Array.from({ length: N * N }, (_, n) => owner(n % N, Math.floor(n / N)));
    const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? -1 : map[j * N + i]);
    // Boden und Decke: gleiche Felder zu Rechtecken zusammenfassen
    const done = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = at(i, j);
      if (id < 0 || done[j * N + i]) continue;
      let a = 1, b = 1;
      while (at(i + a, j) === id && !done[j * N + i + a]) a++;
      const row = (q) => { for (let p = 0; p < a; p++) if (at(i + p, q) !== id || done[q * N + i + p]) return false; return true; };
      while (row(j + b)) b++;
      for (let q = 0; q < b; q++) for (let p = 0; p < a; p++) done[(j + q) * N + i + p] = 1;
      const { y, top } = CAVES[id];
      const x = (i + a / 2) * CELL - off, z = (j + b / 2) * CELL - off;
      w.box(x, y - 0.3, z, a * CELL, 0.3, b * CELL, DARK, { collide: false });
      w.box(x, top, z, a * CELL, 0.4, b * CELL, CONCRETE);
    }
    // Wände: Kanten eines Felds, hinter denen Fels liegt; darüber ein Sturz, wo die Nachbardecke niedriger ist
    const T = 0.5;
    const edge = (along, line, from, to, y0, y1, side) => {
      const mid = (from + to) / 2 * CELL - off, long = (to - from) * CELL, p = line * CELL - off + side * T / 2;
      w.box(along ? mid : p, y0, along ? p : mid, along ? long : T, y1 - y0, along ? T : long, side > 0 ? CONCRETE : 0x6a6e71);
    };
    for (const along of [true, false]) for (let l = 0; l <= N; l++) for (const side of [1, -1]) {
      let run = null;
      for (let n = 0; n <= N; n++) {
        const cell = n < N ? (along ? at(n, side > 0 ? l : l - 1) : at(side > 0 ? l : l - 1, n)) : -1;
        const next = n < N ? (along ? at(n, side > 0 ? l - 1 : l) : at(side > 0 ? l - 1 : l, n)) : -1;
        let want = null;
        if (cell >= 0) {
          const c = CAVES[cell], o = CAVES[next];
          const v = along && Math.abs(l * CELL - off);
          const gate = !o && along && ((c.y === 0 && v === GATE) || (c.y === UP && v === EXIT));   // Tor ins Freie
          if (!o && !gate) want = [c.y, c.top];
          else if (o && o.top < c.top) want = [Math.max(c.y, o.top), c.top];
        }
        if (run && (!want || want[0] !== run[1] || want[1] !== run[2])) { edge(along, l, run[0], n, run[1], run[2], side); run = null; }
        if (want && !run) run = [n, ...want];
      }
    }
    // Tore: Stirnmauer bis zum Hang darüber, Pfosten und Lampe
    for (const c of CAVES) for (const s of [1, -1]) {
      const z = s > 0 ? c.z1 : c.z0;
      if (Math.abs(z) !== (c.y ? EXIT : GATE)) continue;
      const x = (c.x0 + c.x1) / 2, wide = c.x1 - c.x0;
      const hill = Math.max(...[c.x0 - CELL, x, c.x1 + CELL].map((p) => w.terrain.height(p, z - s * CELL)));
      w.box(x, c.top, z - s * 1.2, wide + 2.4, Math.max(1, hill - c.top + 0.5), 2.6, CONCRETE);
      for (const e of [-1, 1]) w.box(x + e * (wide / 2 + 0.5), c.y - 0.5, z + s * 0.2, 1, c.top - c.y + 0.9, 1.2, CONCRETE);
      lamp(w, x, c.top + 0.3, z + s * 0.16, 1.4, 0.18, 0.08);
      k.deco(x, c.top + 0.55, z + s * 0.12, wide * 0.7, 0.08, 0.05, 0xc9a227);
    }
  }
  function lamp(w, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), LIT);
    m.position.set(x, y, z);
    w.root.add(m);
  }

  function build(w) {
    const T = w.terrain = new FPS.Terrain(EDGE, CELL, shape);
    w.caves.push(...CAVES);
    const thin = T.open(CAVES);
    console.assert(!thin.length, 'summit: thin rock over a tunnel', JSON.stringify(thin.slice(0, 5)));
    const ground = (x, z) => T.height(x, z);
    const k = kit(w, 1916, ground);
    const { roll } = k;
    const mirror = (f) => { f(1); f(-1); };
    const yawOf = (s) => (s > 0 ? 0 : Math.PI);
    const post = (x, z, y, yaw, side) => w.posts.push([x, z, y, yaw, side]);

    for (const mesh of T.meshes((x, z, h, slope, color) => {
      const n = noise(x, z, 6, 15);
      const [d] = path(x, z);
      if (d < 2.4 + n * 0.8) color.set(0xb9b4ab);
      else if (slope > 1.25 + n * 0.25) color.set(h > 40 ? 0x7c838b : 0x666c73);
      else if (slope > 0.95) color.set(0xa9b3bd);
      else color.set(n > 0.2 ? 0xf0f5f9 : SNOW);
      color.multiplyScalar(1 + noise(x, z, 2.6, 16) * 0.05);
    })) {
      w.root.add(mesh);
      w.solids.push(mesh);
    }
    line(w, k);

    // ---------- Festung ----------
    // Licht: alle zehn Meter eine Lampe an der Decke
    for (const c of CAVES) {
      const long = c.z1 - c.z0 > c.x1 - c.x0;
      const [a, b] = long ? [c.z0, c.z1] : [c.x0, c.x1];
      for (let p = a + 5; p < b; p += 10) lamp(w, long ? (c.x0 + c.x1) / 2 : p, c.top - 0.12, long ? p : (c.z0 + c.z1) / 2, long ? 0.3 : 1.6, 0.1, long ? 1.6 : 0.3);
    }
    // Gleise und Spanten im Haupttunnel
    for (const x of [-0.75, 0.75]) k.deco(x, 0, 0, 0.1, 0.12, GATE * 2, STEEL);
    for (let z = -54; z <= 54; z += 2) k.deco(0, 0, z, 2.3, 0.05, 0.35, 0x4c3a27);
    for (let z = 17.5; z < 54; z += 6) mirror((s) => { for (const e of [-1, 1]) k.deco(e * 4.4, 0, s * z, 0.3, 5.5, 0.5, DARK); k.deco(0, 5.2, s * z, 9, 0.3, 0.5, DARK); });
    mirror((s) => {
      const yaw = yawOf(s), side = s > 0 ? 0 : 1;
      // Halle: Pfeiler, Kommandotisch, Munitionswagen auf dem Gleis
      for (const x of [-11, 11]) { w.box(x, 0, s * 7, 1.6, 10, 1.6, DARK); post(x + 1.6, s * 7.5, 0, yaw, 2); }
      w.box(s * 11.5, 0, s * -1, 3.4, 1, 1.5, WOOD);
      k.deco(s * 11.5, 1, s * -1, 3, 0.03, 1.2, 0xc9bfa2);
      w.crate(s * -14.5, s * 9, 1.2); w.crate(s * -13.1, s * 9.6, 0.9); w.crate(s * 15, s * 10.6, 1.1);
      w.box(0, 0.35, s * 9, 2.4, 0.5, 5, STEEL);
      for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.2, 0.2, 1.7, 8).rotateX(Math.PI / 2), 0xb98a3a, -0.8 + (i % 3) * 0.8, 1.05, s * (7.6 + Math.floor(i / 3) * 2.2), [0, 0, 0], true);
      w.colliders.push(new THREE.Box3(new THREE.Vector3(-1.2, 0.85, Math.min(s * 6.6, s * 10.8)), new THREE.Vector3(1.2, 1.3, Math.max(s * 6.6, s * 10.8))));
      w.mgs.push([s * -3, 0, s * 15.5, yaw]);
      k.bags(s * -3, s * 14.4, 2.6, 0.6, 0.9, 0);
      // Haupttunnel: versetzte Deckung
      for (const [x, z] of [[2.9, 22], [-2.9, 29], [2.9, 36], [-2.9, 43]]) { k.bags(x * s, z * s, 2.4, 0.7, 1.15, 0); post(x * s, (z + 1.3) * s, 0, yaw, side); }
      w.crate(s * -3.7, s * 49, 1.2); w.crate(s * 3.8, s * 50, 1);
      // Querstollen und Depots
      for (const x of [22, 44, 52]) { w.crate(x * s, s * 1.4, 1); post((x + 1.4) * s, s * 1.4, 0, s * Math.PI / 2, 2); w.crate(-x * s, s * 1.4, 1); }
      for (const e of [1, -1]) {
        for (let q = 0; q < 3; q++) { w.box(e * (61 + q * 7), 0, s * 7.5, 1.1, 2.4, 3, WOOD); for (let i = 0; i < 3; i++) k.deco(e * (61 + q * 7), 0.5 + i * 0.75, s * 7.5, 1.3, 0.28, 3.1, 0x55613f); }
        w.crate(e * 76, s * 4.4, 1.2);
        w.crate(e * 60, s * 3.9, 0.9);
        w.barrel(e * 78.3, 0, s * 8.2);
        post(e * 71.5, s * 7, 0, yaw, 2);
        // Seitenstollen: ein MG am Knick, Kisten
        k.bags(e * (SIDE - 1.2), s * 24, 1.7, 0.6, 1.1, 0);
        k.bags(e * (SIDE + 1.2), s * 38, 1.7, 0.6, 1.1, 0);
        post(e * (SIDE - 1.2), s * 25.2, 0, yaw, side);
        // Treppe zur Batterie
        for (let i = 0; i < 30; i++) w.box(e * BAT, 0, s * (3 + i), 4, (i + 1) * 0.4, 1, i % 2 ? DARK : 0x5b5f62);
        // Batterie: Mörser, MG, Brustwehr
        k.bags(e * BAT, s * 58.5, 12, 0.8, 0.95, UP - 0.2);
        for (const d of [-1, 1]) { k.bags(e * BAT + d * 8, s * 56, 0.8, 5, 0.95, UP - 0.2); post(e * BAT + d * 4.5, s * 57, UP, yaw + Math.PI, 2); }
        w.guns.push([e * BAT - 5, UP, s * 47, yaw, 'mortar']);
        w.mgs.push([e * BAT + 1, UP, s * 56.6, yaw + Math.PI]);
        w.crate(e * BAT + 6, s * 44, 1.1, UP); w.crate(e * BAT + 7.1, s * 45, 0.8, UP);
        // Talseite der Seitentore
        k.bags(e * (SIDE - 3.4), s * 66, 2.4, 0.7, 1, 0);
        post(e * (SIDE - 3.4), s * 67.3, 0, yaw, side);
      }

      // ---------- Gipfel ----------
      w.mgs.push([s * -14, ground(s * -14, s * 12), s * 12, yaw], [s * 17, ground(s * 17, s * 8), s * 8, yaw, 'flak']);
      k.bags(s * -14, s * 10.7, 4.4, 0.7, 0.9);
      for (const x of [-20, -14, -8, 8, 14, 20]) post(x, s * 19, ground(x, s * 19), yaw + Math.PI, 2);
      k.wire(-22, -6, s * 25); k.wire(6, 22, s * 25);
      w.crate(s * 10, s * 11, 1.1, ground(s * 10, s * 11) - 0.05);

      // ---------- Pässe ----------
      for (const e of [1, -1]) {   // jede Seite hat an beiden Pässen eine Stellung
        const x = 138 * e;
        k.bags(x - 4, s * 9, 4, 0.7, 1);
        k.bags(x + 5, s * 7, 0.7, 4, 1);
        post(x - 4, s * 10.3, ground(x - 4, s * 10.3), yaw, side);
        post(x + 3.8, s * 7, ground(x + 3.8, s * 7), yaw, side);
        k.hedgehog(x + 1, s * 24); k.hedgehog(x - 3, s * 27);
      }
      w.guns.push([-136 * s, ground(-136 * s, 10 * s), 10 * s, yaw, 'mortar']);
      w.mgs.push([134 * s, ground(134 * s, 11 * s), 11 * s, yaw]);

      // ---------- Tal: Dorf, Front, Hauptquartier ----------
      k.house(-42 * s, 134 * s, s, { floors: 2, wall: 0x7a5a3c, trim: 0x4c3a27, roof: false, side });
      k.house(46 * s, 130 * s, s, { floors: 1, wall: 0x8a6a48, trim: 0x4c3a27, side });
      for (const x of [-46, -38, -30, 30, 38, 46]) { const z = Math.abs(x) * 0.17 + 96.5; post(x * s, z * s, ground(x * s, z * s), yaw, side); }
      w.mgs.push([9 * s, ground(9 * s, 104 * s), 104 * s, yaw]);
      k.bags(9 * s, 102.7 * s, 4, 0.7, 0.9);
      k.bags(-8 * s, 106 * s, 5, 0.7, 1);
      k.car(-10 * s, 146 * s, true, 0x55613f);
      k.wreck(16 * s, 88 * s, s, 0x5d5a40);
      k.smoke(19 * s, 90 * s);
      for (const x of [-22, 22]) {   // Geschützstellungen
        const z = 176, y = ground(x * s, z * s);
        w.guns.push([x * s, y, z * s, yaw]);
        k.bags(x * s, (z - 3.8) * s, 6, 0.7, 0.8);
        k.bags(x * s - 3.8, z * s, 0.7, 4.4, 0.9);
        k.bags(x * s + 3.8, z * s, 0.7, 4.4, 0.9);
        for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 7), 0xb98a3a, x * s - 1.8 + i * 0.26, y + 0.35, (z + 3.4) * s);
      }
      w.mgs.push([8 * s, ground(8 * s, 186 * s), 186 * s, yaw, 'flak']);
      for (const x of [-12, -4]) {   // Zelte
        const y = ground(x * s, 192 * s);
        for (const e of [-1, 1]) { k.prop(k.B(3.3, 0.1, 5.4), 0xb9c1c6, x * s + e * 1.25, y + 1.35, 192 * s, [0, 0, -e * 0.95], true); k.collider(x * s + e * 2.1, y - 0.3, 192 * s, 0.4, 1.4, 5.4); }
      }
      w.vehicles.push(['jeep', -5 * s, 164 * s, yaw, side], ['jeep', 5 * s, 164 * s, yaw, side], ['heli', 0, 178 * s, yaw, side]);

      // Lawinenhänge: oben der Schneeüberhang, unten der Weg durchs Tal
      w.slides.push({ path: [[94 * s, 26 * s], [98 * s, 62 * s], [94 * s, 100 * s]], width: 28 }, { path: [[-60 * s, 26 * s], [-65 * s, 56 * s], [-66 * s, 92 * s]], width: 20 });
      for (const [x, z] of [[94, 26], [-60, 26]]) for (let i = 0; i < 9; i++) {
        const px = x * s + (i - 4) * 2.6, pz = z * s + Math.sin(i * 1.7) * 1.5;
        k.prop(new THREE.IcosahedronGeometry(roll(1.5, 2.4), 0), 0xf6fafd, px, ground(px, pz) + 0.5, pz, [i, i * 2, 0]);
      }
    });
    k.house(0, 0, 1, { floors: 1, wall: CONCRETE, trim: DARK, side: 2 });   // Gipfelbunker

    // ---------- Natur ----------
    const near = (x, z, r) => [1, -1].some((s) =>
      PADS.some(([px, pz, pr]) => Math.hypot(x - px * s, z - pz * s) < pr + r) || CUTS.some(([cx, half, gate, end]) => Math.abs(x * s - cx) < half + 3 + r && z * s > gate - 6 && z * s < end + 4)
      || DITCHES.some((d) => gap(x * s, z * s, ...d)[0] < 4 + r) || w.slides.some(({ path: p }) => p.slice(1).some((q, i) => gap(x, z, ...p[i], ...q)[0] < 8)));
    const free = (x, z, r) => path(x, z)[0] > 3.5 + r && !near(x, z, r) && T.slope(x, z) < 1.1;
    for (let n = 0, tries = 0; n < 190 && tries < 1500; tries++) {   // Kiefern, dichter im Tal
      const x = roll(-225, 225), z = roll(8, 225);
      if (!free(x, z, 1) || !free(-x, -z, 1) || (z < 60 && roll() < 0.6) || noise(x, z, 34, 17) < -0.25) continue;
      k.pine(x, z, true); k.pine(-x, -z, true);
      n++;
    }
    for (let n = 0; n < 90; n++) {
      const x = roll(-220, 220), z = roll(4, 220), r = roll(0.8, 2.4), turn = roll(0, 6);
      if (!free(x, z, r)) continue;
      mirror((s) => {
        const y = ground(x * s, z * s);
        k.prop(new THREE.IcosahedronGeometry(r, 0), n % 3 ? ROCK : 0x8b939b, x * s, y + r * 0.25, z * s, [turn, turn * 2, 0], true);
        k.prop(new THREE.IcosahedronGeometry(r * 0.8, 0), 0xf0f5f9, x * s, y + r * 0.62, z * s, [turn, turn * 2, 0]);
        k.collider(x * s, y - 0.5, z * s, r * 1.4, r * 0.95 + 0.5, r * 1.4);
      });
    }
    drums(w, 6, 1917, (x, z) => (Math.abs(z) > 95 ? ground(x, z) : Math.sin(x * 9) * 9));   // nur im Tal
  }

  FPS.MAPS.summit = {
    name: 'COLD SUMMIT', sim: true, step: 'snow', old: true,
    info: 'The biggest map: 480 × 480 m of snowy mountains with a fortress inside. Fight through the tunnels, take the stairs to the batteries on the slopes or hold the summit. Howitzers, mortars, flak – and a shell on a steep slope starts an avalanche.',
    half: HALF, sky: 0xb4c3d1, fog: [80, 360], sides: true, weather: 'snow', roof: 140, not: ['convoy'],
    spawns: [[0, 128, 0], [0, -128, Math.PI], [-58, 126, 0], [58, -126, Math.PI], [62, 122, 0], [-62, -122, Math.PI], [-16, 134, 0], [16, -134, Math.PI], [20, 122, 0], [-20, -122, Math.PI]],
    zone: [0, 0, TOP, 8], stand: [0, 116, 0],
    flags: FLAGS,
    packs: [[0, 96], [0, -96], [14, -4, 0], [-14, 4, 0], [74, -6, 0], [-74, 6, 0], [-26, 50, UP], [26, -50, UP], [26, 50, UP], [-26, -50, UP], [-12, -10], [12, 10]],
    madVehicles: [['tank', 14, 164, 0, 0], ['tank', -14, -164, Math.PI, 1]],
    build, targets: {}
  };
})();
