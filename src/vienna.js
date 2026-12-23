// VIENNA (nur REALISTIC, MAYHEM & Co.): der Stephansplatz nach dem Luftbild. In der Mitte der Dom, rundherum freier Platz, dann die Häuserblöcke.
// Die x-Achse ist die Längsachse des Doms (Riesentor bei -x, Chor bei +x), z > 0 ist die Seite des Südturms und gehört Rot.
// Alles rund vier Fünftel so groß wie in echt. Unter dem Platz: U-Bahn-Passage, Tunnel und Katakomben als Weg ohne Sicht von oben.
(() => {
  const { kit, drums, STOREY } = FPS.warkit;
  const { site, surface, slope, sign } = FPS.townhouse;
  const HALF = 90, DEEP = 3.2;
  const SOUTH = 20, NORTH = 16;   // Türmerstube, Aussicht im Nordturm
  const STONE = 0xa1978a, STONE_DARK = 0x756d62, STONE_LIGHT = 0xbfb5a3, WOOD = 0x6d4a2e, WOOD_DARK = 0x43301f, IRON = 0x33373c, COPPER = 0x6fa593, GOLD = 0xc99a2e, RED = 0xa82a26, CREAM = 0xe6dcc3, TILE = 0xc9cfcf, BLUE = 0x2b5a9a, BONE = 0xd8ceb4;
  const WALLS = [0xd8cdb4, 0xcfb27a, 0xc9c5bc, 0xd3b7a4, 0xbfc3b2, 0xb9b2a6, 0xddd6c6];
  const BRICK = [0xa8583a, 0x96503a, 0xb56a44, 0x84493a];   // Ziegeldächer
  // Die Häuser rund um den Platz: r = Richtung der Front (0 Norden, 1 Osten, 2 Süden, 3 Westen)
  const HOUSES = [
    // Süden (Rot): Haas-Haus an der Ecke, Kärntner Straße, dann bis zur Singerstraße
    { x: -57, z: 58, r: 0, W: 18, floors: 5, wall: 0x8f9799, base: 0x7d8587, tile: null, glass: true, side: 0, shop: ['HAAS-HAUS', '#2b3236', '#dfe6e8'] },
    { x: -28, z: 58, r: 0, W: 20, floors: 4, wall: WALLS[0], tile: BRICK[0], side: 0, mg: 2, shop: ['HOTEL AM DOM', '#5a2023', '#e8cf8a'] },
    { x: -2, z: 58, r: 0, W: 20, floors: 4, wall: WALLS[3], tile: BRICK[1], side: 0, shop: ['CAFÉ MOZART', '#3c2417', '#e8cf8a'] },
    { x: 24, z: 58, r: 0, W: 20, floors: 5, wall: WALLS[1], tile: BRICK[2], side: 0, shop: ['APOTHEKE', '#2f4a3a', '#e8d9a8'] },
    { x: 51, z: 58, r: 0, W: 16, floors: 3, wall: WALLS[4], tile: BRICK[3], side: 0, shop: ['TRAFIK', '#7d2a24', '#f3ead2'] },
    // Norden (Blau): Rotenturmstraße, Erzbischöfliches Palais mit dem Dom Museum
    { x: -56, z: -58, r: 2, W: 20, floors: 5, wall: WALLS[2], tile: BRICK[1], side: 1, shop: ['MANNER-ECK', '#c2607a', '#f7ecd8'] },
    { x: -27, z: -58, r: 2, W: 22, floors: 4, wall: WALLS[6], tile: BRICK[2], side: 1, mg: 2, shop: ['PENSION', '#23382e', '#e8d9a8'] },
    { x: 1, z: -58, r: 2, W: 22, floors: 4, wall: WALLS[4], tile: BRICK[0], side: 1, shop: ['BUCHHANDLUNG', '#2a2f4a', '#e8d9a8'] },
    { x: 29, z: -58, r: 2, W: 22, floors: 3, wall: WALLS[1], tile: BRICK[0], side: 1, shop: ['DOM MUSEUM', '#e6dcc3', '#5a2f8a'] },
    { x: 52, z: -58, r: 2, W: 16, floors: 5, wall: WALLS[5], tile: BRICK[3], side: 1, shop: ['BÄCKEREI', '#5a3a1f', '#f0dcb0'] },
    // Westen: beiderseits des Grabens
    { x: -76, z: 20, r: 1, W: 24, D: 18, floors: 5, wall: WALLS[5], tile: BRICK[1], shop: ['JUWELIER', '#1f2430', '#d8b23c'] },
    { x: -76, z: -20, r: 1, W: 24, D: 18, floors: 4, wall: WALLS[0], tile: null, shop: ['KONDITOREI', '#7a3f52', '#f7ecd8'] },
    { x: -76, z: 48, r: 1, W: 24, D: 18, floors: 4, wall: WALLS[1], tile: BRICK[0], shop: ['HUTMACHER', '#2f3a2a', '#e8d9a8'] },
    { x: -76, z: -48, r: 1, W: 24, D: 18, floors: 5, wall: WALLS[3], tile: BRICK[3], shop: ['ANTIQUITÄTEN', '#3a2a1f', '#d8b23c'] },
    // Osten: hinter dem Chor
    { x: 70, z: 18, r: 3, W: 24, floors: 4, wall: WALLS[6], tile: BRICK[2], shop: ['WEINKELLER', '#4a1f2a', '#e8cf8a'] },
    { x: 70, z: -18, r: 3, W: 24, floors: 4, wall: WALLS[3], tile: BRICK[0], shop: ['UHRMACHER', '#26323a', '#e8d9a8'] },
    { x: 70, z: 44, r: 3, W: 20, floors: 5, wall: WALLS[2], tile: BRICK[3], shop: ['PAPIERWAREN', '#23405a', '#f3ead2'] },
    { x: 70, z: -44, r: 3, W: 20, floors: 3, wall: WALLS[0], tile: BRICK[1], shop: ['BEISL', '#2f4a2a', '#f0dcb0'] }
  ];
  /** Alles unter dem Platz: [x0, z0, x1, z1, offen]. Offene Stücke liegen auf dem 6-m-Raster der Bodenfliesen. */
  const BELOW = [
    [18, 6, 30, 12, true], [18, -12, 30, -6, true], [-6, -12, 18, 12],           // Einstiege im Chor, Beinhaus
    [-42, -3, -6, 3], [-48, -30, -42, 30], [-60, 24, -48, 30, true], [-60, -30, -48, -24, true]   // Tunnel, Passage, U-Bahn-Abgänge
  ];
  const inside = (x, z) => BELOW.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  console.assert(BELOW.every((r) => !r[4] || r.slice(0, 4).every((v) => v % (HALF * 2 / 30) === 0)), 'vienna: Einstiege liegen auf dem Fliesenraster');
  console.assert(HOUSES.every((a, i) => HOUSES.every((b, j) => { const f = ({ W, D = 16, r }) => (r % 2 ? [D, W] : [W, D]), [p, q] = [f(a), f(b)]; return i === j || Math.abs(a.x - b.x) >= (p[0] + q[0]) / 2 || Math.abs(a.z - b.z) >= (p[1] + q[1]) / 2; })), 'vienna: Häuser überschneiden sich nicht');

  const canvasOf = (size, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    draw(canvas.getContext('2d'));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, side: THREE.DoubleSide });
  };
  const GLAZE = ['#4d7f78', '#c0a447', '#2a302f', '#cfcab8'];   // glasierte Ziegel des Doms
  let skin = null;
  /** Zickzack des Langhauses, Rauten des Chors und der Doppeladler. */
  const makeSkin = () => ({
    zigzag: canvasOf(128, (pen) => { for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const zig = Math.abs((i % 16) - 8); pen.fillStyle = GLAZE[Math.floor((j + zig) / 4) % 4]; pen.fillRect(i * 4, j * 4, 4, 4); pen.fillStyle = `rgba(0,0,0,${((i * 7 + j * 13) % 5) * 0.04})`; pen.fillRect(i * 4, j * 4, 4, 4); } }),
    diamonds: canvasOf(128, (pen) => { for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const d = Math.abs((i % 16) - 7.5) + Math.abs((j % 16) - 7.5); pen.fillStyle = d < 3 ? GLAZE[1] : d < 6 ? GLAZE[3] : d < 8.5 ? GLAZE[0] : GLAZE[2]; pen.fillRect(i * 4, j * 4, 4, 4); } }),
    eagle: canvasOf(256, (pen) => {
      pen.fillStyle = '#cdb98a'; pen.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { pen.fillStyle = `rgba(60,40,20,${((i * 5 + j * 3) % 6) * 0.03})`; pen.fillRect(i * 8, j * 8, 8, 8); }
      pen.fillStyle = '#1f2120';
      const both = (points) => { for (const e of [1, -1]) { pen.beginPath(); points.forEach(([x, y], q) => pen[q ? 'lineTo' : 'moveTo'](128 + e * x, y)); pen.fill(); } };
      both([[0, 84], [18, 92], [22, 140], [12, 176], [0, 184]]);                                                      // Rumpf
      both([[2, 96], [14, 60], [30, 48], [52, 58], [34, 64], [24, 78], [20, 98]]);                                    // zwei Köpfe
      both([[14, 100], [60, 74], [104, 44], [96, 78], [112, 84], [94, 104], [104, 116], [80, 126], [84, 142], [58, 140], [22, 134]]);   // Schwingen
      both([[8, 170], [40, 180], [58, 204], [40, 200], [30, 210], [20, 190], [6, 186]]); both([[0, 176], [16, 190], [24, 232], [10, 222], [0, 240]]);   // Fänge, Stoß
      pen.fillStyle = '#b8893a'; pen.fillRect(112, 30, 32, 14); for (const x of [112, 124, 136]) pen.fillRect(x, 20, 8, 12);   // Krone
      pen.fillStyle = '#a82a26'; pen.fillRect(112, 108, 32, 36); pen.fillStyle = '#e8e0cc'; pen.fillRect(112, 121, 32, 10);    // Bindenschild
    })
  });
  const GLASS = [0x3c5f8f, 0x8f3a3a, 0x3f7a55, 0xb08a35].map((color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const octagon = (a, b, h) => cyl(a, b, h, 8).rotateY(Math.PI / 8);
  /** Giebeldreieck mit der Unterkante bei 0, schaut nach ±z. */
  const gable = (wide, high, deep) => new THREE.CylinderGeometry(1, 1, deep, 3).rotateX(-Math.PI / 2).translate(0, 0.5, 0).scale(wide / Math.sqrt(3), high / 1.5, 1);

  /** Unterwelt: Böden, Decken, Treppen, Mauern an jeder Kante, an die kein weiteres Stück grenzt. */
  function below(w, k) {
    const { deco, prop } = k;
    for (const [x0, z0, x1, z1, open] of BELOW) {
      const station = x1 <= -42, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0;
      w.pits.push([x0, z0, x1, z1, DEEP, !!open]);
      w.box(cx, -DEEP - 0.2, cz, sx, 0.2, sz, station ? 0x7d8183 : 0x5b5348, { collide: false });
      if (!open) w.box(cx, -0.41, cz, sx, 0.4, sz, station ? 0x9da3a5 : STONE_DARK);
    }
    const wall = (zWay, at, sign) => {
      let from = null;
      for (let p = -62; p <= 62; p++) {
        const edge = zWay ? inside(at - sign * 0.5, p + 0.5) && !inside(at + sign * 0.5, p + 0.5) : inside(p + 0.5, at - sign * 0.5) && !inside(p + 0.5, at + sign * 0.5);
        if (edge && from === null) from = p;
        if (edge || from === null) continue;
        const mid = (from + p) / 2, out = at + sign * 0.25, station = (zWay ? at : mid) <= -42;
        w.box(zWay ? out : mid, -DEEP, zWay ? mid : out, zWay ? 0.5 : p - from, DEEP - 0.01, zWay ? p - from : 0.5, station ? TILE : STONE_DARK);
        if (station) deco(zWay ? at - sign * 0.02 : mid, -1.5, zWay ? mid : at - sign * 0.02, zWay ? 0.05 : p - from, 0.35, zWay ? p - from : 0.05, BLUE);
        from = null;
      }
    };
    for (let at = -62; at <= 62; at++) for (const sign of [1, -1]) { wall(true, at, sign); wall(false, at, sign); }

    for (const e of [1, -1]) {
      for (let i = 0; i < 8; i++) {
        w.box(29.5 - i, -DEEP, e * 9, 1, DEEP - i * 0.4, 6, i % 2 ? STONE_DARK : STONE);        // aus dem Chor hinunter
        w.box(-59.5 + i, -DEEP, e * 27, 1, DEEP - i * 0.4, 6, i % 2 ? 0x8b9092 : 0x9aa0a2);     // vom Platz in die Passage
      }
      for (const z of [5.8, 12.2]) w.box(24, 0, e * z, 12, 1, 0.4, STONE);
      w.box(17.8, 0, e * 9, 0.4, 1, 6.8, STONE);
      // U-Bahn-Abgang: Brüstung, Glasdach auf Stützen, Schild
      for (const z of [23.8, 30.2]) { w.box(-53.8, 0, e * z, 12.4, 1.05, 0.35, 0x6a7074); for (const x of [-59.6, -54, -48]) deco(x, 0, e * z, 0.14, 2.9, 0.14, IRON); }
      w.box(-47.8, 0, e * 27, 0.35, 1.05, 6.6, 0x6a7074);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(13, 0.08, 7.4), new THREE.MeshStandardMaterial({ color: 0x9fc0c8, transparent: true, opacity: 0.4, roughness: 0.1 }));
      pane.position.set(-53.8, 2.95, e * 27); w.root.add(pane);
      deco(-60.4, 0, e * 31, 0.12, 3.4, 0.12, IRON); deco(-60.4, 3.2, e * 31, 0.12, 1, 1, BLUE); for (const s of [1, -1]) sign(w, 'U', -60.4 + s * 0.08, 3.7, e * 31, s * Math.PI / 2, 0.98, '#2b5a9a', '#ffffff');
      sign(w, 'STEPHANSPLATZ  U1  U3', -42.03, -0.85, e * 12, -Math.PI / 2, 3.4, '#1f2326', '#f2f4f5');
      // Passage: Sperren, Kiosk, Bänke
      for (const x of [-47.2, -45, -42.8]) w.box(x, -DEEP, e * 21.5, 0.35, 1, 1.4, 0x5d666c);
      w.box(-47, -DEEP, e * 9, 1.6, 2.3, 4, 0x35506b); deco(-46.17, -DEEP + 1, e * 9, 0.04, 0.9, 3, 0x9fb4bb); w.box(-42.6, -DEEP, e * 16, 0.6, 0.45, 2.4, WOOD);
      // Beinhaus: Pfeiler, Regale mit Schädeln, Särge
      for (const x of [0, 6, 12]) w.box(x, -DEEP, e * 6, 1, DEEP - 0.42, 1, STONE);
      w.box(6, -DEEP, e * 11.55, 14, 1.9, 0.7, WOOD_DARK);
      for (const y of [0.05, 0.65, 1.25, 1.92]) for (let q = 0; q < 26; q++) prop(new THREE.IcosahedronGeometry(0.16, 0), q % 4 ? BONE : 0xbfb497, -0.6 + q * 0.53, -DEEP + y + 0.14, e * (y > 1.9 ? 11.55 : 11.16), [q, q * 2, 0]);
      for (const [x, z] of [[3, 2.6], [9, 3.4], [15.5, 1.6]]) { w.box(x, -DEEP, e * z, 2.2, 0.8, 0.9, STONE_LIGHT); deco(x, -DEEP + 0.8, e * z, 2.4, 0.14, 1.1, STONE); }
      for (const [x, z] of [[-45, 24], [-45, 7], [3, 6.8], [15, 9]]) { k.lantern(x, -0.6, e * z); w.lamps.push([x, -0.8, e * z]); }
    }
    for (const x of [-34, -22, -10]) { k.lantern(x, -0.6, 2.6); w.lamps.push([x, -0.8, 0]); }
    w.box(-28, -DEEP, -1.6, 1.4, 1, 1.2, WOOD); w.box(-16, -DEEP, 1.7, 1.6, 1, 1, WOOD);
  }

  /** Turm mit Wendeltreppe auf 9 × 9 m, jede Seite steigt 2 m. Unten zwei Türen an der Ecke (+u, +v), oben eine Stube mit Brüstung rundum. */
  function tower(w, k, cx, cz, r, top) {
    const sides = top / 2, s = site(w, k, cx, cz, r), { P, D, S, at } = s, H = top - 0.3;
    const slit = (n) => Array.from({ length: sides }, (_, i) => i).filter((i) => i % 4 === n && i > 1).map((i) => [-0.35, 0.35, i * 2 + 2, i * 2 + 3.4]).filter((h) => h[3] < H);
    s.wall(true, 4.25, -4.5, 4.5, 0, H, 0.5, STONE, [[2, 4, 0, 2.4], ...slit(0)]); s.wall(true, -4.25, -4.5, 4.5, 0, H, 0.5, STONE, slit(2));
    s.wall(false, 4.25, -4, 4, 0, H, 0.5, STONE, [[2, 4, 0, 2.4], ...slit(3)]); s.wall(false, -4.25, -4, 4, 0, H, 0.5, STONE, slit(1));
    P(0, 0, 0, 4, top, 4, STONE_DARK);
    const corners = [[3, 3], [-3, 3], [-3, -3], [3, -3]], thick = (y) => (y < 7 ? y : 0.8);
    for (let n = 0; n <= sides; n++) {
      const [u, v] = corners[n % 4], [p, q] = corners[(n + 1) % 4], h = n * 2;
      if (h) P(u, h - thick(h), v, 2, thick(h), 2, STONE_DARK);
      if (n === sides) break;
      for (let i = 0; i < 4; i++) { const t = (i + 1.5) / 6, y = h + (i + 1) * 0.4; P(u + (p - u) * t, y - thick(y), v + (q - v) * t, p === u ? 2 : 1, thick(y), p === u ? 1 : 2, i % 2 ? STONE : STONE_DARK); }
      if (n % 2) { const [a, b] = at(u * 1.27, v * 1.27); k.lantern(a, h + 2.1, b); }
    }
    // Stube: das Treppenloch liegt immer an der letzten Seite, darum ist sie mitgedreht
    const t = site(w, k, cx, cz, (r + sides - 2 + 4) % 4);
    t.P(1.25, H, 0, 6.5, 0.3, 9, STONE_DARK); t.P(-3.25, H, -3.25, 2.5, 0.3, 2.5, STONE_DARK); t.P(-4.25, H, 1.25, 0.5, 0.3, 6.5, STONE_DARK); t.P(-3, H, 4.25, 2, 0.3, 0.5, STONE_DARK);
    t.P(-1.9, top, 1, 0.2, 0.95, 6, WOOD_DARK);
    for (const e of [-1, 1]) {
      for (const [along, L] of [[true, 9], [false, 8]]) for (const [y, h] of [[0, 0.95], [3.9, 1.1]]) if (along) P(0, top + y, e * 4.25, L, h, 0.5, STONE); else P(e * 4.25, top + y, 0, 0.5, h, L, STONE);
      P(0, top + 0.95, e * 4.25, 0.6, 2.95, 0.5, STONE_DARK); P(e * 4.25, top + 0.95, 0, 0.5, 2.95, 0.6, STONE_DARK);
      for (const f of [-1, 1]) {   // Eckpfeiler, nach oben schlanker, mit Fialen
        P(e * 4.3, 0, f * 4.3, 1.9, top * 0.55, 1.9, STONE_DARK, { collide: false }); P(e * 4.2, top * 0.55, f * 4.2, 1.4, top * 0.45 + 5, 1.4, STONE_DARK, { collide: false });
        const [a, b] = at(e * 4.1, f * 4.1); k.collider(a, top + 0.95, b, 1.2, 3, 1.2);
        S(cone(0.9, 6.5, 4).rotateY(Math.PI / 4), STONE_LIGHT, e * 4.2, top + 8.2, f * 4.2, true);
      }
      for (const y of [top * 0.28, top * 0.55, top * 0.8]) { D(0, y, e * 4.6, 7, 0.3, 0.25, STONE_LIGHT); D(e * 4.6, y, 0, 0.25, 0.3, 7, STONE_LIGHT); }
      const wimperg = (turn) => gable(4.4, 3.4, 0.3).rotateY(turn);
      S(wimperg(0), STONE_LIGHT, 0, top + 4.8, e * 4.5); S(wimperg(Math.PI / 2), STONE_LIGHT, e * 4.5, top + 4.8, 0);
    }
    P(0, top + 5, 0, 9.4, 0.4, 9.4, STONE_DARK);
    for (const e of [-1, 1]) { const [a, b] = t.at(2.9, e * 1.9); w.posts.push([a, b, top, e > 0 ? Math.PI : 0, 2]); }
    return t;
  }

  function cathedral(w, k) {
    const { deco, prop, B } = k;
    skin ||= makeSkin();
    const plot = site(w, k, 0, 0, 0), { wall } = plot, box = (...a) => w.box(...a), shape = (g, c, x, y, z, solid = true) => prop(g, c, x, y, z, [0, 0, 0], solid);
    const TOP = 13, panes = [];
    /** Hohes Fenster mit Maßwerk und Glasresten in einer Wand in x-Richtung. */
    const window = (x, z, wide, lo, hi) => {
      for (const u of [-wide / 6, wide / 6]) deco(x + u, lo, z, 0.1, hi - lo, 0.16, STONE_DARK);
      deco(x, hi - 1.6, z, wide, 0.12, 0.16, STONE_DARK); deco(x, (lo + hi) / 2 - 0.6, z, wide, 0.1, 0.14, STONE_DARK);
      for (let q = 0; q < 9; q++) if ((q * 7 + Math.abs(x) * 3) % 5 > 0.9) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide / 3 - 0.12, (hi - lo) / 3 - 0.12), GLASS[(q * 3 + Math.round(Math.abs(x))) % 4]); m.position.set(x + (q % 3 - 1) * wide / 3, lo + (Math.floor(q / 3) + 0.5) * (hi - lo) / 3, z); m.updateMatrixWorld(true); panes.push(m); }
    };
    for (const e of [1, -1]) {
      // Langhaus und Chor
      const nave = [-24.5, -17, -11, 0], choir = [25.5, 37];
      wall(true, e * 16, -28.5, 20, 0, TOP, 1, STONE, [[-7.5, -4.5, 0, 3.4], [8, 10, 0, 2.4], ...nave.map((x) => [x - 1.1, x + 1.1, 4, 10.6])]);
      wall(true, e * 13, 20, 40.5, 0, TOP, 1, STONE, [[32, 34, 0, 2.8], ...choir.map((x) => [x - 1.1, x + 1.1, 4, 10.6])]);
      box(20, 0, e * 15, 1, TOP, 3, STONE); box(40, 0, e * 10.5, 1, TOP, 4, STONE); wall(true, e * 8, 40.5, 46.5, 0, TOP, 1, STONE, [[42.4, 44.4, 4, 10.6]]);
      for (const x of nave) { window(x, e * 16, 2.2, 4, 10.6); shape(gable(6, 5.4, 0.5), STONE_LIGHT, x + (x === -11 ? 0.6 : 0), TOP, e * 16.3); shape(gable(3.4, 3, 0.62), STONE_DARK, x + (x === -11 ? 0.6 : 0), TOP + 0.5, e * 16.3, false); }
      for (const x of choir) window(x, e * 13, 2.2, 4, 10.6);
      window(43.4, e * 8, 2, 4, 10.6);
      const pier = (x, z) => { box(x, 0, z + e * 1, 1.1, 10, 1.8, STONE_DARK); box(x, 10, z + e * 0.7, 0.9, 3.4, 1.2, STONE_DARK, { collide: false }); shape(cone(0.62, 3.6, 4).rotateY(Math.PI / 4), STONE_LIGHT, x, 15, z + e * 0.7); };
      for (const x of [-27.6, -20.8, -14, -8.6, -3.2, 3.4, 18.8]) pier(x, e * 16.5);
      for (const x of [22.4, 29, 35.2, 39.6]) pier(x, e * 13.5);
      pier(46, e * 8.5);
      deco(-4, TOP - 0.3, e * 16.62, 49, 0.4, 0.3, STONE_LIGHT); deco(30.5, TOP - 0.3, e * 13.62, 20, 0.4, 0.3, STONE_LIGHT); deco(-4, 3.5, e * 16.56, 49, 0.2, 0.14, STONE_LIGHT);
      // Singertor und Bischofstor
      shape(gable(5.4, 3.6, 0.5), STONE_LIGHT, -6, 3.5, e * 16.7); for (const u of [-1.8, 1.8]) deco(-6 + u, 0, e * 16.7, 0.5, 3.6, 0.5, STONE_LIGHT);
      // Heidentürme am Riesentor
      box(-32, 0, e * 12.5, 7, 19, 7, STONE); for (const y of [6, 12, 18.6]) deco(-32, y, e * 12.5, 7.3, 0.35, 7.3, STONE_LIGHT);
      for (const y of [8, 14]) for (const u of [-1.5, 1.5]) { deco(-35.53, y, e * 12.5 + u, 0.08, 2.6, 0.9, 0x2b2a28); deco(-32 + u, y, e * 16.03, 0.9, 2.6, 0.08, 0x2b2a28); }
      shape(octagon(3.1, 3.4, 11), STONE, -32, 24.5, e * 12.5); shape(octagon(3.5, 3.5, 0.4), STONE_LIGHT, -32, 30.2, e * 12.5, false); shape(cone(3.3, 13, 8).rotateY(Math.PI / 8), STONE_DARK, -32, 36.6, e * 12.5); shape(new THREE.IcosahedronGeometry(0.4, 1), GOLD, -32, 43.4, e * 12.5, false);
      for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; prop(B(0.9, 3, 0.1), 0x2b2a28, -32 + Math.sin(a) * 3.05, 26, e * 12.5 + Math.cos(a) * 3.05, [0, a, 0]); }

      // Innen: Pfeiler, Bänke, Seitenaltäre, Aufgang zur Orgelempore
      for (const x of [-20, -12, -4, 4, 12, 34]) { box(x, 0, e * 5.2, 1.3, TOP - 0.4, 1.3, STONE); deco(x, 0, e * 5.2, 1.8, 0.6, 1.8, STONE_DARK); deco(x, 4.2, e * 5.2, 1.6, 0.3, 1.6, STONE_LIGHT); deco(x, 10, e * 5.2, 1.9, 0.5, 1.9, STONE_LIGHT); prop(B(0.4, 5, 0.4), STONE_LIGHT, x, 11.3, e * 3.6, [e * 0.95, 0, 0]); }
      for (let x = -16; x <= 0; x += 2) if (x % 8 !== -4 || x === -12) { box(x, 0, e * 2.6, 0.5, 0.5, 3, WOOD); deco(x + 0.22, 0.5, e * 2.6, 0.08, 0.5, 3, WOOD_DARK); }
      for (let i = 0; i < 12; i++) box(-12.5 - i, 0, e * 14.5, 1, (i + 1) * 0.4, 2, i % 2 ? STONE : STONE_DARK);
      box(-18, 0.4, e * 13.4, 11, 0.9, 0.16, WOOD_DARK, { collide: false });
      box(-26.2, 0, e * 9, 0.8, 4.5, 0.8, STONE);
      for (let q = 0; q < 9; q++) shape(cyl(0.16, 0.16, 3 + Math.abs(4 - q) * 0.35, 8), GOLD, -27.9, 6.8, e * (2.6 + q * 0.42), false);
      box(4.6, 0, e * 14.6, 3, 1.1, 1.2, STONE_LIGHT); deco(4.6, 1.1, e * 15.2, 2.6, 3, 0.2, GOLD);
      box(37.4, 0, e * 6.4, 5, 1.1, 0.8, WOOD_DARK); deco(37.4, 1.1, e * 6.8, 5, 1, 0.12, WOOD);        // Chorgestühl
      w.posts.push([-25.1, e * 4, 4.8, -Math.PI / 2, 2]);
      for (const [x, z] of [[-18, 8.8], [0, 8.8], [12, 8.8], [33, 9.5]]) { k.lantern(x, 3.4, e * z); w.lamps.push([x, 3.2, e * z]); }
    }
    box(-26.25, 4.5, 0, 4.5, 0.3, 31, STONE_DARK); box(-24.05, 4.8, 0, 0.12, 0.95, 26.6, WOOD_DARK);   // Orgelempore
    for (const x of [-16, -8, 0, 8, 16, 24, 32]) deco(x, TOP - 0.62, 0, 0.5, 0.3, x > 20 ? 25 : 31, STONE_LIGHT);   // Gurtbögen
    box(43, 0, 0, 5, 0.4, 14, STONE_LIGHT); box(43, 0.4, 0, 1.4, 1.1, 4, STONE_LIGHT); deco(43, 1.5, 0, 1.5, 0.06, 4.1, CREAM); deco(45.6, 0.4, 0, 0.3, 6.4, 4.6, GOLD); deco(45.42, 1.8, 0, 0.1, 4, 3.2, 0x3a4a6a);   // Hochaltar
    prop(cyl(0.9, 0.6, 1.2, 8), STONE_LIGHT, -4, 2.6, 3.7, [0, 0, 0], true); prop(cyl(0.3, 0.4, 2, 8), STONE_LIGHT, -4, 1, 3.7);   // Pilgramkanzel
    // Westfassade mit Riesentor
    wall(false, -32, -9, 9, 0, 17, 1.4, STONE, [[-1.5, 1.5, 0, 3.8], [-2, 2, 7, 13]]);
    for (let q = 0; q < 4; q++) for (const e of [-1, 1]) deco(-32.8 - q * 0.16, 0, e * (1.8 + q * 0.42), 0.34, 4 + q * 0.42, 0.42, q % 2 ? STONE_DARK : STONE_LIGHT);
    for (let q = 0; q < 4; q++) deco(-32.8 - q * 0.16, 4 + q * 0.42, 0, 0.34, 0.42, 4 + q * 0.84, q % 2 ? STONE_DARK : STONE_LIGHT);
    for (const z of [-0.7, 0.7]) deco(-32, 7, z, 0.2, 6, 0.12, STONE_DARK); deco(-32, 11, 0, 0.2, 0.14, 4, STONE_DARK); deco(-32.75, 5.8, 0, 0.2, 0.35, 18, STONE_LIGHT);
    prop(gable(18, 11, 1.2).rotateY(Math.PI / 2), STONE, -31.6, 17, 0, [0, 0, 0], true);
    sign(w, 'O5', -32.73, 1.7, 6, -Math.PI / 2, 0.9, '#a1978a', '#d9d2c4');
    wall(false, 46, -8.5, 8.5, 0, TOP, 1, STONE, [-4.4, 0, 4.4].map((z) => [z - 0.9, z + 0.9, 7, 11.2]));
    for (const z of [-4.4, 0, 4.4]) deco(46, 7, z, 0.16, 4.2, 0.12, STONE_DARK);

    for (const material of GLASS) { const mine = panes.filter((m) => m.material === material); w.root.add(new THREE.Mesh(FPS.util.merge(mine, (m) => m.matrixWorld), material)); }   // wirft keinen Schatten: die Sonne scheint hinein

    // Gewölbe und Dächer
    box(-5.5, TOP - 0.4, 0, 51, 0.4, 32, STONE); box(33, TOP - 0.4, 0, 27, 0.4, 26, STONE).castShadow = false;
    const roof = (x0, x1, b, rise, skinOf, scale) => { surface(w, [...slope(x0, x1, 0, b, 1, 0, rise, scale), ...slope(x0, x1, 0, b, -1, 0, rise, scale)], skinOf, 0, TOP - 0.2 + b * rise, 0); for (let q = 0; q < 6; q++) k.collider((x0 + x1) / 2, TOP + b * rise * q / 6, 0, x1 - x0, b * rise / 6, b * 2 * (1 - (q + 0.6) / 6)); };
    roof(-31.2, 20.6, 17.4, 1.05, skin.zigzag, 6);
    roof(20.6, 40.6, 14.3, 1.05, skin.diamonds, 6);
    const flank = (x, b, rise) => surface(w, [[x, 0, -b, 0, 0], [x, 0, b, 0, 0], [x, b * rise, 0, 0, 0]], FPS.util.flat(STONE_DARK, { side: THREE.DoubleSide }), 0, TOP - 0.2, 0);
    flank(20.5, 17.4, 1.05); flank(40.5, 14.3, 1.05); flank(-31.1, 17.4, 1.05);
    surface(w, [[40.6, 0, 9.4, 0, 0], [47, 0, 9.4, 1, 0], [40.6, 9, 0, 0, 2], [47, 0, 9.4, 0, 0], [47, 0, -9.4, 3, 0], [40.6, 9, 0, 1.5, 2], [47, 0, -9.4, 0, 0], [40.6, 0, -9.4, 1, 0], [40.6, 9, 0, 1, 2]], skin.diamonds, 0, TOP - 0.2, 0);   // Apsis
    k.collider(43.6, TOP, 0, 6, 3, 14);
    // Doppeladler auf beiden Seiten des Chors, knapp über den Ziegeln
    for (const e of [1, -1]) {
      const c = (u, d) => [25 + u * 11, 14.3 * 1.05 - d * 1.05 + 0.1, e * (d + 0.1), e > 0 ? u : 1 - u, d > 5 ? 0 : 1], quad = [c(0, 12.2), c(1, 12.2), c(1, 2.6), c(0, 12.2), c(1, 2.6), c(0, 2.6)];
      surface(w, quad, skin.eagle, 0, TOP - 0.2, 0);
    }

    // Südturm: 72 m, Nordturm: nie fertig gebaut, mit welscher Haube
    tower(w, k, 12, 21, 2, SOUTH); tower(w, k, 12, -21, 1, NORTH);
    let y = SOUTH + 5.4;
    for (const [a, b, h, n] of [[3.9, 4.4, 11, 4.2], [2.7, 3.4, 10, 3.2]]) {
      shape(octagon(a, b, h), STONE, 12, y + h / 2, 21); shape(octagon(a + 0.3, a + 0.3, 0.4), STONE_LIGHT, 12, y + h, 21, false);
      for (let q = 0; q < 8; q++) { const t = q * Math.PI / 4; prop(B(a * 0.4, h * 0.6, 0.12), 0x2b2a28, 12 + Math.sin(t) * (a + b) * 0.466, y + h * 0.45, 21 + Math.cos(t) * (a + b) * 0.466, [0, t, 0]); shape(cone(0.42, h * 0.8, 4), STONE_LIGHT, 12 + Math.sin(t + 0.39) * (b + 0.2), y + h * 0.75, 21 + Math.cos(t + 0.39) * (b + 0.2), false); }
      y += h;
    }
    shape(cone(2.5, 25, 8).rotateY(Math.PI / 8), STONE_DARK, 12, y + 12.5, 21); for (let q = 0; q < 5; q++) shape(octagon(2.2 - q * 0.42, 2.35 - q * 0.42, 0.3), STONE_LIGHT, 12, y + 2.4 + q * 4.2, 21, false);
    shape(new THREE.OctahedronGeometry(0.6, 0), GOLD, 12, y + 25.4, 21, false);
    y = NORTH + 5.4;
    shape(octagon(3.3, 3.7, 3.4), STONE, 12, y + 1.7, -21); shape(new THREE.SphereGeometry(3.4, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateY(Math.PI / 8), COPPER, 12, y + 3.4, -21); shape(octagon(1.1, 1.3, 2.4), STONE_LIGHT, 12, y + 7.6, -21); shape(new THREE.SphereGeometry(1.4, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), COPPER, 12, y + 8.8, -21); shape(cone(0.3, 2.4, 6), GOLD, 12, y + 11.2, -21, false);
  }

  /** Hütte vom Weihnachtsmarkt, offen in Richtung e (±z). */
  function hut(w, k, x, z, e, text) {
    w.box(x, 0, z + e * 1, 3.2, 1.05, 0.16, WOOD); w.box(x, 0, z - e * 1, 3.2, 2.4, 0.16, WOOD);
    for (const s of [-1, 1]) w.box(x + s * 1.52, 0, z, 0.16, 2.4, 1.9, WOOD);
    for (const s of [-1, 1]) k.prop(k.B(3.8, 0.1, 1.7), 0x5a2f24, x, 2.75, z + s * 0.68, [s * 0.5, 0, 0], true);
    k.deco(x, 1.05, z + e * 1.1, 3.3, 0.06, 0.5, CREAM); k.deco(x, 2.15, z + e * 1.05, 3.2, 0.3, 0.1, WOOD_DARK);
    for (let q = 0; q < 7; q++) k.lantern(x - 1.5 + q * 0.5, 2.05, z + e * 1.2);
    for (let q = 0; q < 4; q++) k.deco(x - 1.1 + q * 0.7, 1.11, z + e * 1.05, 0.3, 0.2 + (q % 3) * 0.1, 0.24, [RED, GOLD, 0x3f6e55][q % 3]);
    sign(w, text, x, 2.62, z + e * 1.62, e > 0 ? 0 : Math.PI, 2.4, '#7d2a24', '#f3ead2');
  }
  /** Fiaker, die Pferde sind längst weg. */
  function fiaker(w, k, x, z) {
    w.box(x, 0.55, z, 2.6, 0.9, 1.3, 0x2a1c1a); k.deco(x - 0.7, 1.45, z, 1.2, 0.9, 1.3, 0x1f2226); k.deco(x + 1.1, 1.45, z, 0.5, 0.35, 1.1, RED);
    for (const u of [-1, 1]) for (const e of [-0.75, 0.75]) k.prop(cyl(0.55, 0.55, 0.1, 12), WOOD_DARK, x + u, 0.55, z + e, [Math.PI / 2, 0, 0]);
    for (const e of [-0.4, 0.4]) k.prop(k.B(2.4, 0.08, 0.08), WOOD, x + 2.4, 0.62, z + e, [0, 0, -0.18]);
  }
  /** Lieferwagen, Polizeiauto oder Rettung in x-Richtung. */
  function van(w, k, x, z, color, stripe) {
    w.box(x, 0.4, z, 4.8, 1.7, 2, color); w.box(x + 2.75, 0.4, z, 0.9, 0.9, 1.9, color); k.deco(x + 2.42, 1.3, z, 0.1, 0.65, 1.7, 0x23303a); k.deco(x, 0.95, z, 4.84, 0.22, 2.04, stripe); k.deco(x + 1.2, 2.1, z, 0.3, 0.16, 1.4, BLUE);
    for (const u of [-1.6, 1.9]) for (const e of [-0.95, 0.95]) k.prop(cyl(0.4, 0.4, 0.24, 10), 0x1b1c1f, x + u, 0.4, z + e, [Math.PI / 2, 0, 0]);
  }
  function tree(k, x, z) {
    const h = k.roll(6, 8);
    k.prop(cyl(0.14, 0.24, h * 0.6, 7), 0x4a3a2c, x, h * 0.3, z, [0, 0, 0], true);
    for (const [a, b, r] of [[0, 0, 1.8], [1, 0.5, 1.3], [-0.9, 0.6, 1.3], [0.1, -1, 1.2]]) k.prop(new THREE.IcosahedronGeometry(r, 1), a ? 0x5c6f3a : 0x506534, x + a, h * 0.72 + (a ? -0.3 : 0.5), z + b, [a, b, 0]);
    k.collider(x, 0, z, 0.45, h * 0.6, 0.45);
  }
  function lamp(k, x, z) {
    k.prop(cyl(0.07, 0.13, 4.6, 8), 0x2f4a3f, x, 2.3, z, [0, 0, 0], true); k.collider(x, 0, z, 0.24, 4.6, 0.24);
    k.deco(x, 0, z, 0.5, 0.4, 0.5, 0x2f4a3f); k.deco(x, 4.3, z, 1.7, 0.08, 0.08, 0x2f4a3f);
    for (const e of [-0.8, 0.8]) { k.lantern(x + e, 4.55, z); k.deco(x + e, 4.7, z, 0.3, 0.1, 0.3, 0x2f4a3f); }
  }

  function vienna(w) {
    const k = kit(w, 1147), { roll, deco, prop } = k;   // 1147: der erste Dom wird geweiht
    below(w, k);
    w.addFloor(0x8d8b88, 0x868481, 0x6f7264);
    cathedral(w, k);
    for (const h of HOUSES) {
      FPS.townhouse(w, k, { ...h, blind: h.glass ? [-1.5, 8] : null });
      if (h.glass) {   // Haas-Haus: verspiegelter Erker über der Ecke zum Platz
        const y = STOREY, high = h.floors * STOREY + 1.6 - y, x = h.x + 3.6, z = h.z - 8;
        prop(new THREE.CylinderGeometry(4.4, 4.4, high, 12, 1, false, Math.PI / 2, Math.PI), 0x86a4b2, x, y + high / 2, z, [0, 0, 0], true).material = new THREE.MeshStandardMaterial({ color: 0xa9c6d2, roughness: 0.18, metalness: 0.15, flatShading: true });
        for (let q = 0; q <= 7; q++) prop(new THREE.CylinderGeometry(4.46, 4.46, 0.14, 12, 1, false, Math.PI / 2, Math.PI), 0x59656a, x, y + q * high / 7, z); k.collider(x, y, z - 1.8, 7, high, 3.6);
      }
    }

    // Pflaster: helle Bänder rund um den Dom, Umriss der Virgilkapelle, Fahrbahnen in den Gassen
    for (const e of [1, -1]) {
      deco(5, 0, e * 33, 98, 0.025, 0.5, 0xb5b1a8); deco(5, 0, e * 48.6, 126, 0.025, 0.4, 0xb5b1a8); deco(-37.4, 0, e * 15, 0.5, 0.025, 34, 0xb5b1a8);
      for (const [x, wide] of [[-43 + (e < 0 ? 1 : 0), 6], [11 + (e < 0 ? 4 : 0), 4]]) deco(x, 0, e * 69, wide, 0.03, 40, 0x55575a);
    }
    for (const [x, z, a, b] of [[-26, 30, 8, 0.4], [-26, 38, 8, 0.4], [-30, 34, 0.4, 8.4], [-22, 34, 0.4, 8.4], [-26, 34, 3, 0.4]]) deco(x, 0.005, z, a, 0.03, b, 0xa0503c);

    for (const s of [1, -1]) {
      const team = s > 0 ? 0 : 1, yaw = s > 0 ? 0 : Math.PI;
      // Weihnachtsmarkt an den Dommauern: Deckung am Dom, der Platz selbst bleibt frei
      for (const [x, z, text] of s > 0 ? [[-23, 21, 'PUNSCH'], [-14, 21, 'MARONI'], [27, 18.4, 'KERZEN'], [38, 18.4, 'LEBKUCHEN']] : [[-23, 21, 'GLÜHWEIN'], [-14, 21, 'WÜRSTEL'], [27, 18.4, 'SPIELZEUG'], [38, 18.4, 'LANGOS']]) hut(w, k, x, s * z, s, text);
      fiaker(w, k, -8, s * 32); fiaker(w, k, 2, s * 32);
      van(w, k, -28, s * 41, s > 0 ? 0xe4e6e8 : 0xd8d2c2, s > 0 ? BLUE : RED); van(w, k, 33, s * 38, 0x4c5a5e, 0x33373c);
      k.car(20, s * 41, false, 0x3f5560); k.car(-52, s * 42, true, 0x5a4a42); k.car(53, s * 31, true, 0x47525a); k.car(54, s * 9, true, 0x6a5b3f);
      for (const [x, z] of [[-62, 34], [-38, 36], [-12, 45], [16, 45], [40, 44], [55, 22], [-62, 12], [-39, 8]]) lamp(k, x, s * z);
      for (const [x, z] of [[24, 24], [31, 25], [38, 24.4], [52, 16], [57, 38]]) tree(k, x, s * z);
      for (const [x, z] of [[-18, 34], [10, 36], [28, 29], [-42, 40]]) { w.box(x, 0.35, s * z, 2.4, 0.12, 0.6, WOOD); deco(x, 0, s * z, 2, 0.35, 0.4, IRON); }
      // Stellungen: Sandsäcke an den Gassen und als kleine Inseln am Platz
      for (const [x, z, a, b] of [[-43, 48.6, 5, 0.7], [-15, 48.4, 4, 0.7], [11, 48.4, 4, 0.7], [38, 48.6, 5, 0.7], [-36, 28, 0.7, 4], [4, 39, 5, 0.7], [47, 27, 0.7, 4], [-55, 15, 4, 0.7], [54, 18.5, 4, 0.7], [-24, 47.5, 3, 0.7]]) k.bags(x, s * z, a, b, 1.12);
      for (const [x, z] of [[-41, 45], [15, 48], [35, 45], [-63, 44], [57, 45], [-50, 9]]) k.hedgehog(x, s * z);
      for (const [x, z, r] of [[-20, 47, 1.4], [30, 47.4, 1.5], [58, 33, 1.6], [-64, 27, 1.5], [18, 30.5, 1.7]]) k.rubble(x, s * z, r, STONE);
      // Gassen zum eigenen Hof: zwei versetzte Mauern, damit niemand hineinschießt
      for (const [a, b] of s > 0 ? [[-48, -38], [-18, -12], [8, 14], [34, 43]] : [[-46, -38], [-16, -10], [12, 18], [40, 44]]) { const long = (b - a) * 0.5; w.box(a + long / 2, 0, s * 68.5, long, 2.6, 0.5, STONE_DARK); w.box(b - long / 2, 0, s * 74, long + 1, 2.6, 0.5, STONE_DARK); }
      w.box(-66.5, 0, s * 55, 1, 5, 10, STONE_DARK);
      w.box(83, 0, s * 58, 10, 2.6, 0.5, STONE_DARK); w.box(-86.6, 0, s * 58, 3.2, 2.6, 0.5, STONE_DARK);   // Hintergassen: nur zu Fuß, der Konvoi muss über den Platz
      // Hof hinter den Häusern
      for (const [x, z] of [[-22, 70], [-4, 71], [20, 70.5], [31, 72], [-55, 72], [50, 74]]) w.crate(x, s * z, 1.1);
      van(w, k, -32, s * 86, 0x4c5a35, 0x3a4529); k.car(44, s * 84, false, 0x4c5a35); k.car(-60, s * 82, true, 0x59503f);
      for (const [x, z] of [[-50, 80], [-14, 74], [14, 80], [38, 76], [60, 74], [-75, 74], [74, 70]]) tree(k, x, s * z);
      w.mgs.push([4.5, 0, s * 40.2, yaw]);
      for (const [x, z, both] of [[-43, 49.9], [-15, 49.7], [11, 49.7], [38, 49.9], [2.8, 40.3], [-55, 16.3, 1], [54, 19.8, 1], [-24, 48.8], [-23, 19.8, 1], [38, 17.2, 1]]) w.posts.push([x, s * z, 0, yaw, both ? 2 : team]);
      k.smoke(-68 + (s > 0 ? 0 : 130), s * 68);
    }
    // Der Graben mit der Pestsäule, gegenüber die Domgasse
    w.box(-79, 0, 0, 4, 0.4, 4, CREAM); w.box(-79, 0.4, 0, 2.4, 1.6, 2.4, CREAM);
    for (let q = 0; q < 18; q++) prop(new THREE.IcosahedronGeometry(1.05 - q * 0.042, 0), q % 3 ? 0xd9d3c4 : STONE_LIGHT, -79 + Math.cos(q * 2.4) * (0.7 - q * 0.028), 2.3 + q * 0.44, Math.sin(q * 2.4) * (0.7 - q * 0.028), [q, q, 0], true);
    prop(new THREE.OctahedronGeometry(0.7, 0), GOLD, -79, 10.8, 0); for (const a of [0, 0.785, 1.571, 2.356]) prop(B1(2.2), GOLD, -79, 10.8, 0, [a, Math.PI / 2, 0]);
    k.wreck(56, 0, 1, 0x4c5a35); k.bus(-62.4, 0, true, 0xa82a26); k.bags(-70, 2.4, 0.7, 4, 1.12); k.bags(65, -2, 0.7, 4, 1.12);
    k.car(80, 20, true, 0x5a4a42); k.car(82, -26, true, 0x3f5560); for (const z of [-64, 64]) tree(k, 84, z);
    w.posts.push([-71.2, 2.4, 0, -Math.PI / 2, 2], [66.2, -2, 0, Math.PI / 2, 2]);

    // Rand: die nächsten Häuserzeilen, nur Fassade mit Ziegeldach
    for (const s of [1, -1]) {
      w.box(0, 0, s * (HALF + 1.5), HALF * 2 + 6, 9, 3, WALLS[5]).visible = false;
      w.box(s * (HALF + 1.5), 0, 0, 3, 9, HALF * 2, WALLS[5]).visible = false;
      for (let i = 0; i < 12; i++) for (const along of [true, false]) {
        const p = -82.5 + i * 15, h = Math.round(roll(3, 5.4)) * 3.3 + 1, at = s * (HALF + 3), color = WALLS[(i * 3 + (along ? 0 : 2) + (s > 0 ? 0 : 1)) % 7];
        const put = (u, y, off, su, sy, so, c) => deco(along ? p + u : at - s * off, y, along ? at - s * off : p + u, along ? su : so, sy, along ? so : su, c);
        put(0, 0, 0, 15, h, 6, color); put(0, h, 0, 15.2, 0.35, 6.6, CREAM); put(0, 3.4, 3.05, 15, 0.22, 0.2, CREAM);
        for (let f = 0; f * 3.3 + 3 < h; f++) for (const u of [-5.6, -1.9, 1.9, 5.6]) { put(u, f * 3.3 + 1, 3.02, 1.2, f ? 1.8 : 2, 0.06, roll() < 0.1 ? 0xd9b070 : 0x2b2f33); if (f) put(u, f * 3.3 + 2.9, 3.08, 1.6, 0.16, 0.2, CREAM); }
        const tilt = 0.74, c = BRICK[(i + (along ? 1 : 0)) % 4], [x, z] = along ? [p, at] : [at, p];
        surfaceRoof(w, x, z, along ? 0 : 1, h + 0.3, c, tilt);
      }
    }
    drums(w, 6, 1148);
  }
  const B1 = (long) => new THREE.BoxGeometry(long, 0.07, 0.07);
  /** Ziegeldach der Randhäuser. */
  const surfaceRoof = (w, x, z, r, y, color, rise) => {
    const mesh = surface(w, [...slope(-7.6, 7.6, 0, 3.6, 1, 0, rise), ...slope(-7.6, 7.6, 0, 3.6, -1, 0, rise)], FPS.util.flat(color, { side: THREE.DoubleSide }), x, y + 3.6 * rise, z, -r * Math.PI / 2);
    w.solids.pop(); mesh.updateMatrixWorld(true); mesh.userData.still = true;   // reine Kulisse, wird zusammengefasst
  };

  FPS.MAPS.vienna = {
    name: 'VIENNA', sim: true, step: 'stone',
    info: 'Stephansplatz, laid out after the aerial view, 180 × 180 m. The cathedral in the middle, open square around it, then rows of town houses you can fight through from the shop to the attic. Snipers rule from the towers and dormer windows, the subway passage and the catacombs lead below their eyes.',
    half: HALF, sky: 0xb4c8d6, ambient: 1.55, fog: [110, 330], sides: true,
    spawns: [[0, 80, 0], [0, -80, Math.PI], [-9, 84, 0], [-9, -84, Math.PI], [8, 85, 0], [8, -85, Math.PI], [-24, 78, 0], [-24, -78, Math.PI], [26, 80, 0], [26, -80, Math.PI], [-42, 82, 0], [-42, -82, Math.PI], [54, 80, 0], [54, -80, Math.PI]],
    zone: [-3, 0, 0, 7], stand: [-52, 0, 0],
    packs: [[2, 0, -DEEP], [-45, 0, -DEEP], [15.6, 21, SOUTH], [15.6, -21, NORTH], [-28, 61, STOREY], [-27, -61, STOREY], [-76, 23, STOREY], [70, -21, STOREY], [48, 38], [48, -38]],
    madVehicles: [['tank', -20, 86, 0, 0], ['tank', -20, -86, Math.PI, 1], ['jeep', 34, 86, 0, 0], ['jeep', 34, -86, Math.PI, 1]],
    build: vienna, targets: {}
  };
})();
