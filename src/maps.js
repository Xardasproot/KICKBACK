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

    // Säulengang an der Flanke: Dach bis zur Außenwand, innen Pfosten.
    const ax = s * 41.5;
    w.box(ax, 3.2, 0, 7, 0.35, 28, ROOF);
    w.box(ax, 3.55, 0, 7.06, 0.08, 28.06, trim, { collide: false });
    for (let i = 0; i <= 6; i++) w.box(ax - s * 3.3, 0, -14 + i * 14 / 3, 0.5, 3.2, 0.5, PLASTER);

    // Deckungswände im Mittelfeld, höher als der Spieler
    w.block(-14 * s, 8 * s, 5, 0.6, 2.4, 0x9c7b5b, trim);
    w.block(14 * s, 7 * s, 0.6, 4, 2.4, 0x9c7b5b, trim);
    w.block(-26 * s, 6 * s, 0.6, 4, 2.4, 0x9c7b5b, trim);
    w.block(26 * s, 12 * s, 0.6, 4, 2.4, 0x9c7b5b, trim);
  }

  const WOOD = 0x8a5424;
  const lamp = (w, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), FPS.util.flat(0xffd36b, { emissive: 0xffb02e }));
    m.position.set(x, y, z);
    w.root.add(m);
  };

  /**
   * Stollennetz unter der Süd-Hälfte (z 0..45, Zeile für Zeile). Jedes Zeichen ist eine 3-m-Bodenfliese, links x -45, rechts x 45.
   * # Stollen · N/S/E/W Treppenrampe (3 Fliesen lang), die in diese Richtung zur Oberfläche ansteigt.
   * Die Nord-Hälfte ist dieselbe, um die Mitte gedreht. Rampen nicht unter Häuser, Wände oder Kisten legen: sie sind offene Löcher.
   */
  const MINE = [
    '.############################.',   // z 0..3    Mittelstollen unter dem Hügel (mit der Nord-Hälfte 6 m breit)
    '.#...S........#.........S...#.',   // z 3..6    Rampen ins Mittelfeld
    '.#...S........#.........S...#.',   // z 6..9
    '.#...S........#.........S...#.',   // z 9..12
    '.#............#.............#.',   // z 12..15
    '.#............#.............#.',   // z 15..18
    '.#............#.............#.',   // z 18..21
    '.#EEE.........#..........WWW#.',   // z 21..24  Rampen von den Flankenstollen
    '.#............#.............#.',   // z 24..27
    '.#............#.............#.',   // z 27..30
    '.#.........N..#...N.........#.',   // z 30..33  Rampen neben dem Spawn
    '.#.........N..#...N.........#.',   // z 33..36
    '.#.........N..#...N.........#.',   // z 36..39
    '.############################.',   // z 39..42  hinterer Stollen
    '..............................'    // z 42..45
  ];
  const FLIP = { '#': '#', N: 'S', S: 'N', E: 'W', W: 'E' };
  const STEP = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  /** Baut das Stollennetz: Böden, Decken (begehbar, 1 cm unter den Bodenfliesen), Treppenrampen, Erdwände, Lampen, etwas Deckung. */
  function mine(w) {
    const D = 3.4, C = 3, N = 30;   // Tiefe des Stollenbodens, Fliesengröße, Fliesen pro Seite
    const grid = Array.from({ length: N }, () => Array(N).fill(null));   // grid[j][i]
    MINE.forEach((row, r) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      grid[15 + r][i] = ch;
      grid[14 - r][N - 1 - i] = FLIP[ch];
    }));
    const at = (i, j) => (grid[j] && grid[j][i]) || null;
    const edge = (k) => -45 + k * C;
    const fill = ([x0, z0, x1, z1], y, h, color, opts) => w.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, color, opts);
    // Zusammenhängende Abschnitte a..b-1 einer Zeile/Spalte, damit nicht jede Fliese eigene Boxen bekommt.
    const runs = (test, emit) => {
      for (let a = 0; a < N;) {
        if (!test(a)) { a++; continue; }
        let b = a + 1;
        while (b < N && test(b)) b++;
        emit(a, b);
        a = b;
      }
    };
    const deco = { collide: false };

    for (let j = 0; j < N; j++) {
      runs((i) => at(i, j) === '#', (a, b) => {
        const r = [edge(a), edge(j), edge(b), edge(j + 1)];
        w.pits.push([...r, D]);
        fill(r, -0.41, 0.4, 0x5a4632);       // Decke
        fill(r, -D - 0.2, 0.2, WOOD, deco);  // Boden (die Höhe hält der Spieler selbst über w.pits)
      });
      for (let i = 0; i < N; i++) {
        const ch = at(i, j);
        if (!STEP[ch]) {
          if (ch && (i + j) % 4 === 0) lamp(w, edge(i) + 1.5, -0.55, edge(j) + 1.5);
          continue;
        }
        const [di, dj] = STEP[ch];
        let k = 0;   // wievielte Fliese der Rampe, von unten gezählt
        while (at(i - di * (k + 1), j - dj * (k + 1)) === ch) k++;
        console.assert(k < 3, 'Minen-Rampe länger als 3 Fliesen', i, j);
        const [x0, z0, x1, z1] = [edge(i), edge(j), edge(i + 1), edge(j + 1)];
        w.pits.push([x0, z0, x1, z1, D, true]);   // offen: keine Bodenfliese darüber
        for (let m = 0; m < 3; m++) {
          const n = k * 3 + m;   // 9 Stufen à 0,38 m, die der Spieler ohne Springen hochläuft
          const lo = di ? (di > 0 ? x0 + m : x1 - m - 1) : (dj > 0 ? z0 + m : z1 - m - 1);
          fill(di ? [lo, z0, lo + 1, z1] : [x0, lo, x1, lo + 1], -D, (D * (n + 1)) / 9, n % 2 ? 0x9c7b5b : 0x8a6a4c);
        }
      }
    }

    // Erdwände an jeder Stollenkante, an die keine weitere Fliese grenzt. Nur das obere Ende einer Rampe bleibt offen.
    const T = 0.4;
    const wall = (i, j, d) => at(i, j) && !at(i + d[0], j + d[1]) && STEP[at(i, j)] !== d;
    const earth = (r) => fill(r, -D, D - 0.01, 0x7d5f42);
    for (const d of [STEP.N, STEP.S]) {
      for (let j = 0; j < N; j++) {
        const z = d[1] < 0 ? edge(j) - T : edge(j + 1);
        runs((i) => wall(i, j, d), (a, b) => earth([edge(a), z, edge(b), z + T]));
      }
    }
    for (const d of [STEP.W, STEP.E]) {
      for (let i = 0; i < N; i++) {
        const x = d[0] < 0 ? edge(i) - T : edge(i + 1);
        runs((j) => wall(i, j, d), (a, b) => earth([x, edge(a), x + T, edge(b)]));
      }
    }

    // Etwas Deckung im Stollen (Süd-Hälfte, gespiegelt): Kisten an der Wand, eine halbhohe Mauer im Mittelstollen.
    for (const s of [1, -1]) {
      w.crate(-24 * s, 41.3 * s, 1.2, -D);
      w.crate(21 * s, 39.7 * s, 1.2, -D);
      w.crate(-41.3 * s, 30 * s, 1.2, -D);
      w.box(-22 * s, -D, 1.5 * s, 2.6, 1.15, 0.5, 0x9c7b5b);
    }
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
    w.addWalls(0x9c7b5b, 0xffd32a, 0x7d5f42);
    hill(w);
    outpostHalf(w, 1);
    outpostHalf(w, -1);
    mine(w);
    // Sprungpads: von der Flanke rauf auf den Hügel (neben der Tunnelachse, sonst landet man im Tunnelmund)
    for (const s of [1, -1]) w.pad(22 * s, 6 * s, 21, [-10.5 * s, -1.3 * s]);
    w.addFloor(0xd9c89e, 0xcdb98c, 0x9bbf6a);   // erst nach den Minen: die Löcher kommen aus w.pits
    w.addScenery([0xc9a27a, 0xb88d66]);
  }

  /**
   * RUSH (130 × 130 m): kaum Kulisse, dafür Wallrun-Gassen (Wände 9 m hoch), Laufstege auf 6 m, Startrampen,
   * die einen quer durch die Gassen schießen, und Dächer gegen Gunship und Rakete. Punktsymmetrisch (s = 1 / -1).
   */
  function buildRush(w) {
    const WALL = 9;
    const DARK = 0x2c3b55;
    const NEON = 0x35e8ff;
    w.addWalls(0x22283a, NEON, 0x1a1f2e);
    /** Halle: Dach auf Pfeilern (sx × sz), optional eine halbhohe Seitenwand (side ±1). Schutz von oben. */
    const hall = (x, z, sx, sz, h, side) => {
      const ox = sx / 2 - 0.4, oz = sz / 2 - 0.4;
      for (const [px, pz] of [[-ox, -oz], [ox, -oz], [-ox, oz], [ox, oz]]) w.box(x + px, 0, z + pz, 0.8, h, 0.8, DARK);
      w.box(x, h, z, sx, 0.5, sz, 0x3d4a66);
      w.box(x, h + 0.5, z, sx + 0.06, 0.06, sz + 0.06, NEON, { collide: false });
      if (side) w.box(x, 0, z + side * oz, sx - 2, 1.2, 0.5, DARK);
    };
    for (const s of [1, -1]) {
      // Innere Gassen (Nord-Süd) neben dem Zentrum: Wände abwechselnd bei x 18 und 23
      [[18, -24], [23, -8], [18, 8], [23, 24]].forEach(([x, z]) => w.runWall(s * x, s * z, 0.6, 14, WALL));
      // Äußere Gassen (Ost-West) vor den Spawns: Wände abwechselnd bei z 44 und 49
      [[-24, 44], [-8, 49], [8, 44], [24, 49]].forEach(([x, z]) => w.runWall(s * x, s * z, 14, 0.6, WALL));
      // Laufstege auf 6 m an den Flanken – unten drunter Deckung vor Luftangriffen
      w.deck(s * 40, 0, 6, 34, 6);
      w.box(s * 40, 5.6, 0, 0.5, 0.01, 34, NEON, { collide: false, solid: false });
      for (const e of [1, -1]) {
        w.pad(s * 40, e * 24, 19, [0, -e * 10]);            // Sprungpads hinauf auf den Laufsteg
        w.crate(s * 39, e * 6, 1.4);                         // Kisten unter dem Laufsteg
        w.runWall(s * 30, e * 34, 10, 0.6, 7);               // Wallrun-Flossen im offenen Feld
        w.block(s * 11, e * 11, 2, 2, 2.2, DARK, NEON);      // Deckung rund ums Zentrum
        w.block(e * 10, s * 20, 4, 1, 1.2, DARK, NEON);
        hall(s * 55, e * 56, 12, 12, 4.5, e);                // Hallen in den Ecken
        w.runWall(s * 40, e * 40, 14, 0.6, 14);              // große Wände (14 m hoch) zwischen den Spawns
        w.block(s * 52, e * 26, 1, 6, 1.2, DARK, NEON);       // Deckung an den Seitenspawns
        w.crate(s * 30, e * 16, 1.2);
        w.crate(s * 31.3, e * 16.2, 1);
      }
      // Große hohe Dächer: über den inneren Gassen (12 m) und über den äußeren Gassen (13 m)
      hall(s * 20.5, 0, 13, 40, 12, 0);
      hall(0, s * 46, 30, 12, 13, 0);
      w.runWall(s * 32.5, 0, 0.6, 12, 12);                  // hohe Wand neben dem Laufsteg
      // Unterführung zwischen Zentrum und Spawn: zwei Wände, Dach auf 3,5 m
      for (const k of [-1, 1]) w.box(0, 0, s * (32 + k * 2.2), 12, 3.5, 0.6, DARK);
      w.box(0, 3.5, s * 32, 12.6, 0.4, 5, 0x3d4a66);
      w.box(0, 3.9, s * 32, 12.66, 0.05, 5.06, NEON, { collide: false });
      // Startrampen: schießen einen der Länge nach durch eine Gasse
      w.pad(s * -56, s * 46.5, 12, [s * 30, 0]);
      w.pad(s * 20.5, s * -38, 12, [0, s * 30]);
    }
    // Zentrum: Plateau auf 3 m (King of the Hill) unter einem Dach auf 8 m
    w.block(0, 0, 10, 10, 3, DARK, 0xff4d5e);
    w.deck(0, 0, 13, 13, 8, 0x3d4a66, 0xff4d5e);
    w.addFloor(0x2a3040, 0x323a4d, 0x1d2129);
  }
  FPS.MAPS = {
    outpost: {
      name: 'OUTPOST',
      info: 'Symmetric desert outpost: hill with a tunnel, a network of mine shafts under the whole map, roofs everywhere against the gunship.',
      spawns: [[0, 41, 0], [0, -41, Math.PI]],
      zone: [0, 0, 4.5, 3.6],   // King of the Hill: [x, z, Boden-y, Radius] – oben auf dem Hügel
      packs: [[-14, 10], [14, -10], [24.5, 12], [-24.5, -12]],   // Medipacks [x, z], hinter den Deckungswänden
      build: buildOutpost,
      targets: {}   // keine Dummys und Zielscheiben: reine PvP-Map
    },
    rush: {
      name: 'RUSH',
      info: 'Big speed map: wallrun alleys, launch pads, high walkways and roofs to hide from air strikes. Keep moving.',
      half: 65,   // größer als die anderen Maps (130 × 130 m)
      spawns: [[0, 58, 0], [0, -58, Math.PI], [58, 0, Math.PI / 2], [-58, 0, -Math.PI / 2]],
      zone: [0, 0, 3, 4],
      packs: [[0, 32], [0, -32], [30, 0], [-30, 0], [55, 56], [-55, -56], [55, -56], [-55, 56]],
      build: buildRush,
      targets: {}
    },
    test: {
      name: 'TEST PLACE',
      info: 'Shooting range and movement course.',
      spawns: [[0, 30, 0]],
      zone: [0, 0, 0, 5],
      packs: [[-10, 20], [10, 20]],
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
