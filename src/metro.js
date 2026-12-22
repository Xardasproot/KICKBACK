// LAST STOP (nur REALISTIC, MAYHEM & Co.): gesperrte U-Bahn-Station bei Notlicht. Bahnsteighalle, zwei Tunnelröhren mit Zügen,
// Betriebsräume außen, eine Galerie quer über alles. Punktsymmetrisch: Süden (z > 0) = Rot. Alles liegt unter einer Decke (roof).
(() => {
  const { kit, drums } = FPS.warkit;
  const HALF = 60, P = 1.2, UP = 4.4, TOP = 7;   // Bahnsteig, Galerie, Decke
  const TILE = 0x8f9a94, TILE_DARK = 0x5d6864, CONCRETE = 0x6a6c6b, DARK = 0x3d4143, STEEL = 0x4a5058, YELLOW = 0xc9a227, CAR = 0x9aa4a8, STRIPE = 0xa8322a;
  const LIT = new THREE.MeshBasicMaterial({ color: 0xe9f3df }), RED = new THREE.MeshBasicMaterial({ color: 0xff4030 }), OFF = new THREE.MeshBasicMaterial({ color: 0x23282a });
  const height = (x) => (Math.abs(x) < 18 ? P : 0);

  function metro(w) {
    const k = kit(w, 1935, height);
    const { roll } = k;
    const glow = (x, y, z, sx, sy, sz, material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material); m.position.set(x, y, z); w.root.add(m); };
    /** Mauer an x = at (zWay) oder z = at, von a bis b, mit Durchgängen [von, bis]. */
    const wall = (zWay, at, a, b, y, top, gaps, color = TILE, t = 0.5) => {
      const part = (p, q, y0, y1) => { if (q - p > 0.05 && y1 - y0 > 0.05) w.box(zWay ? at : (p + q) / 2, y0, zWay ? (p + q) / 2 : at, zWay ? t : q - p, y1 - y0, zWay ? q - p : t, color); };
      let from = a;
      for (const [p, q] of [...gaps].sort((m, n) => m[0] - n[0])) { part(from, p, y, top); part(p, q, y + 2.6, top); from = q; }
      part(from, b, y, top);
    };
    /** Stufen von (x, z) in Richtung (dx, dz) abwärts: n Stufen zu 0,4 m, oberste auf Höhe top. */
    const stairs = (x, z, dx, dz, n, top, base, wide) => { for (let i = 0; i < n; i++) w.box(x + dx * (i + 0.5), base, z + dz * (i + 0.5), dx ? 1 : wide, top - (i + 1) * 0.4 - base + 0.4, dx ? wide : 1, i % 2 ? TILE_DARK : CONCRETE); };
    /** U-Bahn-Wagen in z-Richtung, begehbar, zwei Türen je Seite. */
    const car = (x, z) => {
      const L = 14, W = 3.2;
      w.box(x, 0.7, z, W, P - 0.7, L, DARK);
      for (const e of [-1, 1]) {
        const cx = x + e * (W / 2 - 0.06);
        for (const [p, q] of [[-7, -5], [-3.4, -1], [-1, 1], [1, 3.4], [5, 7]]) {
          w.box(cx, P, z + (p + q) / 2, 0.12, 0.95, q - p, CAR);
          k.deco(cx + e * 0.07, P + 0.55, z + (p + q) / 2, 0.02, 0.22, q - p, STRIPE);
        }
        for (const p of [-6.9, -5.05, -3.35, -1, 1, 3.35, 5.05, 6.9]) w.box(cx, P + 0.95, z + p, 0.12, 1.1, 0.2, CAR);
        w.box(cx, P + 2.05, z, 0.12, 0.45, L, CAR);
        w.box(x, P, z + e * (L / 2 - 0.06), W - 0.3, 0.95, 0.12, CAR);
        w.box(x, P + 2, z + e * (L / 2 - 0.06), W - 0.3, 0.5, 0.12, CAR);
        for (const d of [-4.6, 4.6]) k.deco(x + e * 0.9, 0.05, z + d, 0.3, 0.7, 2.6, 0x1b1c1f);
        for (const p of [-2.2, 2.2]) w.box(x + e * 1.2, P, z + p, 0.5, 0.45, 2, 0x35506b);
      }
      w.box(x, P + 2.5, z, W, 0.15, L, DARK);
      glow(x, P + 2.44, z, 0.2, 0.04, 9, roll() < 0.5 ? LIT : OFF);
    };

    // ---------- Hülle ----------
    w.box(0, TOP, 0, HALF * 2 + 4, 0.6, HALF * 2 + 4, 0x565c5e).castShadow = false;   // sonst läge alles im Schatten: das Sonnenlicht spielt die Deckenlampen
    for (const s of [1, -1]) k.deco(s * 39, 0, 0, 42, 0.03, HALF * 2, 0x4b4f50);
    for (const s of [1, -1]) { w.box(s * (HALF + 0.4), 0, 0, 0.8, TOP, HALF * 2 + 2, CONCRETE); w.box(0, 0, s * (HALF + 0.4), HALF * 2 + 2, TOP, 0.8, CONCRETE); }
    for (let i = -5; i <= 5; i++) w.box(0, 0, i * 12 * (HALF / 66), 36, P, 12 * (HALF / 66), i % 2 ? TILE_DARK : 0x68736f);   // Bahnsteigplatte in Feldern

    for (const s of [1, -1]) {
      const box = (x, y, z, sx, sy, sz, color, opts) => w.box(s * x, y, s * z, sx, sy, sz, color, opts);
      const gap = (list) => (s > 0 ? list : list.map(([a, b]) => [-b, -a]));
      // Halle ↔ Sperren ↔ Eingangshalle
      wall(false, s * 32, -18, 18, P, TOP, gap([[-13, -9], [-2, 2], [9, 13]]));
      wall(true, s * 18, s > 0 ? 32 : -60, s > 0 ? 60 : -32, P, TOP, gap([[43, 47]]));
      wall(true, s * -18, s > 0 ? 32 : -60, s > 0 ? 60 : -32, P, TOP, gap([[37, 41]]));
      stairs(s * 18, s * 45, s, 0, 2, P - 0.4, 0, 4);
      stairs(s * -18, s * 39, -s, 0, 2, P - 0.4, 0, 4);
      for (const x of [-12.2, -9.8, -1.2, 1.2, 9.8, 12.2]) box(x, P, 32.9, 0.3, 1, 1.4, STEEL);              // Sperren
      box(-6, P, 40, 4, 2.6, 2.4, 0x7a4a2c); k.deco(s * -6, P + 1.1, s * 38.78, 3, 0.9, 0.05, 0x1b1c1f);      // Kiosk
      box(6.5, P, 38, 2.4, 1.1, 1, TILE_DARK); box(7.5, P, 50, 1, 1.1, 5, TILE_DARK); box(-10, P, 50, 5, 1.1, 1, TILE_DARK);
      w.mgs.push([s * 0, P, s * 38.5, s > 0 ? 0 : Math.PI]);
      k.bags(0, s * 37.2, 3.4, 0.6, 0.9);
      // Halle: Säulen, Bänke, Automaten, Schutt
      for (const z of [6, 13, 20, 27]) for (const x of [-9, 9]) { box(x, P, z, 1.1, TOP - P, 1.1, TILE); k.deco(s * x, P, s * z, 1.2, 0.5, 1.2, STRIPE); }
      for (const [x, z, a, b] of [[0, 9, 3, 0.7], [0, 17, 3, 0.7], [-4.5, 24, 0.7, 3], [4.5, 24, 0.7, 3], [14, 25, 0.7, 3.4]]) box(x, P, z, a, 0.55, b, 0x7a5636);
      box(-14.5, P, 20, 1, 2, 2.2, 0x35506b); box(14.5, P, 14, 1, 2, 1.2, STRIPE);
      k.rubble(s * 3.4, s * 13.5, 1.6, CONCRETE, P);
      k.bags(s * -4, s * 5.6, 3, 0.6, 1, P); k.bags(s * 13.4, s * 7.5, 0.6, 3, 1, P);
      // Galerie quer über Halle und Gleise, Treppen in der Halle und nach außen
      stairs(s * 14.4, s * 3, 0, s, 8, UP, P, 3);
      box(14.4, UP, -2.92, 36, 1, 0.16, STEEL); box(5.9, UP, 2.92, 14, 1, 0.16, STEEL); box(24.2, UP, 2.92, 16.6, 1, 0.16, STEEL);
      box(24, UP - 0.3, 0, 12, 0.3, 6, CONCRETE);
      box(31.8, UP - 0.3, 0, 3.6, 0.3, 6, CONCRETE);
      stairs(s * 33.6, 0, s, 0, 11, UP, 0, 4);
      // Gleiströge: Schienen, Züge, Wände zu den Betriebsräumen
      for (const x of [19.3, 20.7, 25.3, 26.7]) k.deco(s * x, 0, 0, 0.12, 0.12, HALF * 2, 0x7d8388);
      for (let z = -58; z < 60; z += 2.4) for (const x of [20, 26]) k.deco(s * x, 0, z, 2.4, 0.05, 0.4, 0x3a2c22);
      for (const z of [-16, 0, 16]) car(s * 20, s * z);
      car(s * 26, s * 42); car(s * 26, s * -40);
      k.rubble(s * 26.4, s * 12, 2, CONCRETE, 0); k.bags(s * 25.5, s * 26, 5, 0.6, 1, 0); k.bags(s * 25.5, s * -26, 5, 0.6, 1, 0);
      const doors = gap([[-42, -38], [-22, -18], [-9, -6], [6, 9], [18, 22], [38, 42]]);
      wall(true, s * 30.2, -HALF, HALF, 0, UP - 0.3, doors, CONCRETE);
      wall(true, s * 30.2, -HALF, -3, UP - 0.3, TOP, [], CONCRETE); wall(true, s * 30.2, 3, HALF, UP - 0.3, TOP, [], CONCRETE);
      // Betriebsräume außen: Querwände, Generatoren, Regale, Rohre
      for (const z of [-46, -26, -12, 12, 26, 46]) wall(false, s * z, s > 0 ? 30.4 : -HALF, s > 0 ? HALF : -30.4, 0, TOP, gap(z % 4 ? [[33, 36], [50, 54]] : [[42, 46]]), TILE_DARK, 0.4);
      for (const [x, z, a, h, b, c] of [[50, 4, 5, 2.4, 2.4, 0x4f6a55], [50, -4, 5, 2.4, 2.4, 0x4f6a55], [40, 19, 1, 2.2, 6, STEEL], [46, 19, 1, 2.2, 6, STEEL], [54, 20, 3, 1.1, 1, 0x7a5636], [40, -19, 6, 1.1, 1, 0x7a5636], [52, -19, 1, 2.2, 7, STEEL],
        [38, 35, 3, 1.4, 3, 0x7a4a2c], [47, 36, 1.4, 2.2, 6, STEEL], [54, 33, 4, 1.1, 1, TILE_DARK], [38, -34, 1, 2.2, 6, STEEL], [48, -36, 5, 1.2, 1.4, 0x7a4a2c], [40, 53, 6, 1.1, 1, 0x7a5636], [52, -53, 2, 2.2, 2, 0x35506b], [38, -53, 1.4, 1.4, 4, 0x7a4a2c]]) box(x, 0, z, a, h, b, c);
      for (const y of [5.6, 6.2]) k.prop(new THREE.CylinderGeometry(0.16, 0.16, HALF * 2, 7).rotateX(Math.PI / 2), y > 6 ? 0x8a4a2c : STEEL, s * 58.6, y, 0);
      for (const [x, z] of [[44, 8], [36, -8], [56, 30], [35, 30], [43, -31], [56, -50], [12.5, 54], [-14, 44]]) w.crate(s * x, s * z, 1.1, height(x));
      // Notlicht: ein Teil der Röhren ist tot
      for (let z = 4; z < 60; z += 8) {
        for (const x of [-13, 0, 13]) glow(s * x, TOP - 0.06, s * z, 0.3, 0.08, 3.4, roll() < 0.6 ? LIT : OFF);
        glow(s * 29.85, 3, s * z, 0.08, 0.16, 0.7, z % 16 === 4 ? RED : OFF);
        glow(s * 45, TOP - 0.06, s * z, 3, 0.08, 0.3, roll() < 0.45 ? LIT : OFF);
        glow(s * 45, TOP - 0.06, s * -z, 3, 0.08, 0.3, roll() < 0.45 ? LIT : OFF);
      }
      for (const z of [10, 26]) { k.deco(s * -17.8, P + 2.6, s * z, 0.1, 0.8, 5, 0xe8e3d5); k.deco(s * -17.72, P + 2.86, s * z, 0.06, 0.28, 4.2, STRIPE); }   // Stationsschild
      for (const x of [-17.6]) k.deco(s * x, P + 0.01, 0, 0.35, 0.02, 64, YELLOW);
      // Stände der Bots: eigene Seite und Mitte
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      for (const [x, z, y, both] of [[-11, 34, P], [11, 34, P], [3.5, 34, P], [-9, 28.4, P], [9, 28.4, P], [-9, 14.4, P], [9, 7.4, P], [20, 18, P], [20, 3, P], [25.5, 27, 0], [-25.5, 27, 0], [35, 21, 0], [48, 14, 0], [-44, 14, 0], [-52, 28, 0],
        [24, 1.8, UP, 1], [4, 1.8, UP, 1], [-20, 5, P, 1], [44, 5.5, 0, 1]]) w.posts.push([s * x, s * z, y, yaw, both ? 2 : side]);
    }
    w.box(0, UP - 0.3, 0, 36, 0.3, 6, CONCRETE);   // Galerie über der Halle
    drums(w, 9, 1936, height);
  }

  FPS.MAPS.metro = {
    name: 'LAST STOP', sim: true, step: 'stone',
    info: 'REALISTIC only: a sealed subway station on emergency power. Trains you can fight through, a gallery across the tracks, dark service rooms. No sky – no long shots.',
    half: HALF, sky: 0x121517, fog: [14, 90], sides: true, night: 0.14, deck: 1.5, roof: 3,
    spawns: [[0, 55, 0, P], [0, -55, Math.PI, P], [-5, 55, 0, P], [5, -55, Math.PI, P], [4, 55, 0, P], [-4, -55, Math.PI, P], [-13, 56, 0, P], [13, -56, Math.PI, P]],
    zone: [0, 0, P, 6],
    packs: [[0, 21, P], [0, -21, P], [44, 0, 0], [-44, 0, 0], [35, 50, 0], [-35, -50, 0]],
    build: metro, targets: {}
  };
})();
