// VIENNA (nur REALISTIC, MAYHEM & Co.): der Stephansplatz nach dem Luftbild. In der Mitte der Dom, rundherum freier Platz, dann die Häuserblöcke.
// Die x-Achse ist die Längsachse des Doms (Riesentor bei -x, Chor bei +x), z > 0 ist die Seite des Südturms und gehört Rot.
// Alles rund vier Fünftel so groß wie in echt. Unter dem Platz: U-Bahn-Passage, Tunnel und Katakomben als Weg ohne Sicht von oben.
(() => {
  const { kit, drums, STOREY } = FPS.warkit;
  const { site, surface, slope, sign, PAPER, CLOTH } = FPS.townhouse;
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
  /** 32 × 32 glasierte Biberschwänze: rundes Ende, Schatten der Reihe darüber, Glanzkante. */
  const glazed = (pick) => canvasOf(1024, (pen) => {
    for (let j = 0; j < 32; j++) for (let i = 0; i <= 32; i++) {
      const x = i * 32 - (j % 2) * 16, y = j * 32, own = ((i % 32) * 7 + j * 13) % 5;
      pen.fillStyle = pick(i % 32, j); pen.fillRect(x, y, 32, 32);
      pen.fillStyle = `rgba(0,0,0,${own * 0.05})`; pen.fillRect(x, y, 32, 32);
      const shade = pen.createLinearGradient(0, y, 0, y + 32); shade.addColorStop(0, 'rgba(0,0,0,0.5)'); shade.addColorStop(0.3, 'rgba(0,0,0,0)'); shade.addColorStop(0.8, 'rgba(255,255,255,0.16)'); shade.addColorStop(1, 'rgba(0,0,0,0.25)');
      pen.fillStyle = shade; pen.fillRect(x, y, 32, 32);
      pen.fillStyle = 'rgba(0,0,0,0.55)'; pen.fillRect(x, y, 2, 32);
      for (const u of [0, 32]) { pen.beginPath(); pen.moveTo(x + u, y + 32); pen.lineTo(x + u, y + 20); pen.quadraticCurveTo(x + (u ? 30 : 2), y + 30, x + 16, y + 32); pen.fill(); }
    }
  });
  /** Zickzack des Langhauses, Rauten des Chors und der Doppeladler. */
  const makeSkin = () => ({
    zigzag: glazed((i, j) => GLAZE[Math.floor((j + Math.abs((i % 16) - 8)) / 4) % 4]),
    diamonds: glazed((i, j) => { const d = Math.abs((i % 16) - 7.5) + Math.abs((j % 16) - 7.5); return d < 3 ? GLAZE[1] : d < 6 ? GLAZE[3] : d < 8.5 ? GLAZE[0] : GLAZE[2]; }),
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
  let stained = null;
  /** Bleiglasfenster als Bild: Medaillons, Rauten, ein paar Scheiben sind herausgeschossen. Außen dunkel, innen leuchtet es. */
  function stainedGlass() {
    if (stained) return stained;
    const canvas = document.createElement('canvas'), W = 256, H = 768, roll = FPS.warkit.dice(77), hues = ['#27508f', '#a32c2c', '#2c7a4c', '#c99a30', '#5a3a86', '#3f86b0'];
    canvas.width = W; canvas.height = H;
    const pen = canvas.getContext('2d');
    for (let j = 0; j < 24; j++) for (let i = 0; i < 8; i++) for (const half of [0, 1]) {   // Rauten
      const x = i * 32, y = j * 32;
      pen.fillStyle = hues[(i + j + half) % 2 ? 0 : Math.floor(roll(0, 6))]; pen.globalAlpha = roll(0.7, 1);
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 32, y + 32); pen.lineTo(half ? x + 32 : x, half ? y : y + 32); pen.fill();
    }
    pen.globalAlpha = 1; pen.strokeStyle = '#14130f';
    for (let j = 0; j < 6; j++) for (const x of [43, 128, 213]) {   // Medaillons mit Heiligen
      const y = 100 + j * 116;
      pen.fillStyle = hues[(j + Math.round(x / 80)) % 6]; pen.beginPath(); pen.ellipse(x, y, 33, 48, 0, 0, 7); pen.fill(); pen.lineWidth = 5; pen.stroke();
      pen.fillStyle = '#e8c26a'; pen.beginPath(); pen.arc(x, y - 20, 13, 0, 7); pen.fill(); pen.fillStyle = '#e6cda8'; pen.beginPath(); pen.arc(x, y - 19, 8, 0, 7); pen.fill();
      pen.fillStyle = hues[(j * 2 + Math.round(x / 60) + 1) % 6]; pen.beginPath(); pen.moveTo(x, y - 12); pen.lineTo(x + 20, y + 34); pen.lineTo(x - 20, y + 34); pen.fill(); pen.lineWidth = 2; pen.stroke();
    }
    pen.lineWidth = 2; for (let i = 0; i <= 8; i++) { pen.beginPath(); pen.moveTo(i * 32, 0); pen.lineTo(i * 32, H); pen.stroke(); } for (let j = 0; j <= 24; j++) { pen.beginPath(); pen.moveTo(0, j * 32); pen.lineTo(W, j * 32); pen.stroke(); }
    pen.globalCompositeOperation = 'destination-out';
    for (let q = 0; q < 11; q++) { const x = roll(10, W - 10), y = roll(60, H), size = roll(14, 44); pen.beginPath(); for (let a = 0; a < 7; a++) { const t = a * 0.9, l = size * roll(0.5, 1.2); pen.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); } pen.fill(); }
    pen.globalCompositeOperation = 'source-over';
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const make = (color, side) => new THREE.MeshBasicMaterial({ map, color, side, transparent: true, opacity: 0.8, depthWrite: false });
    return (stained = [make(0x5a6068, THREE.FrontSide), make(0xffffff, THREE.BackSide)]);
  }
  /** Spitzbogen um die Mitte, Unterkante bei 0. grow macht ihn rundum breiter. */
  function lancet(wide, high, grow = 0, Kind = THREE.Shape) {
    const a = wide / 2, R = wide + grow, spring = high - wide * 0.866, top = Math.acos(a / R), shape = new Kind();
    shape.moveTo(-a - grow, 0); shape.lineTo(a + grow, 0); shape.lineTo(a + grow, spring);
    shape.absarc(-a, spring, R, 0, top, false); shape.absarc(a, spring, R, Math.PI - top, Math.PI, false);
    return shape;
  }
  /** Maßwerk, Krabben und Sandsäcke werfen keinen eigenen Schatten, das spart die halbe Schattenkarte. */
  const fine = (geometry) => { geometry.userData.thin = true; return geometry; };
  const solidOf = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -depth / 2);
  /** Rahmen eines Spitzbogens, vorne und hinten gleich. */
  const archFrame = (wide, high, band, depth) => { const shape = lancet(wide, high, band); shape.holes.push(lancet(wide, high, 0, THREE.Path)); return fine(solidOf(shape, depth)); };
  /** Zwickel: füllt ein rechteckiges Loch oben zum Spitzbogen auf. */
  const spandrel = (wide, high, depth) => {
    const a = wide / 2, spring = high - wide * 0.866;
    return solidOf([1, -1].map((e) => { const shape = new THREE.Shape([new THREE.Vector2(e * a, spring)]); for (let q = 0; q <= 6; q++) { const t = q / 6 * Math.PI / 3; shape.lineTo(e * (-a + wide * Math.cos(t)), spring + wide * Math.sin(t)); } shape.lineTo(e * a, high); return shape; }), depth);
  };
  /** Kreuzgewölbe über einem Rechteck: zwei Spitztonnen, die sich durchdringen. */
  function groin(x0, x1, z0, z1, y0, y1) {
    const N = 10, arch = (t) => Math.sqrt(4 - (1 + Math.abs(t)) ** 2) / Math.sqrt(3), at = (i, j) => { const u = i / N * 2 - 1, v = j / N * 2 - 1; return [x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * Math.max(arch(u), arch(v)), z0 + (z1 - z0) * j / N]; }, points = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) points.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    return g;
  }
  console.assert(Math.abs(groin(0, 2, 0, 2, 1, 3).attributes.position.getY(0) - 1) < 1e-6, 'vienna: Gewölbe beginnt am Pfeiler');
  const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  /** Gewölberippe als Spitzbogen von a nach b. */
  const rib = (x0, z0, x1, z1, y0, y1, r) => fine(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return new THREE.Vector3(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * Math.sqrt(Math.max(0, 4 - (1 + Math.abs(t)) ** 2)) / Math.sqrt(3) - r * 0.6, z0 + (z1 - z0) * i / 12); })), 14, r, 5));
  /** Spitzer Helm mit Krabben an den Kanten und Kreuzblume. y = Unterkante. */
  function spire(k, x, y, z, r, h, color, n = 4, rows = 5) {
    k.prop(cone(r, h, n).rotateY(Math.PI / n), color, x, y + h / 2, z, [0, 0, 0], true);
    const size = Math.min(0.34, r * 0.24);
    for (let q = 0; q < rows; q++) for (let e = 0; e < n; e++) { const t = (q + 0.5) / (rows + 0.6), a = (e + 0.5) * 2 * Math.PI / n; k.prop(fine(new THREE.OctahedronGeometry(size * (1.15 - t * 0.6), 0)), STONE_LIGHT, x + Math.sin(a) * r * (1 - t), y + t * h, z + Math.cos(a) * r * (1 - t), [0.6, a, 0]); }
    for (const [d, s] of [[-0.05, 1.5], [0.3, 1]]) k.prop(new THREE.OctahedronGeometry(size * s * 0.8, 0), STONE_LIGHT, x, y + h + d * size * 4, z, [0, 0.4, 0]);
  }
  /** Steinfigur unter einem Baldachin, Blick in Richtung yaw. */
  function saint(k, x, y, z, yaw) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw), put = (g, h, d = 0, c = STONE_LIGHT) => k.prop(g, c, x + sx * d, y + h, z + sz * d, [0, yaw, 0]);
    put(cyl(0.3, 0.2, 0.3, 6), -0.15, 0, STONE_DARK); put(cyl(0.17, 0.28, 1.2, 7), 0.6); put(new THREE.IcosahedronGeometry(0.15, 1), 1.38); put(k.B(0.5, 0.16, 0.2), 0.95, 0.12);
    put(octagon(0.42, 0.42, 0.14), 1.85, 0, STONE_DARK); put(cone(0.38, 1, 8), 2.4);
  }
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
        const [p, q] = at(e * 4.2, f * 4.2); spire(k, p, top + 5, q, 0.9, 6.5, STONE_LIGHT, 4, 7);
        for (const y of [top * 0.28, top * 0.55]) for (const [u, v, turn] of [[e * 4.3, f * 5.27, 0], [e * 5.27, f * 4.3, Math.PI / 2]]) if (y < top * 0.3) S(archFrame(0.9, top * 0.24, 0.1, 0.16).rotateY(turn), STONE_LIGHT, u, y + 0.3, v);
      }
      // Blendbögen zwischen den Gesimsen, oben die Schallöffnungen der Stube als Spitzbögen
      for (const [lo, hi] of [[0.28, 0.55], [0.55, 0.8]]) for (const u of [-1.7, 1.7]) for (const [a, b, turn] of [[u, e * 4.52, 0], [e * 4.52, u, Math.PI / 2]]) {
        const y = top * lo + 0.45, high = top * (hi - lo) - 0.75;
        S(archFrame(1.5, high, 0.14, 0.16).rotateY(turn), STONE_LIGHT, a, y, b); S(solidOf(lancet(1.5, high), 0.05).rotateY(turn), STONE_DARK, a, y, b);
        S(archFrame(0.6, high * 0.72, 0.06, 0.12).rotateY(turn), STONE_LIGHT, a + (turn ? 0 : -0.36), y, b + (turn ? -0.36 : 0)); S(archFrame(0.6, high * 0.72, 0.06, 0.12).rotateY(turn), STONE_LIGHT, a + (turn ? 0 : 0.36), y, b + (turn ? 0.36 : 0));
        S(new THREE.TorusGeometry(0.27, 0.05, 4, 10).rotateY(turn), STONE_LIGHT, a, y + high - 0.75, b);
      }
      for (const u of [-1.85, 1.85]) { S(spandrel(3.1, 2.95, 0.5), STONE, u, top + 0.95, e * 4.25); S(spandrel(3.1, 2.95, 0.5).rotateY(Math.PI / 2), STONE, e * 4.25, top + 0.95, u); }
      for (const y of [top * 0.28, top * 0.55, top * 0.8]) { D(0, y, e * 4.6, 7, 0.3, 0.25, STONE_LIGHT); D(e * 4.6, y, 0, 0.25, 0.3, 7, STONE_LIGHT); }
      const wimperg = (turn) => gable(4.4, 3.4, 0.3).rotateY(turn);
      S(wimperg(0), STONE_LIGHT, 0, top + 4.8, e * 4.5); S(wimperg(Math.PI / 2), STONE_LIGHT, e * 4.5, top + 4.8, 0);
    }
    P(0, top + 5, 0, 9.4, 0.4, 9.4, STONE_DARK);
    for (const e of [-1, 1]) { const [a, b] = t.at(2.9, e * 1.9); w.posts.push([a, b, top, e > 0 ? Math.PI : 0, 2]); }
    return t;
  }

  /** Altarbild: Heiliger im Strahlenkranz über der Stadt. */
  function altarpiece(w) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 320;
    const pen = canvas.getContext('2d'), sky = pen.createRadialGradient(128, 110, 10, 128, 130, 210);
    sky.addColorStop(0, '#f6dc8a'); sky.addColorStop(0.35, '#b07a3a'); sky.addColorStop(1, '#241c2c');
    pen.fillStyle = sky; pen.fillRect(0, 0, 256, 320);
    pen.strokeStyle = 'rgba(255,232,160,0.35)'; pen.lineWidth = 3; for (let q = 0; q < 28; q++) { const a = q * Math.PI / 14; pen.beginPath(); pen.moveTo(128 + Math.cos(a) * 34, 92 + Math.sin(a) * 34); pen.lineTo(128 + Math.cos(a) * 130, 92 + Math.sin(a) * 130); pen.stroke(); }
    pen.fillStyle = '#2b2622'; for (let q = 0; q < 16; q++) pen.fillRect(q * 16, 292 - (q * 37 % 23), 15, 60); pen.beginPath(); pen.moveTo(190, 300); pen.lineTo(198, 232); pen.lineTo(206, 300); pen.fill();
    const robe = pen.createLinearGradient(80, 0, 176, 0); robe.addColorStop(0, '#6e1f22'); robe.addColorStop(0.5, '#b8453c'); robe.addColorStop(1, '#4a1a26');
    pen.fillStyle = robe; pen.beginPath(); pen.moveTo(128, 104); pen.bezierCurveTo(168, 120, 178, 220, 190, 282); pen.lineTo(66, 282); pen.bezierCurveTo(78, 220, 88, 120, 128, 104); pen.fill();
    pen.fillStyle = '#e9e0cc'; pen.fillRect(119, 118, 18, 160); pen.fillStyle = '#d9b06a'; pen.fillRect(121, 140, 14, 6);
    pen.fillStyle = '#e3bd92'; for (const e of [-1, 1]) { pen.beginPath(); pen.ellipse(128 + e * 52, 150, 9, 15, e * 0.5, 0, 7); pen.fill(); } pen.beginPath(); pen.ellipse(128, 88, 15, 19, 0, 0, 7); pen.fill();
    pen.fillStyle = '#5a3a22'; pen.beginPath(); pen.ellipse(128, 101, 11, 10, 0, 0, Math.PI); pen.fill(); pen.beginPath(); pen.ellipse(128, 76, 16, 10, 0, Math.PI, 0); pen.fill();
    pen.strokeStyle = '#ffe9a0'; pen.lineWidth = 4; pen.beginPath(); pen.arc(128, 86, 31, 0, 7); pen.stroke();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
    mesh.position.set(45.4, 3.9, 0); mesh.rotation.y = -Math.PI / 2;
    w.root.add(mesh);
  }

  function cathedral(w, k) {
    const { deco, prop, B } = k;
    skin ||= makeSkin();
    const plot = site(w, k, 0, 0, 0), { wall } = plot, box = (...a) => w.box(...a), shape = (g, c, x, y, z, solid = true) => prop(g, c, x, y, z, [0, 0, 0], solid);
    const TOP = 13, DARK = 0x2b2a28, WEST = -Math.PI / 2, panes = [];
    /** Hohes Fenster mit Maßwerk und Glasresten in einer Wand in x-Richtung. */
    const window = (x, z, wide, lo, hi, turn = 0) => {
      const put = (g, c, u, y, deep = 0) => prop(g, c, x + Math.cos(turn) * u + Math.sin(turn) * deep, y, z - Math.sin(turn) * u + Math.cos(turn) * deep, [0, turn, 0]);
      put(spandrel(wide, hi - lo, 1), STONE, 0, lo);
      for (const deep of [-0.52, 0.52]) put(archFrame(wide, hi - lo, 0.22, 0.2), STONE_LIGHT, 0, lo, deep);
      const n = wide > 3 ? 3 : 2, step = wide / (n + 1), spring = hi - lo - wide * 0.866, low = spring - 0.1;   // Maßwerk: schlanke Stäbe, kleine Bögen, darüber ein Kreis
      for (let q = 0; q < n; q++) put(cyl(0.05, 0.05, spring + 0.5, 6), STONE_LIGHT, (q - (n - 1) / 2) * step, lo + (spring + 0.5) / 2);
      for (let q = 0; q <= n; q++) put(archFrame(step - 0.1, low * 0.45, 0.06, 0.12), STONE_LIGHT, (q - n / 2) * step, lo + low * 0.55 + 0.2);
      put(new THREE.TorusGeometry(wide * 0.19, 0.06, 5, 14), STONE_LIGHT, 0, lo + spring + wide * 0.3); for (const t of [0, Math.PI / 2]) put(B(wide * 0.38, 0.05, 0.06).rotateZ(t + 0.78), STONE_LIGHT, 0, lo + spring + wide * 0.3);
      put(B(wide, 0.07, 0.1), STONE_DARK, 0, lo + low * 0.5);
      panes.push(new THREE.Matrix4().compose(new THREE.Vector3(x, (lo + hi) / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(wide, hi - lo, 1)));
    };
    /** Umlaufende Brüstung aus kleinen Spitzbögen auf der Traufe. */
    const parapet = (x0, x1, y, z, turn = 0) => { const n = Math.round((x1 - x0) / 0.95); for (let q = 0; q < n; q++) { const u = x0 + (q + 0.5) * (x1 - x0) / n; prop(archFrame(0.6, 0.95, 0.1, 0.16), STONE_LIGHT, turn ? z : u, y, turn ? u : z, [0, turn, 0]); } const long = x1 - x0, mid = (x0 + x1) / 2; for (const h of [-0.08, 1.02]) if (turn) deco(z, y + h, mid, 0.3, 0.14, long, STONE_LIGHT); else deco(mid, y + h, z, long, 0.14, 0.3, STONE_LIGHT); };
    const blind = (x, y, z, wide, high, turn) => { prop(archFrame(wide, high, 0.13, 0.2), STONE_LIGHT, x, y, z, [0, turn, 0]); prop(solidOf(lancet(wide, high), 0.08), DARK, x, y, z, [0, turn, 0]); prop(archFrame(wide * 0.38, high * 0.75, 0.05, 0.14), STONE_LIGHT, x + Math.cos(turn) * wide * 0.23, y, z - Math.sin(turn) * wide * 0.23, [0, turn, 0]); prop(archFrame(wide * 0.38, high * 0.75, 0.05, 0.14), STONE_LIGHT, x - Math.cos(turn) * wide * 0.23, y, z + Math.sin(turn) * wide * 0.23, [0, turn, 0]); };
    for (const e of [1, -1]) {
      // Langhaus und Chor
      const nave = [-24.5, -17, -11, 0], choir = [25.5, 37];
      wall(true, e * 16, -28.5, 20, 0, TOP, 1, STONE, [[-7.5, -4.5, 0, 3.4], [8, 10, 0, 2.4], ...nave.map((x) => [x - 1.1, x + 1.1, 4, 10.6])]);
      wall(true, e * 13, 20, 40.5, 0, TOP, 1, STONE, [[32, 34, 0, 2.8], ...choir.map((x) => [x - 1.1, x + 1.1, 4, 10.6])]);
      box(20, 0, e * 15, 1, TOP, 3, STONE); box(40, 0, e * 10.5, 1, TOP, 4, STONE); wall(true, e * 8, 40.5, 46.5, 0, TOP, 1, STONE, [[42.4, 44.4, 4, 10.6]]);
      const out = e > 0 ? 0 : Math.PI;   // die dunkle Seite der Scheiben schaut nach außen
      for (const x of nave) {   // Wimperge mit Blendmaßwerk und Krabben
        const u = x + (x === -11 ? 0.6 : 0);
        window(x, e * 16, 2.2, 4, 10.6, out);
        shape(gable(6, 5.4, 0.5), STONE, u, TOP, e * 16.3); for (const w of [-0.95, 0.95]) prop(archFrame(1.1, 2.3 , 0.1, 0.16), STONE_LIGHT, u + w, TOP + 0.35, e * 16.6);
        prop(new THREE.TorusGeometry(0.5, 0.09, 5, 14), STONE_LIGHT, u, TOP + 3.1, e * 16.6);
        for (const s of [-1, 1]) { prop(B(0.24, 6.2, 0.7), STONE_LIGHT, u + s * 1.5, TOP + 2.7, e * 16.3, [0, 0, s * 0.507]); for (let q = 0; q < 6; q++) prop(new THREE.OctahedronGeometry(0.2, 0), STONE_LIGHT, u + s * (2.75 - q * 0.47), TOP + 0.75 + q * 0.85, e * 16.3, [0.5, q, 0]); }
        prop(new THREE.OctahedronGeometry(0.34, 0), STONE_LIGHT, u, TOP + 5.7, e * 16.3);
      }
      for (const x of choir) window(x, e * 13, 2.2, 4, 10.6, out);
      window(43.4, e * 8, 2, 4, 10.6, out);
      parapet(-28.4, 20.4, TOP, e * 17.3); parapet(20.4, 40.4, TOP, e * 14.2);
      const pier = (x, z) => { box(x, 0, z + e * 1, 1.1, 10, 1.8, STONE_DARK); box(x, 10, z + e * 0.7, 0.9, 3.4, 1.2, STONE_DARK, { collide: false }); spire(k, x, 13.4, z + e * 0.7, 0.62, 3.6, STONE_LIGHT); for (const y of [3.5, 7.2]) deco(x, y, z + e * 1, 1.3, 0.22, 2, STONE_LIGHT); prop(archFrame(0.62, 2.6, 0.08, 0.14), STONE_LIGHT, x, 4.1, z + e * 1.92); prop(archFrame(0.62, 2.2, 0.08, 0.14), STONE_LIGHT, x, 7.7, z + e * 1.92); };
      for (const x of [-27.6, -20.8, -14, -8.6, -3.2, 3.4, 18.8]) pier(x, e * 16.5);
      for (const x of [22.4, 29, 35.2, 39.6]) pier(x, e * 13.5);
      pier(46, e * 8.5);
      deco(-4, TOP - 0.3, e * 16.62, 49, 0.4, 0.3, STONE_LIGHT); deco(30.5, TOP - 0.3, e * 13.62, 20, 0.4, 0.3, STONE_LIGHT); deco(-4, 3.5, e * 16.56, 49, 0.2, 0.14, STONE_LIGHT);
      // Singertor und Bischofstor
      shape(gable(5.4, 3.6, 0.5), STONE, -6, 3.5, e * 16.7); for (const u of [-1.8, 1.8]) { deco(-6 + u, 0, e * 16.7, 0.5, 3.6, 0.5, STONE_LIGHT); saint(k, -6 + u, 1.7, e * 17.15, out); } prop(archFrame(2, 1.9, 0.12, 0.2), STONE_LIGHT, -6, 3.7, e * 16.98); saint(k, -6, 3.9, e * 17.1, out);
      // Heidentürme am Riesentor
      box(-32, 0, e * 12.5, 7, 19, 7, STONE); for (const y of [6, 12, 18.6]) deco(-32, y, e * 12.5, 7.3, 0.35, 7.3, STONE_LIGHT);
      for (const y of [7, 13.4]) for (const u of [-1.6, 1.6]) { blind(-35.52, y, e * 12.5 + u, 1.3, 4.2, WEST); blind(-32 + u, y, e * 16.02, 1.3, 4.2, 0); }
      for (let q = -5; q <= 5; q++) { prop(archFrame(0.42, 0.75, 0.08, 0.2), STONE_LIGHT, -35.55, 17.7, e * 12.5 + q * 0.62, [0, WEST, 0]); prop(archFrame(0.42, 0.75, 0.08, 0.2), STONE_LIGHT, -32 + q * 0.62, 17.7, e * 16.05); }   // Bogenfries
      for (const [x, z] of [[-35.5, 9], [-35.5, 16], [-28.5, 16]]) deco(x, 0, e * z, 0.5, 19, 0.5, STONE_LIGHT);
      shape(octagon(3.1, 3.4, 11), STONE, -32, 24.5, e * 12.5); shape(octagon(3.5, 3.5, 0.4), STONE_LIGHT, -32, 30.2, e * 12.5, false); spire(k, -32, 30.1, e * 12.5, 3.3, 13, STONE_DARK, 8, 9); shape(new THREE.IcosahedronGeometry(0.4, 1), GOLD, -32, 43.6, e * 12.5, false);
      for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; blind(-32 + Math.sin(a) * 3, 21, e * 12.5 + Math.cos(a) * 3, 1.1, 3.2, a); blind(-32 + Math.sin(a) * 2.98, 25.4, e * 12.5 + Math.cos(a) * 2.98, 1.1, 3.8, a); }
      shape(octagon(3.45, 3.45, 0.3), STONE_LIGHT, -32, 24.9, e * 12.5, false);

      // Innen: Pfeiler, Bänke, Seitenaltäre, Aufgang zur Orgelempore
      for (const x of [-20, -12, -4, 4, 12, 34]) { box(x, 0, e * 5.2, 1.3, TOP - 0.4, 1.3, STONE); deco(x, 0, e * 5.2, 1.8, 0.6, 1.8, STONE_DARK); for (const [u, v] of [[0.62, 0], [-0.62, 0], [0, 0.62], [0, -0.62]]) { prop(cyl(0.24, 0.24, 9.2, 8), STONE_LIGHT, x + u, 4.9, e * 5.2 + v); prop(cyl(0.4, 0.26, 0.5, 8), STONE_LIGHT, x + u, 9.5, e * 5.2 + v); }
        for (const [u, v] of [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]]) prop(cyl(0.12, 0.12, 9.2, 6), STONE, x + u, 4.9, e * 5.2 + v);
        saint(k, x, 4.1, e * 5.2 - e * 1.05, e > 0 ? Math.PI : 0); }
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
    // Kreuzrippengewölbe: Mittelschiff, Seitenschiffe, Chor
    const vault = FPS.util.flat(STONE_LIGHT, { side: THREE.DoubleSide });
    for (const [edges, side] of [[[-28, -20, -12, -4, 4, 12, 20], 15.5], [[20, 34, 40], 12.5]]) for (let q = 0; q + 1 < edges.length; q++) for (const [z0, z1, high] of [[-5.2, 5.2, TOP - 0.5], [5.2, side, TOP - 0.8], [-side, -5.2, TOP - 0.8]]) {
      const x0 = edges[q], x1 = x0 === 34 && z0 === -5.2 ? 45.5 : edges[q + 1], put = (g) => prop(g, STONE_LIGHT, 0, 0, 0);
      prop(groin(x0, x1, z0, z1, 9.7, high), STONE_LIGHT, 0, 0, 0).material = vault;
      put(rib(x0, z0, x1, z1, 9.7, high, 0.11)); put(rib(x0, z1, x1, z0, 9.7, high, 0.11)); put(rib(x0, z0, x0, z1, 9.7, high, 0.2)); if (z0 > 0 || z1 < 0) { const z = z0 > 0 ? z0 : z1; put(rib(x0, z, x1, z, 9.7, high, 0.26)); }
      prop(new THREE.IcosahedronGeometry(0.28, 1), GOLD, (x0 + x1) / 2, high - 0.15, (z0 + z1) / 2);
    }
    box(43, 0, 0, 5, 0.4, 14, STONE_LIGHT); box(43, 0.4, 0, 1.4, 1.1, 4, STONE_LIGHT); deco(43, 1.5, 0, 1.5, 0.06, 4.1, CREAM); deco(45.6, 0.4, 0, 0.3, 6.4, 4.6, GOLD); altarpiece(w);   // Hochaltar
    prop(cyl(0.9, 0.6, 1.2, 8), STONE_LIGHT, -4, 2.6, 3.7, [0, 0, 0], true); prop(cyl(0.3, 0.4, 2, 8), STONE_LIGHT, -4, 1, 3.7);   // Pilgramkanzel
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; prop(archFrame(0.34, 0.8, 0.05, 0.08), CREAM, -4 + Math.sin(a) * 0.76, 2.2, 3.7 + Math.cos(a) * 0.76, [0, a, 0]); }
    for (const e of [-1, 1]) { for (let q = 0; q < 3; q++) { deco(43, 1.56, e * (0.7 + q * 0.4), 0.16, 0.1, 0.16, GOLD); prop(cyl(0.04, 0.04, 0.5, 6), CREAM, 43, 1.9, e * (0.7 + q * 0.4)); k.lantern(43, 2.22, e * (0.7 + q * 0.4)); } prop(cyl(0.22, 0.26, 5.4, 10), GOLD, 45.3, 3.3, e * 2.1); prop(cyl(0.12, 0.12, 2.6, 8), GOLD, 45.3, 8, e * 1.1); }
    prop(gable(5.4, 1.7, 0.4).rotateY(Math.PI / 2), GOLD, 45.5, 6.6, 0); prop(new THREE.SphereGeometry(0.55, 12, 8), GOLD, 45.4, 8.8, 0); for (let q = 0; q < 12; q++) prop(B(0.05, 0.9, 0.07).translate(0, 0.95, 0), GOLD, 45.4, 8.8, 0, [q * Math.PI / 6, 0, 0]);   // Strahlenkranz
    // Westfassade mit Riesentor
    wall(false, -32, -9, 9, 0, 17, 1.4, STONE, [[-1.5, 1.5, 0, 3.8], [-2, 2, 7, 13]]);
    // Riesentor: Säulen und Rundbögen, die sich trichterförmig nach außen weiten, im Bogenfeld Christus zwischen Engeln
    const halfDisc = (r, hole, depth) => { const shape = new THREE.Shape(); shape.absarc(0, 0, r, 0, Math.PI, false); if (hole) shape.absarc(0, 0, hole, Math.PI, 0, true); return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth / 2).rotateY(WEST); };
    prop(halfDisc(1.8, 0, 0.3), STONE_LIGHT, -32.72, 3.85, 0); deco(-32.75, 3.62, 0, 0.5, 0.26, 3.9, STONE_LIGHT); saint(k, -32.95, 4, 0, WEST); for (const e of [-1, 1]) prop(cyl(0.1, 0.24, 1, 6), CREAM, -32.95, 4.35, e * 0.85, [e * 0.35, 0, 0]);
    for (let q = 0; q < 5; q++) {
      const x = -32.75 - q * 0.2, R = 2 + q * 0.36;
      prop(halfDisc(R + 0.36, R, 0.4), q % 2 ? STONE_DARK : STONE_LIGHT, x, 3.85, 0);
      for (const e of [-1, 1]) { deco(x, 0, e * (R + 0.18), 0.4, 3.85, 0.36, q % 2 ? STONE_DARK : STONE); prop(cyl(0.11, 0.11, 3, 8), CREAM, x - 0.2, 1.95, e * (R + 0.02)); prop(cyl(0.2, 0.12, 0.34, 8), STONE_LIGHT, x - 0.2, 3.6, e * (R + 0.02)); deco(x - 0.2, 0, e * (R + 0.02), 0.34, 0.45, 0.34, STONE_LIGHT); }
    }
    window(-32, 0, 4, 7, 13, WEST); deco(-32.75, 6.3, 0, 0.2, 0.35, 18, STONE_LIGHT); deco(-32.8, 14.4, 0, 0.3, 0.3, 18, STONE_LIGHT);
    for (const e of [-1, 1]) {   // Rosettenfenster und Heilige beiderseits
      const z = e * 5.7, y = 10; prop(cyl(1.5, 1.5, 0.1, 20).rotateZ(Math.PI / 2), DARK, -32.72, y, z); for (const R of [1.55, 0.85]) prop(new THREE.TorusGeometry(R, 0.13, 6, 24).rotateY(WEST), STONE_LIGHT, -32.8, y, z);
      for (let q = 0; q < 12; q++) prop(B(0.12, 0.75, 0.08).translate(0, 1.15, 0), STONE_LIGHT, -32.78, y, z, [q * Math.PI / 6, 0, 0]); prop(new THREE.OctahedronGeometry(0.4, 0), STONE_LIGHT, -32.8, y, z);
      saint(k, -33, 2.4, e * 5.3, WEST); saint(k, -33, 2.4, e * 7.6, WEST);
    }
    for (const [z, y, h] of [[-5.4, 0, 2.6], [-3.6, 0, 4.6], [-1.8, 0, 6.6], [0, 0, 8.4], [1.8, 0, 6.6], [3.6, 0, 4.6], [5.4, 0, 2.6]]) blind(-32.25, 17.4 + y, z, 1.2, h, WEST);   // Blendbögen im Giebel
    for (const e of [-1, 1]) for (let q = 0; q < 11; q++) prop(new THREE.OctahedronGeometry(0.26, 0), STONE_LIGHT, -31.8, 17.5 + q * 1.0, e * (9 - q * 0.82), [0.4, q, 0]);
    prop(new THREE.OctahedronGeometry(0.55, 0), STONE_LIGHT, -31.8, 28.5, 0);
    prop(gable(18, 11, 1.2).rotateY(Math.PI / 2), STONE, -31.6, 17, 0, [0, 0, 0], true);
    sign(w, 'O5', -32.73, 1.7, 6, -Math.PI / 2, 0.9, '#a1978a', '#d9d2c4');
    wall(false, 46, -8.5, 8.5, 0, TOP, 1, STONE, [-4.4, 0, 4.4].map((z) => [z - 0.9, z + 0.9, 7, 11.2]));
    for (const z of [-4.4, 0, 4.4]) window(46, z, 1.8, 7, 11.2, Math.PI / 2);
    parapet(-8.6, 8.6, TOP, 46.6, Math.PI / 2);

    for (const material of stainedGlass()) {   // wirft keinen Schatten: die Sonne scheint hinein
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, panes.length);
      panes.forEach((m, i) => mesh.setMatrixAt(i, m)); w.root.add(mesh);
    }

    // Gewölbe und Dächer
    box(-5.5, TOP - 0.4, 0, 51, 0.4, 32, STONE); box(30, TOP - 0.4, 0, 21, 0.4, 26, STONE); box(43.5, TOP - 0.4, 0, 6, 0.4, 17, STONE);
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
      for (let q = 0; q < 8; q++) { const t = q * Math.PI / 4; blind(12 + Math.sin(t) * (a + b) * 0.466, y + h * 0.14, 21 + Math.cos(t) * (a + b) * 0.466, a * 0.44, h * 0.68, t); prop(gable(a * 0.75, h * 0.2, 0.16), STONE_LIGHT, 12 + Math.sin(t) * (a + b) * 0.472, y + h * 0.84, 21 + Math.cos(t) * (a + b) * 0.472, [0, t, 0]); spire(k, 12 + Math.sin(t + 0.39) * (b + 0.2), y + h * 0.35, 21 + Math.cos(t + 0.39) * (b + 0.2), 0.42, h * 0.85, STONE_LIGHT, 4, 6); }
      y += h;
    }
    spire(k, 12, y, 21, 2.5, 25, STONE_DARK, 8, 18); for (let q = 0; q < 5; q++) shape(octagon(2.2 - q * 0.42, 2.35 - q * 0.42, 0.3), STONE_LIGHT, 12, y + 2.4 + q * 4.2, 21, false);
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
    for (let q = 0; q < 9; q++) k.prop(q % 3 ? cyl(0.09, 0.07, 0.2, 8) : new THREE.IcosahedronGeometry(0.13, 1), [RED, GOLD, 0x3f6e55, CREAM][q % 4], x - 1.3 + q * 0.32, 1.22, z + e * (1 + (q % 2) * 0.16));
    for (let q = 0; q < 6; q++) k.prop(new THREE.IcosahedronGeometry(0.12, 1), [RED, GOLD, 0xb9c4c8][q % 3], x - 1.2 + q * 0.48, 1.85, z - e * 0.86);
    for (const s of [-1, 1]) { w.box(x + s * 1.52, 1.05, z + e * 1, 0.12, 1.4, 0.12, WOOD_DARK, { collide: false }); for (let q = 0; q < 9; q++) k.prop(new THREE.IcosahedronGeometry(0.13, 0), 0x2f4a3a, x + s * (0.1 + q * 0.2), 2.24 - Math.sin(q * 0.8) * 0.06, z + e * 1.14, [q, q, 0]); }   // Tannengirlande
    k.prop(k.B(3.9, 0.12, 0.16), WOOD_DARK, x, 3.16, z); k.prop(new THREE.OctahedronGeometry(0.24, 0), GOLD, x, 3.42, z);
    sign(w, text, x, 2.62, z + e * 1.62, e > 0 ? 0 : Math.PI, 2.4, '#7d2a24', '#f3ead2');
  }
  /** Speichenrad in der x-y-Ebene. */
  function wheel(k, x, y, z, r) {
    k.prop(new THREE.TorusGeometry(r, 0.05, 5, 16), WOOD_DARK, x, y, z); k.prop(cyl(0.1, 0.1, 0.16, 8), IRON, x, y, z, [Math.PI / 2, 0, 0]);
    for (let q = 0; q < 5; q++) k.prop(k.B(r * 2, 0.045, 0.045), WOOD, x, y, z, [0, 0, q * Math.PI / 5]);
  }
  /** Fiaker, die Pferde sind längst weg. */
  function fiaker(w, k, x, z) {
    hide(w.box(x, 0.55, z, 2.6, 0.9, 1.3, 0x2a1c1a));
    const LACK = 0x1d2430, tub = new THREE.Shape([[-1.3, 0.75], [-1.05, 0.55], [0.35, 0.5], [0.6, 0.7], [0.75, 1.05], [1.5, 1.1], [1.5, 1.2], [0.6, 1.25], [0.3, 1.3], [0.2, 0.95], [-0.45, 0.95], [-0.6, 1.4], [-1.35, 1.45]].map(([u, v]) => new THREE.Vector2(u, v)));
    const body = k.prop(solidOf(tub, 1.25), LACK, x, 0, z); body.material = lacquer(LACK);
    const hood = new THREE.Shape(); hood.absarc(-0.75, 1.4, 0.95, Math.PI * 0.42, Math.PI * 1.02, false); hood.lineTo(-0.75, 1.4);
    k.prop(solidOf(hood, 1.3), 0x23211f, x, 0, z);   // Faltdach
    k.deco(x - 0.65, 0.95, z, 0.6, 0.16, 1.1, RED); k.deco(x - 1.02, 1.1, z, 0.14, 0.6, 1.1, RED); k.deco(x + 0.95, 1.2, z, 0.5, 0.14, 1, RED);
    for (const e of [-0.72, 0.72]) { wheel(k, x - 0.85, 0.62, z + e, 0.6); wheel(k, x + 1.15, 0.5, z + e, 0.48); k.deco(x + 0.15, 0.95, z + e * 0.88, 0.8, 0.05, 0.03, GOLD); k.lantern(x + 0.5, 1.5, z + e); k.deco(x + 0.5, 1.3, z + e, 0.12, 0.1, 0.12, GOLD); }
    for (const e of [-0.4, 0.4]) k.prop(k.B(2.4, 0.08, 0.08), WOOD, x + 2.4, 0.62, z + e, [0, 0, -0.18]);
  }
  /** Baustein bleibt nur für Kugeln und Körper da, zu sehen ist ein feineres Modell. */
  const hide = (mesh) => { mesh.visible = false; mesh.userData.still = false; return mesh; };
  const coats = new Map();
  /** Autolack, spiegelt den Himmel. */
  const lacquer = (color) => { if (!coats.has(color)) coats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.35, envMap: FPS.masonry.mirror(), envMapIntensity: 0.7, flatShading: true })); return coats.get(color); };
  const CAR = { long: 4.2, wide: 1.72, axles: [-1.32, 1.3], r: 0.33, roof: [-0.95, 0.35, 1.5], body: [[-2.1, 0.32], [-2.14, 0.72], [-2.02, 0.95], [-1.4, 1.02], [1.05, 0.98], [1.95, 0.84], [2.12, 0.66], [2.12, 0.32]], cabin: [[-1.5, 1], [-0.98, 1.5], [0.38, 1.5], [1.1, 0.97]] };
  const VAN = { long: 5.6, wide: 1.96, axles: [-1.6, 1.9], r: 0.4, roof: [-2.35, 1.75, 2.12], body: [[-2.4, 0.38], [-2.42, 1.25], [2.4, 1.25], [3.05, 1.08], [3.2, 0.9], [3.2, 0.38]], cabin: [[-2.42, 1.24], [-2.36, 2.12], [1.8, 2.12], [2.55, 1.24]], panel: 1.05 };
  /** Auto aus einem Seitenriss mit Radkästen. along = steht in z-Richtung. */
  function auto(w, k, x, z, along, color, plan, extra) {
    const turn = along ? -Math.PI / 2 : 0, at = (u, v) => (along ? [x - v, z + u] : [x + u, z + v]), put = (g, c, u, y, v, tilt = 0) => { const [a, b] = at(u, v); const mesh = k.prop(g, typeof c === 'number' ? c : 0xffffff, a, y, b, [0, turn, tilt]); if (typeof c !== 'number') mesh.material = c; return mesh; };
    const paint = lacquer(color), lower = new THREE.Shape(); lower.moveTo(...plan.body[0]);
    for (const p of plan.body.slice(1)) lower.lineTo(...p);
    for (const u of [...plan.axles].reverse()) { lower.lineTo(u + plan.r + 0.08, plan.body[0][1]); lower.absarc(u, plan.r, plan.r + 0.08, 0, Math.PI, false); }
    put(new THREE.ExtrudeGeometry(lower, { depth: plan.wide - 0.1, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, 0.05 - plan.wide / 2), paint, 0, 0, 0);
    put(solidOf(new THREE.Shape(plan.cabin.map(([u, v]) => new THREE.Vector2(u, v))), plan.wide - 0.24), lacquer(0x11171c), 0, 0, 0);
    const [r0, r1, top] = plan.roof, [c0, c1, c2, c3] = plan.cabin; put(k.B(r1 - r0 + 0.1, 0.07, plan.wide - 0.2), paint, (r0 + r1) / 2, top + 0.01, 0);
    for (const e of [-1, 1]) {
      const v = e * (plan.wide / 2 - 0.1);
      for (const [p, q] of [[c0, c1], [c3, c2], [[(r0 + r1) / 2 + 0.1, c0[1]], [(r0 + r1) / 2 + 0.1, top]]]) put(k.B(0.08, Math.hypot(q[0] - p[0], q[1] - p[1]), 0.06), paint, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, v, Math.atan2(p[0] - q[0], q[1] - p[1]));
      if (plan.panel) put(k.B(plan.panel - r0, top - c0[1], 0.06), paint, (plan.panel + r0) / 2, (top + c0[1]) / 2, v);
      const nose = plan.body[plan.body.length - 1][0], tail = plan.body[0][0], high = plan.body[plan.body.length - 1][1] + 0.36;
      put(k.B(0.06, 0.16, 0.36), 0xf4f1e2, nose + 0.05, high, e * (plan.wide / 2 - 0.3)); put(k.B(0.06, 0.16, 0.3), RED, tail - 0.05, high + 0.06, e * (plan.wide / 2 - 0.24)); put(k.B(0.12, 0.14, plan.wide / 2), IRON, nose + 0.04, high - 0.32, e * plan.wide / 4); put(k.B(0.12, 0.14, plan.wide / 2), IRON, tail - 0.04, high - 0.32, e * plan.wide / 4);
      put(k.B(0.16, 0.13, 0.2), paint, c3[0] - 0.15, c3[1] + 0.1, e * (plan.wide / 2 + 0.08)); put(k.B(0.16, 0.03, 0.03), IRON, (r0 + r1) / 2 - 0.2, c0[1] - 0.12, e * (plan.wide / 2 + 0.01));
      for (const u of plan.axles) { put(cyl(plan.r, plan.r, 0.22, 14).rotateX(Math.PI / 2), 0x17181a, u, plan.r, e * (plan.wide / 2 - 0.12)); put(cyl(plan.r * 0.58, plan.r * 0.58, 0.24, 10).rotateX(Math.PI / 2), 0x9aa0a4, u, plan.r, e * (plan.wide / 2 - 0.12)); }
      if (extra) put(k.B(plan.long - 1.2, 0.2, 0.03), extra, -0.35, 0.98, e * (plan.wide / 2 + 0.015));
    }
    if (extra) { put(k.B(0.3, 0.14, 1.3), IRON, 1.2, top + 0.11, 0); for (const e of [-1, 1]) put(k.B(0.26, 0.16, 0.5), lacquer(BLUE), 1.2, top + 0.16, e * 0.36); }
  }
  /** Lieferwagen, Polizeiauto oder Rettung in x-Richtung. */
  function van(w, k, x, z, color, stripe) {
    hide(w.box(x, 0.4, z, 4.8, 1.7, 2, color)); hide(w.box(x + 2.75, 0.4, z, 0.9, 0.9, 1.9, color));
    auto(w, k, x, z, false, color, VAN, stripe === IRON ? 0 : stripe);
  }
  /** Umgekippter Autobus in z-Richtung: links das Dach, rechts Unterboden und Räder. */
  function bus(w, k, x, z) {
    hide(w.box(x, 0, z, 2.6, 2.5, 9, RED));
    const put = (g, c, a, y, b, turn) => { const mesh = k.prop(g, typeof c === 'number' ? c : 0xffffff, x + a, y, z + b, turn); if (typeof c !== 'number') mesh.material = c; }, dark = lacquer(0x11171c), red = lacquer(RED), white = lacquer(0xe6e2d8);
    put(k.B(2.3, 2.42, 8.9), red, -0.1, 1.23, 0); put(k.B(0.7, 2.46, 8.94), white, -0.95, 1.23, 0); put(k.B(0.24, 2.3, 8.6), IRON, 1.14, 1.2, 0);
    for (let q = 0; q < 7; q++) { put(k.B(0.95, 0.05, 1.05), dark, -0.1, 2.45, -3.7 + q * 1.22); }
    for (const e of [-1, 1]) { put(k.B(1.1, 2, 0.06), dark, -0.35, 1.25, e * 4.47); for (const y of [0.35, 2.15]) put(k.B(0.2, 0.34, 0.06), e > 0 ? 0xf4f1e2 : 0xc8322c, 0.75, y, e * 4.47); put(k.B(0.26, 2.3, 0.14), IRON, 1, 1.25, e * 4.5); put(k.B(0.12, 0.7, 1), IRON, -1.3, 1.3, e * 2.2); }
    for (const b of [-2.9, 2.7]) { put(cyl(0.1, 0.1, 2, 8), 0x4a5058, 1.36, 1.25, b); for (const y of [0.36, 2.12]) { put(cyl(0.48, 0.48, 0.3, 14), 0x17181a, 1.36, y, b); put(cyl(0.26, 0.26, 0.32, 10), 0x9aa0a4, 1.36, y, b); } }
    put(cyl(0.06, 0.06, 4.4, 6), 0x7a4a2c, 1.3, 0.8, 0.4, [Math.PI / 2, 0, 0]); put(k.B(0.2, 0.8, 1.3), 0x4a5058, 1.28, 1.7, 0.2);
  }
  /** Astwerk mit Laubballen, deren Ecken nach festem Zufall verschoben sind. */
  function tree(k, x, z) {
    const h = k.roll(6, 8), blob = (r, a) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 5.1 / r + a) * Math.sin(v.y * 4.3 / r + a * 2) * Math.sin(v.z * 4.7 / r + a * 3); v.multiplyScalar(1 + n * 0.32).toArray(p.array, i * 3); } g.computeVertexNormals(); return g; };
    k.prop(cyl(0.13, 0.27, h * 0.6, 8), 0x4a3a2c, x, h * 0.3, z, [0, 0, 0], true);
    for (let q = 0; q < 5; q++) { const a = q * 1.26 + x; k.prop(cyl(0.04, 0.09, 1.9, 5).translate(0, 0.95, 0), 0x4a3a2c, x, h * 0.42 + q * 0.12, z, [Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8]); }
    for (const [a, b, c, r] of [[0, 0.5, 0, 1.5], [1.1, -0.2, 0.5, 1.05], [-1, -0.3, 0.6, 1.1], [0.1, -0.35, -1.15, 1.05], [0.5, 0.9, -0.5, 1], [-0.6, 1, 0.3, 0.95], [-0.8, 0.1, -0.8, 0.9]]) k.prop(blob(r, a + x), a > 0 ? 0x5c6f3a : 0x506534, x + a, h * 0.72 + b, z + c, [0, a * 3, 0]);
    k.collider(x, 0, z, 0.45, h * 0.6, 0.45);
  }
  /** Sandsack: ein Quader mit runden Kanten. */
  const sack = (long, high, deep) => { const g = new THREE.BoxGeometry(2, 2, 2, 3, 2, 2), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(), m = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)); v.multiplyScalar(m / l * 0.55 + 0.45).toArray(p.array, i * 3); } g.scale(long / 2, high / 2, deep / 2); g.computeVertexNormals(); return fine(g); };
  function bags(w, k, x, z, sx, sz, h) {
    hide(w.box(x, 0, z, sx, h, sz, 0xb9a678)); k.deco(x, 0, z, sx * 0.9, h - 0.06, sz * 0.9, 0xa9966a);   // der Kern wirft den Schatten
    const long = sx > sz, L = long ? sx : sz, n = Math.round(L / 0.62);
    for (let r = 0; r < 5; r++) for (let q = 0; q < n - (r % 2); q++) for (const e of [-1, 1]) {
      const u = -L / 2 + (q + 0.5 + (r % 2) / 2) * L / n, v = e * (long ? sz : sx) * 0.25;
      k.prop(sack(L / n + 0.05, 0.28, (long ? sz : sx) * 0.62), [0xc4b286, 0xa9966a, 0xb9a678][(q + r + (e > 0)) % 3], x + (long ? u : v), 0.13 + r * 0.235, z + (long ? v : u), [k.roll(-0.05, 0.05), (long ? 0 : Math.PI / 2) + k.roll(-0.09, 0.09), k.roll(-0.05, 0.05)]);
    }
  }
  /** Wiener Kandelaber mit zwei Glaslaternen. */
  function lamp(k, x, z) {
    const G = 0x263a32;
    for (const [a, b, h, y] of [[0.3, 0.34, 0.22, 0.11], [0.17, 0.26, 0.6, 0.5], [0.2, 0.2, 0.09, 0.84], [0.06, 0.11, 3.4, 2.5], [0.13, 0.13, 0.08, 2.9], [0.12, 0.08, 0.16, 4.2]]) k.prop(cyl(a, b, h, 10), G, x, y, z, [0, 0, 0], y > 2 && h > 1);
    k.collider(x, 0, z, 0.24, 4.6, 0.24);
    k.prop(new THREE.SphereGeometry(0.1, 8, 6), GOLD, x, 4.42, z);
    for (const e of [-1, 1]) {
      k.prop(new THREE.TorusGeometry(0.4, 0.035, 5, 10, Math.PI), G, x + e * 0.42, 4.1, z, [Math.PI, 0, 0]);
      k.prop(cyl(0.05, 0.05, 0.2, 6), G, x + e * 0.8, 4.15, z); k.prop(cyl(0.2, 0.12, 0.42, 6), 0xf6e7c4, x + e * 0.8, 4.46, z).material = GLOBE; k.prop(cone(0.27, 0.22, 6), G, x + e * 0.8, 4.78, z); k.prop(new THREE.SphereGeometry(0.05, 6, 5), GOLD, x + e * 0.8, 4.92, z);
    }
  }
  const CUBE = new THREE.BoxGeometry(1, 1, 1);
  const WINDOW = new THREE.MeshStandardMaterial({ color: 0x3d4a52, roughness: 0.08, metalness: 0.75, envMap: FPS.masonry.mirror() });   // Scheiben der Kulisse
  const GLOBE = new THREE.MeshBasicMaterial({ color: 0xffe6b0 });

  function vienna(w) {
    const car = (x, z, along, color) => { hide(w.box(x, 0.35, z, along ? 1.8 : 4.2, 0.6, along ? 4.2 : 1.8, color)); hide(w.box(x, 0.95, z, along ? 1.6 : 2, 0.55, along ? 2 : 1.6, 0x2b2826)); auto(w, k, x, z, along, color, CAR); };
    const k = kit(w, 1147), { roll, prop } = k, glows = [], deco = (...a) => k.deco(...a);   // 1147: der erste Dom wird geweiht
    k.lantern = (x, y, z) => glows.push([x, y, z]);
    k.deco = (x, y, z, sx, sy, sz, color) => {   // ein Würfel für alle Kleinteile: Zehntausende eigene Geometrien wären zu langsam
      const mesh = new THREE.Mesh(CUBE, FPS.util.flat(color));
      mesh.position.set(x, y + sy / 2, z); mesh.scale.set(sx, sy, sz); mesh.userData.still = true; w.root.add(mesh);
      return mesh;
    };
    below(w, k);
    w.addFloor(0x8d8b88, 0x8d8b88, 0x6f7264);
    w.solids[w.solids.length - 1].geometry.attributes.color.array.fill(0.27);   // ohne Dreiecke: die Platten malt masonry.js
    cathedral(w, k);
    for (const h of HOUSES) {
      FPS.townhouse(w, k, { ...h, blind: h.glass ? [-1.5, 8] : null });
      if (h.glass) {   // Haas-Haus: verspiegelter Erker über der Ecke zum Platz
        const y = STOREY, high = h.floors * STOREY + 1.6 - y, x = h.x + 3.6, z = h.z - 8;
        prop(new THREE.CylinderGeometry(4.4, 4.4, high, 12, 1, false, Math.PI / 2, Math.PI), 0x86a4b2, x, y + high / 2, z, [0, 0, 0], true).material = new THREE.MeshStandardMaterial({ color: 0x9fc0cc, roughness: 0.05, metalness: 0.85, envMap: FPS.masonry.mirror(), flatShading: true });
        for (let q = 0; q <= 12; q++) { const a = Math.PI / 2 + q * Math.PI / 12; deco(x + Math.sin(a) * 4.42, y, z + Math.cos(a) * 4.42, 0.1, high, 0.1, 0x59656a); }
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
      van(w, k, -28, s * 41, s > 0 ? 0xe4e6e8 : 0xd8d2c2, s > 0 ? BLUE : RED); van(w, k, 33, s * 38, 0x4c5a5e, IRON);
      car(20, s * 41, false, 0x3f5560); car(-52, s * 42, true, 0x5a4a42); car(53, s * 31, true, 0x47525a); car(54, s * 9, true, 0x6a5b3f);
      for (const [x, z] of [[-62, 34], [-38, 36], [-12, 45], [16, 45], [40, 44], [55, 22], [-62, 12], [-39, 8]]) lamp(k, x, s * z);
      for (const [x, z] of [[24, 24], [31, 25], [38, 24.4], [52, 16], [57, 38]]) tree(k, x, s * z);
      for (const [x, z] of [[-18, 34], [10, 36], [28, 29], [-42, 40]]) { w.box(x, 0.35, s * z, 2.4, 0.12, 0.6, WOOD); deco(x, 0, s * z, 2, 0.35, 0.4, IRON); }
      // Stellungen: Sandsäcke an den Gassen und als kleine Inseln am Platz
      for (const [x, z, a, b] of [[-43, 48.6, 5, 0.7], [-15, 48.4, 4, 0.7], [11, 48.4, 4, 0.7], [38, 48.6, 5, 0.7], [-36, 28, 0.7, 4], [4, 39, 5, 0.7], [47, 27, 0.7, 4], [-55, 15, 4, 0.7], [54, 18.5, 4, 0.7], [-24, 47.5, 3, 0.7]]) bags(w, k, x, s * z, a, b, 1.12);
      for (const [x, z] of [[-41, 45], [15, 48], [35, 45], [-63, 44], [57, 45], [-50, 9]]) k.hedgehog(x, s * z);
      for (const [x, z, r] of [[-20, 47, 1.4], [30, 47.4, 1.5], [58, 33, 1.6], [-64, 27, 1.5], [18, 30.5, 1.7]]) k.rubble(x, s * z, r, STONE);
      // Gassen zum eigenen Hof: zwei versetzte Mauern, damit niemand hineinschießt
      for (const [a, b] of s > 0 ? [[-48, -38], [-18, -12], [8, 14], [34, 43]] : [[-46, -38], [-16, -10], [12, 18], [40, 44]]) { const long = (b - a) * 0.5; w.box(a + long / 2, 0, s * 68.5, long, 2.6, 0.5, STONE_DARK); w.box(b - long / 2, 0, s * 74, long + 1, 2.6, 0.5, STONE_DARK); }
      w.box(-66.5, 0, s * 55, 1, 5, 10, STONE_DARK);
      w.box(83, 0, s * 58, 10, 2.6, 0.5, STONE_DARK); w.box(-86.6, 0, s * 58, 3.2, 2.6, 0.5, STONE_DARK);   // Hintergassen: nur zu Fuß, der Konvoi muss über den Platz
      // Hof hinter den Häusern
      for (const [x, z] of [[-22, 70], [-4, 71], [20, 70.5], [31, 72], [-55, 72], [50, 74]]) w.crate(x, s * z, 1.1);
      van(w, k, -32, s * 86, 0x4c5a35, IRON); car(44, s * 84, false, 0x4c5a35); car(-60, s * 82, true, 0x59503f);
      for (const [x, z] of [[-50, 80], [-14, 74], [14, 80], [38, 76], [60, 74], [-75, 74], [74, 70]]) tree(k, x, s * z);
      w.mgs.push([4.5, 0, s * 40.2, yaw]);
      for (const [x, z, both] of [[-43, 49.9], [-15, 49.7], [11, 49.7], [38, 49.9], [2.8, 40.3], [-55, 16.3, 1], [54, 19.8, 1], [-24, 48.8], [-23, 19.8, 1], [38, 17.2, 1]]) w.posts.push([x, s * z, 0, yaw, both ? 2 : team]);
      k.smoke(-68 + (s > 0 ? 0 : 130), s * 68);
    }
    // Der Graben mit der Pestsäule, gegenüber die Domgasse
    w.box(-79, 0, 0, 4, 0.4, 4, CREAM); w.box(-79, 0.4, 0, 2.4, 1.6, 2.4, CREAM);
    for (let q = 0; q < 18; q++) prop(new THREE.IcosahedronGeometry(1.05 - q * 0.042, 0), q % 3 ? 0xd9d3c4 : STONE_LIGHT, -79 + Math.cos(q * 2.4) * (0.7 - q * 0.028), 2.3 + q * 0.44, Math.sin(q * 2.4) * (0.7 - q * 0.028), [q, q, 0], true);
    prop(new THREE.OctahedronGeometry(0.7, 0), GOLD, -79, 10.8, 0); for (const a of [0, 0.785, 1.571, 2.356]) prop(B1(2.2), GOLD, -79, 10.8, 0, [a, Math.PI / 2, 0]);
    k.wreck(56, 0, 1, 0x4c5a35); bus(w, k, -62.4, 0); bags(w, k, -70, 2.4, 0.7, 4, 1.12); bags(w, k, 65, -2, 0.7, 4, 1.12);
    car(80, 20, true, 0x5a4a42); car(82, -26, true, 0x3f5560); for (const z of [-64, 64]) tree(k, 84, z);
    w.posts.push([-71.2, 2.4, 0, -Math.PI / 2, 2], [66.2, -2, 0, Math.PI / 2, 2]);

    // Rand: die nächsten Häuserzeilen, nur Fassade mit Ziegeldach
    for (const s of [1, -1]) {
      for (const wall of [w.box(0, 0, s * (HALF + 1.5), HALF * 2 + 6, 9, 3, WALLS[5]), w.box(s * (HALF + 1.5), 0, 0, 3, 9, HALF * 2, WALLS[5])]) { wall.visible = false; wall.userData.still = false; }   // nur für Kugeln und Körper
      for (let i = 0; i < 12; i++) for (const along of [true, false]) {
        const p = -82.5 + i * 15, h = Math.round(roll(3, 5.4)) * 3.3 + 1, at = s * (HALF + 3), color = WALLS[(i * 3 + (along ? 0 : 2) + (s > 0 ? 0 : 1)) % 7];
        const put = (u, y, off, su, sy, so, c) => deco(along ? p + u : at - s * off, y, along ? at - s * off : p + u, along ? su : so, sy, along ? so : su, c);
        put(0, 0, 0, 15, h, 6, color); put(0, h, 0, 15.2, 0.35, 6.6, CREAM); put(0, 3.4, 3.05, 15, 0.22, 0.2, CREAM);
        put(0, 0, 3.04, 15, 3.4, 0.08, 0xa8a091); put(0, h - 0.5, 3.1, 15.1, 0.5, 0.3, CREAM); for (const u of [-7.2, 7.2]) put(u, 3.6, 3.03, 0.5, h - 4, 0.1, CREAM);
        for (let f = 0; f * 3.3 + 3 < h; f++) for (const u of [-5.6, -2.8, 0, 2.8, 5.6]) {
          const y = f * 3.3 + 1, high = f ? 1.8 : 2;
          put(u, y, 3.06, 1.2, high, 0.06, IRON).material = roll() < 0.12 ? GLOBE : WINDOW;
          for (const e of [-1, 1]) put(u + e * 0.7, y - 0.1, 3.1, 0.2, high + 0.2, 0.1, CREAM);
          put(u, y, 3.1, 0.07, high, 0.05, 0xf1ede2); put(u, y + high * 0.66, 3.1, 1.2, 0.07, 0.05, 0xf1ede2); put(u, y - 0.12, 3.12, 1.7, 0.14, 0.22, CREAM); put(u, y + high + 0.05, 3.12, 1.7, 0.16, 0.24, CREAM);
        }
        const tilt = 0.74, c = BRICK[(i + (along ? 1 : 0)) % 4], [x, z] = along ? [p, at] : [at, p];
        surfaceRoof(w, x, z, along ? 0 : 1, h + 0.3, c, tilt);
      }
    }
    drums(w, 6, 1148);
    const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), GLOBE, glows.length), spot = new THREE.Matrix4();
    glows.forEach((at, i) => bulbs.setMatrixAt(i, spot.makeTranslation(...at)));
    w.root.add(bulbs);
  }
  const B1 = (long) => new THREE.BoxGeometry(long, 0.07, 0.07);
  /** Ziegeldach der Randhäuser. */
  const surfaceRoof = (w, x, z, r, y, color, rise) => {
    const mesh = surface(w, [...slope(-7.6, 7.6, 0, 3.6, 1, 0, rise), ...slope(-7.6, 7.6, 0, 3.6, -1, 0, rise)], FPS.util.flat(color, { side: THREE.DoubleSide }), x, y + 3.6 * rise, z, -r * Math.PI / 2);
    w.solids.pop(); mesh.updateMatrixWorld(true); mesh.userData.still = true;   // reine Kulisse, wird zusammengefasst
  };

  /** Welche Farbe welche Oberfläche hat (masonry.js). */
  const SKINS = { floor: 'slabs' };
  for (const [name, colors] of Object.entries({
    ashlar: [STONE, STONE_DARK], trim: [STONE_LIGHT, CREAM, 0x9da3a5, 0xe4dccb, 0xded8cc, 0xa39c8e, COPPER, 0xd9d3c4, IRON, 0x6f7a78], stucco: WALLS, rustic: [0xa8a091, 0x7d8587], paper: PAPER, rug: CLOTH,
    parquet: [0x9a7750], planks: [WOOD, WOOD_DARK, 0x7a5636, 0x4a3524, 0x4f5f45, 0x62755a], tiles: [...BRICK, 0x5a2f24], brick: [0x8f5a44, 0xa86a4c], enamel: [TILE], cobble: [0x55575a], slabs: [0xb5b1a8, 0xa0503c, 0x7d8183, 0x5b5348],
    metal: [0x4a5058, 0x6a7074, 0x33363a, 0x7a4a2c, 0x6b4630, 0x5f6a68, 0x4c5a35, 0x35506b], leaves: [0x5c6f3a, 0x506534, 0x2f4a3a, 0x6f7264, 0x4f6a43], burlap: [0xb9a678, 0xc4b286, 0xa9966a]
  })) for (const color of colors) SKINS[color] = name;

  FPS.MAPS.vienna = {
    name: 'VIENNA', sim: true, step: 'stone',
    info: 'Stephansplatz, laid out after the aerial view, 180 × 180 m. The cathedral in the middle, open square around it, then rows of town houses you can fight through from the shop to the attic. Snipers rule from the towers and dormer windows, the subway passage and the catacombs lead below their eyes.',
    half: HALF, sky: 0xb4c8d6, ambient: 1.55, bounce: 0xb8b0a4, skins: SKINS, fog: [110, 330], sides: true,
    spawns: [[0, 80, 0], [0, -80, Math.PI], [-9, 84, 0], [-9, -84, Math.PI], [8, 85, 0], [8, -85, Math.PI], [-24, 78, 0], [-24, -78, Math.PI], [26, 80, 0], [26, -80, Math.PI], [-42, 82, 0], [-42, -82, Math.PI], [54, 80, 0], [54, -80, Math.PI]],
    zone: [-3, 0, 0, 7], stand: [-52, 0, 0],
    packs: [[2, 0, -DEEP], [-45, 0, -DEEP], [15.6, 21, SOUTH], [15.6, -21, NORTH], [-28, 61, STOREY], [-27, -61, STOREY], [-76, 23, STOREY], [70, -21, STOREY], [48, 38], [48, -38]],
    madVehicles: [['tank', -20, 86, 0, 0], ['tank', -20, -86, Math.PI, 1], ['jeep', 34, 86, 0, 0], ['jeep', 34, -86, Math.PI, 1]],
    build: vienna, targets: {}
  };
})();
