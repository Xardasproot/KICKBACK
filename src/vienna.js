// VIENNA (nur REALISTIC, MAYHEM & Co.): Stephansplatz im letzten Kriegsfrühling. Der Dom in der Mitte mit zwei begehbaren Türmen,
// darunter die Katakomben, außen die Ringstraße mit Bim, Zinshäuser, Burgtor und Flaktürme. Lange Straßen für Scharfschützen,
// enge Häuser für alle anderen. Punktsymmetrisch: Süden (z > 0) = Rot.
(() => {
  const { kit, drums, STOREY } = FPS.warkit;
  const HALF = 75, UP = 12, DEEP = 3.2;   // halbe Map, Turmstube, Tiefe der Katakomben
  const STONE = 0xa89d86, STONE_DARK = 0x7f7665, STONE_LIGHT = 0xc2b79f, CONCRETE = 0x77797a, CONCRETE_DARK = 0x5f6162, ASPHALT = 0x45474b, PAVING = 0x827b70;
  const WOOD = 0x6d4a2e, WOOD_DARK = 0x43301f, IRON = 0x33373c, COPPER = 0x5f9483, GOLD = 0xc99a2e, RED = 0xa82a26, CREAM = 0xe6dcc3, HEDGE = 0x46603a, BONE = 0xd8ceb4;
  // Fassaden: Schönbrunner Gelb, Creme, Altrosa, Graugrün, Grau
  const PLASTER = [0xcfa850, 0xcdbf9e, 0xbd9583, 0x9ba68a, 0xa8a196];
  /** Südhälfte, der Norden ist punktgespiegelt: [x, z, W, D, Etagen, Flachdach, Farbe] */
  const HOUSES = [
    [12, 32, 14, 14, 3, true, 0], [31, 32, 16, 14, 2, false, 2], [57, 32, 16, 14, 3, true, 1],
    [-12, 32, 14, 14, 2, true, 3], [-31, 32, 16, 14, 3, false, 4], [-57, 32, 16, 14, 2, true, 0],
    [26, 59, 14, 12, 2, true, 4], [-26, 59, 14, 12, 2, true, 2], [-57, 59, 16, 14, 4, true, 1]
  ];
  /** Katakomben (Südhälfte): [x0, z0, x1, z1, offen]. Offene Stücke liegen auf dem 5-m-Raster der Bodenfliesen. */
  const CRYPT = [[-20, 15, -10, 20, true], [-12, 0, -9, 15], [10, -5, 20, 0, true], [-10, -5, 10, 5]];

  const LIT = new THREE.MeshBasicMaterial({ color: 0xffc070 });
  const GLASS = [0x3c5f8f, 0x8f3a3a, 0x3f7a55, 0xb08a35].map((color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));

  /** Dachziegel des Doms: Zickzack in Grün, Gelb, Schwarz und Weiß. */
  function tiles() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const pen = canvas.getContext('2d'), colors = ['#4f7f5c', '#c9a83c', '#2b2d2b', '#d8d2bd'];
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
      const zig = Math.abs((i % 16) - 8);
      pen.fillStyle = colors[Math.floor((j + zig) / 4) % 4];
      pen.fillRect(i * 4, j * 4, 4, 4);
      pen.fillStyle = `rgba(0,0,0,${((i * 7 + j * 13) % 5) * 0.035})`;
      pen.fillRect(i * 4, j * 4, 4, 4);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.NearestFilter;
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, side: THREE.DoubleSide });
  }
  let roofing = null;

  /** Beschriftung an Hauswand oder Dach. */
  function sign(w, text, x, y, z, turn, wide, back = '#23282a', ink = '#e8d9a8') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const pen = canvas.getContext('2d');
    pen.fillStyle = back; pen.fillRect(0, 0, 512, 96);
    pen.strokeStyle = ink; pen.lineWidth = 4; pen.strokeRect(6, 6, 500, 84);
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.font = 'bold 58px Georgia, serif';
    pen.fillText(text, 256, 51, 470);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.1875), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    w.root.add(mesh);
  }

  /**
   * Mauer mit Löchern in Bausteine zerlegen. holes: [von, bis, unten, oben], auch mehrere übereinander.
   * Ergebnis: [von, bis, unten, oben] der gemauerten Stücke.
   */
  function pierce(a, b, y0, y1, holes) {
    const cuts = [...new Set([a, b, ...holes.flatMap((h) => [h[0], h[1]])])].filter((v) => v >= a && v <= b).sort((p, q) => p - q), parts = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const mid = (cuts[i] + cuts[i + 1]) / 2;
      let from = y0;
      for (const [, , lo, hi] of holes.filter((h) => mid > h[0] && mid < h[1]).sort((p, q) => p[2] - q[2])) {
        if (lo > from) parts.push([cuts[i], cuts[i + 1], from, lo]);
        from = Math.max(from, hi);
      }
      if (from < y1) parts.push([cuts[i], cuts[i + 1], from, y1]);
    }
    return parts;
  }
  {
    const parts = pierce(0, 10, 0, 6, [[2, 4, 0, 2.5], [2, 4, 4, 5], [7, 8, 1, 2]]);
    const area = parts.reduce((sum, [a, b, c, d]) => sum + (b - a) * (d - c), 0);
    console.assert(Math.abs(area - (60 - 5 - 2 - 1)) < 1e-9 && !parts.some(([a, b, c, d]) => a < 3 && b > 3 && c < 1 && d > 1), 'vienna: pierce');
    console.assert(CRYPT.every(([x0, z0, x1, z1, open]) => !open || [x0, z0, x1, z1].every((v) => v % (HALF * 2 / 30) === 0)), 'vienna: Einstiege liegen auf dem Fliesenraster');
  }

  /** Katakomben: Böden, Decken, Treppen und Mauern an jeder Kante, an die kein weiteres Stück grenzt. */
  function crypt(w, k) {
    const rects = [1, -1].flatMap((s) => CRYPT.map(([x0, z0, x1, z1, open]) => (s > 0 ? [x0, z0, x1, z1, open] : [-x1, -z1, -x0, -z0, open])));
    const inside = (x, z) => rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    for (const [x0, z0, x1, z1, open] of rects) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0;
      w.pits.push([x0, z0, x1, z1, DEEP, !!open]);
      w.box(cx, -DEEP - 0.2, cz, sx, 0.2, sz, 0x5b5348, { collide: false });
      if (!open) w.box(cx, -0.41, cz, sx, 0.4, sz, STONE_DARK);
    }
    // Mauern: jede Kante des 1-m-Rasters zwischen innen und außen, zu Läufen zusammengefasst
    const wall = (zWay, at, sign) => {
      let from = null;
      for (let p = -21; p <= 21; p++) {
        const edge = zWay ? inside(at - sign * 0.5, p + 0.5) && !inside(at + sign * 0.5, p + 0.5) : inside(p + 0.5, at - sign * 0.5) && !inside(p + 0.5, at + sign * 0.5);
        if (edge && from === null) from = p;
        if (edge || from === null) continue;
        const mid = (from + p) / 2, out = at + sign * 0.25;
        w.box(zWay ? out : mid, -DEEP, zWay ? mid : out, zWay ? 0.5 : p - from, DEEP - 0.01, zWay ? p - from : 0.5, from % 2 ? STONE_DARK : 0x746b5b);
        from = null;
      }
    };
    for (let at = -21; at <= 21; at++) for (const sign of [1, -1]) { wall(true, at, sign); wall(false, at, sign); }
    for (const s of [1, -1]) {
      const box = (x, y, z, sx, sy, sz, color, opts) => w.box(s * x, y, s * z, sx, sy, sz, color, opts);
      for (let i = 0; i < 8; i++) {   // vom Platz (nach +x hinab) und aus dem Dom (nach -x hinab)
        box(-19.5 + i, -DEEP, 17.5, 1, DEEP - (i + 1) * 0.4 + 0.4, 5, i % 2 ? STONE_DARK : STONE);
        box(19.5 - i, -DEEP, -2.5, 1, DEEP - (i + 1) * 0.4 + 0.4, 5, i % 2 ? STONE_DARK : STONE);
      }
      // Geländer um die Einstiege, oben offen
      box(-14.75, 0, 20.25, 10.5, 1, 0.5, STONE); box(-14.75, 0, 14.75, 10.5, 1, 0.5, STONE); box(-9.75, 0, 17.5, 0.5, 1, 6, STONE);
      box(14.75, 0, 0.25, 10.5, 1, 0.5, STONE); box(14.75, 0, -5.25, 10.5, 1, 0.5, STONE); box(9.75, 0, -2.5, 0.5, 1, 6, STONE);
      // Beinhaus: Pfeiler, Regale mit Schädeln, Särge
      for (const x of [3.5]) box(x, -DEEP, 0, 1, DEEP - 0.42, 1, STONE);
      box(-2, -DEEP, 4.55, 7, 1.9, 0.7, WOOD_DARK); box(7.6, -DEEP, 2.4, 2, 0.9, 1, WOOD);
      for (const y of [0.05, 0.65, 1.25, 1.92]) for (let q = 0; q < 14; q++) k.prop(new THREE.IcosahedronGeometry(0.16, 0), q % 4 ? BONE : 0xbfb497, s * (-5.2 + q * 0.49), -DEEP + y + 0.14, s * (y > 1.9 ? 4.55 : 4.16), [q, q * 2, 0]);
      k.deco(s * 7.6, -DEEP + 0.9, s * 2.4, 2.1, 0.1, 1.1, WOOD_DARK);
      for (const [x, z] of [[-4, 0], [-10.5, 8], [-11, 17.5], [8, -2.5]]) { k.lantern(s * x, -0.62, s * z); w.lamps.push([s * x, -0.75, s * z]); }
    }
  }

  function vienna(w) {
    const k = kit(w, 1945);
    const { roll, deco, prop } = k;
    const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
    crypt(w, k);
    w.addFloor(PAVING, 0x7a7469, 0x6b6a58);
    // Fahrbahnen, Gehsteige, Pflaster (nur Optik)
    for (const x of [-44, 44]) { deco(x, 0, 0, 7, 0.03, 148, ASPHALT); for (let z = -70; z < 72; z += 6) deco(x, 0.03, z, 0.22, 0.01, 2.6, 0x9a988c); }
    for (const s of [1, -1]) {
      deco(0, 0.01, s * 45.5, 148, 0.03, 10, ASPHALT);
      for (const z of [42.6, 44, 47, 48.4]) deco(0, 0.03, s * z, 148, 0.05, 0.12, 0x9aa0a5);
    }

    for (const [i, h] of HOUSES.entries()) for (const s of [1, -1]) house(w, k, s, ...h, i);

    for (const s of [1, -1]) {
      const team = s > 0 ? 0 : 1, yaw = s > 0 ? 0 : Math.PI;
      const box = (x, y, z, sx, sy, sz, color, opts) => w.box(s * x, y, s * z, sx, sy, sz, color, opts);
      const deck = (x, y, z, sx, sy, sz, color) => deco(s * x, y, s * z, sx, sy, sz, color);
      const shape = (geometry, color, x, y, z, turn = [0, 0, 0], solid = true) => prop(geometry, color, s * x, y, s * z, turn, solid);
      const face = (text, x, y, z, turn, wide, ...rest) => sign(w, text, s * x, y, s * z, turn + yaw, wide, ...rest);
      /** Gelochte Mauer: along = läuft in x-Richtung. */
      const wall = (along, at, a, b, y0, y1, t, color, holes) => { for (const [p, q, lo, hi] of pierce(a, b, y0, y1, holes)) box(along ? (p + q) / 2 : at, lo, along ? at : (p + q) / 2, along ? q - p : t, hi - lo, along ? t : q - p, color); };

      /** Turm mit Wendeltreppe, 9 × 9 m: jede Seite steigt 2 m. Eingang an der Ecke (+, +), oben nach sides Seiten. doors: weitere Löcher je Wand. */
      const shaft = (cx, cz, sides, color, dark, doors = {}) => {
        const top = sides * 2, H = top - 0.3;
        const slit = (n) => Array.from({ length: sides }, (_, i) => i).filter((i) => i % 4 === n).map((i) => [-0.35, 0.35, i * 2 + 2, i * 2 + 3.3]).filter((h) => h[3] < H);
        wall(true, cz + 4.25, cx - 4.5, cx + 4.5, 0, H, 0.5, color, [[2, 4, 0, 2.4], ...slit(0), ...(doors.front || [])].map(([a, b, lo, hi]) => [cx + a, cx + b, lo, hi]));
        wall(true, cz - 4.25, cx - 4.5, cx + 4.5, 0, H, 0.5, color, slit(2).map(([a, b, lo, hi]) => [cx + a, cx + b, lo, hi]));
        wall(false, cx + 4.25, cz - 4, cz + 4, 0, H, 0.5, color, [[2, 3.99, 0, 2.4], ...slit(3)].map(([a, b, lo, hi]) => [cz + a, cz + b, lo, hi]));
        wall(false, cx - 4.25, cz - 4, cz + 4, 0, H, 0.5, color, [...slit(1), ...(doors.side || [])].map(([a, b, lo, hi]) => [cz + a, cz + b, lo, hi]));
        box(cx, 0, cz, 4, top, 4, dark);
        const corners = [[3, 3], [-3, 3], [-3, -3], [3, -3]];
        for (let n = 0; n <= sides; n++) {
          const [u, v] = corners[n % 4], [p, q] = corners[(n + 1) % 4], h = n * 2, thick = (y) => (y < 7 ? y : 0.8);
          if (h) box(cx + u, h - thick(h), cz + v, 2, thick(h), 2, dark);
          if (n === sides) break;
          for (let i = 0; i < 4; i++) {
            const t = (i + 1.5) / 6, y = h + (i + 1) * 0.4;
            box(cx + u + (p - u) * t, y - thick(y), cz + v + (q - v) * t, p === u ? 2 : 1, thick(y), p === u ? 1 : 2, i % 2 ? color : dark);
          }
        }
        for (let n = 1; n < sides; n += 2) { const [u, v] = corners[n % 4]; k.lantern(s * (cx + u * 1.27), n * 2 + 2.1, s * (cz + v * 1.27)); }
      };

      // ---------- Dom: Langhaus, Empore, Turm ----------
      const windows = [-21, -6, 6, 21].flatMap((x) => [[x - 0.6, x + 0.6, 1, 2.2], [x - 0.8, x + 0.8, 3.6, 7.6]]);
      wall(true, 9.75, -26, 26, 0, 9, 0.5, STONE, [...windows, ...[-14, 14].map((x) => [x - 1.5, x + 1.5, 0, 3.2])]);
      for (const x of [-21, -6, 6, 21]) {
        for (const e of [-0.27, 0.27]) deck(x + e, 3.6, 9.75, 0.08, 4, 0.12, STONE_DARK);
        for (let q = 0; q < 6; q++) if ((q * 5 + x + 40) % 3) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.9), GLASS[(q + x + 40) % 4]); m.position.set(s * (x + (q % 3 - 1) * 0.54), q < 3 ? 4.6 : 6.6, s * 9.75); w.root.add(m); }
        shape(cone(0.95, 1.6, 4), STONE_DARK, x, 8.5, 10.02, [0, Math.PI / 4, 0], false);
      }
      for (const x of [-24.6, -17.6, -10.4, -2.4, 2.4, 10.4, 17.6, 24.6]) { box(x, 0, 10.7, 1, 8.4, 1.4, STONE_DARK); shape(cone(0.62, 3, 4), STONE_LIGHT, x, 9.9, 10.7, [0, Math.PI / 4, 0]); }
      for (const x of [-14, 14]) { deck(x, 3.2, 10.1, 3.8, 0.35, 0.3, STONE_LIGHT); shape(cone(2, 2.2, 4), STONE_LIGHT, x, 4.6, 10, [0, Math.PI / 4, 0], false); for (const e of [-1.75, 1.75]) deck(x + e, 0, 10.1, 0.35, 3.2, 0.3, STONE_LIGHT); }
      deck(0, 8.7, 10.05, 52, 0.35, 0.25, STONE_LIGHT);
      wall(false, 26.25, -10, 10, 0, 9, 0.5, STONE, [[-4, -2, 4, 6.3]]);
      box(23, 3.7, 0, 6, 0.3, 19, STONE_DARK);                                                  // Empore
      box(20.1, 4, 0, 0.2, 0.95, 19, WOOD); deck(20.1, 4.95, 0, 0.4, 0.08, 19, WOOD_DARK);
      for (const z of [-6.5, 6.5]) for (const x of [4.6, 9, 18.4]) { box(x, 0, z, 1.2, 8.7, 1.2, STONE); deck(x, 0, z, 1.6, 0.5, 1.6, STONE_DARK); deck(x, 7.4, z, 1.6, 0.4, 1.6, STONE_LIGHT); }
      for (const x of [-1.6, -4, -6.4]) box(x, 0, 3.6, 0.6, 0.95, 3.6, WOOD);                    // Kirchenbänke
      box(23.6, 0, 6.6, 1.4, 1.1, 3, STONE_LIGHT); deck(23.6, 1.1, 6.6, 1.5, 0.05, 1.6, CREAM); deck(24.8, 0, 6.6, 0.3, 3.2, 2.6, GOLD);   // Seitenaltar
      box(22.6, 0, -7.4, 0.8, 2.4, 2.4, WOOD_DARK);                                              // Beichtstuhl
      for (const [x, z] of [[14, 6], [0.8, 8.4], [21, 1.5]]) { k.lantern(s * x, 3.3, s * z); w.lamps.push([s * x, 3, s * z]); }
      // Dach: steil, Zickzackziegel, in der Mitte ausgebrannt
      roofPart(w, s * 15.25, 22.5, 9, 10.6, 13);
      for (let h = 0; h < 5; h++) k.collider(s * 15.25, 9 + h * 2.6, 0, 22.5, 2.6, 21.2 * (1 - (h + 0.5) / 5));
      box(15.25, 8.7, 0, 22.5, 0.3, 19, STONE_DARK);
      for (const x of [-2.6, 0.2, 2.9]) shape(k.B(0.35, 15.6, 0.35), 0x2b2421, x, 14.6 + (x > 2 ? 0 : -1), 4.6, [s * -0.68, 0, 0], false);   // verkohlte Sparren
      k.rubble(0, s * 7.4, 1.3, STONE_DARK, 0);

      shaft(31, 0, UP / 2, STONE, STONE_DARK, { side: [[-4, -2, 4, 6.3]] });
      // Turmstube: rundum offen, Brüstung als Deckung. Links bleibt das Treppenloch frei
      box(32.75, UP - 0.3, 0, 5.5, 0.3, 9, STONE_DARK); box(28.25, UP - 0.3, -3.25, 3.5, 0.3, 2.5, STONE_DARK);
      box(26.75, UP - 0.3, 1.25, 0.5, 0.3, 6.5, STONE_DARK); box(28, UP - 0.3, 4.25, 3, 0.3, 0.5, STONE_DARK);
      box(30.1, UP, 1, 0.2, 0.95, 6, WOOD_DARK);
      for (const e of [-1, 1]) {
        box(31, UP, e * 4.25, 9, 0.95, 0.5, STONE); box(31 + e * 4.25, UP, 0, 0.5, 0.95, 8, STONE);
        box(31, UP + 3.9, e * 4.25, 9, 1.1, 0.5, STONE); box(31 + e * 4.25, UP + 3.9, 0, 0.5, 1.1, 8, STONE);
        box(31, UP + 0.95, e * 4.25, 0.7, 2.95, 0.5, STONE_DARK); box(31 + e * 4.25, UP + 0.95, 0, 0.5, 2.95, 0.7, STONE_DARK);
        for (const f of [-1, 1]) { box(31 + e * 4.1, 0, f * 4.1, 1.2, UP + 5, 1.2, STONE_DARK, { collide: false }); k.collider(s * (31 + e * 4.1), UP + 0.95, s * f * 4.1, 1.1, 3, 1.1); shape(cone(0.8, 5.5, 4), STONE_LIGHT, 31 + e * 4.1, UP + 7.6, f * 4.1, [0, Math.PI / 4, 0]); }
      }
      box(31, UP + 5, 0, 9.4, 0.4, 9.4, STONE_DARK);
      for (const y of [4, 8]) { deck(31, y - 0.1, 4.6, 9.3, 0.25, 0.25, STONE_LIGHT); deck(31, y - 0.1, -4.6, 9.3, 0.25, 0.25, STONE_LIGHT); deck(35.6, y - 0.1, 0, 0.25, 0.25, 9.3, STONE_LIGHT); }
      if (s > 0) {   // Südturm mit hoher Spitze
        shape(cyl(3.1, 4.2, 8, 8), STONE, 31, UP + 9.4, 0); shape(cone(3.1, 25, 8), STONE_DARK, 31, UP + 25.8, 0);
        for (let q = 0; q < 8; q++) shape(cone(0.42, 4, 4), STONE_LIGHT, 31 + Math.cos(q * 0.785) * 3.5, UP + 14, Math.sin(q * 0.785) * 3.5, [0, 0, 0], false);
        for (let q = 0; q < 5; q++) shape(cyl(2.6 - q * 0.5, 2.75 - q * 0.5, 0.3, 8), STONE_LIGHT, 31, UP + 16.5 + q * 4, 0, [0, 0, 0], false);
        shape(new THREE.IcosahedronGeometry(0.4, 1), GOLD, 31, UP + 38.4, 0, [0, 0, 0], false);
      } else {       // Nordturm: nie fertig gebaut, nur die Haube
        shape(cyl(3, 3.4, 2.6, 8), STONE, 31, UP + 6.7, 0); shape(new THREE.SphereGeometry(3, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), COPPER, 31, UP + 8, 0);
        shape(cyl(0.9, 1, 1.8, 8), STONE_LIGHT, 31, UP + 11.6, 0); shape(cone(1.1, 1.8, 8), COPPER, 31, UP + 13.4, 0);
      }
      for (const [x, z] of [[33.5, -3], [33.5, 3], [32, -3.1]]) w.posts.push([s * x, s * z, UP, z < 0 ? yaw : yaw + Math.PI, 2]);
      w.posts.push([s * 21.3, s * 4, 4, s > 0 ? Math.PI / 2 : -Math.PI / 2, 2]);

      // ---------- Stephansplatz: Deckung auf dem Weg zum Dom ----------
      k.bags(s * -3, s * 15.5, 5, 0.7, 1.12); k.bags(s * 8, s * 18, 0.7, 4, 1.12); k.bags(s * 38, s * 12, 4, 0.7, 1.12); k.bags(s * -28, s * 14, 5, 0.7, 1.12);
      k.car(s * 21, s * 19, true, 0x3f5560); k.car(s * -25, s * 20.4, false, 0x5a4a42);
      k.rubble(s * 24, s * 14, 1.7, STONE); k.rubble(s * -6, s * 21.4, 1.4, PLASTER[3]);
      // Litfaßsäulen
      for (const [x, z] of [[2.4, 20.6], [38.4, 21], [-39.5, 41.4], [18, 50.6]]) {
        shape(cyl(0.8, 0.8, 3.1, 14), CREAM, x, 1.55, z); shape(cyl(0.95, 0.95, 0.25, 14), COPPER, x, 3.2, z); shape(cone(0.9, 0.6, 14), COPPER, x, 3.6, z); k.collider(s * x, 0, s * z, 1.5, 3.4, 1.5);
        for (let q = 0; q < 7; q++) { const a = q * 0.9; shape(k.B(0.6, 0.8, 0.02), [RED, 0x35506b, 0xd8b23c, 0x3f6e55][q % 4], x + Math.sin(a) * 0.81, 1 + (q % 2) * 1, z + Math.cos(a) * 0.81, [0, a, 0], false); }
      }
      // Fiaker ohne Pferde
      box(-20, 0.55, 12.4, 2.6, 0.9, 1.3, 0x2a1c1a); deck(-20.7, 1.45, 12.4, 1.2, 0.9, 1.3, 0x1f2226); deck(-18.9, 1.45, 12.4, 0.5, 0.35, 1.1, RED);
      for (const x of [-21, -19]) for (const e of [-0.75, 0.75]) shape(cyl(0.55, 0.55, 0.1, 12), WOOD_DARK, x, 0.55, 12.4 + e, [Math.PI / 2, 0, 0], false);
      for (const e of [-0.4, 0.4]) shape(k.B(2.4, 0.08, 0.08), WOOD, -17.6, 0.62, 12.4 + e, [0, 0, -0.18], false);

      // ---------- Plätze außen: links Pestsäule oder goldener Walzerkönig, Hecken, Würstelstand ----------
      box(58, 0, 0, 5, 0.4, 5, STONE_LIGHT); box(58, 0.4, 0, 2.6, 1.5, 2.6, STONE);
      if (s > 0) {
        for (const e of [-1, 1]) { shape(k.B(0.9, 4.2, 0.8), CREAM, 58 + e * 1.9, 2.5, 0); shape(k.B(2.4, 0.8, 0.8), CREAM, 58 + e * 1.1, 5, 0, [0, 0, e * -0.6]); }
        shape(cyl(0.2, 0.34, 1.1, 8), GOLD, 58, 2.45, 0); shape(k.B(0.62, 0.85, 0.36), GOLD, 58, 3.35, 0); shape(new THREE.IcosahedronGeometry(0.23, 1), GOLD, 58, 4.02, 0);
        shape(k.B(0.16, 0.7, 0.16), GOLD, 57.65, 3.55, 0.2, [0.9, 0, 0.5], false); shape(k.B(0.5, 0.16, 0.24), GOLD, 57.7, 3.85, 0.42, [0, 0.4, 0], false); shape(k.B(0.6, 0.05, 0.05), GOLD, 58, 3.95, 0.6, [0, 0.8, 0.3], false);
      } else {
        for (let q = 0; q < 16; q++) shape(new THREE.IcosahedronGeometry(1.05 - q * 0.045, 0), q % 3 ? CREAM : STONE_LIGHT, 58 + Math.cos(q * 2.4) * (0.7 - q * 0.03), 2.2 + q * 0.42, Math.sin(q * 2.4) * (0.7 - q * 0.03), [q, q, 0]);
        shape(new THREE.OctahedronGeometry(0.7, 0), GOLD, 58, 9.6, 0); for (const a of [0, 0.785, 1.571, 2.356]) shape(k.B(2.2, 0.07, 0.07), GOLD, 58, 9.6, 0, [0, 0, a], false);
      }
      for (const [x, z, a, b] of [[52, 5, 5, 1], [64, 6, 5, 1], [53, -7, 1, 5], [66, -6, 1, 6], [61, 13, 6, 1], [70, 15, 1, 5]]) { box(x, 0, z, a, 1.15, b, HEDGE); deck(x, 1.15, z, a - 0.2, 0.12, b - 0.2, 0x567246); }
      for (const [x, z] of [[53, 11], [68, 10], [56, -13], [69, -14], [71, 28], [71.5, 44], [-36, 50.4], [8, 50.6], [-6, 40.4], [38.4, 40.6], [-70.5, 22], [-71, 45]]) tree(k, s * x, s * z);
      for (const [x, z] of [[62, -11], [55, 17]]) { box(x, 0.35, z, 2.2, 0.12, 0.6, WOOD); deck(x, 0, z, 1.8, 0.35, 0.4, IRON); deck(x, 0.6, z + 0.3, 2.2, 0.45, 0.08, WOOD); }
      // Würstelstand
      box(50, 0, 19.6, 4.4, 1.15, 0.3, RED); box(50, 0, 17, 4.4, 2.7, 0.3, CREAM); for (const e of [-1, 1]) box(50 + e * 2.05, 0, 18.3, 0.3, 2.7, 2.3, CREAM);
      box(50, 2.7, 18.5, 5.2, 0.2, 3.8, RED); deck(50, 1.15, 19.75, 4.6, 0.08, 0.7, STONE_LIGHT); box(50, 0, 17.5, 2.6, 0.95, 0.6, IRON);
      shape(new THREE.CapsuleGeometry(0.32, 2.4, 3, 8), 0x9c4a2c, 50, 3.5, 18.6, [0, 0, Math.PI / 2]); shape(k.B(3, 0.3, 0.9), 0xd9a95c, 50, 3.1, 18.6, [0, 0, 0], false);
      face('WÜRSTELSTAND', 50, 2.45, 20.43, 0, 3.6, '#a82a26', '#f3ead2');

      // ---------- Ringstraße: Bim, Straßensperren, Laternen ----------
      tram(w, k, s, 22, 43.3, s > 0 ? '71' : 'D'); tram(w, k, s, -24, 47.7, s > 0 ? 'D' : '71');
      k.bus(s * 60, s * 48, false, 0x7d2a24); k.wreck(s * 1, s * 45, s); k.car(s * -50, s * 43, false, 0x47525a); k.car(s * -61, s * 47.4, true, 0x6a5b3f); k.car(s * 36, s * 48.6, false, 0x3f5560);
      for (const [x, z, a, b] of [[44, 24, 5, 0.7], [-44, 27, 5, 0.7], [42.5, 9, 4, 0.7], [-46, 38.5, 5, 0.7], [47, 41, 0.7, 4], [-11, 42, 0.7, 4], [8.6, 47, 0.7, 4], [-38, 46, 0.7, 4], [44, 57, 5, 0.7], [-42, 56, 4, 0.7]]) k.bags(s * x, s * z, a, b, 1.12);
      for (const [x, z] of [[41, 33], [47, 16], [-41, 14], [-47.5, 20], [-43, 49], [70, 40], [31, 50]]) k.hedgehog(s * x, s * z);
      k.wire(s * 41, s * 47, s * 28.5); k.wire(s * -47, s * -41, s * 33);
      for (const [x, z, r] of [[39, 27, 1.5], [-20.6, 27, 1.2], [46.8, 47, 1.6], [-68, 38, 1.8], [-37, 57, 1.6], [70, 34, 1.4]]) k.rubble(s * x, s * z, r, PLASTER[Math.floor(roll(0, 5))]);
      for (const x of [-64, -32, 14, 34, 66]) candelabra(k, s * x, s * 40.3);
      for (const z of [12, 56]) for (const x of [40, -40]) candelabra(k, s * x, s * z);
      deck(0, 6.4, 43.3, 148, 0.04, 0.04, IRON); deck(0, 6.4, 47.7, 148, 0.04, 0.04, IRON);          // Oberleitung
      for (let x = -70; x < 72; x += 20) deck(x, 6.4, 45.5, 0.04, 0.04, 9.4, IRON);

      // ---------- Burgtor vor dem eigenen Start: fünf Bögen, darüber Attika ----------
      const arches = [-11, -6, 0, 6, 11].map((x) => (x ? [x - 1.5, x + 1.5, 0, 4] : [-2.2, 2.2, 0, 4.8]));
      wall(true, 54, -15, 15, 0, 7, 2, STONE_LIGHT, arches);
      for (const x of [-13.7, -8.5, -3.3, 3.3, 8.5, 13.7]) for (const e of [-1, 1]) { shape(cyl(0.42, 0.5, 5.6, 9), CREAM, x, 2.9, 54 + e * 1.35); deck(x, 5.6, 54 + e * 1.3, 1.2, 0.35, 0.9, STONE); }
      deck(0, 5.95, 54, 31, 0.4, 3.6, STONE); deck(0, 7, 54, 20, 1.2, 1.8, STONE_LIGHT); face('LAETITIA · 1824 · VINDOBONA', 0, 7.6, 53.08, Math.PI, 8, '#c2b79f', '#6d5a34');
      for (const [x, sz] of [[-10, 4], [3, 5], [12, 4]]) k.bags(s * x, s * 51.4, sz, 0.7, 1.12);

      // ---------- Flakturm: Betonklotz, Stiege nebenan, oben Aussicht über alles ----------
      const ROOF = 10;
      box(54.5, 0, 59, 12, ROOF, 13, CONCRETE);
      for (let q = 0; q < 6; q++) deck(49.5 + q * 2, 2 + (q % 3) * 2.4, 52.46, 0.9, 0.7, 0.1, 0x26282a);
      for (const y of [3.2, 6.4]) { deck(54.5, y, 52.47, 12, 0.08, 0.08, CONCRETE_DARK); deck(48.47, y, 59, 0.08, 0.08, 13, CONCRETE_DARK); }
      shaft(65, 59, ROOF / 2, CONCRETE, CONCRETE_DARK, { side: [[2, 4, ROOF, ROOF + 2.2]] });
      wall(false, 60.75, 55, 63, ROOF - 0.3, ROOF + 2.6, 0.5, CONCRETE, [[61, 63, ROOF, ROOF + 2.2]]);
      wall(true, 63.25, 60.5, 69.5, ROOF - 0.3, ROOF + 2.6, 0.5, CONCRETE, []); wall(true, 54.75, 60.5, 69.5, ROOF - 0.3, ROOF + 2.6, 0.5, CONCRETE, [[63.5, 66.5, ROOF + 1, ROOF + 2.1]]); wall(false, 69.25, 55, 63, ROOF - 0.3, ROOF + 2.6, 0.5, CONCRETE, []);
      box(65, ROOF + 2.6, 59, 9.4, 0.4, 9.4, CONCRETE_DARK);
      wall(true, 52.8, 48.5, 60.5, ROOF, ROOF + 1.05, 0.6, CONCRETE_DARK, []); wall(true, 65.2, 48.5, 60.5, ROOF, ROOF + 1.05, 0.6, CONCRETE_DARK, []); wall(false, 48.8, 53, 65, ROOF, ROOF + 1.05, 0.6, CONCRETE_DARK, []);
      box(54, ROOF, 61.4, 2.6, 1.3, 1.2, 0x4c5a35);
      k.bags(s * 51.6, s * 57.4, 0.7, 3, 1, ROOF);
      for (const [x, z] of [[50.6, 54.2], [53.6, 54.2], [59, 54.2], [50, 60]]) w.posts.push([s * x, s * z, ROOF, yaw, team]);
      w.mgs.push([s * 56.4, ROOF, s * 54.6, yaw]);
      face('FLAKTURM', 54.5, 8.6, 52.44, Math.PI, 5, '#77797a', '#33363a');

      // ---------- Cafés, Schilder, Gastgärten ----------
      face('CAFÉ MOZART', 12, 5.72, 24.78, Math.PI, 3.4, '#3c2417', '#e8cf8a'); face('APOTHEKE', -12, 5.72, 24.78, Math.PI, 3.2, '#2f4a3a', '#e8d9a8');
      face('GRAND HOTEL', -57, 8.94, 51.78, Math.PI, 3.6, '#23282a', '#d8b23c'); face('TABAK · TRAFIK', 26, 5.72, 52.78, Math.PI, 3.4, '#7d2a24', '#f3ead2'); face('K. K. HOFZUCKERBÄCKER', -57, 5.72, 24.78, Math.PI, 3.6, '#5a2f3a', '#f0dcb0');
      deck(12, 2.55, 23.9, 8, 0.1, 2.1, RED); for (const x of [8.2, 15.8]) deck(x, 0, 23, 0.07, 2.55, 0.07, IRON);
      for (const [x, z] of [[9, 22.6], [15.4, 22.2], [16.4, 24], [-53.6, 22.8], [-60.6, 23]]) {
        shape(cyl(0.55, 0.55, 0.06, 12), CREAM, x, 0.76, z, [0, 0, x === 15.4 ? 0.9 : 0], false); shape(cyl(0.05, 0.22, 0.74, 8), IRON, x, 0.37, z, [0, 0, 0], false);
        for (const a of [0.4, 2.5, 4.6]) { const cx = x + Math.cos(a) * 0.95, cz = z + Math.sin(a) * 0.95; deck(cx, 0.42, cz, 0.42, 0.05, 0.42, WOOD); deck(cx + Math.cos(a) * 0.2, 0.42, cz + Math.sin(a) * 0.2, 0.4, 0.5, 0.05, WOOD_DARK); }
      }
      // rot-weiß-rote Fahnen
      for (const [x, y, z] of [[-9, 6.2, 24.8], [-52, 7.4, 51.8], [22, 5.6, 52.8]]) { shape(k.B(0.06, 0.06, 2), IRON, x, y, z - 1, [s * -0.4, 0, 0], false); for (const [q, c] of [[0, RED], [1, CREAM], [2, RED]]) deck(x, y - 0.55 - q * 0.42, z - 1.55, 0.03, 0.42, 1.1, c); }

      // Start: Mauer, Kisten, Lager
      for (const [x, z] of [[-14.4, 66], [15, 67], [5, 58.6], [-38, 66], [38, 63.4], [-64, 14.5], [-22, 51.4]]) w.crate(s * x, s * z, 1.1);
      w.box(s * -44, 0, s * 66, 5, 2.2, 0.5, STONE_DARK); w.box(s * 44, 0, s * 66, 5, 2.2, 0.5, STONE_DARK);
      k.car(s * -34, s * 70.6, false, 0x4c5a35); k.smoke(s * 36, s * 56); k.smoke(s * -69, s * 12);
      w.mgs.push([s * 3, 0, s * 52.4, yaw]);
      for (const [x, z, both] of [[-3, 16.8, 1], [38, 13.2, 1], [-28, 15.2, 1], [44, 25.2], [-44, 28.2], [-46, 39.7], [-10, 52.6], [12, 52.6], [44, 58.2], [-42, 57.2], [61, 14.2, 1], [52, 6.2, 1], [22, 45.6], [-24, 45.4]]) w.posts.push([s * x, s * z, 0, yaw, both ? 2 : team]);
    }

    // Mauer des Kartenrands als Häuserzeile, dahinter Dächer und Wahrzeichen
    for (const s of [1, -1]) {
      w.box(0, 0, s * (HALF + 1.5), HALF * 2 + 6, 9, 3, PLASTER[4]).visible = false;
      w.box(s * (HALF + 1.5), 0, 0, 3, 9, HALF * 2, PLASTER[4]).visible = false;
      for (let i = 0; i < 10; i++) for (const along of [true, false]) {
        const p = -67.5 + i * 15, h = roll(10, 17), at = s * (HALF + 3), color = PLASTER[(i * 3 + (along ? 0 : 2) + (s > 0 ? 0 : 1)) % 5];
        const put = (u, y, off, su, sy, so, c) => deco(along ? p + u : at - s * off, y, along ? at - s * off : p + u, along ? su : so, sy, along ? so : su, c);
        put(0, 0, 0, 15, h, 6, color); put(0, h, 0, 15.2, 0.4, 6.4, STONE_LIGHT); put(0, h + 0.4, -0.6, 14, roll(1.6, 3), 4.6, i % 3 ? 0x6b4a3c : COPPER);
        put(0, 3.4, 3.05, 15, 0.22, 0.2, STONE_LIGHT);
        for (let f = 0; f * 3.3 + 3 < h; f++) for (const u of [-5.6, -1.9, 1.9, 5.6]) { put(u, f * 3.3 + 1, 3.02, 1.2, f ? 1.8 : 2, 0.06, roll() < 0.12 ? 0xd9a860 : 0x2b2f33); if (f) put(u, f * 3.3 + 2.9, 3.08, 1.6, 0.16, 0.2, CREAM); }
      }
    }
    skyline(w, k);
    drums(w, 6, 1946);
    for (let q = 0; q < 14; q++) { const a = q * 0.45 + roll(0, 0.2), d = roll(210, 240); prop(cone(roll(45, 70), roll(16, 34), 9), q % 2 ? 0x6f7a62 : 0x7b8068, Math.cos(a) * d, 8, Math.sin(a) * d); }   // Wienerwald
  }

  /** Zinshaus: Baukastenhaus mit Gesimsen, Sockel und Fensterbänken. */
  function house(w, k, s, x, z, W, D, floors, roof, tint, i) {
    const wall = PLASTER[tint], [cx, cz] = [s * x, s * z];
    k.house(cx, cz, s, { W, D, floors, roof, wall, trim: i % 2 ? 0xb8ab92 : 0xc9bea6 });
    const whole = roof ? floors : floors - 1;
    for (let f = 1; f <= whole; f++) {
      const y = f * STOREY - 0.32, out = f === whole ? 0.34 : 0.16;
      for (const e of [-1, 1]) { k.deco(cx, y, cz + e * (D / 2 + out / 2), W + out * 2, f === whole ? 0.32 : 0.2, out, CREAM); k.deco(cx + e * (W / 2 + out / 2), y, cz, out, f === whole ? 0.32 : 0.2, D, CREAM); }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.deco(cx + a * (W / 2 - 0.2), 0, cz + b * (D / 2 - 0.2), 0.56, whole * STOREY - 0.32, 0.56, 0xb8ab92);   // Eckquader
    // Balkone über den Türen zur Straße, darüber wehen Vorhänge
    if (whole > 1) { const e = -s; k.deco(cx, STOREY - 0.05, cz + e * (D / 2 + 0.55), 3, 0.14, 1.1, CREAM); for (let q = 0; q < 9; q++) k.deco(cx - 1.4 + q * 0.35, STOREY + 0.09, cz + e * (D / 2 + 1.05), 0.05, 0.8, 0.05, IRON); k.deco(cx, STOREY + 0.86, cz + e * (D / 2 + 1.05), 2.95, 0.06, 0.08, IRON); }
    if (roof) for (const [u, v] of [[-W / 2 + 1.6, D / 2 - 1.4], [-W / 2 + 1.6, -1]]) { w.box(cx + s * u, floors * STOREY, cz + s * v, 1.1, 1.7, 0.8, 0x7a4a3a); for (const q of [-0.25, 0.25]) k.prop(new THREE.CylinderGeometry(0.13, 0.16, 0.5, 7), 0x8f5a44, cx + s * u + q, floors * STOREY + 1.95, cz + s * v); }   // Rauchfänge
  }

  /** Stück Satteldach in x-Richtung: L lang, y0 Traufe, halbe Breite b, Höhe h. Ziegel als Textur, Giebel aus Stein. */
  function roofPart(w, x, L, y0, b, h) {
    roofing ||= tiles();
    const slope = Math.hypot(b, h), geometry = new THREE.BufferGeometry(), l = L / 2, u = L / 6, v = slope / 6;
    const quad = (e) => [[-l, 0, e * b, 0, 0], [l, 0, e * b, u, 0], [l, h, 0, u, v], [-l, 0, e * b, 0, 0], [l, h, 0, u, v], [-l, h, 0, 0, v]];
    const all = [...quad(1), ...quad(-1).map((_, i, q) => q[i - i % 3 + [0, 2, 1][i % 3]])];
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap((p) => p.slice(0, 3)), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(all.flatMap((p) => p.slice(3)), 2));
    geometry.computeVertexNormals();
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([l - 0.05, 0, b, l - 0.05, 0, -b, l - 0.05, h, 0, 0.05 - l, 0, -b, 0.05 - l, 0, b, 0.05 - l, h, 0], 3));
    gable.computeVertexNormals();
    for (const mesh of [new THREE.Mesh(geometry, roofing), new THREE.Mesh(gable, FPS.util.flat(0x4a3b30))]) { mesh.position.set(x, y0, 0); mesh.castShadow = mesh.receiveShadow = true; w.root.add(mesh); w.solids.push(mesh); }
  }

  /** Linde. */
  function tree(k, x, z) {
    const h = k.roll(5, 7.5);
    k.prop(new THREE.CylinderGeometry(0.14, 0.24, h * 0.6, 7), 0x4a3a2c, x, h * 0.3, z, [0, 0, 0], true);
    for (const [a, b, r] of [[0, 0, 1.7], [0.9, 0.5, 1.2], [-0.8, 0.6, 1.25], [0.1, -0.9, 1.15]]) k.prop(new THREE.IcosahedronGeometry(r, 1), a ? 0x6d7f3f : 0x5f7339, x + a, h * 0.72 + (a ? -0.3 : 0.5), z + b, [a, b, 0]);
    k.collider(x, 0, z, 0.45, h * 0.6, 0.45);
  }

  /** Gusseiserner Kandelaber mit zwei Lampen. */
  function candelabra(k, x, z) {
    k.prop(new THREE.CylinderGeometry(0.07, 0.13, 4.6, 8), 0x2f4a3f, x, 2.3, z, [0, 0, 0], true); k.collider(x, 0, z, 0.24, 4.6, 0.24);
    k.deco(x, 0, z, 0.5, 0.4, 0.5, 0x2f4a3f); k.deco(x, 4.3, z, 1.7, 0.08, 0.08, 0x2f4a3f);
    for (const e of [-0.8, 0.8]) { k.lantern(x + e, 4.55, z); k.deco(x + e, 4.7, z, 0.3, 0.1, 0.3, 0x2f4a3f); }
  }

  /** Bim: rot-weißer Triebwagen in x-Richtung, begehbar, Türen auf beiden Seiten, Fenster ohne Scheiben. */
  function tram(w, k, s, x, z, line) {
    const L = 14, W = 2.8, F = 0.4, cx = s * x, cz = s * z;
    w.box(cx, 0.12, cz, L, F - 0.12, W, IRON);
    for (const e of [-1, 1]) {
      const at = cz + e * (W / 2 - 0.06);
      for (const [p, q] of [[-7, -5.6], [-4, -1], [1, 4], [5.6, 7]]) { w.box(cx + (p + q) / 2, F, at, q - p, 0.95, 0.12, RED); k.deco(cx + (p + q) / 2, F + 0.86, at + e * 0.07, q - p, 0.07, 0.02, CREAM); }
      for (const p of [-6.92, -5.66, -3.94, -2.5, -1.06, 1.06, 2.5, 3.94, 5.66, 6.92]) w.box(cx + p, F + 0.95, at, 0.12, 1.1, 0.12, CREAM);
      w.box(cx, F + 2.05, at, L, 0.4, 0.12, CREAM);
      w.box(cx + e * (L / 2 - 0.06), F, cz, 0.12, 1, W - 0.24, RED); w.box(cx + e * (L / 2 - 0.06), F + 2, cz, 0.12, 0.45, W - 0.24, CREAM);
      sign(w, line, cx + e * (L / 2 + 0.02), F + 2.75, cz, e * Math.PI / 2, 1.5, '#f3ead2', '#1b1c1f');
      for (const p of [-4.4, 4.4]) for (const t of [-0.8, 0.8]) k.prop(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 10), 0x24272b, cx + p + t, 0.34, cz + e * 1.0, [Math.PI / 2, 0, 0]);
      for (const p of [-2.5, 2.5]) w.box(cx + p, F, cz + e * 1.0, 2.2, 0.45, 0.45, WOOD);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10).rotateZ(Math.PI / 2), LIT);
      lamp.position.set(cx + e * (L / 2 + 0.02), F + 0.55, cz);
      w.root.add(lamp);
    }
    w.box(cx, F + 2.45, cz, L + 0.1, 0.14, W + 0.1, CREAM); k.deco(cx, F + 2.59, cz, 9, 0.22, 1.5, 0xb8ab92);
    for (const e of [-1, 1]) k.prop(new THREE.BoxGeometry(1.7, 0.05, 0.05), IRON, cx + e * 0.6, F + 3.6, cz, [0, 0, e * 0.95]);   // Bügel
  }

  /** Wahrzeichen hinter der Häuserzeile: Riesenrad (dreht sich langsam), Karlskirche, Votivkirche. */
  function skyline(w, k) {
    const wheel = new THREE.Group(), R = 26, iron = FPS.util.flat(0x5a4a44), red = FPS.util.flat(0x9c2f28), cabins = [], steel = [];
    const add = (geometry, x, y, z, turn = 0) => { const m = new THREE.Mesh(geometry); m.position.set(x, y, z); m.rotation.z = turn; m.updateMatrix(); steel.push(m); };
    for (const z of [-1.4, 1.4]) for (let q = 0; q < 30; q++) {
      const a = q / 30 * Math.PI * 2, b = a + Math.PI / 30;
      add(new THREE.BoxGeometry(R * 0.212, 0.35, 0.35), Math.cos(b) * R, Math.sin(b) * R, z, b + Math.PI / 2);
      if (q % 2) add(new THREE.BoxGeometry(R, 0.12, 0.12), Math.cos(a) * R / 2, Math.sin(a) * R / 2, z, a);
    }
    wheel.add(new THREE.Mesh(FPS.util.merge(steel, (m) => m.matrix), iron));
    for (let q = 0; q < 15; q++) {
      const a = q / 15 * Math.PI * 2, cabin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.8, 3), red);
      cabin.position.set(Math.cos(a) * (R + 0.4), Math.sin(a) * (R + 0.4), 0);
      wheel.add(cabin); cabins.push(cabin);
    }
    wheel.position.set(-46, 32, -HALF - 34);
    // Dreht sich beim Zeichnen selbst weiter: reine Kulisse, muss nicht bei allen gleich stehen
    wheel.children[0].onBeforeRender = () => { wheel.rotation.z = performance.now() * 2e-5; for (const c of cabins) c.rotation.z = -wheel.rotation.z; };
    w.root.add(wheel);
    for (const e of [-1, 1]) for (const f of [-1, 1]) k.prop(k.B(1, 34, 1), 0x5a4a44, -46 + e * 7, 16, -HALF - 34 + f * 4, [0, 0, e * 0.42]);
    // Karlskirche: grüne Kuppel zwischen zwei Säulen
    const cx = 30, cz = HALF + 34;
    k.prop(new THREE.CylinderGeometry(8, 8, 14, 12), CREAM, cx, 21, cz); k.prop(new THREE.SphereGeometry(8.4, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.35, 1), COPPER, cx, 28, cz); k.prop(new THREE.CylinderGeometry(1.4, 1.6, 4, 8), CREAM, cx, 41, cz); k.prop(new THREE.ConeGeometry(1.7, 3.4, 8), COPPER, cx, 44.6, cz);
    k.deco(cx, 0, cz, 34, 15, 14, CREAM);
    for (const e of [-1, 1]) { k.prop(new THREE.CylinderGeometry(1.7, 2, 32, 10), STONE_LIGHT, cx + e * 13, 16, cz - 9); k.prop(new THREE.SphereGeometry(1.7, 8, 5), GOLD, cx + e * 13, 33.2, cz - 9); }
    // Votivkirche: zwei spitze Türme
    for (const e of [-1, 1]) { k.deco(-HALF - 30, 0, 30 + e * 7, 6, 26, 6, STONE_LIGHT); k.prop(new THREE.ConeGeometry(3.6, 22, 8), STONE_DARK, -HALF - 30, 37, 30 + e * 7); }
    k.deco(-HALF - 38, 0, 30, 18, 20, 9, STONE);
  }

  FPS.MAPS.vienna = {
    name: 'VIENNA', sim: true, step: 'stone',
    info: 'Stephansplatz in the last spring of the war, 150 × 150 m. Climb the cathedral towers or a flak tower and rule the long boulevards, or stay out of sight: house by house, through the tram cars and the catacombs.',
    half: HALF, sky: 0xc9b79c, fog: [70, 260], sides: true, weather: 'ash',
    spawns: [[0, 68, 0], [0, -68, Math.PI], [-9, 66, 0], [9, -66, Math.PI], [10, 70, 0], [-10, -70, Math.PI], [-26, 69, 0], [26, -69, Math.PI], [28, 70, 0], [-28, -70, Math.PI]],
    zone: [0, 0, 0, 7],
    packs: [[-7, 0, -DEEP], [7, 0, -DEEP], [34, 1.4, UP], [-34, -1.4, UP], [62, 2], [-62, -2], [12, 36, STOREY], [-12, -36, STOREY], [-57, 62], [57, -62]],
    madVehicles: [['tank', 36, 70, 0, 0], ['tank', -36, -70, Math.PI, 1], ['jeep', -44, 71, 0, 0], ['jeep', 44, -71, Math.PI, 1]],
    build: vienna, targets: {}
  };
})();
