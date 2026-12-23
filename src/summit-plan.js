// COLD SUMMIT, Teil 1: der Plan. Stollennetz (Zellen auf dem Geländeraster) und die Form der Berge darüber; gebaut wird in summit.js.
// Punktsymmetrisch: alles hier beschreibt die Südhälfte (z > 0 = Rot), der Norden entsteht durch Drehung um 180°.
// Ebenen: Sappe -6 m, Stollen 0 m, Galerie 12 m, obere Galerie 24 m, Gipfel 46 m.
(() => {
  const { clamp, smooth, lerp } = FPS.util;
  const noise = FPS.terrainNoise;
  const HALF = 320, EDGE = 390, CELL = 2.5;
  const TOP = 46;                       // Gipfelplateau
  const G1 = 12, G2 = 24, SAP = -6;     // Galerien und Sappe
  const TALL = 4, COVER = 1.4;          // Stollenhöhe, Fels mindestens darüber
  const N = 200;                        // Zellen je Richtung vom Mittelpunkt aus

  // ---------- Stollennetz ----------
  /** Zelle "i,j" → Hohlräume übereinander: { y, top, rock, gate }. top = Infinity: nach oben offen. */
  const cells = new Map();
  const RUNS = [], STAIRS = [], GATES = [], PORTS = [], ROOMS = [];
  const clash = [];

  function hollow(i, j, y, top, rock) {
    for (const s of [1, -1]) {
      const key = s > 0 ? `${i},${j}` : `${-i - 1},${-j - 1}`;
      const list = cells.get(key) || [];
      const same = list.find((c) => c.y === y);
      if (same) { same.top = Math.max(same.top, top); same.rock = same.rock && rock; continue; }
      if (list.some((c) => c.y < top + 0.7 && y < c.top + 0.7)) { clash.push([key, y, top]); continue; }
      list.push({ y, top, rock });
      list.sort((a, b) => a.top - b.top);
      cells.set(key, list);
    }
  }
  const at = (v) => Math.round(v / CELL);
  const rect = (x0, z0, x1, z1, y, top, rock) => { for (let j = at(z0); j < at(z1); j++) for (let i = at(x0); i < at(x1); i++) hollow(i, j, y, top, rock); };
  const room = (name, x0, z0, x1, z1, y, tall) => { rect(x0, z0, x1, z1, y, y + tall, false); ROOMS.push({ name, x0, z0, x1, z1, y, top: y + tall }); };
  /** Stollen entlang eines Linienzugs, h = halbe Breite. Schräge Stücke werden zu versetzten Stufen im Raster, also zu verwinkelten Felsgängen. */
  function dig(h, y, points, tall = TALL) {
    const snap = (v) => Math.round((v - h) / CELL) * CELL + h;
    const put = (x, z) => rect(x - h, z - h, x + h, z + h, y, y + tall, true);
    for (let k = 1; k < points.length; k++) {
      const [x0, z0] = points[k - 1], [x1, z1] = points[k];
      const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) / CELL));
      let last = null;
      for (let q = 0; q <= n; q++) {
        const x = snap(lerp(x0, x1, q / n)), z = snap(lerp(z0, z1, q / n));
        if (last) put(x, last);
        put(x, z);
        last = z;
      }
    }
    RUNS.push({ h, y, tall, points });
  }
  /** Treppe: beginnt an der Kante (x, z) und steigt in Richtung (dx, dz) um rise Meter, 1 m pro Zelle. surface: Höhe des Geländes, wenn sie ins Freie führt. */
  function stair(x, z, dx, dz, y0, rise, surface = Infinity) {
    for (let k = 0; k < rise; k++) {
      const a = k * CELL, b = a + CELL, y = y0 + k;
      const [xa, xb] = dx ? [x + dx * a, x + dx * b] : [x - 2.5, x + 2.5];
      const [za, zb] = dz ? [z + dz * a, z + dz * b] : [z - 2.5, z + 2.5];
      const open = y + TALL + 0.6 + COVER > surface;
      rect(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y, open ? Infinity : y + TALL + 0.6, false);
    }
    STAIRS.push({ x, z, dx, dz, y0, rise });
    if (surface < Infinity) GATES.push({ x: x + dx * rise * CELL, z: z + dz * rise * CELL, dx, dz, half: 2.5, y: surface, hatch: true });
  }
  /** Tor ins Freie an der Kante (x, z) mit Blickrichtung (dx, dz); end: so weit ist es davor eben. */
  const gate = (x, z, dx, dz, half, y, end, fall) => GATES.push({ x, z, dx, dz, half, y, end, fall });
  /** Kasematte: Raum 10 × 10 m, an der Kante (x, z) eine Schießscharte in Richtung (dx, dz). low: tiefer wird das Vorfeld nicht abgetragen. */
  function port(x, z, dx, dz, y, low, gun = 'cannon', deep = 10) {
    const [x0, x1] = dx ? [Math.min(x, x - dx * deep), Math.max(x, x - dx * deep)] : [x - 5, x + 5];
    const [z0, z1] = dz ? [Math.min(z, z - dz * deep), Math.max(z, z - dz * deep)] : [z - 5, z + 5];
    rect(x0, z0, x1, z1, y, y + TALL, false);
    PORTS.push({ x, z, dx, dz, half: 5, y, low, gun });
  }

  // ----- Ebene 0: Stollen -----
  room('hall', -20, -15, 20, 15, 0, 18);
  room('gatehouse', -5, 82.5, 5, 95, 0, 5.5);
  dig(2.5, 0, [[0, 82.5], [0, 72.5], [-12.5, 60], [-12.5, 45], [0, 32.5], [0, 15]]);                                  // Hauptstollen
  room('guard', 5, 82.5, 12.5, 90, 0, 4);
  dig(2.5, 0, [[-80, 92.5], [-80, 77.5], [-67.5, 65], [-67.5, 47.5], [-55, 35], [-55, -7.5]]);                         // Weststollen
  dig(2.5, 0, [[75, 92.5], [75, 80], [87.5, 67.5], [87.5, 50], [72.5, 35], [72.5, 0]]);                                // Oststollen
  dig(2.5, 0, [[20, 0], [32.5, 0], [42.5, 7.5], [60, 7.5], [70, 0], [90, 0]]);                                         // Querstollen
  room('barracks', -42.5, 45, -27.5, 65, 0, 4);
  dig(2.5, 0, [[-12.5, 52.5], [-27.5, 52.5]]);
  dig(2.5, 0, [[-42.5, 57.5], [-67.5, 57.5]]);
  room('hospital', 22.5, 45, 40, 62.5, 0, 4);
  dig(2.5, 0, [[0, 32.5], [17.5, 32.5], [30, 40], [30, 45]]);
  dig(1.25, 0, [[-18.75, 15], [-18.75, 26.25], [-31.25, 38.75], [-31.25, 45]], 3);                                     // Kriechgänge
  dig(1.25, 0, [[38.75, 45], [38.75, 31.25], [46.25, 23.75], [46.25, 10]], 3);
  room('depot', 90, -10, 110, 10, 0, 6);
  dig(2.5, 0, [[110, 0], [125, 0], [135, 7.5], [150, 7.5], [162.5, -5], [180, -5]]);                                   // unter dem Pass hindurch
  // ----- Sappe: unter dem Tal bis hinter die Front -----
  stair(-35, 80, 0, -1, SAP, 6);
  dig(2.5, SAP, [[-35, 82.5], [-35, 100], [-47.5, 112.5], [-47.5, 125], [-37.5, 135]], 3.4);
  stair(-37.5, 137.5, 0, 1, SAP, 6, 0);
  // ----- Treppen zur Galerie -----
  dig(2.5, 0, [[-67.5, 47.5], [-100, 47.5]]);
  stair(-100, 45, 0, -1, 0, 12);
  dig(2.5, 0, [[72.5, 27.5], [55, 27.5], [55, 30]]);
  stair(55, 32.5, 0, 1, 0, 12);
  // ----- Ebene 1: Galerie hinter der Bergwand mit Kasematten -----
  dig(2.5, G1, [[-80, 0], [-80, 30], [-90, 40], [-90, 67.5], [-80, 77.5], [-62.5, 77.5], [-55, 70], [-35, 70], [-27.5, 77.5], [-12.5, 77.5], [-5, 70],
    [7.5, 70], [15, 77.5], [30, 77.5], [37.5, 70], [52.5, 70], [60, 77.5], [80, 77.5], [90, 67.5], [90, 35], [80, 25], [80, 0]]);
  dig(2.5, G1, [[-5, 70], [-5, 57.5], [15, 37.5], [15, 17.5]]);                                                        // zum Balkon der Halle
  dig(2.5, G1, [[-100, 12.5], [-80, 12.5]]);
  dig(2.5, G1, [[55, 65], [55, 70]]);
  port(-22.5, 90, 0, 1, G1, 0.4); port(20, 90, 0, 1, G1, 0.4);
  dig(2.5, G1, [[-45, 72.5], [-45, 80]]); port(-45, 90, 0, 1, G1, 0.4, 'flak');
  dig(2.5, G1, [[45, 72.5], [45, 80]]); port(45, 90, 0, 1, G1, 0.4, 'mg');
  // ----- Ebene 2: obere Galerie -----
  stair(-75, 22.5, 1, 0, G1, 12);
  dig(2.5, G1, [[-80, 22.5], [-77.5, 22.5]]);
  stair(77.5, 22.5, -1, 0, G1, 12);
  dig(2.5, G2, [[-42.5, 22.5], [-32.5, 22.5], [-32.5, 40], [-40, 47.5]]); gate(-40, 50, 0, 1, 2.5, G2, 12, 6);          // Tor zur Batterie
  dig(2.5, G2, [[45, 22.5], [35, 22.5], [35, 40], [27.5, 47.5]]); port(27.5, 60, 0, 1, G2, 14);
  dig(2.5, G2, [[35, 22.5], [20, 22.5], [12.5, 30], [-32.5, 30]]);
  stair(-90, 10, 0, -1, G1, 12);                                                                                       // zu den Kasematten am Pass
  dig(2.5, G2, [[-90, -22.5], [-100, -22.5]]); port(-110, -22.5, -1, 0, G2, 21);
  // ----- Treppenhaus zum Gipfel -----
  dig(2.5, G2, [[-32.5, 22.5], [-25, 22.5]]);
  stair(-22.5, 22.5, 1, 0, G2, 8);
  dig(2.5, G2 + 8, [[0, 22.5], [0, 15]]);
  stair(-2.5, 15, -1, 0, G2 + 8, 8);
  dig(2.5, G2 + 16, [[-25, 15], [-25, 7.5]]);
  stair(-22.5, 7.5, 1, 0, G2 + 16, 6, TOP);
  // ----- Hornwerk: eigene Festung jenseits des Passes -----
  room('generator', 180, -15, 200, 5, 0, 7);
  dig(2.5, 0, [[200, -5], [210, -5], [210, 25], [222.5, 37.5], [222.5, 60], [210, 72.5], [210, 87.5]]);
  stair(190, 5, 0, 1, 0, 12);
  dig(2.5, G1, [[190, 37.5], [190, 42.5], [200, 42.5]]);
  dig(2.5, G1, [[190, 42.5], [175, 57.5], [175, 70]]); port(175, 80, 0, 1, G1, 0.4);
  stair(200, 40, 0, -1, G1, 12);
  dig(2.5, G2, [[200, 7.5], [180, 7.5], [170, 10], [165, 10]]); port(155, 10, -1, 0, G2, 21, 'mg');
  // ----- Tore ins Tal -----
  gate(0, 95, 0, 1, 5, 0, 32, 14);
  gate(-80, 95, 0, 1, 2.5, 0, 28, 14);
  gate(75, 95, 0, 1, 2.5, 0, 28, 14);
  gate(210, 90, 0, 1, 2.5, 0, 26, 14);

  console.assert(!clash.length, 'summit: tunnels run into each other', JSON.stringify(clash.slice(0, 6)));

  /** Hohlräume als Rechtecke { x0, z0, x1, z1, y, top, rock } für world.caves. */
  const CAVES = (() => {
    const done = new Set(), list = [];
    const find = (i, j, c) => (cells.get(`${i},${j}`) || []).find((o) => !done.has(o) && o.y === c.y && o.top === c.top && o.rock === c.rock);
    const order = [...cells].map(([key, spans]) => [...key.split(',').map(Number), spans]).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    for (const [i, j, spans] of order) for (const c of spans) {
      if (done.has(c)) continue;
      let a = 1, b = 1;
      while (a < 24 && find(i + a, j, c)) a++;
      const row = (q) => { for (let p = 0; p < a; p++) if (!find(i + p, q, c)) return false; return true; };
      while (b < 24 && row(j + b)) b++;
      for (let q = 0; q < b; q++) for (let p = 0; p < a; p++) done.add(find(i + p, j + q, c));
      list.push({ x0: i * CELL, z0: j * CELL, x1: (i + a) * CELL, z1: (j + b) * CELL, y: c.y, top: c.top, rock: c.rock });
    }
    return list.sort((a, b) => a.top - b.top);
  })();

  /** So hoch muss der Fels an jedem Rasterpunkt mindestens liegen, damit kein Stollen offen steht. limit: nur Stollen bis zu dieser Deckenhöhe. */
  function shell(limit) {
    const W = 2 * N + 1, need = new Float32Array(W * W).fill(-99);
    for (const [key, spans] of cells) {
      const [i, j] = key.split(',').map(Number);
      const top = Math.max(...spans.map((c) => (c.top < limit ? c.top : -99))) + COVER;
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (j + b + N) * W + i + a + N; need[k] = Math.max(need[k], top); }
    }
    const fall = 1.25 * CELL;   // Böschung um die Stollen herum
    const pass = (from, to, step) => { for (let k = from; k !== to; k += step) for (const [o, d] of [[step, 1], [step * W, 1], [step * (W + 1), 1.41], [step * (W - 1), 1.41]]) { const v = need[k - o]; if (v !== undefined && v - fall * d > need[k]) need[k] = v - fall * d; } };
    pass(0, W * W, 1);
    pass(W * W - 1, -1, -1);
    return (x, z) => { const i = Math.round(x / CELL) + N, j = Math.round(z / CELL) + N; return i < 0 || j < 0 || i >= W || j >= W ? -99 : need[j * W + i]; };
  }
  const need = shell(Infinity), under = { [G1]: shell(G1), [G2]: shell(G2) };

  // ---------- Berge ----------
  /** Abstand zu einer Strecke und Anteil darauf. */
  function gap(x, z, x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
    return [Math.hypot(x - x0 - dx * t, z - z0 - dz * t), t];
  }
  // Ebene Plätze: [x, z, Radius, Höhe, Übergang]
  const LAKES = [[18, 174, 10], [30, 173, 9]];   // zugefrorener See im Tal: [x, z, Radius], Grund 1,5 m tief
  const PADS = [...LAKES.map(([x, z, r]) => [x, z, r, -1.5, 5]), [0, 0, 30, TOP, 16], [0, 236, 30, 0, 26], [-40, 65, 12, G2, 7], [-52, 158, 16, 1, 16], [54, 150, 13, 2, 15], [0, 128, 13, 0, 14], [-37.5, 156, 5, 0, 7], [-135, 0, 13, 22, 13], [150, 176, 12, 6, 14]];
  // Wege: [x, z, Höhe]
  const PATHS = [
    [[0, 236, 0], [0, 190, 0], [6, 160, 0], [0, 128, 0], [0, 95, 0]],
    [[0, 128, 0], [-40, 122, 0], [-80, 118, 0]], [[0, 128, 0], [40, 122, 0], [75, 118, 0], [120, 126, 1], [165, 122, 0], [210, 112, 0]],
    [[0, 190, 0], [-60, 178, 1], [-105, 150, 1], [-128, 112, 3], [-137, 72, 9], [-133, 36, 17], [-135, 0, 22], [-133, -36, 17], [-137, -72, 9], [-128, -112, 3], [-105, -150, 1], [-60, -178, 1], [0, -190, 0]],
    [[0, 190, 0], [60, 184, 2], [110, 172, 5], [150, 176, 6], [190, 160, 3], [210, 112, 0]],
    [[-133, 24, 19], [-112, 42, 25], [-88, 56, 31], [-66, 47, 37], [-46, 34, 42], [-24, 16, TOP]],                      // Westgrat zum Gipfel
    [[-40, 65, G2], [-56, 60, 29], [-72, 52, 35]]                                                                        // Batterie zum Westgrat
  ];
  // Schützengräben: Gipfel, Talfront, Passhöhe
  const DITCHES = [[-26, 24, -6, 25], [6, 25, 26, 22], [-34, 140, -8, 137], [10, 137, 40, 142], [60, 138, 92, 144], [-122, 17, -148, 17], [-92, 142, -66, 140]];
  // Gipfel: [x, z, Höhe über dem Grat, Radius]
  const PEAKS = [[64, 36, 74, 44], [-58, 22, 40, 30], [205, -12, 104, 72], [174, 36, 44, 36], [240, 44, 74, 62], [-174, 24, 48, 36], [-242, 74, 96, 78], [106, 48, 30, 30], [-106, 10, 34, 27],
    [-172, 150, 84, 56], [106, 226, 66, 46], [-110, 234, 72, 52], [264, 178, 120, 84], [-264, 216, 124, 88], [118, 146, 14, 22], [196, 226, 34, 40]];

  /** Zerklüfteter Grat aus mehreren Oktaven, 0 bis 1: scharfe Kämme, ruhige Täler. */
  function ridged(x, z) {
    let sum = 0, all = 0, weight = 1, share = 1;
    for (const [size, seed] of [[92, 21], [44, 22], [21, 23], [10, 24]]) {
      const v = (1 - Math.abs(noise(x, z, size, seed))) ** 2;
      [x, z] = [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8];   // jede Oktave gedreht, sonst sieht man das Raster
      sum += v * share * weight;
      all += share;
      weight = clamp(v * 1.5, 0, 1);
      share *= 0.5;
    }
    return sum / all;
  }
  /** Rohe Bergform einer Hälfte. */
  function range(x, z) {
    const wx = x + noise(x, z, 46, 31) * 13 + noise(x, z, 17, 34) * 4, wz = z + noise(x, z, 46, 32) * 13 + noise(x, z, 17, 35) * 4;
    const r = ridged(wx, wz), ax = Math.abs(x);
    const saddle = 1 - 0.62 * Math.exp(-(((ax - 135) / 21) ** 2));
    const crest = lerp(48, 66, smooth(clamp((ax - 130) / 90, 0, 1))) * saddle;
    const near = 1 - smooth(clamp((Math.abs(wz) - 12) / 88, 0, 1));
    let h = crest * near * (0.5 + 0.72 * r) + 15 * r ** 1.6 * (0.55 + 0.45 * noise(x, z, 70, 36)) + noise(x, z, 60, 33) * 2 + 0.8;
    for (const [px, pz, up, rad] of PEAKS) {
      if (Math.abs(wx - px) >= rad || Math.abs(wz - pz) >= rad) continue;
      const d = Math.hypot(wx - px, wz - pz) / rad;
      if (d >= 1) continue;
      const turn = Math.atan2(wz - pz, wx - px), rib = Math.abs(noise(Math.cos(turn) * 9 + px, Math.sin(turn) * 9 + pz, 3.4, 43));   // Rippen, die vom Gipfel herunterlaufen
      h += up * (1 - d) ** 1.3 * (0.5 + 0.85 * r) + up * (0.5 - rib) * 0.34 * Math.sin(Math.PI * Math.min(1, d * 1.15)) * (0.6 + 0.8 * r);
    }
    const out = (wx ** 4 + wz ** 4) ** 0.25 - 272 - noise(x, z, 80, 37) * 24;   // Kranz aus hohen Bergen
    if (out > 0) h += smooth(clamp(out / 105, 0, 1)) * (40 + 74 * r);
    return h;
  }
  const paths = [];
  for (const s of [1, -1]) for (const points of PATHS) for (let i = 1; i < points.length; i++) paths.push([points[i - 1], points[i], s]);
  /** Nächster Weg: [Abstand, Höhe]. */
  function path(x, z) {
    let best = Infinity, y = 0;
    for (const [p, q, s] of paths) {   // läuft beim Laden rund 300.000-mal: erst grob aussortieren, dann rechnen
      const u = x * s, v = z * s;
      if (u < Math.min(p[0], q[0]) - best || u > Math.max(p[0], q[0]) + best || v < Math.min(p[1], q[1]) - best || v > Math.max(p[1], q[1]) + best) continue;
      const [d, t] = gap(u, v, p[0], p[1], q[0], q[1]);
      if (d < best) { best = d; y = lerp(p[2], q[2], t); }
    }
    return [best, y];
  }

  const s0 = (z) => (z < 0 ? -1 : 1);
  /** 0 an den Öffnungen (dort liegt der Fels knapp über der Decke), 1 ab 16 m Abstand. */
  const MOUTHS = [...GATES, ...PORTS];
  const calm = (x, z) => {
    const u = x * s0(z), v = z * s0(z);
    let least = 1;
    for (const g of MOUTHS) if (Math.abs(u - g.x) < 16 && Math.abs(v - g.z) < 16) least = Math.min(least, clamp((Math.hypot(u - g.x, v - g.z) - 9) / 7, 0, 1));
    return least;
  };
  function shape(x, z) {
    const w = smooth(clamp((z + 26) / 52, 0, 1));   // die beiden Hälften gehen am Grat ineinander über
    let h = w >= 1 ? range(x, z) : w <= 0 ? range(-x, -z) : lerp(range(-x, -z), range(x, z), w);
    const [d, y] = path(x, z);
    const off = Math.max(0, d - 2.8);
    h = Math.min(lerp(h, y, 1 - smooth(clamp(off / 7, 0, 1))), y + 2 + off * 3 + off * off * 0.15);   // Hohlwege: steil, aber nie senkrecht, sonst steckt der Kopf im Hang
    for (const s of [1, -1]) for (const [px, pz, r, up, fall] of PADS) if (Math.abs(x - px * s) < r + fall && Math.abs(z - pz * s) < r + fall) h = lerp(h, up, 1 - smooth(clamp((Math.hypot(x - px * s, z - pz * s) - r) / fall, 0, 1)));
    for (const s of [1, -1]) for (const [x0, z0, x1, z1] of DITCHES) {
      const u = x * s, v = z * s;
      if (u < Math.min(x0, x1) - 5 || u > Math.max(x0, x1) + 5 || v < Math.min(z0, z1) - 5 || v > Math.max(z0, z1) + 5) continue;
      const [far] = gap(u, v, x0, z0, x1, z1);
      if (far < 5) h += far < 1.6 ? -1.5 : far < 2.9 ? -1.5 * (2.9 - far) / 1.3 : 0.5 * (1 - Math.abs(far - 3.7) / 1.3);
    }
    const least = need(x, z);
    if (least > h - 6) h = Math.max(h, least + 6 * ridged(x * s0(z), z * s0(z)) * smooth(clamp((least + 4) / 10, 0, 1)) * calm(x, z));
    // Schussfeld vor den Kasematten: fächerförmig abgetragen, aber nie bis auf einen tieferen Stollen
    for (const s of [1, -1]) for (const p of PORTS) {
      const px = x * s - p.x, pz = z * s - p.z;
      const v = px * p.dx + pz * p.dz, u = Math.abs(px * p.dz - pz * p.dx);
      if (v < -0.01 || v > 70) continue;
      const limit = Math.max(p.low, p.y - 2.6 - v * 0.3, (v > 25 ? need : under[p.y])(x, z)) + Math.max(0, u - p.half - 1.5 - v * 0.8) * 2.2;
      h = lerp(Math.min(h, limit), h, smooth(clamp((v - 40) / 30, 0, 1)));   // läuft bis 70 m aus, sonst steht am Ende eine 50 m hohe Wand
    }
    for (const s of [1, -1]) for (const g of GATES) {
      const px = x * s - g.x, pz = z * s - g.z;
      const v = px * g.dx + pz * g.dz, u = Math.abs(px * g.dz - pz * g.dx);
      if (g.hatch || v < -0.01 || v > g.end + g.fall) continue;
      h = lerp(h, g.y, (1 - smooth(clamp((u - g.half - 1.2) / 6, 0, 1))) * (1 - smooth(clamp((v - g.end) / g.fall, 0, 1))));
    }
    return h;
  }

  FPS.summitPlan = { HALF, EDGE, CELL, TOP, G1, G2, SAP, cells, CAVES, RUNS, STAIRS, GATES, PORTS, ROOMS, PADS, DITCHES, PEAKS, LAKES, gap, path, shape };
})();
