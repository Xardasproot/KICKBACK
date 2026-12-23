// COLD SUMMIT, Teil 2: der Bau (640 × 640 m, nur Kriegssimulation und CONQUEST/BREAKTHROUGH). Plan und Bergform: summit-plan.js.
// Ein Bergmassiv mit einer Festung darin: verwinkelte Stollen, Galerien mit Kasematten in der Bergwand, zwei Hornwerke jenseits der Pässe.
(() => {
  const { kit, drums } = FPS.warkit;
  const { clamp } = FPS.util;
  const { HALF, EDGE, CELL, TOP, G1, G2, SAP, cells, CAVES, RUNS, STAIRS, GATES, PORTS, ROOMS, PADS, DITCHES, PEAKS, LAKES, gap, path, shape } = FPS.summitPlan;
  const noise = FPS.terrainNoise;
  const CONCRETE = 0x73777a, WALL = 0x6a6e71, DARK = 0x4d5154, ROCK = 0x5b5f64, STONE = 0x54585d, STEEL = 0x4a5058, WOOD = 0x6d5236, BEAM = 0x4c3a27, SNOW = 0xe6edf3, OLIVE = 0x55613f, SHELL = 0xb98a3a;
  const LITS = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));   // je Stromkreis: Ost (x > 0) und West
  const SLOT = [0.8, 2.15];   // Schießscharte: Unterkante und Oberkante über dem Boden

  const FLAGS = [
    { name: 'A', title: 'WEST PASS', x: -135, z: 0, r: 14 },
    { name: 'B', title: 'SOUTH BATTERY', x: -40, z: 65, r: 11 },
    { name: 'C', title: 'FORTRESS HALL (UNDERGROUND)', x: 0, z: 0, y: 0, r: 15 },
    { name: 'D', title: 'NORTH BATTERY', x: 40, z: -65, r: 11 },
    { name: 'E', title: 'EAST PASS', x: 135, z: 0, r: 14 },
    { name: 'F', title: 'SOUTH VILLAGE', x: 54, z: 150, r: 13 },
    { name: 'G', title: 'NORTH VILLAGE', x: -54, z: -150, r: 13 }
  ];

  function lamp(w, x, y, z, sx, sy, sz, light = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), LITS[x > 0 ? 0 : 1]);
    m.position.set(x, y, z);
    m.userData.still = true;
    w.root.add(m);
    if (light) w.lamps.push([x, y - 0.5, z]);
  }

  /** Öffnung (Tor oder Scharte), zu der die Kante mit Mittelpunkt (x, z) am Hohlraum c gehört. Die Höhe zählt mit: unter einer Kasematte kann ein Stollen liegen. */
  const doorway = (list, x, z, c) => list.find((g) => g.y > c.y - 1.5 && g.y < c.top && [1, -1].some((s) => Math.abs((x * s - g.x) * g.dx + (z * s - g.z) * g.dz) < 0.1 && Math.abs((x * s - g.x) * g.dz - (z * s - g.z) * g.dx) < g.half));

  /** Stollen auskleiden: Boden, Decke und Wände, wo kein weiterer Hohlraum anschließt. */
  function line(w) {
    const height = (x, z) => w.terrain.height(x, z);
    for (const c of CAVES) {
      const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2, a = c.x1 - c.x0, b = c.z1 - c.z0;
      w.box(x, c.y - 0.3, z, a, 0.3, b, c.rock ? 0x4a4744 : DARK, { collide: false });
      if (c.top < Infinity) w.box(x, c.top, z, a, 0.4, b, c.rock ? STONE : CONCRETE);
    }
    const T = 0.5;
    const runs = new Map();   // Wandstücke einer Linie mit gleicher Höhe → ihre Zellen
    for (const [key, spans] of cells) {
      const [i, j] = key.split(',').map(Number);
      for (const c of spans) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ex = (i + 0.5 + di / 2) * CELL, ez = (j + 0.5 + dj / 2) * CELL;
        const others = (cells.get(`${i + di},${j + dj}`) || []).filter((o) => o.y < c.top && o.top > c.y);
        if (!others.length && (doorway(GATES, ex, ez, c) || doorway(PORTS, ex, ez, c))) continue;
        // nach oben offen: Wand bis knapp übers Gelände
        const top = c.top < Infinity ? c.top : Math.max(height(ex - dj * 1.2, ez - di * 1.2), height(ex + dj * 1.2, ez + di * 1.2)) + 0.45;
        let from = c.y;
        const want = [];
        // 1 m Unterschied gibt es nur auf Treppen: die Stufen füllen die Kante schon, eine Wand bündig dazu hielte beim Hochlaufen auf
        for (const o of others) { if (o.y > from + 0.01 && o.y - c.y !== 1) want.push([from, o.y]); from = Math.max(from, o.top); }
        if (from < top - 0.01) want.push([from, top]);
        for (const [y0, y1] of want) {
          const name = `${di},${dj},${di ? i : j},${y0.toFixed(2)},${y1.toFixed(2)},${c.rock ? 1 : 0}`;
          if (!runs.has(name)) runs.set(name, []);
          runs.get(name).push(di ? j : i);
        }
      }
    }
    for (const [name, list] of runs) {
      const [di, dj, l, y0, y1, rock] = name.split(',').map(Number);
      list.sort((a, b) => a - b);
      for (let k = 0, from = 0; k < list.length; k++) {
        if (list[k + 1] === list[k] + 1) continue;
        const long = (k - from + 1) * CELL, mid = (list[from] + list[k] + 1) / 2 * CELL;
        const at = (l + 0.5 + (di + dj) / 2) * CELL - (di + dj) * T / 2;
        w.box(di ? at : mid, y0, di ? mid : at, di ? T : long, y1 - y0, di ? long : T, rock ? ((l + k) % 3 ? ROCK : STONE) : (l % 2 ? CONCRETE : WALL));
        from = k + 1;
      }
    }
  }

  /** Bauteil an einer Öffnung: u quer zur Blickrichtung, v nach außen. */
  const placer = (w, k, g, s) => {
    const dx = g.dx * s, dz = g.dz * s, x0 = g.x * s, z0 = g.z * s;
    const spot = (u, v) => [x0 + dx * v - dz * u, z0 + dz * v + dx * u];
    const box = (u, v, y, su, h, sv, color, opts) => { const [x, z] = spot(u, v); return w.box(x, y, z, dx ? sv : su, h, dx ? su : sv, color, opts); };
    return { spot, box, yaw: Math.atan2(-dx, -dz) };
  };

  function portals(w, k) {
    const height = (x, z) => w.terrain.height(x, z);
    for (const s of [1, -1]) {
      const side = s > 0 ? 0 : 1;
      for (const g of GATES) {
        const { spot, box } = placer(w, k, g, s);
        const top = g.half > 3 ? 5.5 : 4;
        if (g.hatch) {   // Ausstieg: Bohlen und Laterne
          for (const e of [-1, 1]) box(e * 2.9, 0.4, g.y - 0.3, 0.5, 1.5, 0.5, BEAM);
          continue;
        }
        const hill = Math.max(...[-g.half - CELL, 0, g.half + CELL].map((u) => height(...spot(u, -CELL))));
        box(0, -1.2, g.y + top, g.half * 2 + 3, Math.max(1.2, hill - g.y - top + 0.6), 2.6, CONCRETE);
        for (const e of [-1, 1]) { box(e * (g.half + 0.7), 0.1, g.y - 0.5, 1.4, top + 1.1, 1.6, CONCRETE); box(e * (g.half + 2.6), 0.3, g.y - 0.5, 2.6, top * 0.55, 1, WALL); }
        box(0, 0.35, g.y + top + 0.55, g.half * 1.5, 0.1, 0.06, 0xc9a227, { collide: false, solid: false });
        const [lx, lz] = spot(0, 0.2);
        lamp(w, lx, g.y + top + 0.3, lz, g.dx ? 0.1 : 1.4, 0.18, g.dx ? 1.4 : 0.1);
      }
      for (const p of PORTS) {   // Kasematte: Betonfront mit Scharte, in der Mitte ein Pfeiler
        const { spot, box, yaw } = placer(w, k, p, s);
        const hill = Math.max(...[-7.5, 0, 7.5].map((u) => height(...spot(u, -CELL))));
        const [low, high] = SLOT;
        box(0, 0.25, p.y - 4.2, 13, 4.2 + low, 0.6, CONCRETE);                                     // Brüstung und Sockel
        box(0, 0, p.y + high, 13, Math.max(1.6, hill - p.y - high + 0.5), 1.6, CONCRETE);          // Sturz
        for (const e of [-1, 1]) box(e * 5.4, 0.25, p.y + low - 0.05, 2.2, high - low + 0.1, 0.6, CONCRETE);
        box(0, 0.25, p.y + low - 0.05, 0.7, high - low + 0.1, 0.6, WALL);
        box(0, 1.1, p.y + high + 0.02, 11, 0.3, 1.2, DARK);                                        // Schirm gegen Splitter
        for (let i = 0; i < 9; i++) box(-6 + i * 1.5, 0.82, p.y + high + 0.5 + (i * 5 % 3) * 0.35, 1.1, 0.8, 0.04, i % 2 ? 0x8b9396 : 0x5d6164, { collide: false, solid: false });   // Tarnanstrich
        box(0, 0.1, Math.max(p.y + high + 1.6, hill + 0.5), 13.4, 0.35, 2.1, SNOW);
        const [lx, lz] = spot(0, -5);
        lamp(w, lx, p.y + 3.88, lz, 1.2, 0.1, 0.4);
        const put = (u, v, kind) => { const [x, z] = spot(u, v); w.mgs.push([x, p.y, z, yaw, kind]); };
        if (p.gun === 'mg') { put(-2.6, -1.4); put(2.6, -1.4); } else { put(-2.6, -1.5, p.gun === 'flak' ? 'flak' : 'fort'); put(2.6, -1.4); }
        for (const u of [-4, 0, 4]) { const [x, z] = spot(u, -2.4); w.posts.push([x, z, p.y, yaw, side]); }
        // Munition an der Seitenwand
        box(4.1, -5.4, p.y, 0.9, 0.9, 2.6, OLIVE);
        const [sx, sz] = spot(4.1, -5.4);
        for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 7), SHELL, sx + (g(i) - 0.5) * 0.4, p.y + 1.2, sz + (Math.floor(i / 2) - 1) * 0.6);
        box(-4.2, -6, p.y, 0.8, 1.2, 0.8, WOOD);
        // Einrichtung ohne Kollision: Sandsäcke, leere Hülsen, Schussweitentafel, Feldtelefon
        const show = { collide: false, solid: false }, SACK = [0x9a8f72, 0x8c8166, 0xa69b7e];
        for (const e of [-1, 1]) for (let i = 0; i < 5; i++) box(e * (4.15 - (i > 2 ? 0.35 : 0)) - e * (i % 3) * 0.62, -0.42, p.y + (i > 2 ? 0.26 : 0), 0.6, 0.25, 0.36, SACK[(i + (e > 0)) % 3], show);
        for (const e of [-1, 1]) box(e * 3.95, 0.1, p.y + low, 0.62, 0.24, 0.42, SACK[e > 0 ? 0 : 2], show);
        for (let i = 0; i < 14; i++) box(-3.7 + spill(i) * 2.2 + (i % 2) * 5, -1.8 - spill(i + 40) * 1.7, p.y, 0.05, 0.05, 0.16, SHELL, show);
        box(0, -0.08, p.y + low + 0.32, 0.62, 0.5, 0.03, 0xd9cfae, show);
        for (const [u, h, c] of [[0, 0.62, 0x4d5a3c], [-0.12, 0.54, 0x7a3a2c], [0.1, 0.46, 0x4d5a3c], [0, 0.38, 0x2a2622]]) box(u, -0.1, p.y + low + h, 0.34, 0.04, 0.03, c, show);
        box(-4.2, -6, p.y + 1.2, 0.34, 0.2, 0.26, OLIVE, show);
        box(-4.2, -6, p.y + 1.4, 0.3, 0.06, 0.08, 0x15181f, show);
      }
    }
  }
  const g = (i) => i % 2;
  const spill = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };

  /** Strecke ablaufen: f(x, z, dx, dz, Meter) alle step Meter. */
  function along(points, start, step, f) {
    let next = start, gone = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, z0] = points[i - 1], [x1, z1] = points[i], long = Math.hypot(x1 - x0, z1 - z0);
      while (next < gone + long) { const t = (next - gone) / long; f(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, (x1 - x0) / long, (z1 - z0) / long, next); next += step; }
      gone += long;
    }
  }

  const PAINT = { hall: [0x46564a, 0xc9a227], gatehouse: [0x5d4a3a, 0xd8d2bf], guard: [0x4f5f4a, 0xd8d2bf], barracks: [0x5b6a4c, 0xd8d2bf], hospital: [0xc3d0cc, 0xb0342c], depot: [0x8a6a2a, 0x24262a], generator: [0x40586a, 0xd9a520] };

  /** Wände der Räume: farbiger Sockel mit Streifen, Rohre und Kabel unter der Decke, Plakate. Nur wo wirklich Wand ist, Durchgänge bleiben frei. */
  function dress(w, k) {
    const { deco } = k, OFF = 0.52;   // Wandstärke
    for (const r of ROOMS) for (const s of r.name === 'hall' ? [1] : [1, -1]) {
      const [base, line] = PAINT[r.name] || PAINT.guard, y = r.y, high = Math.min(r.top - y, 6.4) - 0.55;
      const open = (i, j) => (cells.get(`${i},${j}`) || []).some((c) => c.y < y + 3 && c.top > y + 0.5);
      let n = 0;
      const wall = (i, j, di, dj) => {
        if (open(i + di, j + dj)) return;
        const x = (i + 0.5 + di * 0.5) * CELL - di * OFF, z = (j + 0.5 + dj * 0.5) * CELL - dj * OFF;
        const slab = (h0, h, thick, color, wide = CELL, u = 0, out = 0) => deco((x - di * out + dj * u) * s, y + h0, (z - dj * out + di * u) * s, di ? thick : wide, h, di ? wide : thick, color);
        slab(0, 1.25, 0.04, base);
        slab(1.25, 0.07, 0.05, line);
        slab(high, 0.16, 0.16, STEEL, CELL, 0, 0.1);
        slab(high - 0.3, 0.07, 0.07, 0x8a4a32, CELL, 0, 0.06);
        if (n % 3 === 0) slab(high - 0.36, 0.6, 0.1, DARK, 0.12, 0.9);           // Rohrschelle
        if (n % 6 === 2) {   // Plakat
          const ink = [0x8f2f28, 0x2f4a68, 0x6a6a34][Math.floor(n / 6) % 3];
          slab(1.55, 1.05, 0.02, 0xd9cfae, 0.76, -0.2);
          slab(1.85, 0.68, 0.02, ink, 0.64, -0.2, 0.01);
          slab(1.92, 0.4, 0.02, 0xe4c98a, 0.22, -0.2, 0.02);
          slab(1.63, 0.1, 0.02, 0x2a2622, 0.56, -0.2, 0.01);
        }
        if (n % 9 === 5) { slab(1.45, 0.75, 0.16, 0x59636b, 0.55, 0.3, 0.06); slab(1.98, 0.08, 0.02, 0xc0342c, 0.1, 0.3, 0.15); }   // Sicherungskasten
        n++;
      };
      const [i0, i1, j0, j1] = [r.x0, r.x1, r.z0, r.z1].map((v) => Math.round(v / CELL));
      for (let i = i0; i < i1; i++) { wall(i, j0, 0, -1); wall(i, j1 - 1, 0, 1); }
      for (let j = j0; j < j1; j++) { wall(i0, j, -1, 0); wall(i1 - 1, j, 1, 0); }
    }
    for (const s of [1, -1]) {
      const B = (x, y, z, a, h, b, color) => w.box(x * s, y, z * s, a, h, b, color), D = (x, y, z, a, h, b, color) => deco(x * s, y, z * s, a, h, b, color);
      // Unterkunft: Ofen mit Rohr, Bänke, Spinde, Wäscheleine
      B(-41.4, 0, 52.4, 0.8, 1, 0.8, 0x2c2f33); D(-41.4, 1, 52.4, 0.18, 3, 0.18, 0x2c2f33); lamp(w, -40.98 * s, 0.35, 52.4 * s, 0.04, 0.3, 0.42, false);
      for (const z of [54, 56]) B(-35, 0.28, z, 2.4, 0.14, 0.4, WOOD);
      for (let i = 0; i < 4; i++) { B(-28.4, 0, 57.4 + i * 0.75, 0.6, 1.95, 0.7, i % 2 ? 0x56625a : 0x4e5a52); D(-28.72, 1.5, 57.4 + i * 0.75, 0.03, 0.22, 0.4, DARK); }
      D(-34, 2.6, 49.9, 8, 0.03, 0.03, 0xb9b2a0); for (const [x, c] of [[-37, 0x6b7355], [-35.8, 0xd8d6cc], [-33.4, 0x6b7355], [-31.8, 0xa8a294]]) D(x, 1.95, 49.9, 0.62, 0.66, 0.05, c);
      // Lazarett: Vorhänge, Tropfständer, Schrank
      for (const x of [27, 31, 35]) { D(x, 0.35, 59.8, 0.05, 1.75, 2.6, 0x9fbfb4); D(x, 2.1, 59.8, 0.05, 0.05, 3, STEEL); }
      for (const x of [25.9, 29.9, 33.9]) { D(x, 0, 60.6, 0.05, 1.9, 0.05, 0xb9c1c6); D(x, 1.55, 60.6, 0.16, 0.28, 0.08, 0xcfe6ea); }
      B(23.4, 0, 50.4, 0.7, 2, 1.6, 0xdfe5e3); for (const e of [-0.4, 0.4]) D(23.77, 1.1, 50.4 + e, 0.03, 0.7, 0.6, 0x9fc0c6);
      // Wache: Gewehrständer
      B(11.75, 0, 86.4, 0.4, 0.5, 2.2, WOOD); for (let i = 0; i < 6; i++) { D(11.75, 0.5, 85.5 + i * 0.36, 0.07, 1.05, 0.07, 0x23262a); D(11.75, 0.5, 85.5 + i * 0.36, 0.1, 0.35, 0.09, BEAM); }
      // Halle: Fahnen, Lagekarte, Funkpult
      for (const x of [-14.4, -4.4]) {   // Wimpel in Teamfarbe: weißer Gipfel über hellem Streifen
        D(x, 9.6, 14.4, 2.2, 5.4, 0.05, s > 0 ? 0xa8502c : 0x2f5a8c); D(x, 8.4, 14.4, 2.2, 1.2, 0.05, 0xd8d2bf); D(x, 15, 14.4, 2.6, 0.12, 0.14, 0xc9a227);
        for (let i = 0; i < 6; i++) D(x + (i > 3 ? 0.1 : 0), 10.6 + i * 0.3, 14.35, 1.7 - i * 0.3, 0.31, 0.05, i > 3 ? 0xffffff : 0xb9c4cc);
      }
      D(-19.4, 1.5, 9.4, 0.06, 2.2, 3.6, 0xcfc4a0); for (const [z, h, c] of [[8.4, 2.3, 0x7d8f62], [9.8, 2.6, 0x8aa0b0], [10.4, 2, 0x7d8f62]]) D(-19.34, h, z, 0.05, 0.7, 0.9, c); D(-19.3, 2.5, 9.3, 0.04, 0.06, 2.8, 0xb0342c);
      B(-18.9, 0, 5.4, 0.9, 0.85, 2, WOOD); D(-19.1, 0.85, 5.4, 0.45, 0.6, 1.3, OLIVE); lamp(w, -18.86 * s, 1.12, 5.4 * s, 0.03, 0.12, 0.8, false);
    }
  }

  /** Einrichtung unter Tage. */
  function furnish(w, k) {
    const { deco, roll } = k;
    const mirror = (f) => { f(1); f(-1); };
    const post = (x, z, y, yaw, side) => w.posts.push([x, z, y, yaw, side]);
    mirror((s) => {
      const side = s > 0 ? 0 : 1, yaw = s > 0 ? 0 : Math.PI;
      for (const { h, y, tall, points } of RUNS) {
        along(points, 4, 9, (x, z) => lamp(w, x * s, y + tall - 0.12, z * s, 0.5, 0.1, 0.5));
        // Holzstempel an geraden Stücken, Kabel, ab und zu Deckung am Rand
        along(points, 6, 7.5, (x, z, dx, dz) => {
          if (Math.abs(dx * dz) > 0.01) return;
          for (const e of [-1, 1]) deco((x + dz * e * (h - 0.62)) * s, y, (z + dx * e * (h - 0.62)) * s, 0.24, tall, 0.24, BEAM);
          deco(x * s, y + tall - 0.32, z * s, dz ? h * 2 - 1 : 0.26, 0.24, dz ? 0.26 : h * 2 - 1, BEAM);
        });
        // Felsnasen in den Kanten: bricht die geraden Wände
        along(points, 1.5, 2.3, (x, z, dx, dz, at) => {
          for (const e of [-1, 1]) {
            if (roll() < 0.35) continue;
            const r = roll(0.35, 0.8), high = roll() < 0.4, off = h - 0.45 + roll(-0.05, 0.25);
            k.prop(new THREE.IcosahedronGeometry(r, 0), roll() < 0.5 ? ROCK : STONE, (x + dz * e * off) * s, high ? y + tall - 0.1 : y + 0.05, (z + dx * e * off) * s, [at, at * 2, 0]);
          }
        });
        if (h > 2) along(points, 11, 19, (x, z, dx, dz, at) => {
          if (Math.abs(dx * dz) > 0.01) return;
          const e = Math.floor(at) % 2 ? 1 : -1, px = x + dz * e * 1.35, pz = z + dx * e * 1.35;
          w.crate(px * s, pz * s, 1.05, y);
          post((px + dx * 1.2) * s, (pz + dz * 1.2) * s, y, yaw, 2);
        });
      }
      for (const { x, z, dx, dz, y0, rise } of STAIRS) {   // Stufen: 0,4 m hoch, 1 m tief
        for (let i = 0; i < rise * 2.5; i++) {
          const t = i + 0.5, low = y0 + Math.floor(i / 2.5), high = y0 + (i + 1) * 0.4;
          w.box((x + dx * t) * s, low, (z + dz * t) * s, dx ? 1 : 4, high - low, dz ? 1 : 4, i % 2 ? DARK : 0x5b5f62);
        }
        const mid = rise * 1.25, m = Math.floor(mid / 2.5);
        lamp(w, (x + dx * mid) * s, y0 + m + 4.45, (z + dz * mid) * s, 0.5, 0.1, 0.5);
      }

      // ----- Halle -----
      if (s > 0) {   // Eisenbahngeschütz in der Mitte: Wagen auf dem Gleis, darüber der Schacht ins Freie
        w.box(0, 0.5, 0, 6.8, 0.6, 2.5, STEEL);
        for (const e of [-1, 1]) {
          deco(0, 0.62, e * 1.27, 6.8, 0.12, 0.05, 0xd9a520);
          for (const x of [-2.7, -1.6, 1.6, 2.7]) k.prop(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14).rotateX(Math.PI / 2), 0x1b1c1f, x, 0.42, e * 0.75);
          deco(e * 3.5, 0.6, 0, 0.3, 0.3, 1.6, DARK);
          for (const [a, b] of [[7, 0.6], [0.6, 7]]) deco(e * (b > 1 ? 3.2 : 0), 17.5, e * (b > 1 ? 0 : 3.2), a, 0.5, b, 0xc9a227);
        }
        deco(0, 17.9, 0, 6, 0.08, 6, 0x0b0d10);
        w.guns.push([0, 1.1, 0, 0, 'siege']);
      }
      for (const x of [-9, 9]) { w.box(x * s, 0, 6 * s, 1.5, 18, 1.5, DARK); post((x + 1.6) * s, 6.6 * s, 0, yaw, 2); }
      for (let i = 0; i < 30; i++) w.box((-17 + i + 0.5) * s, i * 0.4 + 0.05, 13.2 * s, 1, 0.35, 2.4, STEEL);        // Stahltreppe an der Wand
      w.box(16.3 * s, G1 - 0.4, 12.6 * s, 6.6, 0.4, 4.6, STEEL);                                                       // Balkon
      for (const [x, z, a, b] of [[16.3, 10.4, 6.6, 0.1], [13.1, 11.2, 0.1, 1.6]]) w.box(x * s, G1, z * s, a, 0.95, b, STEEL);
      post(16 * s, 11.2 * s, G1, yaw, side);
      w.box(10 * s, 0, -3 * s, 3.4, 1, 1.5, WOOD); deco(10 * s, 1, -3 * s, 3, 0.03, 1.2, 0xc9bfa2);                     // Kartentisch
      w.crate(-13 * s, 8.5 * s, 1.2, 0); w.crate(-14.4 * s, 9.2 * s, 0.9, 0); w.crate(4.6 * s, 9.5 * s, 1.1, 0);
      w.mgs.push([-3.4 * s, 0, 9.5 * s, yaw]);
      k.bags(-3.4 * s, 8.4 * s, 2.6, 0.6, 0.9, 0);
      for (const x of [-9, 9]) lamp(w, x * s, 5.4, (6 - 0.85) * s, 0.5, 0.35, 0.16);                                   // Strahler an den Pfeilern
      for (const x of [-16, 16]) { deco(x * s, 9.4, 4 * s, 0.04, 8.6, 0.04, STEEL); lamp(w, x * s, 9.2, 4 * s, 1.4, 0.2, 0.7); }
      for (const z of [-0.75, 0.75]) deco(0, 0, z * s, 40, 0.1, 0.1, STEEL);                                            // Gleis quer durch die Halle
      w.box(-6 * s, 0.35, 0, 4.6, 0.5, 2, STEEL);                                                                       // Munitionswagen
      for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.19, 0.19, 1.6, 8).rotateZ(Math.PI / 2), SHELL, (-7.2 + Math.floor(i / 3) * 2.2) * s, 1.05, -0.6 + (i % 3) * 0.6, [0, 0, 0], true);
      w.colliders.push(new THREE.Box3(new THREE.Vector3(-6 * s - 2.2, 0.85, -0.9), new THREE.Vector3(-6 * s + 2.2, 1.25, 0.9)));

      for (const r of ROOMS) if (r.name !== 'hall') {   // Deckenlampen in den Räumen
        const nx = Math.ceil((r.x1 - r.x0) / 11), nz = Math.ceil((r.z1 - r.z0) / 11);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lamp(w, (r.x0 + (i + 0.5) / nx * (r.x1 - r.x0)) * s, r.top - 0.12, (r.z0 + (j + 0.5) / nz * (r.z1 - r.z0)) * s, 1.2, 0.1, 0.4);
      }
      // ----- Torhaus und Wache -----
      k.bags(-2.6 * s, 84.4 * s, 3.4, 0.7, 1.1, 0);
      w.mgs.push([-2.6 * s, 0, 83.4 * s, yaw + Math.PI]);
      w.box(8.8 * s, 0, 88.8 * s, 2.4, 0.9, 1, WOOD); w.crate(11.4 * s, 84 * s, 1, 0);
      post(3 * s, 84 * s, 0, yaw + Math.PI, side);

      // ----- Unterkunft: Stockbetten, Spinde -----
      for (const x of [-40.6, -36, -31.6]) for (const z of [48, 62.2]) {
        for (const y of [0.35, 1.5]) w.box(x * s, y, z * s, 1, 0.16, 2.1, y > 1 ? 0x6b6f57 : 0x7a7458);
        for (const e of [-1, 1]) for (const f of [-1, 1]) deco((x + e * 0.48) * s, 0, (z + f * 1) * s, 0.07, 1.9, 0.07, STEEL);
        deco(x * s, 1.66, (z + 0.8) * s, 0.7, 0.12, 0.35, 0xd8d6cc);
      }
      w.box(-35 * s, 0, 55 * s, 2.6, 0.8, 1, WOOD); w.crate(-29 * s, 55.8 * s, 0.9, 0);
      // ----- Lazarett -----
      for (const x of [25, 29, 33]) { w.box(x * s, 0.3, 59.6 * s, 1, 0.3, 2.1, 0xd9dcd8); deco(x * s, 0.6, 60.3 * s, 0.7, 0.14, 0.4, 0xffffff); }
      w.box(37.6 * s, 0, 53 * s, 1.1, 0.95, 2.4, 0xc9ccc8);
      for (const [a, b] of [[1, 0.3], [0.3, 1]]) deco(28 * s, 2 + (1 - b) / 2, 61.9 * s, a, b, 0.05, 0xc0342c);
      // ----- Depot am Pass und Lager im Hornwerk: Regale, Fässer, Generator -----
      for (let q = 0; q < 3; q++) for (const z of [-6, 6]) { w.box((94 + q * 6) * s, 0, z * s, 1.1, 2.4, 3, WOOD); for (let i = 0; i < 3; i++) deco((94 + q * 6) * s, 0.5 + i * 0.75, z * s, 1.3, 0.28, 3.1, OLIVE); }
      w.barrel(108.2 * s, 0, 8.2 * s); w.crate(98 * s, 2.8 * s, 1.1, 0);
      post(100 * s, 3.5 * s, 0, yaw, 2);
      FPS.ammoStack(w, 103 * s, -3.4 * s, s); k.collider(103 * s, 0, -3.4 * s, 2.6, 1.2, 1.3);
      w.box(185 * s, 0, -11 * s, 3.4, 1.7, 1.6, 0x3f5a49); deco(185 * s, 1.7, -11 * s, 0.3, 2.6, 0.3, DARK); lamp(w, 183.6 * s, 1.3, -10.1 * s, 0.3, 0.12, 0.06, false);
      for (const e of [-1, 0, 1]) deco((185 + e * 1.1) * s, 0.25, -10.17 * s, 0.7, 1.1, 0.06, 0x2f4638);                                  // Lüftungsklappen
      deco(185 * s, 1.42, -10.16 * s, 3.4, 0.12, 0.05, 0xd9a520); deco(185 * s, 0, -11 * s, 3.8, 0.14, 2, DARK);
      deco(183.1 * s, 0.7, -10.9 * s, 0.4, 1.1, 0.9, STEEL); deco(182.85 * s, 1.05, -10.9 * s, 0.1, 0.5, 0.6, 0xc0342c);                      // Schaltkasten mit rotem Hebelfeld
      k.prop(new THREE.CylinderGeometry(0.45, 0.45, 1.5, 12).rotateZ(Math.PI / 2), OLIVE, 187.8 * s, 0.75, -11 * s, [0, 0, 0], true);           // Tank
      for (const e of [-0.5, 0.5]) deco(187.8 * s + e, 0, -11 * s, 0.12, 0.5, 0.8, DARK);
      for (const e of [0, 0.22]) deco((183 - e) * s, 1.8, -11.6 * s, 0.08, 3, 0.08, 0x1b1c1f);                                               // Kabel zur Decke
      w.generators.push({ at: new THREE.Vector3(185 * s, 0, -11 * s), off: 0, glow: LITS[s > 0 ? 0 : 1], bright: new THREE.Color(0xffe2a8) });
      for (const z of [-12, 1]) { w.box(197.5 * s, 0, z * s, 3, 2.4, 1.1, WOOD); for (let i = 0; i < 3; i++) deco(197.5 * s, 0.5 + i * 0.75, z * s, 3.1, 0.28, 1.3, OLIVE); }
      w.crate(191 * s, -8 * s, 1.2, 0);
      post(189 * s, -9 * s, 0, yaw, 2);
      for (const [x, z, alongX] of [[0, 21, false], [0, 78, false], [-55, 20, false], [72.5, 17.5, false], [117, 0, true]]) blastDoor(w, x * s, z * s, 0, alongX);
      // Gleis im Hauptstollen, Sperren in den Seitenstollen
      for (const x of [-0.75, 0.75]) deco(x * s, 0, 24 * s, 0.1, 0.1, 17, STEEL);
      k.bags(-81 * s, 82 * s, 1.7, 0.6, 1.05, 0); post(-81 * s, 80.8 * s, 0, yaw + Math.PI, side);
      k.bags(76 * s, 84 * s, 1.7, 0.6, 1.05, 0); post(76 * s, 82.8 * s, 0, yaw + Math.PI, side);
      k.bags(211 * s, 78 * s, 1.7, 0.6, 1.05, 0); post(211 * s, 76.8 * s, 0, yaw + Math.PI, side);
    });
  }

  /** Panzertor quer im Stollen; alongX: der Gang läuft in x-Richtung. Fährt nach oben in den Fels. */
  function blastDoor(w, x, z, y, alongX, half = 2.5, tall = 4) {
    const side = (o) => (cells.get(`${Math.floor((alongX ? x : x + o) / CELL)},${Math.floor((alongX ? z + o : z) / CELL)}`) || []).some((c) => c.y === y);
    console.assert([-half + 0.5, 0.1, half - 0.5].every(side) && !side(half + 0.5) && !side(-half - 0.5), 'summit: blast door does not fit', x, z);
    const mesh = new THREE.Group();
    const part = (sx, sy, sz, px, py, pz, color, solid = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...(alongX ? [sz, sy, sx] : [sx, sy, sz])), FPS.util.flat(color));
      m.position.set(alongX ? pz : px, py, alongX ? px : pz);
      m.userData.roll = true;   // bewegt sich: Kugeln prüfen es einzeln
      mesh.add(m);
      if (solid) w.solids.push(m);
    };
    part(half * 2, tall, 0.26, 0, tall / 2, 0, 0x59636b, true);
    for (const e of [-1, 1]) {
      for (const f of [-0.62, 0, 0.62]) part(0.22, tall - 0.1, 0.12, f * half, tall / 2, e * 0.17, 0x434b52);
      for (const h of [0.5, tall - 0.6]) part(half * 2 - 0.1, 0.22, 0.12, 0, h, e * 0.17, 0x434b52);
      for (let i = 0; i < half * 2 - 0.5; i++) part(0.5, 0.2, 0.05, -half + 0.5 + i, 0.14, e * 0.15, 0xd9a520);
      part(0.7, 0.7, 0.1, 0, tall * 0.42, e * 0.2, 0x7b2f28);
    }
    FPS.util.compact(mesh, w.solids);
    mesh.position.set(x, y + tall, z);
    w.root.add(mesh);
    const glow = (color) => FPS.util.flat(color, { emissive: color, emissiveIntensity: 1.1 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(...(alongX ? [0.9, 0.12, 0.3] : [0.3, 0.12, 0.9])), glow(0x3ddc6a));
    lamp.position.set(x, y + tall - 0.07, z);
    w.root.add(lamp);
    const box = new THREE.Box3(new THREE.Vector3(x - (alongX ? 0.15 : half), y + tall, z - (alongX ? half : 0.15)), new THREE.Vector3(x + (alongX ? 0.15 : half), y + tall * 2, z + (alongX ? half : 0.15)));
    box.door = true;
    w.colliders.push(box);
    w.doors.push({ x, y, z, alongX, half, tall, mesh, lamp, box, red: glow(0xff3b30), green: glow(0x3ddc6a) });
  }

  // Grubenbahn: von der Halle durch den Querstollen und das Depot bis zum Generator
  const TRACK = [[13, 0], [32.5, 0], [42.5, 7.5], [60, 7.5], [70, 0], [125, 0], [135, 7.5], [150, 7.5], [162.5, -5], [184, -5]];

  function railway(w, k, s) {
    const track = TRACK.map(([x, z]) => [x * s, z * s]);
    for (let i = 1; i < track.length; i++) {
      const [x0, z0] = track[i - 1], [x1, z1] = track[i], long = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(x1 - x0, z1 - z0);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.cos(turn), sz = -Math.sin(turn);
      for (const e of [-0.75, 0.75]) k.prop(k.B(0.1, 0.1, long + 0.3), STEEL, cx + sx * e, 0.09, cz + sz * e, [0, turn, 0]);
      for (let d = 0.6; d < long; d += 1.2) k.prop(k.B(2.1, 0.06, 0.28), BEAM, x0 + (x1 - x0) * d / long, 0.03, z0 + (z1 - z0) * d / long, [0, turn, 0]);
    }
    const mesh = new THREE.Group();
    const part = (geometry, x, y, z, color) => { const m = new THREE.Mesh(geometry, FPS.util.flat(color)); m.position.set(x, y - 0.5, z); m.castShadow = true; mesh.add(m); };   // Nullpunkt: Wagenboden
    part(k.B(1.9, 0.14, 3.4), 0, 0.42, 0, DARK);
    for (const e of [-1, 1]) {
      part(k.B(0.08, 0.55, 3.4), e * 0.92, 0.76, 0, OLIVE); part(k.B(1.9, 0.55, 0.08), 0, 0.76, e * 1.68, OLIVE);
      part(k.B(0.12, 0.1, 3.5), e * 0.94, 1.06, 0, 0xd9a520);
      for (const f of [-1.1, 1.1]) part(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12).rotateZ(Math.PI / 2), e * 0.75, 0.3, f, 0x1b1c1f);
      part(k.B(0.5, 0.3, 0.2), 0, 1.24, e * 1.68, DARK);
    }
    for (const e of [-1, 1]) { const m = new THREE.Mesh(k.B(0.34, 0.2, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); m.position.set(0, 0.74, e * 1.8); mesh.add(m); }
    FPS.util.compact(mesh);
    w.root.add(mesh);
    const v = (x, z, y = 0) => new THREE.Vector3(x * s, y, z * s);
    w.rides.push({ mesh, track, a: v(13, 0, 0.5), b: v(184, -5, 0.5), at: v(13, 0, 0.5), exitA: v(13, 2.6), exitB: v(184, -2.2), s: 0, sag: 0, room: 0.3, wait: 9, travel: 24, phase: 0, name: 'MINE TRAIN', ends: ['THE HALL', `THE ${s > 0 ? 'EAST' : 'WEST'} GENERATOR`] });
  }

  /** Seilbahn (cable) oder Lastenaufzug: Fahrkorb und Fahrplan für mountain.js. a und b: Boden des Korbs an den beiden Enden. */
  function ride(w, { a, b, exitA, exitB, cable, ...plan }) {
    const mesh = new THREE.Group(), v = (p) => new THREE.Vector3(...p);
    const part = (sx, sy, sz, x, y, z, color, solid = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), FPS.util.flat(color));
      m.position.set(x, y, z);
      m.castShadow = true;
      m.userData.roll = true;   // bewegt sich: Kugeln prüfen es einzeln
      mesh.add(m);
      if (solid) w.solids.push(m);
    };
    part(3, 0.16, 3, 0, -0.1, 0, STEEL);
    if (cable) {
      for (const e of [-1, 1]) { part(3, 0.95, 0.1, 0, 0.47, e * 1.45, OLIVE); part(0.1, 0.95, 3, e * 1.45, 0.47, 0, OLIVE); }
      for (const e of [-1, 1]) for (const f of [-1, 1]) part(0.09, 1.5, 0.09, e * 1.42, 1.65, f * 1.42, DARK, false);
      part(3.2, 0.12, 3.2, 0, 2.44, 0, OLIVE);
      part(0.14, 1.3, 0.14, 0, 3.1, 0, DARK, false);
      part(0.3, 0.3, 1, 0, 3.75, 0, DARK, false);
    } else for (const e of [-1, 1]) { part(0.08, 0.9, 3, e * 1.45, 0.45, 0, 0xc9a227, false); part(0.1, 2.6, 0.1, e * 1.45, 1.3, 0, STEEL, false); }
    FPS.util.compact(mesh, w.solids);
    w.root.add(mesh);
    w.rides.push({ mesh, a: v(a), b: v(b), at: v(a), exitA: v(exitA), exitB: v(exitB), s: 0, sag: cable ? 2.4 : 0, room: 0.95, ...plan });
  }

  const CABLE = [-24, 192, -14, 27];   // Talstation, Gipfelstation
  const ROPES = [[18, 29, 80, 124], [0, 34, -72, 124], [32, 11, 96, -4]];   // Abseilseile vom Gipfel (für Blau gespiegelt)

  /** Seil an einem Stahlbock oben und einem Pfahl unten. */
  function ropeway(w, k, s, ground, [x0, z0, x1, z1]) {
    const a = new THREE.Vector3(x0 * s, ground(x0 * s, z0 * s) + 2.9, z0 * s), b = new THREE.Vector3(x1 * s, ground(x1 * s, z1 * s) + 2.6, z1 * s);
    const long = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / long, dz = (b.z - a.z) / long, turn = Math.atan2(dx, dz), sag = 1.25;
    const at = (t) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
    for (let i = 0; i < 16; i++) {
      const p = at(i / 16), q = at((i + 1) / 16);
      const rope = k.prop(new THREE.CylinderGeometry(0.03, 0.03, p.distanceTo(q), 5).rotateX(Math.PI / 2), 0xb08a4a, 0, 0, 0);
      rope.position.copy(p).lerp(q, 0.5);
      rope.lookAt(q);
    }
    for (const e of [-1, 1]) k.prop(k.B(0.16, 3.4, 0.16), STEEL, a.x + dz * e * 0.9, a.y - 1.5, a.z - dx * e * 0.9, [0, turn, 0], true);
    k.prop(k.B(2.1, 0.18, 0.2), 0xc9a227, a.x, a.y + 0.12, a.z, [0, turn, 0], true);
    k.prop(k.B(0.28, 3.2, 0.28), STEEL, b.x + dx * 0.3, b.y - 1.3, b.z + dz * 0.3, [0, turn, 0], true);
    const ex = b.x - dx * 1.5, ez = b.z - dz * 1.5;
    w.ropes.push({ a, b, sag, exit: new THREE.Vector3(ex, ground(ex, ez), ez) });
  }

  /** Zwei Kabinen im Gegenverkehr vom Tal auf den Gipfel, dazu Stationen, Stützen und Seile. */
  function cableway(w, k, s, ground) {
    const A = [CABLE[0] * s, CABLE[1] * s], B = [CABLE[2] * s, CABLE[3] * s], long = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dx = (B[0] - A[0]) / long, dz = (B[1] - A[1]) / long, ya = ground(...A) + 0.35, yb = ground(...B) + 0.35;
    const turn = Math.atan2(dx, dz);
    const beam = (x, y, z, sx, sy, sz, color) => k.prop(k.B(sx, sy, sz), color, x, y, z, [0, turn, 0], true);
    for (const e of [-1, 1]) {
      const ox = dz * 2.3 * e, oz = -dx * 2.3 * e;
      const a = [A[0] + ox, ya, A[1] + oz], b = [B[0] + ox, yb, B[1] + oz];
      // Seil in kurzen Stücken entlang des Durchhangs
      const at = (t) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), t).setY(ya + (yb - ya) * t - 2.4 * 4 * t * (1 - t) + 3.9);
      const line = new THREE.Group();
      for (let i = 0; i < 24; i++) {
        const p = at(i / 24), q = at((i + 1) / 24), rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, p.distanceTo(q), 5).rotateX(Math.PI / 2), FPS.util.flat(DARK));
        rope.position.copy(p).lerp(q, 0.5);
        rope.lookAt(q);
        line.add(rope);
      }
      FPS.util.compact(line);
      w.root.add(line);
      ride(w, { cable: true, a, b, exitA: [a[0] - dx * 3, ground(a[0] - dx * 3, a[2] - dz * 3), a[2] - dz * 3], exitB: [b[0] + dx * 3, ground(b[0] + dx * 3, b[2] + dz * 3), b[2] + dz * 3],
        wait: 8, travel: 20, phase: e > 0 ? 0 : 0.5, name: 'CABLE CAR', ends: ['THE VALLEY', 'THE SUMMIT'] });
    }
    for (const [[x, z], y, back] of [[A, ya, -1], [B, yb, 1]]) {   // Stationen: Tor aus Stahl hinter den Kabinen
      const px = x + dx * back * 1.9, pz = z + dz * back * 1.9;
      for (const e of [-1, 0, 1]) beam(px + dz * 4.3 * e, y + 1.9, pz - dx * 4.3 * e, 0.35, 5.2, 0.35, STEEL);
      beam(px, y + 4.4, pz, 9.2, 0.45, 0.6, DARK);
      beam(px + dz * 2.15, y + 4.9, pz - dx * 2.15, 1.2, 0.7, 1.4, 0xc9a227); beam(px - dz * 2.15, y + 4.9, pz + dx * 2.15, 1.2, 0.7, 1.4, 0xc9a227);
      for (const e of [-1, 0, 1]) w.colliders.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(px + dz * 4.3 * e, y + 1.9, pz - dx * 4.3 * e), new THREE.Vector3(0.4, 5.2, 0.4)));
    }
    for (const t of [0.36, 0.7]) {   // Stützen
      const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, foot = ground(x, z) - 1, top = ya + (yb - ya) * t - 2.4 * 4 * t * (1 - t) + 3.8;
      beam(x, (foot + top) / 2, z, 0.7, top - foot, 0.7, STEEL);
      beam(x, top, z, 5.6, 0.35, 0.5, DARK);
      w.colliders.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, (foot + top) / 2, z), new THREE.Vector3(0.75, top - foot, 0.75)));
    }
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
    const post = (x, z, y, yaw, side) => w.posts.push([x, z, y, yaw, side]);

    const INK = [0xb9b4ab, 0xe9f0f5, 0xc3cdd6, 0x7b828b, 0x646a71, 0xa4aeb8, 0xf0f5f9, SNOW, 0x3d4c52].map((c) => new THREE.Color(c));   // einmal umrechnen statt pro Dreieck
    for (const mesh of T.meshes((x, z, h, slope, color) => {
      const n = noise(x, z, 6, 15), m = noise(x, z, 22, 18);
      if (h < -0.5 && Math.abs(z) > 150) color.copy(INK[8]);   // Seegrund
      else if (slope < 0.8 && path(x, z)[0] < 2.2 + n * 0.8) color.copy(INK[0]);
      else if (slope > 1.3 + n * 0.3 - Math.max(0, h - 45) * 0.004) {   // blanker Fels: schräge Schichten; hoch oben liegt Schnee in Rinnen und auf den Graten
        const high = clamp((h - 34) / 60, 0, 1), vein = noise(x, z, 9, 41) + noise(x, z, 4, 42) * 0.5;
        if (vein > 0.62 - high * 0.75 && slope < 2 + high * 2.2) color.copy(vein > 0.8 - high * 0.6 ? INK[1] : INK[2]);
        else color.copy(h > 50 ? INK[3] : INK[4]).multiplyScalar((1 + m * 0.14) * (Math.sin(h * 0.62 + x * 0.05 + m * 2.4) > 0.35 ? 0.82 : 1.04));
      }
      else if (slope > 0.95 + m * 0.15) color.copy(INK[5]);
      else color.copy(n > 0.2 ? INK[6] : INK[7]);
      color.multiplyScalar(1 + noise(x, z, 2.6, 16) * 0.05);
    })) {
      w.root.add(mesh);
      w.solids.push(mesh);
    }
    w.root.add(T.rims(ROCK));
    line(w);
    FPS.freezeLakes(w, FPS.MAPS.summit.lakes);
    portals(w, k);
    furnish(w, k);
    dress(w, k);
    FPS.summitSigns(w);

    mirror((s) => {
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      // ---------- Batterie auf der Bergschulter ----------
      k.bags(-40 * s, 75.6 * s, 12, 0.8, 0.95, G2);
      for (const d of [-1, 1]) { k.bags((-40 + d * 8) * s, 73 * s, 0.8, 5, 0.95, G2); post((-40 + d * 4.5) * s, 74.2 * s, G2, yaw + Math.PI, side); }
      w.guns.push([-46 * s, G2, 64 * s, yaw, 'mortar'], [-34 * s, G2, 64 * s, yaw, 'mortar']);
      w.mgs.push([-40 * s, G2, 73.8 * s, yaw + Math.PI]);
      w.crate(-32 * s, 57 * s, 1.1, G2); w.crate(-47 * s, 57.5 * s, 1.1, G2);

      // ---------- Gipfel ----------
      w.mgs.push([-17 * s, TOP, 20 * s, yaw + Math.PI], [15 * s, TOP, 14 * s, yaw, 'flak']);
      k.bags(-17 * s, 21.6 * s, 4.4, 0.7, 0.9, TOP);
      for (const x of [-22, -10, 10, 20]) { const z = x < 0 ? 24.4 : 23.8; post(x * s, z * s, ground(x * s, z * s), yaw + Math.PI, 2); }
      k.wire(-24 * s, -8 * s, 29 * s); k.wire(8 * s, 22 * s, 28 * s);
      w.crate(8 * s, 14 * s, 1.1, TOP - 0.05); w.crate(-20 * s, 12 * s, 1.1, TOP - 0.05);

      cableway(w, k, s, ground);
      railway(w, k, s);
      for (const rope of ROPES) ropeway(w, k, s, ground, rope);
      // Lastenaufzug in der Halle: vom Boden auf den Balkon
      ride(w, { a: [16.3 * s, 0.1, 8.2 * s], b: [16.3 * s, G1, 8.2 * s], exitA: [16.3 * s, 0, 5.6 * s], exitB: [16.3 * s, G1, 11.6 * s], wait: 6, travel: 6, phase: s > 0 ? 0 : 0.5, name: 'LIFT', ends: ['THE HALL', 'THE GALLERY'] });
      for (const e of [-1, 1]) w.box((16.3 + e * 1.75) * s, 0, 8.2 * s, 0.22, 16, 0.22, DARK);
      w.box(16.3 * s, 15.8, 8.2 * s, 4, 0.4, 0.5, DARK);

      // ---------- Suchscheinwerfer: Gipfel, Pass und Hauptquartier, jeweils auf einen Punkt am Boden gerichtet ----------
      const beacon = (x, z, y, tx, tz) => { const d = Math.hypot(tx - x, tz - z); w.beacons.push([x * s, y, z * s, Math.atan2(x - tx, z - tz) + (s > 0 ? 0 : Math.PI), Math.atan2(ground(tx * s, tz * s) - y - 1.5, d)]); };
      beacon(-6, 24, ground(-6 * s, 24 * s), -20, 118);
      beacon(141, 15, ground(141 * s, 15 * s), 128, -60);
      beacon(28, 228, ground(28 * s, 228 * s), 40, 130);

      // ---------- Pässe: jede Seite hat an beiden eine Stellung ----------
      for (const e of [1, -1]) {
        const x = 135 * e;
        k.bags(x - 4, s * 9, 4, 0.7, 1);
        k.bags(x + 5, s * 7, 0.7, 4, 1);
        post(x - 4, s * 10.3, ground(x - 4, s * 10.3), yaw, side);
        post(x + 3.8, s * 7, ground(x + 3.8, s * 7), yaw, side);
        k.hedgehog(x + 1, s * 26); k.hedgehog(x - 3, s * 30);
      }
      w.guns.push([-131 * s, ground(-131 * s, 12 * s), 12 * s, yaw, 'mortar']);
      w.mgs.push([131 * s, ground(131 * s, 13 * s), 13 * s, yaw]);

      // ---------- Tal: Talfront, Dorf, Hauptquartier ----------
      for (const [x0, z0, x1, z1] of DITCHES.slice(2)) for (const t of [0.2, 0.5, 0.8]) { const x = (x0 + (x1 - x0) * t) * s, z = (z0 + (z1 - z0) * t) * s; post(x, z, ground(x, z), yaw, side); }
      for (const [x0, z0, x1] of DITCHES.slice(2, 5)) k.wire((x0 + 3) * s, (x1 - 3) * s, (z0 - 7) * s);
      w.mgs.push([-20 * s, ground(-20 * s, 134 * s), 134 * s, yaw], [26 * s, ground(26 * s, 135.5 * s), 135.5 * s, yaw]);
      k.bags(-20 * s, 132.7 * s, 4, 0.7, 0.9); k.bags(26 * s, 134.2 * s, 4, 0.7, 0.9);
      k.house(48 * s, 150 * s, s, { floors: 2, wall: 0x8b8680, trim: BEAM, roof: false, side, snow: true });
      k.house(66 * s, 146 * s, s, { floors: 1, wall: 0x9a938a, trim: BEAM, side, snow: true });
      k.house(-66 * s, 158 * s, s, { floors: 2, wall: 0x9a938a, trim: BEAM, side, snow: true });
      k.house(-46 * s, 168 * s, s, { floors: 1, wall: 0x8b8680, trim: BEAM, roof: false, side, snow: true });
      k.car(57 * s, 162 * s, true, OLIVE);
      k.wreck(18 * s, 116 * s, s, 0x5d5a40); k.smoke(21 * s, 118 * s);
      k.wreck(-58 * s, 110 * s, s, 0x5d5a40);
      for (const [x, z] of [[-12, 111], [30, 108], [-30, 122], [48, 120], [-70, 126], [84, 124], [8, 121]]) {   // Felsbrocken als Deckung im Vorfeld
        const px = x * s, pz = z * s, y = ground(px, pz);
        for (const [a, b, r] of [[0, 0, 1.5], [1.7, 0.5, 1.1], [-1.5, -0.6, 0.9]]) {
          k.prop(new THREE.IcosahedronGeometry(r, 0), a ? 0x8b939b : ROCK, px + a, y + r * 0.35, pz + b, [a * 3, x, b], true);
          k.prop(new THREE.IcosahedronGeometry(r * 0.78, 0), 0xf0f5f9, px + a, y + r * 0.72, pz + b, [a * 3, x, b]);
        }
        k.collider(px, y - 1, pz, 4, 2.4, 1.6);
      }
      for (const x of [-26, 26]) {   // Haubitzen
        const z = 216, y = ground(x * s, z * s);
        w.guns.push([x * s, y, z * s, yaw]);
        k.bags(x * s, (z - 3.8) * s, 6, 0.7, 0.8, y);
        for (const e of [-1, 1]) k.bags(x * s + e * 3.8, z * s, 0.7, 4.4, 0.9, y);
        for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 7), SHELL, x * s - 1.8 + i * 0.26, y + 0.35, (z + 3.4) * s);
      }
      w.mgs.push([10 * s, 0, 246 * s, yaw, 'flak'], [150 * s, 6, 178 * s, yaw, 'flak']);
      k.bags(150 * s, 175.4 * s, 5, 0.7, 0.8, 6);
      for (const x of [-14, -6]) {   // Zelte
        for (const e of [-1, 1]) { k.prop(k.B(3.3, 0.1, 5.4), 0xb9c1c6, x * s + e * 1.25, 1.35, 250 * s, [0, 0, -e * 0.95], true); k.collider(x * s + e * 2.1, -0.3, 250 * s, 0.4, 1.4, 5.4); }
      }
      k.tower(16 * s, 226 * s, s, 0);
      headquarters(w, k, s, ground);
      w.vehicles.push(['jeep', -7 * s, 206 * s, yaw, side], ['jeep', 7 * s, 206 * s, yaw, side], ['jeep', 60 * s, 182 * s, yaw, side], ['sled', -12 * s, 204 * s, yaw, side], ['sled', 12 * s, 204 * s, yaw, side], ['sled', 15 * s, 204 * s, yaw, side], ['tank', 0, 214 * s, yaw, side], ['heli', 0, 236 * s, yaw, side]);
      w.vehicles.push(['sled', -4 * s, 24 * s, 0.52 + (s < 0 ? Math.PI : 0), 2]);   // Abfahrt vom Gipfel; nicht an erster Stelle: von dort aus misst bot-drivers das Wegenetz

      // Lawinenhänge: oben der Schneeüberhang, unten der Weg
      const slides = [[[[-168, 128], [-146, 118], [-118, 112]], 26], [[[104, 206], [92, 190], [72, 176]], 24], [[[-150, 40], [-138, 62], [-131, 96]], 20]];
      for (const [points, width] of slides) {
        w.slides.push({ path: points.map(([x, z]) => [x * s, z * s]), width });
        const [[px, pz]] = points;
        for (let i = 0; i < 9; i++) {
          const x = (px + Math.cos(i * 2.4) * i * 0.9) * s, z = (pz + Math.sin(i * 2.4) * i * 0.9) * s;
          const drift = k.prop(new THREE.IcosahedronGeometry(roll(1.6, 2.4), 0).scale(1.9, 0.5, 1.4), i % 3 ? 0xf6fafd : 0xdbe6ef, x, ground(x, z) + 0.1, z);   // Schneewechten, schräg am Hang
          const tilt = new THREE.Vector3(ground(x - 2, z) - ground(x + 2, z), 4, ground(x, z - 2) - ground(x, z + 2)).normalize();
          drift.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt);
        }
      }
    });
    k.house(0, 0, 1, { floors: 1, wall: CONCRETE, trim: DARK, side: 2, y: TOP, snow: true });   // Gipfelbunker

    // ---------- Natur ----------
    const near = (x, z, r) => [1, -1].some((s) =>
      PADS.some(([px, pz, pr]) => Math.hypot(x - px * s, z - pz * s) < pr + r)
      || [...GATES, ...PORTS].some((p) => { const a = x * s - p.x, b = z * s - p.z, v = a * p.dx + b * p.dz, u = Math.abs(a * p.dz - b * p.dx); return v > -6 && v < 34 && u < p.half + 4 + r + v * 0.5; })
      || gap(x * s, z * s, ...CABLE)[0] < 5 + r || ROPES.some((q) => gap(x * s, z * s, ...q)[0] < 2.5 + r)
      || DITCHES.some((d) => gap(x * s, z * s, ...d)[0] < 5 + r))
      || w.vehicles.some(([, vx, vz]) => Math.hypot(x - vx, z - vz) < 6 + r)
      || w.slides.some(({ path: p }) => p.slice(1).some((q, i) => gap(x, z, ...p[i], ...q)[0] < 9));
    const busy = (x, z, r) => w.colliders.some((b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r && b.max.y > ground(x, z) + 0.2);
    const free = (x, z, r) => path(x, z)[0] > 3.5 + r && !near(x, z, r) && T.slope(x, z) < 1.15 && !busy(x, z, r);
    for (let n = 0, tries = 0; n < 330 && tries < 2600; tries++) {   // Kiefern: Wälder im Tal, einzelne am Hang
      const x = roll(-300, 300), z = roll(6, 300);
      if ((ground(x, z) > 34 && roll() < 0.8) || noise(x, z, 40, 17) < -0.15 || !free(x, z, 1) || !free(-x, -z, 1)) continue;
      k.pine(x, z, true); k.pine(-x, -z, true);
      n++;
    }
    for (let n = 0; n < 230; n++) {   // Felsblöcke mit Schneehaube
      const x = roll(-290, 290), z = roll(4, 290), r = roll(0.8, 3), turn = roll(0, 6);
      if (!free(x, z, r)) continue;
      mirror((s) => {
        const y = ground(x * s, z * s);
        k.prop(new THREE.IcosahedronGeometry(r, 0), n % 3 ? ROCK : 0x8b939b, x * s, y + r * 0.25, z * s, [turn, turn * 2, 0], true);
        k.prop(new THREE.IcosahedronGeometry(r * 0.8, 0), 0xf0f5f9, x * s, y + r * 0.62, z * s, [turn, turn * 2, 0]);
        k.collider(x * s, y - 0.5, z * s, r * 1.4, r * 0.95 + 0.5, r * 1.4);
      });
    }
    drums(w, 8, 1917, (x, z) => (Math.abs(z) > 100 ? ground(x, z) : Math.sin(x * 9) * 9));   // nur im Tal
  }

  /** Hauptquartier im Tal: Kommandobaracke, Lazarettzelt, Funkmast, Landeplatz, Nachschub. */
  function headquarters(w, k, s, ground) {
    const at = (x, z) => [x * s, z * s, ground(x * s, z * s)], yaw = s > 0 ? 0 : Math.PI;
    k.house(27 * s, 250 * s, s, { W: 11, D: 10, floors: 1, wall: 0x59614c, trim: DARK, side: s > 0 ? 0 : 1, snow: true });
    // Landeplatz
    {
      const ring = k.prop(new THREE.RingGeometry(5.2, 5.6, 32).rotateX(-Math.PI / 2), 0xd9a520, 0, 0.06, 236 * s);
      ring.castShadow = false;
      for (const [x, z, a, b] of [[-1.1, 0, 0.4, 3.4], [1.1, 0, 0.4, 3.4], [0, 0, 1.8, 0.4]]) k.prop(k.B(a, 0.02, b), 0xd9a520, x, 0.05, 236 * s + z).castShadow = false;
    }
    // Lazarett: großes Zelt mit rotem Kreuz, Feldbetten darin
    {
      const [x, z, y] = at(-29, 240), W = 6, L = 9;
      for (const e of [-1, 1]) {
        w.box(x + e * W / 2, y, z, 0.12, 1.7, L, 0xdfe3df);
        k.prop(k.B(3.5, 0.1, L + 0.4), 0xd3d9d6, x + e * 1.52, y + 2.38, z, [0, 0, -e * 0.44], true);
        for (const [a, b] of [[0.9, 0.3], [0.3, 0.9]]) k.prop(k.B(a, 0.03, b), 0xc22f2a, x + e * 1.55, y + 2.44, z, [0, 0, -e * 0.44]);
        for (const v of [-2.8, 0, 2.8]) { k.prop(k.B(0.8, 0.12, 2), 0x6f7a58, x + e * 1.9, y + 0.45, z + v); k.prop(k.B(0.7, 0.1, 0.4), 0xf2f2ee, x + e * 1.9, y + 0.55, z + v - 0.7); k.collider(x + e * 1.9, y, z + v, 0.8, 0.5, 2); }
      }
      lamp(w, x, y + 2.75, z, 0.3, 0.12, 0.3);
    }
    // Funkmast mit Blinklicht und Abspannung
    {
      const [x, z, y] = at(-37, 256), H = 24;
      for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [0, 0.7]]) k.prop(k.B(0.12, H, 0.12), 0x8b3a30, x + a, y + H / 2, z + b, [0, 0, 0], true);
      for (let i = 1; i < 12; i++) k.prop(k.B(1.3, 0.07, 1.4), i % 2 ? 0xdfe3e6 : 0x8b3a30, x, y + i * 2, z, [0, i * 0.5, 0]);
      for (const e of [-1, 1]) k.prop(k.B(3.4, 0.08, 0.08), 0xb9c1c6, x, y + H - 2.5 - e, z);
      k.prop(new THREE.SphereGeometry(0.28, 8, 6), 0xff3a2a, x, y + H + 0.2, z).material = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
      k.collider(x, y, z, 1.6, H, 1.6);
      w.box(x + 3 * s, y, z, 2, 1.9, 1.6, OLIVE);
    }
    // Nachschub
    for (const [x, z, h] of [[19, 239, 1.1], [20.3, 239.4, 1.1], [19.6, 239.2, 2.2], [21.4, 241, 1.1]]) { const [px, pz, y] = at(x, z); w.crate(px, pz, 1.1, y + h - 1.1); }
    for (let i = 0; i < 5; i++) { const [x, z, y] = at(-22 + (i % 3) * 0.8, 252 + Math.floor(i / 3) * 0.8); k.prop(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10), i % 2 ? OLIVE : 0x3f4a37, x, y + 0.45, z, [0, 0, 0], true); }
    k.collider(-21.2 * s, 0, 252.4 * s, 2.4, 0.9, 1.6);
    k.car(-21 * s, 230 * s, false, OLIVE);
    k.bags(-6 * s, 262 * s, 8, 0.7, 0.9); k.bags(20 * s, 258 * s, 0.7, 5, 0.9);
  }

  FPS.MAPS.summit = {
    name: 'COLD SUMMIT', sim: true, step: 'snow', old: true,
    info: 'The biggest map: 640 × 640 m of jagged mountains with a fortress inside. Winding tunnels on four levels, casemates with guns and machine guns that fire out of the rock, batteries, two passes and a cable car to the summit. Ski down the slopes, ride the ropes and the mine train, burn the enemy shell store, break the ice under a tank. Watch out for blizzards and avalanches. Matches run twice as long here: 100 kills in TEAM BATTLE, 500 tickets in CONQUEST.',
    half: HALF, sky: 0xb4c3d1, dusk: true, fog: [90, 470], sides: true, long: 2, weather: 'snow', roof: 230, not: ['convoy'], front: 105, blizzard: true, skis: true,
    spawns: [[0, 146, 0], [0, -146, Math.PI], [-20, 148, 0], [20, -148, Math.PI], [22, 150, 0], [-22, -150, Math.PI], [-10, 156, 0], [10, -156, Math.PI], [12, 158, 0], [-12, -158, Math.PI], [40, 162, 0], [-40, -162, Math.PI]],
    zone: [0, 0, TOP, 8], stand: [0, 128, 0],
    push: { tickets: 110, reward: 12, pace: 0.36, hold: 0 },   // BREAKTHROUGH: lange Wege, Verteidiger kommen sonst zu spät (long verdoppelt noch)
    flags: FLAGS, lakes: LAKES.flatMap(([x, z, r]) => [[x, z, r], [-x, -z, r]]), peaks: PEAKS.flatMap(([x, z]) => [[x, z], [-x, -z]]),
    rooms: ROOMS.flatMap((r) => [1, -1].map((s) => [r.name.toUpperCase(), (r.x0 + r.x1) / 2 * s, (r.z0 + r.z1) / 2 * s, r.y])).filter(([name], i) => name !== 'GUARD' && (name !== 'HALL' || i === 0)),
    names: [['SUMMIT', 0, 16], ['WEST PASS', -135, 0], ['EAST PASS', 135, 0], ['RED HQ', 0, 266], ['BLUE HQ', 0, -266], ['RED VILLAGE', 62, 172], ['BLUE VILLAGE', -62, -172]],
    spotter: { name: 'SUMMIT', x: 0, y: TOP, z: 0, r: 30 },   // wer hier jemanden stehen hat, schießt genauer mit Haubitze und Mörser
    hot: [['FORTRESS HALL', 0, 0, 0], ['WEST PASS', -135, 22, 0], ['SUMMIT', 0, TOP, 0], ['EAST PASS', 135, 22, 0]].map(([title, x, y, z]) => ({ title, x, y, z })),
    packs: [[0, 122], [0, -122], [15, -6, 0], [-15, 6, 0], [36, 57, 0], [-36, -57, 0], [104, -7, 0], [-104, 7, 0], [-40, 58, G2], [40, -58, G2], [70, 77.5, G1], [-70, -77.5, G1], [186, 0, 0], [-186, 0, 0], [-12, -14, TOP], [12, 14, TOP]],
    madVehicles: [['tank', 14, 200, 0, 0], ['tank', -14, -200, Math.PI, 1]],
    build, targets: {}
  };
})();
