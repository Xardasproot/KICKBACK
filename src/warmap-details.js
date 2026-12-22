// Kulisse für DEAD CITY, BLACK BEACH und WHITEOUT: Hubschrauberwrack, Plakatwände, Kräne; Kriegsschiffe, Sperrballons, Leuchtturm; Radar, Lift, Feuerstellen.
// Alles sucht sich freie, ebene Plätze, damit Wege, Stände und Einstiege frei bleiben. Läuft als MAPS[..].extra nach dem Bau der Map.
(() => {
  const { kit } = FPS.warkit;
  const STEEL = 0x4a5058, DARK = 0x262a2e, WOOD = 0x6d5236, WOOD_DARK = 0x4c3a27, RED = 0xa8322a, WHITE = 0xe8e3d5, OLIVE = 0x4c5a35;
  const FIRE = new THREE.MeshBasicMaterial({ color: 0xff8a3a });

  /** Baukasten mit Platzsuche. top = höchster Boden, auf dem noch etwas stehen darf (Dächer liegen höher). */
  function yard(w, id, seed, top) {
    const { half, spawns, packs = [] } = FPS.MAPS[id];
    const level = (x, z) => { let y = 0; for (const b of w.colliders) if (!b.wire && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y > y) y = b.max.y; return y; };
    const k = kit(w, seed, level);
    const keep = [...spawns.map(([x, z]) => [x, z, 4]), ...packs.map(([x, z]) => [x, z, 1.5]), ...w.posts.map(([x, z]) => [x, z, 1.6]), ...w.mgs.map(([x, , z]) => [x, z, 3]), ...w.guns.map(([x, , z]) => [x, z, 4])];
    const free = (x, z, r) => {
      const y = level(x, z);
      if (y > top || Math.abs(x) > half - r - 1 || Math.abs(z) > half - r - 1 || keep.some(([a, b, gap]) => Math.hypot(a - x, b - z) < r + gap)) return false;
      if (w.barrels.some((b) => Math.hypot(b.at.x - x, b.at.z - z) < r + 1)) return false;
      for (let q = 0; q < 8; q++) for (const f of [0.55, 1.15]) if (Math.abs(level(x + Math.cos(q * 0.785) * r * f, z + Math.sin(q * 0.785) * r * f) - y) > 0.05) return false;
      return !w.colliders.some((b) => b.max.y > y + 0.05 && b.min.y < y + 2.5 && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);
    };
    /** Nächster freier Platz um einen Wunschpunkt; both = auch gespiegelt für die andere Seite. */
    const place = (x, z, r, build, both = true) => {
      for (let d = 0; d < 16; d += 1.5) for (let q = 0; q < 8; q++) {
        const px = x + Math.cos(q * 0.785) * d, pz = z + Math.sin(q * 0.785) * d;
        if (!free(px, pz, r) || (both && !free(-px, -pz, r))) continue;
        for (const s of both ? [1, -1] : [1]) { build(s * px, s * pz, s, level(px, pz)); keep.push([s * px, s * pz, r * 0.6]); }
        return true;
      }
      return false;
    };
    /** Kleinkram ohne Kollision auf freiem Boden. */
    const litter = (n, build) => { for (let i = 0; i < n; i++) { const x = k.roll(-half + 4, half - 4), z = k.roll(-half + 4, half - 4), y = level(x, z); if (y <= top) build(x, y, z, i); } };
    return { ...k, half, level, place, litter };
  }

  const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

  function panel(w, text, x, y, z, turn, wide, back = '#d9d2c0', ink = '#23282a') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const pen = canvas.getContext('2d');
    pen.fillStyle = back; pen.fillRect(0, 0, 512, 256);
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    text.forEach((line, i) => { pen.font = `bold ${i ? 40 : 70}px Bahnschrift, sans-serif`; pen.fillText(line, 256, 92 + i * 84, 470); });
    pen.globalAlpha = 0.35; pen.fillStyle = '#1b1c1f';
    for (let i = 0; i < 9; i++) { pen.beginPath(); pen.arc((i * 137) % 512, (i * 71) % 256, 5 + (i % 4) * 4, 0, 7); pen.fill(); }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canvas), roughness: 1, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    w.root.add(mesh);
  }

  function city(w) {
    const y = yard(w, 'city', 2024, 0.6), { prop, deco, roll, place, litter, half } = y;
    // Abgeschossener Hubschrauber auf der Straße
    place(4, 34, 4.6, (x, z, s, g) => {
      prop(cyl(1.05, 0.8, 5.4, 8), OLIVE, x, g + 0.95, z, [Math.PI / 2, 0, 0.35], true);
      prop(cyl(0.7, 0.24, 4.6, 7), OLIVE, x + 0.5, g + 1.2, z + s * 4.4, [s * Math.PI / 2 + 0.14, 0, 0], true);
      prop(new THREE.IcosahedronGeometry(0.98, 1), DARK, x, g + 0.9, z - s * 2.6, [0, 0, 0], true);
      prop(new THREE.BoxGeometry(0.12, 1.7, 0.9), OLIVE, x + 0.5, g + 2, z + s * 6.4, [0.3, 0, 0.2]);
      for (const a of [0.3, 1.9, 3.6]) prop(new THREE.BoxGeometry(5.4, 0.06, 0.32), DARK, x + Math.cos(a) * 2.6, g + 2.15 - (a > 3 ? 0.9 : 0), z + Math.sin(a) * 2.6, [0, -a, a > 3 ? 0.4 : 0.08]);
      w.colliders.push(new THREE.Box3(new THREE.Vector3(x - 1, g, z - 3), new THREE.Vector3(x + 1, g + 1.9, z + 3)));
      y.smoke(x, z, g + 1.4);
      y.rubble(x + 2.6, z - s * 1.4, 1, STEEL, g);
    });
    // Plakatwände, Telefonzellen, Mülltonnen, Bänke
    [[['HOME BY', 'CHRISTMAS'], 20, 62], [['EVACUATE', 'SECTOR 4 IS CLOSED'], -46, 24], [['FRESH BREAD', 'DAILY · SINCE 1932'], 48, 52]].forEach(([text, a, b]) => place(a, b, 1.4, (x, z, s, g) => {
      for (const e of [-1.8, 1.8]) w.box(x + e, g, z, 0.18, 5, 0.18, STEEL);
      deco(x, g + 2.6, z, 4.8, 2.5, 0.1, DARK);
      panel(w, text, x, g + 3.85, z + s * 0.07, s > 0 ? 0 : Math.PI, 4.6);
    }));
    for (const [a, b] of [[14, 22], [-20, 48], [58, 30]]) place(a, b, 0.7, (x, z, s, g) => { w.box(x, g, z, 0.95, 2.35, 0.95, RED); deco(x, g + 0.5, z + s * 0.48, 0.7, 1.5, 0.03, 0x9fb4bb); deco(x, g + 2.35, z, 1.05, 0.12, 1.05, 0x7d241f); });
    for (const [a, b] of [[6, 48], [-12, 30], [24, 14], [-40, 60], [44, 18], [-60, 44]]) place(a, b, 0.7, (x, z, s, g) => { prop(cyl(0.34, 0.3, 0.95, 8), 0x4f5a4a, x, g + 0.47, z, [0, 0, 0], true); prop(cyl(0.34, 0.3, 0.95, 8), 0x59626a, x + 0.8, g + 0.32, z + 0.3, [Math.PI / 2, 0, roll(0, 3)], true); y.collider(x, g, z, 0.7, 0.95, 0.7); });
    // Kabel über den Straßen, manche mit Wäsche oder Fahnen
    for (let i = 0; i < 9; i++) {
      const z = -half + 14 + i * (half * 2 - 28) / 8, color = [RED, WHITE, 0x3f6ea8][i % 3];
      deco(0, 8.4 + (i % 3) * 0.6, z, 26, 0.04, 0.04, DARK);
      if (i % 2) for (let q = -3; q <= 3; q++) deco(q * 2.4 + roll(-0.5, 0.5), 7.55 + (i % 3) * 0.6, z, 0.8, 0.85, 0.03, q % 2 ? color : 0xb8ab90);
    }
    // Baukräne in der Ferne
    for (const [x, z, a] of [[half + 34, -40, 0.5], [-half - 40, 30, 2.4]]) {
      deco(x, 0, z, 2, 46, 2, YELLOW);
      prop(new THREE.BoxGeometry(44, 1.6, 1.6), YELLOW, x + Math.cos(a) * 11, 46, z - Math.sin(a) * 11, [0, a, 0.05]);
      deco(x, 46.5, z, 0.4, 6, 0.4, YELLOW);
    }
    litter(150, (x, g, z, i) => prop(new THREE.BoxGeometry(roll(0.1, 0.34), i % 3 ? 0.02 : roll(0.05, 0.16), roll(0.1, 0.4)), [WHITE, 0x8d8474, 0x5f5850][i % 3], x, g + 0.02, z, [0, roll(0, 3), 0]));
  }
  const YELLOW = 0xb08a2a;

  function beach(w) {
    const y = yard(w, 'beach', 1944, 8), { prop, deco, roll, place, litter, half } = y;
    // Kriegsschiffe vor der Küste
    for (const [x, z, f] of [[-60, half + 70, 1], [30, half + 105, 1.35], [110, half + 80, 0.9]]) {
      deco(x, -1, z, 46 * f, 5 * f, 8 * f, 0x59646c);
      prop(cyl(4 * f, 0.4, 10 * f, 4), 0x59646c, x - 27 * f, 1.5 * f, z, [0, 0, Math.PI / 2]);
      deco(x + 2 * f, 4 * f, z, 14 * f, 5 * f, 5 * f, 0x6d7880); deco(x + 1 * f, 9 * f, z, 6 * f, 4 * f, 4 * f, 0x6d7880); deco(x + 1 * f, 13 * f, z, 0.5 * f, 9 * f, 0.5 * f, DARK);
      prop(cyl(1.3 * f, 1.5 * f, 5 * f, 8), DARK, x + 7 * f, 11 * f, z);
      for (const e of [-15, 16]) { deco(x + e * f, 4 * f, z, 5 * f, 2.2 * f, 4 * f, 0x4a545c); for (const q of [-1, 1]) prop(cyl(0.3 * f, 0.3 * f, 7 * f, 6), DARK, x + e * f, 5.4 * f, z - 5 * f + q * 0.01, [Math.PI / 2 - 0.2, 0, q * 0.12]); }
    }
    // Sperrballons an Stahlseilen
    for (const [x, z, h] of [[-66, 66, 34], [-8, 70, 40], [52, 68, 31], [80, 40, 37]]) {
      prop(new THREE.IcosahedronGeometry(1, 1).scale(2.4, 2.4, 6), 0x8f9a9e, x, h, z, [0, 0.3, 0]);
      for (const a of [0, 2.1, 4.2]) prop(new THREE.BoxGeometry(0.1, 3, 2.4), 0x7d888c, x + Math.sin(a) * 2, h + Math.cos(a) * 2, z + 5, [0, 0.3, -a]);
      deco(x, 0, z, 0.05, h - 2, 0.05, DARK);
    }
    // Schräge Pfähle im Vorfeld, Gewehr mit Helm, angeschwemmte Kisten, Minenschilder
    for (let i = 0; i < 26; i++) place(-84 + (i % 13) * 14 + roll(-3, 3), i < 13 ? 48 : 22, 0.6, (x, z, s, g) => { prop(cyl(0.11, 0.15, 3.4, 6), WOOD_DARK, x, g + 1.2, z, [0.6, 0, roll(-0.1, 0.1)], true); }, false);
    for (const [a, b] of [[-36, 20], [14, 26], [50, 18], [-70, 28], [32, 10], [-8, 18]]) place(a, b, 0.6, (x, z, s, g) => { prop(cyl(0.025, 0.03, 1.15, 5), WOOD, x, g + 0.55, z, [0.08, 0, 0.05]); prop(new THREE.SphereGeometry(0.19, 8, 5, 0, 6.3, 0, 1.6), OLIVE, x + 0.02, g + 1.12, z + 0.05, [0.2, 0, 0.1]); prop(new THREE.BoxGeometry(0.5, 0.09, 0.24), DARK, x, g + 0.05, z + 0.2); }, false);
    for (const [a, b] of [[-54, 6], [-16, 4], [20, 6], [62, 6]]) place(a, b, 0.5, (x, z, s, g) => { deco(x, g, z, 0.09, 1.3, 0.09, WOOD); panel(w, ['MINEN', 'ACHTUNG'], x, g + 1.25, z + 0.06, 0, 0.9, '#d9b72c', '#1b1c1f'); }, false);
    for (const [a, b] of [[-26, 46], [26, 47], [64, 44], [-64, 46]]) place(a, b, 0.9, (x, z, s, g) => { w.crate(x, z, 0.9, g); prop(new THREE.BoxGeometry(0.7, 0.4, 0.45), OLIVE, x + 0.8, g + 0.2, z + 0.4, [0, 0.5, 0], true); }, false);
    // Leuchtturm und Lazarett oben auf der Klippe
    place(76, -66, 3, (x, z, s, g) => {
      for (let i = 0; i < 5; i++) prop(cyl(2.1 - i * 0.22, 2.3 - i * 0.22, 3.4, 10), i % 2 ? RED : WHITE, x, g + 1.7 + i * 3.4, z, [0, 0, 0], true);
      prop(cyl(1.7, 1.7, 0.3, 10), DARK, x, g + 17.1, z); prop(cyl(0.8, 0.8, 1.7, 8), 0x9fb4bb, x, g + 18.1, z); prop(new THREE.ConeGeometry(1.2, 1.2, 8), RED, x, g + 19.5, z);
      y.collider(x, g, z, 4, 17, 4);
    }, false);
    place(-62, -72, 3.6, (x, z, s, g) => {
      for (const e of [-1, 1]) { prop(new THREE.BoxGeometry(2.9, 0.08, 6), WHITE, x + e * 1.2, g + 1.75, z, [0, 0, -e * 0.72], true); for (const q of [-2.8, 2.8]) deco(x + e * 2.2, g, z + q, 0.1, 1, 0.1, WOOD); }
      for (const q of [0, 1]) prop(new THREE.BoxGeometry(q ? 0.36 : 1.2, 0.03, q ? 1.2 : 0.36), RED, x + 1.25, g + 1.83, z, [0, 0, -0.72]);
      for (const q of [-1.6, 0.6]) { deco(x - 0.9, g + 0.35, z + q, 0.7, 0.08, 1.8, OLIVE); deco(x + 0.9, g + 0.35, z + q, 0.7, 0.08, 1.8, OLIVE); }
    }, false);
    litter(70, (x, g, z, i) => { if (z > 0) prop(i % 2 ? new THREE.IcosahedronGeometry(roll(0.08, 0.22), 0) : new THREE.BoxGeometry(0.06, 0.03, roll(0.3, 0.9)), i % 2 ? 0x8d8474 : WOOD, x, g + 0.03, z, [0, roll(0, 3), 0]); });

  }

  function whiteout(w) {
    const y = yard(w, 'whiteout', 1950, 2.4), { prop, deco, roll, place, litter } = y;
    // Radarstation
    place(70, 40, 3.2, (x, z, s, g) => {
      w.box(x, g, z, 3.4, 2.2, 3, 0x59626a); deco(x, g + 2.2, z, 3.7, 0.2, 3.3, 0xdfe7ee);
      deco(x, g + 2.4, z, 0.3, 2.2, 0.3, STEEL);
      prop(new THREE.SphereGeometry(2, 10, 5, 0, Math.PI * 2, 0, 1), 0x8b9298, x, g + 5, z + s * 0.9, [s * -1.1, 0, 0]);
      prop(cyl(0.06, 0.06, 1.8, 5), RED, x, g + 5.1, z - s * 0.5, [s * -1.1, 0, 0]);
      y.lantern(x + 1.9, g + 1.7, z);
    });
    // Skilift quer über den Hang: Masten, Seile, Sessel
    const masts = [];
    for (let i = 0; i < 4; i++) place(-66, 84 - i * 18, 0.8, (x, z, s, g) => { w.box(x, g, z, 0.35, 8, 0.35, STEEL); deco(x, g + 7.8, z, 2.6, 0.2, 0.25, STEEL); if (s > 0) masts.push([x, g + 7.9, z]); });
    for (let i = 1; i < masts.length; i++) for (const s of [1, -1]) for (const e of [-1.2, 1.2]) {
      const [a, b] = [masts[i - 1], masts[i]], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz);
      prop(new THREE.BoxGeometry(0.05, 0.05, l), DARK, s * (a[0] + dx / 2) + e, (a[1] + b[1]) / 2, s * (a[2] + dz / 2), [0, Math.atan2(dx, dz), 0]);
      if (e * s > 0) { const cx = s * (a[0] + dx * 0.4) + e, cz = s * (a[2] + dz * 0.4); deco(cx, a[1] - 1.6, cz, 0.05, 1.6, 0.05, DARK); deco(cx, a[1] - 1.7, cz, 0.5, 0.1, 1.3, RED); deco(cx + 0.24, a[1] - 1.65, cz, 0.06, 0.6, 1.3, RED); }
    }
    // Feuerstellen mit Baumstämmen, Holzstapel, Schlitten, Abwurfbehälter mit Fallschirm, Schneemann mit Helm
    for (const [a, b] of [[-26, 58], [26, 70], [58, 54]]) place(a, b, 1.6, (x, z, s, g) => {
      for (let i = 0; i < 4; i++) prop(cyl(0.06, 0.08, 0.9, 5), WOOD_DARK, x, g + 0.16, z, [Math.PI / 2 - 0.3, i * 0.8, 0]);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 5), FIRE);
      flame.position.set(x, g + 0.38, z);
      w.root.add(flame);
      for (const e of [-1.3, 1.3]) prop(cyl(0.2, 0.22, 1.6, 7), WOOD, x + e, g + 0.2, z, [Math.PI / 2, 0, 0], true);
      y.smoke(x, z, g + 0.6);
    });
    for (const [a, b] of [[-50, 52], [12, 54], [44, 72]]) place(a, b, 1.5, (x, z, s, g) => { for (let r = 0; r < 3; r++) for (let q = 0; q < 4 - r; q++) prop(cyl(0.2, 0.2, 2.4, 7), r % 2 ? WOOD : 0x7a5636, x, g + 0.2 + r * 0.36, z + (q - (3 - r) / 2) * 0.42, [0, 0, Math.PI / 2], true); y.collider(x, g, z, 2.4, 1.1, 1.7); });
    for (const [a, b] of [[-10, 70], [38, 60]]) place(a, b, 1.2, (x, z, s, g) => { for (const e of [-0.35, 0.35]) prop(new THREE.BoxGeometry(0.08, 0.1, 2.2), WOOD_DARK, x + e, g + 0.06, z); deco(x, g + 0.2, z, 0.9, 0.08, 1.9, WOOD); w.box(x, g + 0.28, z, 0.7, 0.5, 1, OLIVE); });
    for (const [a, b] of [[-34, 30], [50, 28]]) place(a, b, 2, (x, z, s, g) => {
      prop(cyl(0.4, 0.4, 2, 9), OLIVE, x, g + 0.4, z, [Math.PI / 2, 0, 0.6], true); deco(x, g + 0.75, z, 0.5, 0.06, 0.5, RED);
      prop(new THREE.ConeGeometry(2.1, 0.5, 9), 0xd9dfe4, x + 1.9, g + 0.18, z + s * 1.2, [0.12, 0, 0.1]);
      for (const e of [-0.4, 0, 0.4]) prop(new THREE.BoxGeometry(0.03, 0.03, 2), WHITE, x + 0.9, g + 0.3, z + s * (0.6 + e), [0, 1.1 + e * 0.4, 0]);
      y.collider(x, g, z, 1.2, 0.8, 1.7);
    });
    place(4, 82, 0.9, (x, z, s, g) => { for (const [r, h] of [[0.52, 0.42], [0.38, 1.1], [0.26, 1.62]]) prop(new THREE.IcosahedronGeometry(r, 1), 0xf4f8fb, x, g + h, z, [0, 0, 0], true); prop(new THREE.ConeGeometry(0.05, 0.3, 5), 0xd9662b, x, g + 1.62, z - s * 0.36, [s * -Math.PI / 2, 0, 0]); prop(new THREE.SphereGeometry(0.29, 8, 5, 0, 6.3, 0, 1.5), OLIVE, x, g + 1.68, z); for (const e of [-1, 1]) prop(cyl(0.02, 0.03, 0.8, 4), WOOD_DARK, x + e * 0.6, g + 1.25, z, [0, 0, e * -1]); });
    litter(60, (x, g, z) => prop(new THREE.IcosahedronGeometry(roll(0.12, 0.4), 0).scale(1, 0.5, 1), 0xe4ecf2, x, g + 0.03, z, [0, roll(0, 3), 0]));

  }

  Object.assign(FPS.MAPS.city, { extra: city });
  Object.assign(FPS.MAPS.beach, { extra: beach });
  Object.assign(FPS.MAPS.whiteout, { extra: whiteout });
})();
