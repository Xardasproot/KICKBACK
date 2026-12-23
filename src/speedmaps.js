// Große Tempo-Maps des Movement-Shooters: SKYLINE (Wolkenkratzer bei Nacht) und SLIPSTREAM (Canyon zum Rutschen).
// Beide sind vierfach gedreht: gebaut wird ein Viertel, turn() stellt es viermal auf.
(() => {
  const { flat, clamp, smooth, lerp } = FPS.util;
  const CYAN = 0x35e8ff, PINK = 0xff4fd8, GOLD = 0xffb52e;
  const DECO = { collide: false, solid: false };

  /** Punkt um k Vierteldrehungen um die Mitte gedreht. */
  const turn = (k, x, z) => [[x, z], [-z, x], [-x, -z], [z, -x]][k];
  /** [x, z, …Rest] viermal, je eine Vierteldrehung weiter. */
  const four = (x, z, ...rest) => [0, 1, 2, 3].map((k) => [...turn(k, x, z), ...rest]);
  console.assert(four(1, 2, 6).join('|') === '1,2,6|-2,1,6|-1,-2,6|2,-1,6', 'maps: four');
  /** Startpunkte viermal gedreht, die Blickrichtung dreht mit. */
  const spawns = (x, z, yaw) => four(x, z).map(([a, b], k) => [a, b, yaw - k * Math.PI / 2]);

  /** Bausteine für das k-te Viertel. */
  const quarter = (w, k) => {
    const size = (sx, sz) => (k % 2 ? [sz, sx] : [sx, sz]);
    return {
      put: (name, x, z, sx, sz, ...rest) => w[name](...turn(k, x, z), ...size(sx, sz), ...rest),
      box: (x, y, z, sx, h, sz, ...rest) => { const [a, b] = turn(k, x, z), [p, q] = size(sx, sz); return w.box(a, y, b, p, h, q, ...rest); },
      pad: (x, z, power, push, y) => w.pad(...turn(k, x, z), power, turn(k, ...push), y),
      gate: (x, y, z, axis) => { const [a, b] = turn(k, x, z); w.gate(a, y, b, k % 2 ? (axis === 'x' ? 'z' : 'x') : axis); },
      size
    };
  };

  // ---------- SKYLINE ----------

  /** Fensterraster einer Glasfassade: 8 × 8 Fenster, ein Teil davon beleuchtet. */
  let glass = null;
  function windows() {
    if (glass) return glass;
    const N = 512, C = N / 8, paint = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
    const [face, pen] = paint(), [glow, lamp] = paint();
    pen.fillStyle = '#1b2338';
    pen.fillRect(0, 0, N, N);
    lamp.fillStyle = '#000';
    lamp.fillRect(0, 0, N, N);
    const LIT = ['#ffd9a0', '#ffe9c4', '#9fdcff', '#ffc27a'];
    for (let j = 0; j < 8; j++) {
      for (let i = 0; i < 8; i++) {
        const roll = (i * 37 + j * 91 + i * j * 13) % 17, lit = roll < 6;
        const x = i * C + 4, y = j * C + 9, ww = C - 8, hh = C - 16;
        const sky = pen.createLinearGradient(x, y, x + ww, y + hh);
        sky.addColorStop(0, '#4c6596');
        sky.addColorStop(0.45, '#2c3c62');
        sky.addColorStop(1, '#1f2b49');
        pen.fillStyle = sky;
        pen.fillRect(x, y, ww, hh);
        pen.fillStyle = 'rgba(255,255,255,.09)';   // Spiegelung quer über die Scheibe
        pen.beginPath(); pen.moveTo(x + 8, y + hh); pen.lineTo(x + 26, y); pen.lineTo(x + 36, y); pen.lineTo(x + 18, y + hh); pen.fill();
        if (!lit) continue;
        lamp.fillStyle = LIT[roll % 4];
        lamp.globalAlpha = 0.35 + (roll % 3) * 0.22;
        lamp.fillRect(x, y, ww, hh);
        lamp.globalAlpha = 1;
        lamp.fillStyle = 'rgba(0,0,0,.55)';   // Möbel und Vorhänge
        lamp.fillRect(x + (roll * 7) % 30, y + hh * 0.62, 16, hh * 0.38);
        if (roll % 2) lamp.fillRect(x, y, 7, hh);
      }
      pen.fillStyle = '#10172a';
      pen.fillRect(0, j * C, N, 5);
    }
    const texture = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    glass = new THREE.MeshStandardMaterial({ map: texture(face), emissiveMap: texture(glow), emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.25 });
    return glass;
  }

  /** Sammelt Fassadenflächen und macht am Ende ein einziges Mesh daraus. */
  class Facades {
    constructor() { Object.assign(this, { p: [], n: [], uv: [], index: [], roll: 0 }); }

    /** Vier Seiten eines Quaders verglasen, knapp vor der Wand. */
    wrap(x, z, sx, sz, y0, y1) {
      const X = sx / 2 + 0.03, Z = sz / 2 + 0.03;
      this.side(x - X, z + Z, x + X, z + Z, y0, y1, 0, 1);
      this.side(x + X, z - Z, x - X, z - Z, y0, y1, 0, -1);
      this.side(x + X, z + Z, x + X, z - Z, y0, y1, 1, 0);
      this.side(x - X, z - Z, x - X, z + Z, y0, y1, -1, 0);
    }

    side(ax, az, bx, bz, y0, y1, nx, nz) {
      if ((az - bz) * nx + (bx - ax) * nz < 0) [ax, az, bx, bz] = [bx, bz, ax, az];   // Vorderseite nach außen
      const base = this.p.length / 3, cols = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.6)) / 8, rows = Math.max(1, Math.round((y1 - y0) / 3.2)) / 8;
      this.roll = (this.roll + 5) % 64;
      const u = (this.roll % 8) / 8, v = Math.floor(this.roll / 8) / 8;
      this.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
      for (let i = 0; i < 4; i++) this.n.push(nx, 0, nz);
      this.uv.push(u, v, u + cols, v, u + cols, v + rows, u, v + rows);
      this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    mesh() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.setIndex(this.index);
      const mesh = new THREE.Mesh(g, windows());
      mesh.receiveShadow = true;
      return mesh;
    }
  }

  /** Leuchtreklame: Text auf dunkler Tafel mit Neonrahmen. */
  const signs = new Map();
  function neon(text, color, tall) {
    const key = text + color + tall;
    if (signs.has(key)) return signs.get(key);
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = tall ? [128, 512] : [512, 128];
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#0b0f1c';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.strokeStyle = pen.fillStyle = pen.shadowColor = color;
    pen.shadowBlur = 18;
    pen.lineWidth = 7;
    pen.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    if (tall) {
      const step = 440 / text.length;
      pen.font = `bold ${Math.min(84, step * 0.95)}px Bahnschrift, Segoe UI, sans-serif`;
      [...text].forEach((ch, i) => pen.fillText(ch, 64, 36 + step * (i + 0.5)));
    } else {
      pen.font = 'bold 78px Bahnschrift, Segoe UI, sans-serif';
      pen.fillText(text, 256, 68, 460);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map });
    signs.set(key, material);
    return material;
  }

  /**
   * SKYLINE (220 × 220 m): Hochstraßen auf 8 m führen von vier Seiten ins Zentrum, einen Rohbau mit offenen Decken und Kran.
   * Daneben Türme mit Dächern auf 12 und 20 m, vier hohle Türme mit Aufwind im Schacht und Brücken auf 20 m.
   * Es gibt keinen Abgrund: Wer auf die Straße fällt, ist über Aufwinde und Pads in Sekunden wieder oben.
   */
  function buildSkyline(w) {
    const STONE = 0x2a3450, SLAB = 0x3b4766, STEEL = 0x4a5878;
    const F = new Facades();
    w.trimDrop = 0.16;
    w.addWalls(0x18203a, CYAN, 0x222d4c, 14);
    /** Haus mit Glasfassade. */
    const tower = (q, x, z, sx, sz, h, trim) => { q.put('block', x, z, sx, sz, h, STONE, trim); };
    const glaze = (k, x, z, sx, sz, y0, y1) => F.wrap(...turn(k, x, z), ...(k % 2 ? [sz, sx] : [sx, sz]), y0, y1);
    const sign = (k, x, y, z, nx, nz, text, color, tall) => {
      const [a, b] = turn(k, x, z), [m, n] = turn(k, nx, nz);
      const mesh = new THREE.Mesh(tall ? new THREE.PlaneGeometry(2.4, 9.6) : new THREE.PlaneGeometry(10, 2.5), neon(text, color, tall));
      mesh.position.set(a + m * 0.14, y, b + n * 0.14);
      mesh.rotation.y = Math.atan2(m, n);
      w.root.add(mesh);
    };

    for (let k = 0; k < 4; k++) {
      const q = quarter(w, k);
      const { put, box, pad, gate } = q;
      const trim = k % 2 ? PINK : CYAN;

      // ---- Hochstraße auf 8 m mit Auffahrt ----
      for (const z of [24, 44, 64]) put('deck', 0, z, 8, 20, 8, SLAB, trim);
      for (let i = 0; i < 20; i++) box(0, 0, 91.55 - i * 0.9, 8, 0.4 * (i + 1), 0.9, i % 4 ? SLAB : STEEL);
      for (const e of [-1, 1]) for (let z = 19; z < 74; z += 6) box(e * 1.3, 8, z, 0.16, 0.02, 3, 0x8fa3cc, DECO);
      gate(0, 10.4, 40, 'z');
      gate(0, 10.4, 62, 'z');
      gate(0, 3, 50, 'z');   // darunter die schnelle Spur am Boden

      // ---- Türme an der Allee ----
      for (const e of [-1, 1]) {
        tower(q, e * 19, 45, 20, 24, 20, trim);
        glaze(k, e * 19, 45, 20, 24, 1, 19.4);
        tower(q, e * 19, 78, 20, 20, 12, GOLD);
        glaze(k, e * 19, 78, 20, 20, 1, 11.5);
        pad(e * 2.5, e > 0 ? 34 : 52, 24, [e * 8, 0], 8);    // Hochstraße → Dach auf 20 m
        pad(e * 2.5, 71, 17, [e * 8, 0], 8);                 // Hochstraße → Dach auf 12 m
        pad(e * 19, 71, 20, [0, -14], 12);                     // Dach auf 12 m → Dach auf 20 m
        // Dachaufbauten
        box(e * 24, 20, 41, 4, 2.2, 5, STEEL);
        box(e * 24, 22.2, 41, 4.1, 0.12, 5.1, trim, DECO);
        box(e * 13, 20, 52, 3, 1.2, 3, STEEL);
        box(e * 25, 12, 84, 4, 1.6, 4, STEEL);
        box(e * 12.5, 12, 80, 1, 1.2, 6, STEEL);
      }
      sign(k, 9, 15, 45, -1, 0, 'KICKBACK', '#ff4fd8', false);
      sign(k, -9, 13.5, 38, 1, 0, 'NOODLES', '#ffb52e', true);
      sign(k, 9, 6, 82, -1, 0, 'HOTEL', '#35e8ff', true);
      sign(k, -9, 10, 74, 1, 0, 'BOOST BAR', '#7dff6a', false);

      // ---- Platz um das Zentrum ----
      put('runWall', 23, 12, 0.8, 14, 12);
      put('runWall', 23, -12, 0.8, 14, 12);
      pad(10, 18.5, 21, [0, -8]);
      w.vent(...turn(k, 31, 31), 1.9, 24);                      // zwischen den Hausecken hinauf aufs Dach

      // ---- Hinterhof mit zwei hohen Wänden ----
      put('runWall', 37, 43, 0.8, 16, 14);
      put('runWall', 45, 43, 0.8, 16, 14);
      gate(41, 3, 43, 'z');
      box(33, 19.6, 54.5, 38, 0.4, 3, STEEL);    // Brücke auf 20 m: Dach → Hohlturm
      box(54.5, 19.6, 33, 3, 0.4, 38, STEEL);
      for (const e of [-1, 1]) {
        box(40.5, 19.84, 54.5 + e * 1.45, 23, 0.05, 0.12, GOLD, DECO);
        box(54.5 + e * 1.45, 19.84, 40.5, 0.12, 0.05, 23, GOLD, DECO);
      }

      // ---- Hohlturm (28 × 28 m, 30 m hoch): Aufwind im Schacht, offene Etage auf 20 m ----
      const C = 66;
      for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const wall = (off, y, wide, h, color = STONE) => box(C + a * 13.5 + b * off, y, C + b * 13.5 + a * off, a ? 1 : wide, h, a ? wide : 1, color);
        wall(9, 0, 10, 20);
        wall(-9, 0, 10, 20);
        wall(0, 7, 8, 13);
        wall(0, 26, 28, 4);
        wall(0, 6.7, 8.4, 0.3, trim);
        for (const off of [-13, -4.5, 4.5, 13]) wall(off, 20, off * off > 100 ? 2 : 0.8, 6, STEEL);
        box(C + a * 9.75, 19.6, C + b * 9.75, a ? 6.5 : 26, 0.4, a ? 26 : 6.5, SLAB);        // Ring der offenen Etage
        box(C + a * 9.75, 29.6, C + b * 9.75, a ? 6.5 : 26, 0.4, a ? 26 : 6.5, SLAB);        // Dach mit Loch
        box(C + a * 6.5, 19.86, C + b * 6.5, a ? 0.14 : 13, 0.05, a ? 13 : 0.14, trim, DECO);
        box(C + a * 6.5, 29.86, C + b * 6.5, a ? 0.14 : 13, 0.05, a ? 13 : 0.14, trim, DECO);
        // Fassade links und rechts vom Tor und darüber
        const pane = (o0, o1, y0, y1) => {
          const end = (o) => turn(k, C + a * 14.03 + b * o, C + b * 14.03 + a * o);
          F.side(...end(o0), ...end(o1), y0, y1, ...turn(k, a, b));
        };
        pane(4, 14, 1, 19.6);
        pane(-14, -4, 1, 19.6);
        pane(-4, 4, 7.4, 19.6);
        pane(-14, 14, 26.2, 29.8);
      }
      w.vent(...turn(k, C, C), 3, 33);
      sign(k, 52, 23, 66, -1, 0, 'SKYLINE', '#ffb52e', false);
      sign(k, 66, 13, 52, 0, -1, 'JUMP', '#ff4fd8', true);

      // ---- Parkdecks auf 5 m ----
      put('block', 40.5, 74, 10, 14, 5, SLAB, GOLD);
      put('block', 74, 40.5, 14, 10, 5, SLAB, GOLD);
      pad(40.5, 90, 17, [0, -9]);
      pad(90, 40.5, 17, [-9, 0]);
      box(40.5, 5, 71, 5, 1.2, 0.8, STEEL);
      box(71, 5, 40.5, 0.8, 1.2, 5, STEEL);

      // ---- Ringstraße außen: Katapulte, Boost-Ringe und Wände zum Entlanglaufen ----
      put('runWall', 60, 96, 24, 0.8, 16);
      put('runWall', 96, 60, 0.8, 24, 16);
      gate(38, 3, 99, 'x');
      gate(99, 3, 38, 'z');
      pad(14, 105, 12, [30, 0]);
      pad(105, 14, 12, [0, 30]);
      w.vent(...turn(k, 101, 101), 2.4, 32);

      // ---- Autos als Deckung ----
      for (const [x, z, along, color] of [[6.6, 28, 1, 0xe8b030], [-6.6, 60, 1, 0xd94a5a], [33, 63, 1, 0x3fa7d6], [48, 84, 1, 0xe8e8f0], [62, 33, 0, 0x7a5cff], [84, 49, 0, 0xe8b030], [24, 95, 0, 0x4fd08a], [95, 26, 1, 0xd94a5a], [82, 92, 0, 0x3fa7d6]]) {
        const s = along ? [1.9, 4.4] : [4.4, 1.9], c = along ? [1.6, 2.2] : [2.2, 1.6];
        box(x, 0.25, z, s[0], 0.7, s[1], color);
        box(x, 0.95, z, c[0], 0.6, c[1], 0x18223a);
        for (const e of [-1, 1]) {
          box(x + (along ? 0 : e * 2.21), 0.5, z + (along ? e * 2.21 : 0), along ? 1.5 : 0.04, 0.16, along ? 0.04 : 1.5, e > 0 ? 0xfff2c0 : 0xff3b4a, DECO);
          for (const f of [-1, 1]) box(x + (along ? e * 0.85 : f * 1.35), 0, z + (along ? f * 1.35 : e * 0.85), along ? 0.3 : 0.7, 0.6, along ? 0.7 : 0.3, 0x0d111c, DECO);
        }
      }
      // Fahrbahn: Mittelstreifen, Zebrastreifen, Laternen
      for (let x = 34; x < 92; x += 7) box(x, 0, 104, 3, 0.02, 0.2, 0xaab8dc, DECO);
      for (let i = -3; i <= 3; i++) box(i * 2.3, 0, 30.5, 1.1, 0.02, 3, 0xaab8dc, DECO);
      for (const [x, z] of [[31, 66], [31, 90], [50, 97], [82, 82]]) {
        box(x, 0, z, 0.22, 6, 0.22, STEEL);
        const lamp = box(x, 6, z, 1.4, 0.2, 0.5, 0xffe2a8, DECO);
        lamp.material = flat(0xffe2a8, { emissive: 0xffc060, emissiveIntensity: 1.4 });
      }
      // Stützen des Rohbaus
      box(12.4, 0, 12.4, 1.6, 7.6, 1.6, STEEL);
      box(7, 0, 7, 1.2, 23.6, 1.2, STEEL);
      pad(12.6, 4, 22, [-8, 0], 8);                             // Etage 8 → 16 m
      pad(12, 35, 20, [-5, -18], 20);                           // Dach auf 20 m → Etage auf 24 m unter dem Kran
      box(9.5, 8, -9.5, 3, 1.2, 0.8, 0xb5713a);                 // Bretterstapel als Deckung
      box(-3.6, 16, 6.4, 2.4, 1.2, 0.8, 0xb5713a);
    }

    // Rohbau in der Mitte: Decken auf 8 (King of the Hill), 16 und 24 m, darauf der Kran
    for (const [half, y] of [[14, 8], [8, 16], [8, 24]]) {
      w.box(0, y - 0.4, 0, half * 2, 0.4, half * 2, SLAB);
      w.box(0, y - w.trimDrop, 0, half * 2 + 0.06, 0.05, half * 2 + 0.06, GOLD, { collide: false });
    }
    w.box(-5, 24, -5, 1.8, 20, 1.8, GOLD);
    for (let y = 25.5; y < 43; y += 3) w.box(-5, y, -5, 1.9, 0.5, 1.9, 0x2a3450, DECO);
    w.box(5, 42, -5, 46, 1.2, 1.2, GOLD);
    w.box(-15, 39.6, -5, 4, 2.6, 2.6, STEEL);
    w.box(24, 33, -5, 0.12, 9, 0.12, 0x10141f, DECO);
    w.box(24, 31, -5, 3, 2, 3, 0xb5713a);
    w.box(-5, 44, -5, 0.6, 1, 0.6, 0xff3b4a, DECO).material = flat(0xff3b4a, { emissive: 0xff2030, emissiveIntensity: 1.6 });

    w.addFloor(0x2b3247, 0x30384f, 0x10131f);

    // Stadt rundherum (nur Kulisse)
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2, r = 158 + (i * 37 % 70), h = 30 + (i * 53 % 80), s = 14 + (i * 29 % 12);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      w.box(x, 0, z, s, h, s, STONE, DECO);
      w.box(x, h, z, s + 0.4, 0.6, s + 0.4, [CYAN, PINK, GOLD][i % 3], DECO);
      F.wrap(x, z, s, s, 0, h - 0.5);
    }
    w.root.add(F.mesh());
  }

  // ---------- SLIPSTREAM ----------

  const step = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));

  /**
   * Höhe des Canyons: Tafelberg in der Mitte (10 m), Rutschtal rundherum, dann ein Bergring (13 m), der an den Achsen
   * von Pässen durchbrochen ist, ein äußeres Tal und der Rand.
   */
  function canyon(x, z) {
    const r = Math.hypot(x, z) || 1e-6;
    const axis = step(0.5, 0.9, Math.abs(x * x - z * z) / (r * r));   // 1 auf den Achsen, 0 auf den Diagonalen
    let h = 10 * (1 - step(15, 36, r));
    h += lerp(13, 2.5, axis) * step(38, 60, r) * (1 - step(66, 88, r));
    h += 17 * step(100, 130, r);
    if (r > 126) h += Math.min(46, (r - 126) * 0.7) * (0.75 + 0.45 * FPS.terrainNoise(x, z, 26, 11));
    return h;
  }
  console.assert(canyon(0, 0) === 10 && canyon(0, 37) < 0.3 && canyon(44, 44) > 12 && canyon(0, 63) < 3 && canyon(0, 94) < 0.1, 'maps: canyon');

  const EDGE = 190;

  /** SLIPSTREAM (240 × 240 m): Hänge zum Rutschen, Kuppen als Schanzen, Pässe zum Wallrunnen, Geysire und Heißluftballons. */
  function buildSlipstream(w) {
    const RED = 0xb5552f, CREAM = 0xe6b98a, DARK = 0x7e3a26, WOOD = 0x9a6a3c, TEAL = 0x2fc4b2;
    const T = w.terrain = new FPS.Terrain(EDGE, 2, canyon);
    const y = (x, z) => T.height(x, z);
    const noise = FPS.terrainNoise;
    w.trimDrop = 0.1;
    // Gesteinsschichten nach Höhe, helle glatte Rinnen in den Tälern
    const STRATA = [0xf0c795, 0xe09a5f, 0xcf7440, 0xe8ab72, 0xb9562f, 0xd98450, 0x9c4529, 0xc96a3a];
    for (const mesh of T.meshes((x, z, h, slope, color) => {
      const r = Math.hypot(x, z), lane = Math.min(Math.abs(r - 37), Math.abs(r - 94));
      const band = h + noise(x, z, 18, 3) * 1.1;
      if (lane < 5.5 + noise(x, z, 9, 5) * 1.2) color.set(0xf6dcb0);
      else if (slope < 0.12 && h > 9 && r < 20) color.set(0xe9b57c);
      else color.set(STRATA[Math.floor(Math.max(0, band) / 1.7) % STRATA.length]);
      color.multiplyScalar(1 + noise(x, z, 2.4, 9) * 0.06);
    })) {
      w.root.add(mesh);
      w.solids.push(mesh);
    }

    const prop = (geometry, color, x, py, z, ry = 0, solid = true) => {
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.set(x, py, z);
      mesh.rotation.y = ry;
      mesh.castShadow = mesh.receiveShadow = mesh.userData.still = true;
      w.root.add(mesh);
      if (solid) w.solids.push(mesh);
      return mesh;
    };
    const collider = (x, y0, z, s, h) => w.colliders.push(new THREE.Box3(new THREE.Vector3(x - s, y0, z - s), new THREE.Vector3(x + s, y0 + h, z + s)));

    /** Felsnadel: Deckung und Punkt für den Greifhaken. */
    const spire = (x, z, r, h, seed) => {
      const y0 = y(x, z) - 1.5;
      let at = y0;
      for (let i = 0; i < 4; i++) {
        const part = (h + 1.5) * [0.34, 0.26, 0.22, 0.18][i], wide = r * [1.12, 0.92, 1.02, 1.2][i];
        prop(new THREE.CylinderGeometry(wide * 0.94, wide, part, 8), i % 2 ? CREAM : RED, x, at + part / 2, z, seed + i * 0.4);
        at += part;
      }
      collider(x, y0, z, r * 0.86, h + 1.5);
    };

    /** Heißluftballon: Korb zum Draufstehen, Hülle zum Festhaken. */
    const balloon = (x, z, base, a, b) => {
      w.box(x, base - 0.3, z, 4.2, 0.3, 4.2, WOOD);
      for (const e of [-1, 1]) {
        w.box(x + e * 2, base, z, 0.2, 0.42, 4.2, DARK);
        w.box(x, base, z + e * 2, 4.2, 0.42, 0.2, DARK);
        for (const f of [-1, 1]) w.box(x + e * 1.95, base, z + f * 1.95, 0.1, 5.4, 0.1, 0x4a3524, DECO);
      }
      const skin = [flat(a, { side: THREE.DoubleSide }), flat(b, { side: THREE.DoubleSide })];
      const pear = [[1.6, -6.2], [3.6, -4.2], [5.2, -1.4], [5.6, 1], [4.9, 3.4], [2.9, 5.2], [0.01, 5.9]].map(([r, h]) => new THREE.Vector2(r, h));
      for (let i = 0; i < 10; i++) prop(new THREE.LatheGeometry(pear, 2, i * Math.PI / 5, Math.PI / 5), 0xffffff, x, base + 11.6, z).material = skin[i % 2];
      w.box(x, base + 5.2, z, 2.6, 0.5, 2.6, DARK, DECO);
      collider(x, base + 8, z, 4, 9);
    };

    for (let k = 0; k < 4; k++) {
      const { put, box, pad, gate } = quarter(w, k);
      const ground = (x, z) => y(...turn(k, x, z));
      /** Ruinenmauer zum Wallrunnen: steht auf dem Hang, helle Bänder im Stein. */
      const ruin = (x, z, sx, sz, top) => {
        const low = Math.min(...[-1, 1].flatMap((a) => [-1, 0, 1].map((b) => ground(x + a * sx / 2, z + b * sz / 2)))) - 0.8;
        box(x, low, z, sx, top - low, sz, RED);
        for (let h = Math.ceil(low) + 1.6; h < top - 0.6; h += 2.1) box(x, h, z, sx + (sx < sz ? 0.08 : 0.02), 0.22, sz + (sx < sz ? 0.02 : 0.08), CREAM, DECO);
        box(x, top, z, sx + 0.3, 0.25, sz + 0.3, TEAL, { collide: false });
      };

      // ---- Pass durch den Bergring: unten Boost-Ring, oben Brücke bis zum Tafelberg ----
      ruin(7, 62, 0.9, 26, 15);
      ruin(-7, 62, 0.9, 26, 15);
      box(0, 9.6, 62, 13.1, 0.4, 26, WOOD);
      box(0, 9.6, 31.5, 3.4, 0.4, 35, WOOD);
      for (const e of [-1, 1]) {
        for (let z = 17; z < 49; z += 4) box(e * 1.6, 10, z, 0.14, 0.9, 0.14, DARK, DECO);
        box(e * 1.6, 10.8, 31.5, 0.08, 0.08, 35, CREAM, DECO);
      }
      for (const z of [26, 40]) for (const e of [-1, 1]) box(e * 1.5, ground(0, z) - 1, z, 0.35, 10.6 - ground(0, z), 0.35, DARK);
      gate(0, ground(0, 62) + 2.9, 62, 'z');
      gate(0, 12.7, 60, 'z');
      pad(0, 93, 12, [0, -30], ground(0, 93));                    // Katapult durch den Pass
      pad(-4, 80, 23, [0, -8], ground(-4, 80));                   // hinauf auf die Brücke

      // ---- Steintor auf dem Tafelberg: Dach über dem King-of-the-Hill-Ring ----
      box(6.8, 9, 6.8, 1.5, 7.4, 1.5, RED);
      for (const h of [11, 13.1, 15.2]) box(6.8, h, 6.8, 1.58, 0.22, 1.58, CREAM, DECO);

      // ---- Rutschtal ----
      ruin(20, 36, 10, 0.9, 9);
      ruin(-20, 36, 10, 0.9, 9);
      const [vx, vz] = turn(k, 27, 27);
      w.vent(vx, vz, 2.2, 27, y(vx, vz));                         // Geysir bis zum Ballon
      balloon(...turn(k, 34, 34), 24, [0xff5a4d, 0x2fc4b2, 0xffc23d, 0x7a5cff][k], 0xfff3df);

      // ---- Bergring: Aussichtspunkt mit Kanone in die Mitte ----
      const top = ground(45, 45);
      box(45, top - 1.5, 45, 8, 1.7, 8, CREAM);
      box(45, top + 0.12, 45, 8.06, 0.1, 8.06, TEAL, { collide: false });
      pad(43.4, 43.4, 13, [-22, -22], top + 0.2);
      box(48, top + 0.2, 48, 1.2, 4.4, 1.2, RED);
      box(42, top + 0.2, 48.4, 1.2, 3, 1.2, RED);
      box(48.4, top + 0.2, 42, 1.2, 2, 1.2, RED);
      spire(...turn(k, 27, 55), 2.4, 15, k);
      spire(...turn(k, 55, 27), 2.4, 17, k + 2);
      spire(...turn(k, 72, 40), 2, 12, k + 4);

      // ---- Äußeres Tal ----
      ruin(33, 90, 16, 0.9, 10);
      ruin(-33, 90, 16, 0.9, 10);
      gate(33, 2.9, 96, 'x');
      gate(-33, 2.9, 84.5, 'x');
      pad(56, 78, 12, [-30, 0], ground(56, 78));
      spire(...turn(k, 62, 72), 2.6, 13, k + 1);
    }
    w.box(0, 16.4, 0, 16, 1, 16, CREAM);
    w.box(0, 17.3, 0, 16.1, 0.1, 16.1, TEAL, { collide: false });
    w.box(0, 17.36, 0, 14, 0.08, 14, RED);
  }

  Object.assign(FPS.MAPS, {
    skyline: {
      name: 'SKYLINE',
      info: 'Night city, 220 × 220 m: high roads at 8 m, rooftops at 12 and 20 m, hollow towers with an updraft inside, glass walls to run along and a crane to swing from. Falling never kills, the street throws you back up.',
      half: 110,
      sky: 0x241c4d,
      fog: [110, 460],
      ambient: 1.7,
      bounce: 0x5a4a86,
      spawns: [...spawns(0, 102, 0), ...spawns(88, 88, Math.PI / 4), ...spawns(42, 104, 0)],
      zone: [0, 0, 8, 4.8],
      packs: [...four(0, 30, 8), ...four(66, 57, 20), ...four(40.5, 76, 5)],
      powers: [[0, 0, 24], ...four(56, 56, 30)],
      build: buildSkyline,
      targets: {}
    },
    slipstream: {
      name: 'SLIPSTREAM',
      info: 'Canyon, 240 × 240 m, made for sliding: hold C downhill to pick up speed and fly off the crests. Wallrun passes, bridges, geysers and hot-air balloons to hook onto.',
      half: 120,
      sky: 0x86d3f2,
      fog: [140, 520],
      bounce: 0x9a6a4a,
      spawns: [...spawns(0, 100, 0), ...spawns(70, 70, Math.PI / 4)],
      zone: [0, 0, 10, 4.8],
      packs: [...four(0, 62, 10), ...four(45, 47, canyon(45, 45) + 0.2), ...four(24, 94, canyon(24, 94))],
      powers: [[0, 0, 17.4], ...four(34, 34, 24)],
      build: buildSlipstream,
      targets: {}
    }
  });
})();
