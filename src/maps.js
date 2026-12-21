// Map-Pool. Jede Map: Name, Beschreibung, Startpunkte [x, z, Blickrichtung], Aufbau und Ziele.
(() => {
  const TEAL = 0x2fb3a8;
  const RED = 0xd9485f;
  const PLASTER = 0xe8dcc0;
  const ROOF = 0x6b4a33;

  /** Haus mit Dach und je einer Türöffnung pro Seite. Das Dach hält Kugeln und Gunship-Feuer auf und ist begehbar. */
  function hut(w, x, z, W, D, H, trim) {
    const t = 0.4;      // Wandstärke
    const door = 2.2;   // Türbreite
    const top = 2.4;    // Türhöhe
    for (const side of [-1, 1]) {
      // Wände an den Z-Seiten (laufen entlang X) und an den X-Seiten (laufen entlang Z)
      const seg = (W - door) / 2;
      for (const k of [-1, 1]) w.box(x + k * (door + seg) / 2, 0, z + side * (D / 2 - t / 2), seg, H, t, PLASTER);
      w.box(x, top, z + side * (D / 2 - t / 2), door, H - top, t, PLASTER);
      const segZ = (D - 2 * t - door) / 2;
      for (const k of [-1, 1]) w.box(x + side * (W / 2 - t / 2), 0, z + k * (door + segZ) / 2, t, H, segZ, PLASTER);
      w.box(x + side * (W / 2 - t / 2), top, z, t, H - top, door, PLASTER);
    }
    w.box(x, H, z, W + 0.6, 0.35, D + 0.6, ROOF);
    w.box(x, H + 0.35, z, W + 0.66, 0.08, D + 0.66, trim, { collide: false });
  }

  /** Eine Hälfte der Map. s = 1 (Süden, Team Teal) oder s = -1 (Norden, Team Rot): alles wird um die Mitte gedreht. */
  function outpostHalf(w, s) {
    const trim = s > 0 ? TEAL : RED;

    // Spawn-Unterstand an der Außenwand: Dach, zwei Seitenwände, davor eine niedrige Mauer.
    for (const k of [-1, 1]) w.box(k * 6, 0, s * 40.75, 0.5, 3.4, 7.5, PLASTER);
    w.box(0, 3.4, s * 40.75, 12.6, 0.4, 7.5, ROOF);
    w.box(0, 3.8, s * 40.75, 12.7, 0.08, 7.6, trim, { collide: false });
    w.box(0, 0.01, s * 41, 4, 0.02, 4, trim, { collide: false, solid: false });
    w.box(0, 0, s * 33.5, 6, 1.15, 0.6, 0x9c7b5b);

    // Zwei Häuser pro Seite
    hut(w, -20 * s, 26 * s, 8, 6, 3.2, trim);
    hut(w, 20 * s, 26 * s, 8, 6, 3.2, trim);
    w.crate(-20 * s + 4.9 * s, 26 * s + 2.1 * s, 1.4);   // Stufe aufs Dach
    w.crate(20 * s - 4.9 * s, 26 * s + 2.1 * s, 1.4);

    // Sichtblocker vor dem Spawn und niedrige Mauern auf den Wegen zur Mitte
    w.block(0, s * 20, 8, 0.8, 3.5, 0x9c7b5b, trim);
    w.block(-10 * s, 15 * s, 6, 0.6, 1.15, 0x9c7b5b, trim);
    w.block(10 * s, 15 * s, 6, 0.6, 1.15, 0x9c7b5b, trim);

    // Säulengang an der Flanke: Dach bis zur Außenwand, innen Pfosten und Brüstung mit Lücken.
    const ax = s * 41.5;
    w.box(ax, 3.2, 0, 7, 0.35, 28, ROOF);
    w.box(ax, 3.55, 0, 7.06, 0.08, 28.06, trim, { collide: false });
    for (let i = 0; i <= 6; i++) w.box(ax - s * 3.3, 0, -14 + i * 14 / 3, 0.5, 3.2, 0.5, PLASTER);
    for (const z of [-11.65, -2.33, 2.33, 11.65]) w.box(ax - s * 3.3, 0, z, 0.3, 1.1, 3.2, PLASTER);

    // Deckung im Mittelfeld: Container, Kisten
    w.container(-14 * s, 8 * s, trim);
    w.crate(14 * s, 7 * s, 1.4);
    w.crate(15.5 * s, 7.2 * s, 1.1);
    w.crate(14.6 * s, 7 * s, 1.0, 1.4);
    w.crate(-26 * s, 6 * s, 1.6);
    w.crate(26 * s, 12 * s, 1.6);

    mine(w, s, trim);
  }

  const WOOD = 0x8a5424;
  const lamp = (w, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), FPS.util.flat(0xffd36b, { emissive: 0xffb02e }));
    m.position.set(x, y, z);
    w.root.add(m);
  };

  /**
   * Minensystem: L-förmiger, überdachter Stollen in der hinteren Ecke, vom eigenen Spawn bis an den Säulengang des Gegners.
   * Wer slidet (Balken auf 1,3 m) und über die Hürden springt, behält sein Tempo.
   */
  function mine(w, s, trim) {
    const H = 3.2;
    const P = (x, z) => [x * s, z * s];
    const box = (x, y, z, bw, bh, bd, color, opts) => { const [px, pz] = P(x, z); w.box(px, y, pz, bw, bh, bd, color, opts); };
    const deco = { collide: false };
    const flatDeco = { collide: false, solid: false };

    // Ost-West-Stollen (z 40..45), Eingang ist eine 4,5 m breite Öffnung nahe dem Spawn.
    box(-26.75, 0, 39.75, 25.5, H, 0.5, ROOF);        // Innenwand x -39,5 .. -14
    box(-9.25, 0, 42.5, 0.5, H, 5.5, ROOF);            // Stirnwand
    box(-27, H, 42.25, 36, 0.4, 5.5, ROOF);
    box(-27, H + 0.4, 42.25, 36.06, 0.08, 5.56, trim, deco);
    // Nord-Süd-Stollen (x -45..-39,5), offenes Ende bei z 16 – direkt am gegnerischen Säulengang.
    box(-39.25, 0, 28, 0.5, H, 24, ROOF);
    box(-42, H, 27.75, 6, 0.4, 23.5, ROOF);
    box(-42, H + 0.4, 27.75, 6.06, 0.08, 23.56, trim, deco);

    // Stützrahmen, Lampen und Gleise
    for (let x = -16; x >= -36; x -= 4) {
      box(x, 0, 40.15, 0.3, H, 0.3, WOOD, deco);
      box(x, 2.8, 42.5, 0.3, 0.3, 5, WOOD, deco);
      const [lx, lz] = P(x - 2, 42.5);
      lamp(w, lx, 2.95, lz);
    }
    for (let z = 36; z >= 18; z -= 4) {
      box(-39.65, 0, z, 0.3, H, 0.3, WOOD, deco);
      box(-42, 2.8, z, 5.5, 0.3, 0.3, WOOD, deco);
      const [lx, lz] = P(-42, z - 2);
      lamp(w, lx, 2.95, lz);
    }
    for (const o of [-0.6, 0.6]) {
      box(-27, 0, 42.5 + o, 36, 0.05, 0.12, 0x3a3f4a, flatDeco);
      box(-42 + o, 0, 30, 0.12, 0.05, 28, 0x3a3f4a, flatDeco);
    }

    // Movement-Hindernisse: Slide-Balken (nur geduckt/slidend passierbar), Lore, Hürden
    for (const x of [-18, -24, -32]) {
      box(x, 1.3, 42.5, 0.4, H - 1.3, 5, WOOD);
      box(x, 1.25, 42.5, 0.44, 0.08, 5.04, 0xffd32a, deco);
    }
    box(-28, 0, 41.3, 2, 1.1, 1.4, 0x56667f);            // Lore: links vorbei oder drüber
    for (const z of [34, 28]) {
      box(-42, 0, z, 5.5, 0.9, 0.5, WOOD);
      box(-42, 0.9, z, 5.54, 0.06, 0.54, 0xffd32a, deco);
    }
    box(-42, 1.3, 21, 5.5, H - 1.3, 0.4, WOOD);
    box(-42, 1.25, 21, 5.54, 0.08, 0.44, 0xffd32a, deco);
  }

  /**
   * Hügel in der Mitte aus flachen Achteck-Terrassen (0,3 m – der Spieler steigt sie ohne Springen hoch),
   * mit einem Tunnel in X-Richtung. Kollision: pro Terrasse drei Boxen, die das Achteck nachbilden.
   */
  function hill(w) {
    const LAYERS = 16, RISE = 0.3, RUN = 0.45, BASE = 10;
    const TW = 2, CEIL = 9, TH = CEIL * RISE;   // halbe Tunnelbreite; Decke genau auf einer Terrassenkante (2,7 m), sonst hakt der Spieler am Hang
    const T = Math.tan(Math.PI / 8);
    const grass = FPS.util.flat(0x8fb85a);
    const earth = FPS.util.flat(0xa8845a);

    // Polygon (in x/z) auf zmin..zmax beschneiden
    const clip = (poly, keep, edge) => {
      const out = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if (keep(a)) out.push(a);
        if (keep(a) !== keep(b)) {
          const t = (edge - a[1]) / (b[1] - a[1]);
          out.push([a[0] + (b[0] - a[0]) * t, edge]);
        }
      });
      return out;
    };

    const part = (R, y0, y1, zmin, zmax) => {
      let poly = [[R, R * T], [R * T, R], [-R * T, R], [-R, R * T], [-R, -R * T], [-R * T, -R], [R * T, -R], [R, -R * T]];
      poly = clip(poly, (p) => p[1] >= zmin - 1e-6, zmin);
      poly = clip(poly, (p) => p[1] <= zmax + 1e-6, zmax);
      if (poly.length < 3) return;
      const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }), [grass, earth]);
      mesh.rotation.x = -Math.PI / 2;   // Form liegt dann in x/z, Extrusion zeigt nach oben
      mesh.position.y = y0;
      mesh.castShadow = mesh.receiveShadow = true;
      w.root.add(mesh);
      w.solids.push(mesh);
      for (const [hx, hz] of [[R, R * T], [R * T, R], [R * 0.707, R * 0.707]]) {
        const z0 = Math.max(-hz, zmin), z1 = Math.min(hz, zmax);
        if (z1 > z0) w.colliders.push(new THREE.Box3(new THREE.Vector3(-hx, y0, z0), new THREE.Vector3(hx, y1, z1)));
      }
    };

    for (let i = 0; i < LAYERS; i++) {
      const R = BASE - i * RUN;
      const y0 = i * RISE, y1 = y0 + RISE;
      if (i < CEIL) {   // unterhalb der Tunneldecke: links und rechts vom Tunnel
        part(R, y0, y1, -R, -TW);
        part(R, y0, y1, TW, R);
      } else part(R, y0, y1, -R, R);
    }

    // Holzrahmen an den Tunnelportalen und Lampen im Tunnel
    const portal = BASE - CEIL * RUN;   // dort beginnt die Decke
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) w.box(sx * portal, 0, sz * (TW - 0.2), 0.4, TH, 0.4, WOOD);
      w.box(sx * portal, TH - 0.3, 0, 0.5, 0.3, TW * 2, WOOD, { collide: false });
      lamp(w, sx * 2.5, TH - 0.2, 0);
    }
  }

  function buildOutpost(w) {
    w.addFloor(0xd9c89e, 0xcdb98c, 0x9bbf6a);
    w.addWalls(0x9c7b5b, 0xffd32a, 0x7d5f42);
    hill(w);
    outpostHalf(w, 1);
    outpostHalf(w, -1);
    w.addScenery([0xc9a27a, 0xb88d66]);
  }

  // Ziele auf freien Flächen, punktsymmetrisch wie die Map.
  const half = (s) => [
    { from: [-6 * s, 13 * s], to: [6 * s, 13 * s], speed: 2.6, color: 0xff4757 },
    { from: [-28 * s, -6 * s], to: [-28 * s, 6 * s], speed: 3, color: 0x1e90ff },
    { from: [-24 * s, 14 * s], to: [-16 * s, 14 * s], speed: 2.2, color: 0xa55eea }
  ];

  FPS.MAPS = {
    outpost: {
      name: 'OUTPOST',
      info: 'Symmetric desert outpost: hill with a tunnel, mine shafts for fast flanks, roofs everywhere against the gunship.',
      spawns: [[0, 41, 0], [0, -41, Math.PI]],
      build: buildOutpost,
      targets: {
        enemies: [...half(1), ...half(-1), { from: [-2.5, 0], to: [2.5, 0], y: 4.8, speed: 1.6, color: 0xffd32a }],   // einer auf der Hügelkuppe
        boards: [{ x: 30, z: 20 }, { x: -30, z: -20 }, { x: -30, z: 20 }, { x: 30, z: -20 }]
      }
    },
    test: {
      name: 'TEST PLACE',
      info: 'Shooting range and movement course.',
      spawns: [[0, 30, 0]],
      build: (w) => w.buildTest(),
      targets: {
        enemies: [
          { from: [-8, -7], to: [8, -7], speed: 2.6, color: 0xff4757 },
          { from: [-17, -13], to: [-5, -13], speed: 3.2, color: 0xffa502 },
          { from: [4, -13], to: [10, -4], speed: 2.2, color: 0xa55eea },
          { from: [17, -18], to: [17, -2], speed: 3.6, color: 0x2ed573 },
          { from: [-24, -18], to: [-18, -5], speed: 2.4, color: 0x1e90ff },
          { from: [3, 4], to: [18, 4], speed: 2.8, color: 0xff6b81 },
          // Auf dem Parcours: Brücke, Laufsteg, Wallrun-Gasse, Slide-Bahn
          { from: [-30, -38], to: [-12, -38], y: 4.8, speed: 2.4, color: 0xffd32a },
          { from: [2, -38], to: [12, -38], y: 4.8, speed: 2, color: 0x2ed573 },
          { from: [-37, -4], to: [-37, 4], y: 4.8, speed: 1.8, color: 0x1e90ff },
          { from: [33, -24], to: [33, 24], speed: 3, color: 0xa55eea },
          { from: [12, 32], to: [28, 32], speed: 2.6, color: 0xff4757 }
        ],
        boards: [
          ...[-20, -13, -6, 6, 13, 20].map((x) => ({ x, z: -26 })),
          { x: 0, z: -28, height: 2.6 },
          { x: -7, z: -20, travel: 6, speed: 4 },
          { x: 7, z: -23, travel: 7, speed: 6 }
        ]
      }
    }
  };
})();
