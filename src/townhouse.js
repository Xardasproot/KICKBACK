// Wiener Zinshaus zum Hineingehen: Geschäft im Erdgeschoß, Wohnungen darüber, Stiegenhaus über alle Etagen, Dachboden mit Gaupen
// unter einem Ziegeldach. Dazu drehbare Bauplätze und Dachflächen, die auch der Dom benutzt (vienna.js).
(() => {
  const { STOREY } = FPS.warkit;
  const T = 0.3, KNEE = 0.95, EAVE = 0.55;   // Wandstärke, Kniestock im Dachboden, Traufe über dem Dachboden
  const CREAM = 0xe4dccb, IRON = 0x33373c, WOOD = 0x7a5636, WOOD_DARK = 0x4a3524, PARQUET = 0x9a7750, PLASTER = 0xded8cc, STEP = 0xa39c8e, GLOBE = 0xf0e2c0;
  const PAPER = [0xd9d3c6, 0xb9c4b4, 0xd2b9a4, 0xb4bfca];   // Tapeten
  const CLOTH = [0x6f3a3a, 0x3f5a6e, 0x5d6b45, 0x8a7a55];

  /**
   * Bauplatz um (x, z), r Vierteldrehungen: u läuft nach rechts, v nach hinten, vorne ist -v.
   * r = 0 schaut nach Norden (-z), 1 nach Osten (+x), 2 nach Süden, 3 nach Westen.
   */
  function site(w, k, x, z, r) {
    const turn = [(u, v) => [u, v], (u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]][r], odd = r % 2 === 1;
    const at = (u, v) => { const [a, b] = turn(u, v); return [x + a, z + b]; };
    const P = (u, y, v, su, h, sv, color, opts) => { if (su < 0.02 || h < 0.02 || sv < 0.02) return null; const [a, b] = at(u, v); return w.box(a, y, b, odd ? sv : su, h, odd ? su : sv, color, opts); };
    const D = (u, y, v, su, h, sv, color) => { const [a, b] = at(u, v); return k.deco(a, y, b, odd ? sv : su, h, odd ? su : sv, color); };
    const C = (u, y, v, su, h, sv) => { const [a, b] = at(u, v); k.collider(a, y, b, odd ? sv : su, h, odd ? su : sv); };
    /** Freie Form, nur um die Hochachse gedreht. */
    const S = (geometry, color, u, y, v, solid = false) => { const [a, b] = at(u, v); return k.prop(geometry, color, a, y, b, [0, -r * Math.PI / 2, 0], solid); };
    /** Gelochte Mauer: along = läuft in u-Richtung. holes: [von, bis, unten, oben]. */
    const wall = (along, off, a, b, y0, y1, t, color, holes = [], put = P) => { for (const [p, q, lo, hi] of pierce(a, b, y0, y1, holes)) if (along) put((p + q) / 2, lo, off, q - p, hi - lo, t, color); else put(off, lo, (p + q) / 2, t, hi - lo, q - p, color); };
    return { at, P, D, C, S, wall, yaw: -r * Math.PI / 2, turn: -r * Math.PI / 2 };
  }

  /** Mauer mit Löchern in Bausteine zerlegen, auch mehrere Löcher übereinander. Ergebnis: [von, bis, unten, oben]. */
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
    console.assert(Math.abs(area - (60 - 5 - 2 - 1)) < 1e-9 && !parts.some(([a, b, c, d]) => a < 3 && b > 3 && c < 1 && d > 1), 'townhouse: pierce');
  }

  /** Flächen aus Dreiecken mit Textur in Metern. points: [x, y, z, s, t] je Ecke, immer drei zusammen. */
  function surface(w, points, material, x, y, z, turn = 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(0, 3)), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(3)), 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    w.root.add(mesh);
    w.solids.push(mesh);
    return mesh;
  }
  /** Stück Dachfläche: u von u0 bis u1, waagerechter Abstand vom First von a bis b. side = ±1 (hinten, vorne), rise Höhe je Meter. scale = Meter je Texturbild. */
  function slope(u0, u1, a, b, side, top, rise, scale = 2) {
    const long = Math.hypot(1, rise), c = (u, d) => [u, top - d * rise, side * d, u / scale, -d * long / scale];
    const quad = [c(u0, b), c(u1, b), c(u1, a), c(u0, b), c(u1, a), c(u0, a)];
    return side > 0 ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]];
  }

  let glass = null;
  /** Fensterglas: fast klar, spiegelt den Himmel. */
  const pane = () => (glass ||= new THREE.MeshStandardMaterial({ color: 0xa9c0c8, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0.6, envMap: FPS.masonry.mirror(), depthWrite: false }));

  /** Beschriftung auf einem Brett. */
  function sign(w, text, x, y, z, turn, wide, back = '#23282a', ink = '#e8d9a8') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const pen = canvas.getContext('2d');
    pen.fillStyle = back; pen.fillRect(0, 0, 512, 96);
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.font = 'bold 56px Georgia, serif';
    pen.fillText(text, 256, 51, 480);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.1875), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    w.root.add(mesh);
  }

  /** Einrichtung eines Zimmers: a = Außenecke (Vorzeichen in u), m = Mitte an der Fassade. kind wechselt zwischen Wohnen, Schlafen, Küche, Büro. */
  function furnish({ P, D }, k, kind, base, u0, u1, v, left) {
    const e = Math.sign(v), corner = left ? u0 + 1.1 : u1 - 1.0, inner = v - e * 5.6, mid = (u0 + u1) / 2, cloth = CLOTH[Math.floor(k.roll(0, 4))];
    D(mid, base, v - e * 3.2, 3, 0.02, 2.4, cloth);   // Teppich
    D(left ? u0 + 4.2 : u1 - 2.6, base + 1.45, e * 0.13, 1, 0.7, 0.05, 0x8a6a2e); D(left ? u0 + 4.2 : u1 - 2.6, base + 1.53, e * 0.16, 0.84, 0.54, 0.05, CLOTH[(kind + 1) % 4]);   // Gemälde
    if (kind === 0) {        // Schlafzimmer
      P(corner, base, v - e * 1.3, 1.6, 0.45, 2.1, WOOD); D(corner, base + 0.45, v - e * 1.5, 1.5, 0.16, 1.6, cloth); D(corner, base + 0.45, v - e * 0.5, 1.1, 0.2, 0.4, CREAM);
      P(corner, base, inner, 1.5, 2.1, 0.6, WOOD_DARK);
    } else if (kind === 1) { // Wohnzimmer
      P(corner, base, v - e * 1.3, 0.9, 0.42, 2.2, cloth); D(corner + (left ? -0.35 : 0.35), base + 0.42, v - e * 1.3, 0.22, 0.45, 2.2, cloth);
      P(mid, base, v - e * 3.2, 1.3, 0.45, 0.8, WOOD); P(corner, base, inner, 1.6, 1.9, 0.4, WOOD_DARK);
      for (let q = 0; q < 5; q++) D(corner - 0.6 + q * 0.3, base + 1.92, inner, 0.12, 0.28, 0.26, CLOTH[q % 4]);
    } else if (kind === 2) { // Küche
      P(corner, base, v - e * 1.6, 0.7, 0.9, 2.6, CREAM); D(corner, base + 0.9, v - e * 1.6, 0.74, 0.05, 2.64, 0x55585a); P(corner, base, inner, 0.8, 1.9, 0.8, 0xc9ced0);
      P(mid, base, v - e * 3.2, 1.6, 0.76, 0.9, WOOD); for (const q of [-0.5, 0.5]) D(mid + q, base, v - e * 2.4, 0.4, 0.45, 0.4, WOOD_DARK);
    } else {                 // Büro
      P(mid, base, v - e * 3, 1.8, 0.78, 0.9, WOOD); D(mid, base + 0.78, v - e * 3, 0.5, 0.34, 0.06, IRON); D(mid, base, v - e * 4, 0.5, 0.5, 0.5, IRON);
      P(corner, base, inner, 1.4, 2.1, 0.45, WOOD_DARK); P(corner, base, v - e * 0.8, 0.6, 1.2, 0.8, 0x6a7276);
    }
  }

  /**
   * Haus: W (Straßenfront) und D gerade, Mitte ganzzahlig, dann passen Türen und Treppen ins Bot-Wegenetz. floors = Etagen ohne Dachboden.
   * tile = Ziegelfarbe, null = Dachterrasse. shop: [Name, Brettfarbe, Schriftfarbe]. side = Team der Stände (2 = beide). mg = Etage eines MGs.
   */
  function townhouse(w, k, { x, z, r = 0, W = 20, D = 16, floors = 4, wall, base: plinth = 0xa8a091, tile = 0x9c5236, shop, side = 2, mg = 0, blind = null }) {
    const s = site(w, k, x, z, r), { P, D: deco, C, S, at, yaw } = s;
    const X = W / 2, Z = D / 2, stair = X - T - 2, hall = X - T - 4, mid = -2;
    const post = (u, y, v) => { const [a, b] = at(u, v); w.posts.push([a, b, y, yaw, side]); };
    const shopWood = shop ? parseInt(shop[1].slice(1), 16) : WOOD_DARK;
    const front = Math.round((W - 1) / 2.5), pane = (n, L) => (q) => -L / 2 + (q + 0.5) * L / n;

    for (let f = 0; f < floors; f++) {
      const y = f * STOREY, ground = f === 0;
      for (const [along, e] of [[true, -1], [true, 1], [false, -1], [false, 1]]) {
        const L = along ? W : D - 2 * T, off = e * ((along ? Z : X) - T / 2), n = Math.round((L - 1) / 2.5), center = pane(n, L);
        const face = along && e < 0, color = ground ? plinth : wall;
        const doors = !ground || !along ? [] : face ? [[X - 4, X - 2], [-5, -3]] : [[X - 4, X - 2]];
        const [lo, hi, half] = ground && face ? [0.5, 2.5, 0.85] : [0.95, 2.35, 0.62];
        const holes = [];
        for (let q = 0; q < n; q++) { const c = center(q); if (!doors.some(([a, b]) => c + half > a - 0.25 && c - half < b + 0.25) && !(face && !ground && blind && c > blind[0] && c < blind[1])) holes.push([c - half, c + half, lo, hi]); }
        const band = (y0, y1) => (along ? P(0, y + y0, off, L, y1 - y0, T, color) : P(off, y + y0, 0, T, y1 - y0, L, color));
        band(hi, STOREY);
        if (ground) s.wall(along, off, -L / 2, L / 2, 0, hi, T, color, [...holes, ...doors.map(([a, b]) => [a, b, 0, hi])]);
        else { band(0, lo); s.wall(along, off, -L / 2, L / 2, y + lo, y + hi, T, color, holes.map(([a, b]) => [a, b, y + lo, y + hi])); }
        // Innen Tapete (im Geschäft Putz), an der Fassade Fenster mit offenen Flügeln, Sohlbank und Verdachung
        const paper = ground ? PLASTER : PAPER[(f + Math.abs(x)) % 4], open = [...holes, ...doors.map(([a, b]) => [a, b, 0, hi])];
        s.wall(along, e * ((along ? Z : X) - T - 0.012), -L / 2 + (along ? T : 0), L / 2 - (along ? T : 0), y, y + STOREY - 0.25, 0.024, paper, open.map(([a, b, p, q]) => [a, b, y + p, y + q]), deco);
        const put = (c, y0, out, long, h, t, color) => { const at = e * ((along ? Z : X) + out); if (along) deco(c, y0, at, long, h, t, color); else deco(at, y0, c, t, h, long, color); };
        for (const [q, [a, b]] of holes.entries()) {
          const c = (a + b) / 2, wide = b - a, frame = ground && face && shop ? shopWood : ground ? WOOD_DARK : 0xf1ede2;
          for (const [u, w0, y0, h] of [[a + 0.035, 0.07, lo, hi - lo], [b - 0.035, 0.07, lo, hi - lo], [c, wide, hi - 0.07, 0.07], [c, wide, lo, 0.05]]) put(u, y + y0, -0.12, w0, h, 0.09, frame);
          if (ground) { if (face) { put(c, y + hi - 0.5, -0.12, wide, 0.05, 0.07, frame); put(c, y + hi - 0.25, -0.12, 0.05, 0.45, 0.07, frame); } continue; }
          put(c, y + lo - 0.1, 0.07, wide + 0.34, 0.1, 0.16, CREAM);
          for (const g of [-1, 1]) put(c + g * (half + 0.09), y + lo, 0.025, 0.18, hi - lo, 0.05, CREAM);
          put(c, y + hi, 0.03, wide + 0.36, 0.18, 0.06, CREAM);
          if (!face) continue;
          put(c, y + hi - 0.02, 0.06, 0.2, 0.24, 0.12, CREAM);   // Schlussstein
          if (f === 1 && q % 2) { const [w0, h0] = [wide + 0.6, 0.42]; S(new THREE.CylinderGeometry(1, 1, 0.2, 3).rotateX(-Math.PI / 2).translate(0, 0.5, 0).scale(w0 / 1.732, h0 / 1.5, 1), CREAM, c, y + hi + 0.22, -Z - 0.1); } else put(c, y + hi + 0.18, 0.1, wide + 0.5, 0.09, 0.2, CREAM);
          if (f > 1) put(c, y + 0.28, 0.02, wide * 0.8, 0.46, 0.04, CREAM);   // Feld unter dem Fenster
          for (const g of [-1, 1]) {   // Flügel stehen nach innen offen: dahinter bleibt freies Schussfeld
            const u = c + g * (half - 0.05), v = -Z + T + 0.27;
            deco(u, y + lo + 0.06, v - 0.25, 0.04, 1.26, 0.05, frame); deco(u, y + lo + 0.06, v + 0.25, 0.04, 1.26, 0.05, frame); for (const h of [0.06, 1.27]) deco(u, y + lo + h, v, 0.04, 0.05, 0.5, frame);
            const glass = deco(u, y + lo + 0.1, v, 0.012, 1.2, 0.48, CREAM); glass.material = FPS.townhouse.pane();
          }
          if ((q + f) % 3 === 0) for (const g of [-1, 1]) deco(c + g * (half + 0.1), y + 0.3, -Z + T + 0.06, 0.34, 2.3, 0.07, CLOTH[(f + q) % 4]);   // Vorhänge
        }
        // Gesims je Etage, das oberste breiter
        const last = f === floors - 1, deep = last ? 0.36 : 0.14, high = last ? 0.34 : 0.16, edge = (along ? Z : X) + deep / 2;
        if (along) deco(0, y + STOREY - high, e * edge, W + deep * 2, high, deep, CREAM); else deco(e * edge, y + STOREY - high, 0, deep, high, D, CREAM);
      }
      if (!ground) for (const a of [-1, 1]) for (let q = 0; q < 7; q++) deco(a * (X - (q % 2 ? 0.2 : 0.3)), y + q * 0.41, -Z - 0.03, q % 2 ? 0.44 : 0.64, 0.38, 0.12, CREAM);   // Eckquader
      if (f === floors - 1) for (const e of [-1, 1]) for (let u = -X + 0.3; u < X; u += 0.6) deco(u, y + STOREY - 0.56, e * (Z + 0.12), 0.2, 0.22, 0.26, CREAM);   // Konsolen unter dem Kranzgesims
      // Balkon über dem Haustor
      if (f === 1) { deco(X - 4, y - 0.1, -Z - 0.6, 4.4, 0.16, 1.2, CREAM); for (let q = 0; q <= 20; q++) deco(X - 6.1 + q * 0.21, y + 0.06, -Z - 1.12, 0.03, 0.85, 0.03, IRON); for (const h of [0.14, 0.72, 0.9]) deco(X - 4, y + h, -Z - 1.12, 4.3, 0.05, 0.07, IRON); for (const u of [-1.8, 0, 1.8]) deco(X - 4 + u, y - 0.6, -Z - 0.35, 0.28, 0.5, 0.7, CREAM); for (const u of [-2.12, 2.12]) for (let q = 0; q < 5; q++) deco(X - 4 + u, y + 0.06, -Z - 0.15 - q * 0.22, 0.03, 0.88, 0.03, IRON); }

      const paper = PAPER[(f + Math.abs(x)) % 4];
      for (const u of [(mid - X) / 2, (hall + mid) / 2]) for (const v of [-4, 4]) { deco(u, y + 2.45, v, 0.03, 0.5, 0.03, IRON); S(new THREE.ConeGeometry(0.34, 0.24, 9), GLOBE, u, y + 2.4, v); }   // Lampen
      // Innenwände: Stiegenhaus | Wohnung, vier Zimmer mit Durchgängen. Alle Türen liegen auf ganzen Metern
      s.wall(false, hall, -Z + T, Z - T, y, y + STOREY - 0.25, 0.2, paper, [[-6, -4, y, y + 2.3], [4, 6, y, y + 2.3]]);
      s.wall(true, 0, -X + T, hall - 0.1, y, y + STOREY - 0.25, 0.2, paper, [[-X + 2, -X + 4, y, y + 2.3], [0, 2, y, y + 2.3]]);
      s.wall(false, mid, -Z + T, -0.1, y, y + STOREY - 0.25, 0.2, paper, [[-5, -3, y, y + 2.3]]);
      s.wall(false, mid, 0.1, Z - T, y, y + STOREY - 0.25, 0.2, paper, [[3, 5, y, y + 2.3]]);
      for (const [q, [u0, u1, v, left]] of [[-X + T, mid, Z - T, true], [mid, hall, Z - T, false], ...(ground ? [] : [[-X + T, mid, -Z + T, true], [mid, hall, -Z + T, false]])].entries()) furnish(s, k, (f + q + (x & 3)) % 4, y, u0, u1, v, left);
      if (ground) {   // Geschäft: Budel, Regale
        P(-X + 2.2, 0, -3.4, 0.7, 1.05, 3, WOOD); P(mid + 3.4, 0, -4.6, 2.6, 1.05, 0.7, WOOD); deco(-X + 2.2, 1.05, -3.4, 0.8, 0.05, 3.1, CREAM); deco(mid + 3.4, 1.05, -4.6, 2.7, 0.05, 0.8, CREAM);
        for (const [u, long] of [[-X + 5.4, 1.6], [hall - 1.6, 1.8]]) { P(u, 0, -0.45, long, 2, 0.5, WOOD_DARK); for (let q = 0; q < 6; q++) deco(u - long / 2 + 0.2 + (q % 3) * long / 3.4, 0.55 + Math.floor(q / 3) * 0.65, -0.72, 0.34, 0.36, 0.06, CLOTH[(q + W) % 4]); }
      } else {        // zwei Fenster je Etage sind Stellungen
        const c = pane(front, W);
        for (const q of [1, front - 4]) if (!blind || c(q) < blind[0]) post(c(q), y, -Z + 1.1);
        if (mg === f) { const [a, b] = at(c(front - 4) + (front > 7 ? 2.5 : -2.5), -Z + 1.1); w.mgs.push([a, y, b, yaw]); }
      }
      if (f % 2 === 0) { const [a, b] = at(hall + 0.25, -7); k.lantern(a, y + 2.3, b); }

      // Decke und Treppe
      const top = y + STOREY - 0.25;
      P((stair - X) / 2, top, 0, stair + X, 0.25, D, PARQUET); deco((stair - X) / 2, top - 0.02, 0, stair + X - T * 2, 0.02, D - T * 2, PLASTER);
      for (const e of [-1, 1]) P(stair + (X - stair) / 2, top, e * (4 + (Z - 4) / 2), X - stair, 0.25, Z - 4, STEP);
      for (let q = 0; q < 8; q++) P(stair + 1, y + q * 0.4, -3.5 + q, 2, 0.4, 1, STEP);
      P(stair - 0.06, y + STOREY, -0.5, 0.1, 0.9, 7, IRON);
    }

    const E = floors * STOREY;
    if (tile === null) {   // Dachterrasse
      for (const e of [-1, 1]) { P(0, E, e * (Z - T / 2), W, KNEE, T, plinth); P(e * (X - T / 2), E, 0, T, KNEE, D - 2 * T, plinth); }
      for (const [u, v] of [[-X + 4, -3], [-X + 8, 2], [-X + 3.4, 4]]) { S(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 12), CREAM, u, E + 0.76, v); deco(u, E, v, 0.1, 0.74, 0.1, IRON); S(new THREE.ConeGeometry(1.7, 0.6, 8), CLOTH[0], u, E + 2.6, v); deco(u, E, v, 0.07, 2.5, 0.07, IRON); }
      P(-1, E, 5, 4, 2.4, 2.4, 0x8b9396); P(1, E, -4.4, 3, 0.8, 0.8, 0x4f6a43);
      post(-X + 3, E, -Z + 1.1); post(3, E, -Z + 1.1);
    } else roof(w, k, s, { X, Z, E, W, D, wall, tile, post, dormers: W > 18 ? [-X + 3.5, -0.5, X - 5.5] : [-X + 3, X - 5.5] });

    for (const a of [-1, 1]) { S(new THREE.CylinderGeometry(0.07, 0.07, E - 0.4, 7), 0x6f7a78, a * (X - 0.7), (E - 0.4) / 2, -Z - 0.2); for (let q = 1; q < floors; q++) deco(a * (X - 0.7), q * STOREY - 0.6, -Z - 0.17, 0.2, 0.06, 0.24, IRON); }   // Regenrohre
    // Haustor: Pilaster, Gebälk, offene Flügel mit Kassetten
    for (const [q, u, v] of [[-1, X - 4, -Z], [1, X - 2, -Z]]) {
      deco(u + q * 0.22, 0, v - 0.1, 0.36, 2.75, 0.24, CREAM); deco(u + q * 0.22, 2.55, v - 0.16, 0.48, 0.2, 0.34, CREAM); deco(u + q * 0.22, 0, v - 0.16, 0.48, 0.3, 0.34, CREAM);
      deco(u - q * 0.05, 0.03, v + T + 0.5, 0.07, 2.4, 0.95, 0x4f5f45); for (const h of [0.2, 1.05, 1.75]) deco(u - q * 0.1, h, v + T + 0.5, 0.04, h < 1 ? 0.7 : 0.55, 0.68, 0x62755a);
    }
    deco(X - 3, 2.72, -Z - 0.18, 2.9, 0.2, 0.36, CREAM); deco(X - 3, 2.5, -Z - 0.12, 0.3, 0.32, 0.3, CREAM);
    if (shop) {
      const [a, b] = at(-3.5, -Z - 0.16), long = W - 6.6, c = -X + 0.7 + long / 2;
      // Holzportal über die ganze Front, das Schild sitzt auf dem Gebälk
      deco(c, 2.52, -Z - 0.07, long, 0.6, 0.14, shopWood); deco(c, 3.1, -Z - 0.14, long + 0.1, 0.07, 0.28, shopWood); deco(c, 2.5, -Z - 0.1, long + 0.06, 0.06, 0.2, shopWood);
      for (let q = 0; q < front; q++) { const u = pane(front, W)(q) + W / front / 2; if (u < c + long / 2 && !(u > -5.4 && u < -2.6)) { deco(u, 0, -Z - 0.06, 0.34, 2.5, 0.12, shopWood); deco(u, 0, -Z - 0.1, 0.44, 0.3, 0.2, shopWood); deco(u, 0.5, -Z - 0.13, 0.16, 1.8, 0.03, shopWood); } }
      sign(w, shop[0], a, 2.82, b, s.turn + Math.PI, 3.5, shop[1], shop[2]);
      for (let q = 0; q < 9; q++) S(new THREE.BoxGeometry(0.4, 0.03, 1.6).rotateX(-0.36), q % 2 ? CREAM : shopWood, -X + 1 + q * 0.4, 2.42, -Z - 0.85);   // Markise, gestreift
      for (let q = 0; q < 9; q++) deco(-X + 1 + q * 0.4, 1.92, -Z - 1.6, 0.4, 0.22, 0.03, q % 2 ? CREAM : shopWood);
    }
  }

  /** Satteldach mit begehbarem Dachboden. Der First läuft in u-Richtung, die Gaupen schauen nach vorne und hinten. */
  function roof(w, k, { P, D: deco, C, S, at, turn }, { X, Z, E, W, D, wall, tile, post, dormers }) {
    const B = Z + 0.6, rise = 0.74, top = E + EAVE + B * rise, y = (d) => top - d * rise, end = 5.6;   // end: ab hier (vom First) ist das Dach bei den Gaupen offen
    const edges = [-X - 0.25, ...dormers.flatMap((u) => [u - 1, u + 1]), X + 0.25], points = [];
    for (const e of [-1, 1]) {
      points.push(...slope(edges[0], edges[edges.length - 1], 0, end, e, 0, rise));
      for (let q = 0; q < edges.length; q += 2) points.push(...slope(edges[q], edges[q + 1], end, B, e, 0, rise));
      P(0, E, e * (Z - T / 2), W, KNEE, T, wall);
      for (let d = 0; d < 5; d++) C(0, y(d + 1), e * (d + 0.5), W + 0.5, rise, 1);
      for (let d = 5; d < B; d++) for (let q = 0; q < edges.length; q += 2) { const far = Math.min(B, d + 1); C((edges[q] + edges[q + 1]) / 2, y(far), e * (d + far) / 2, edges[q + 1] - edges[q], (far - d) * rise, far - d); }
      for (const u of dormers) {
        P(u, E + 2.4, e * (Z + 0.25 + 4.9) / 2, 2.5, 0.2, Z + 0.25 - 4.9, 0x5f6a68);
        for (const a of [-1.05, 1.05]) P(u + a, E + KNEE, e * (Z + 5.3) / 2, 0.14, 2.4 - KNEE, Z - 5.3, CREAM);
        if (e < 0) post(u, E, -Z + 1.1);
      }
      // Giebel: Stufen für Kugeln und Körper, davor das glatte Dreieck
      P(e * (X - T / 2), E, 0, T, KNEE, D - 2 * T, wall);
      for (let d = 0; d < Z - 1; d++) for (const g of [-1, 1]) C(e * (X - T / 2), E + KNEE, g * (d + 0.5), T, y(d + 1) - E - KNEE, 1);
    }
    const [a, b] = at(0, 0);
    surface(w, points, FPS.util.flat(tile, { side: THREE.DoubleSide }), a, top, b, turn);
    const gable = [];
    for (const e of [-1, 1]) for (const u of [X, X - T]) gable.push([e * u, E + EAVE, -B + 0.1, 0, 0], [e * u, E + EAVE, B - 0.1, 0, 0], [e * u, top - 0.05, 0, 0, 0]);
    surface(w, gable, FPS.util.flat(wall, { side: THREE.DoubleSide }), a, 0, b, turn);
    deco(0, top - 0.06, 0, W + 0.5, 0.16, 0.3, 0x6b3a2a);
    for (const [u, v] of [[-X + 6, 1.8], [X - 3.4, -2.2]]) { P(u, E, v, 1.5, y(3.4) + 3.6 - E, 0.8, 0x8f5a44); for (const q of [-0.4, 0, 0.4]) S(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 7), 0xa86a4c, u + q, y(3.4) + 3.8, v); }
    // Sparren an der Unterseite der Ziegel, vor den Gaupen bleiben sie kurz
    for (const e of [-1, 1]) for (let u = -X + 0.6; u < X; u += 1.4) { const to = dormers.some((d) => Math.abs(d - u) < 1.1) ? end : Z - 0.2, long = Math.hypot(to, to * rise); S(new THREE.BoxGeometry(0.12, 0.16, long).rotateX(e * Math.atan(rise)), WOOD_DARK, u, y(to / 2) - 0.14, e * to / 2); }
    // Gerümpel, Wäsche
    P(-X + 1.4, E, 2.2, 1.2, 0.8, 0.8, WOOD); P(-X + 1.6, E, -1.4, 1.4, 1.2, 1, WOOD_DARK); P(1.8, E, 3.2, 1.6, 0.6, 1, WOOD);
    deco(-1, E + 2.3, 0, 7, 0.03, 0.03, IRON); for (let q = 0; q < 5; q++) deco(-3.8 + q * 1.4, E + 1.45, 0, 0.8, 0.85, 0.03, [CREAM, 0x8fa3b0, CREAM, 0xb0685c, CREAM][q]);
  }

  FPS.townhouse = Object.assign(townhouse, { site, surface, slope, sign, pane, PAPER, CLOTH });
})();
