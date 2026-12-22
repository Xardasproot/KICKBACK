// Drei Kriegsmaps nur für REALISTIC und MAYHEM (sim: true in FPS.MAPS): DEAD CITY, BLACK BEACH, WHITEOUT.
(() => {
  const { kit, terraces, dice, drums, STOREY } = FPS.warkit;
  const border = (w, half, h, color) => {
    for (const s of [1, -1]) {
      w.box(0, 0, s * (half + 1.5), half * 2 + 6, h, 3, color);
      w.box(s * (half + 1.5), 0, 0, 3, h, half * 2, color);
    }
  };

  // ---------- DEAD CITY (160 × 160 m): Häuserkampf ----------
  const PLASTER = [0x9b8f7e, 0x8d8378, 0x7f7a73, 0xa08a74, 0x8c6a58];
  /** Südhälfte, der Norden ist punktgespiegelt: [x, z, W, D, Etagen, Flachdach] */
  const BLOCKS = [
    [-20, 21, 14, 14, 3, true], [20, 23, 12, 14, 2, false], [-44, 24, 14, 12, 2, true], [45, 21, 14, 14, 4, true], [-66, 22, 12, 14, 2, false],
    [-19, 47, 14, 12, 2, false], [19, 49, 14, 14, 3, true], [44, 47, 14, 12, 2, true], [-45, 50, 12, 14, 3, false], [67, 46, 10, 14, 2, true], [-67, 50, 10, 12, 1, true],
    [40, 0, 16, 12, 2, false]
  ];
  function city(w) {
    const k = kit(w, 1942);
    const { roll } = k;
    w.addFloor(0x5a5c60, 0x54565a, 0x5e5a52);
    // Straßen: Fahrbahn und Bordsteine (nur Optik)
    for (const x of [-32, 0, 32]) {
      k.deco(x, 0, 0, 7, 0.03, 156, 0x3e4044);
      for (let z = -74; z < 76; z += 6) k.deco(x, 0.03, z, 0.25, 0.01, 2.6, 0xa8a69a);
    }
    for (const z of [-36, 36]) k.deco(0, 0.01, z, 156, 0.03, 6, 0x3e4044);
    k.deco(0, 0.02, 0, 26, 0.04, 26, 0x77736b);
    BLOCKS.forEach(([x, z, W, D, floors, roof], i) => {
      for (const s of [1, -1]) k.house(s * x, s * z, s, { W, D, floors, roof, wall: PLASTER[i % 5], trim: i % 2 ? 0x5f5850 : 0x716a60, side: Math.abs(z) < 5 ? 2 : s > 0 ? 0 : 1 });
    });
    for (const s of [1, -1]) {
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      // Plätze und Straßen voller Trümmer
      k.bus(s * 0, s * 33, false);
      k.bus(s * -32, s * 12, false, 0x4f6a5a);
      k.wreck(s * 32, s * 8, s);
      k.wreck(s * -4, s * 60, s);
      for (const [x, z, a] of [[3, 24, 1], [-2.5, 42, 1], [29, 30, 0], [34, 44, 1], [-30, 40, 0], [-34, 24, 1], [10, 36, 0], [-12, 35, 0], [56, 35, 1], [-56, 37, 0], [58, 12, 1], [-9, 9, 0]]) k.car(s * x, s * z, !!a, [0x5a4a42, 0x47525a, 0x6a5b3f][Math.floor(roll(0, 3))]);
      for (const [x, z, r] of [[8, 14, 2.4], [-31, 58, 2.2], [32, 60, 2], [-56, 8, 2.8], [54, 62, 1.8], [-10, 66, 1.6], [30, 20, 1.7], [-58, 64, 2.2], [14, 4, 1.6]]) k.rubble(s * x, s * z, r, PLASTER[Math.floor(roll(0, 5))]);
      for (const [x, z, sx, sz] of [[-4, 18, 5, 0.7], [31, 16, 5, 0.7], [-33, 32, 5, 0.7], [6, 52, 5, 0.7], [-12, 12, 0.7, 4], [60, 30, 0.7, 5], [-60, 34, 4, 0.7], [4, 7, 4, 0.7]]) k.bags(s * x, s * z, sx, sz, 1.12);
      for (const [x, z] of [[-3, 27], [2, 29], [34, 34], [-35, 45], [28, 50], [61, 4]]) k.hedgehog(s * x, s * z);
      k.wire(s * -36, s * -28, s * 20);
      k.wire(s * 28, s * 36, s * 26);
      for (const [x, z] of [[-5, 40], [5, 20], [-37, 34], [37, 54], [27, 6], [-5, 70]]) k.lamp(s * x, s * z, x < 0 ? s : -s);
      for (const [x, z] of [[32, 13], [-56, 4], [-12, 58]]) k.smoke(s * x, s * z);
      for (const [x, z, h] of [[10, 60, 1.2], [11.4, 60.2, 0.9], [-26, 62, 1.2], [38, 38, 1.2], [-39, 38, 1], [52, 30, 1.2]]) w.crate(s * x, s * z, h);
      // Stellungen: MG hinter Sandsäcken auf der Hauptstraße und im zweiten Stock der Wohntürme
      w.mgs.push([s * -4, 0, s * 19.2, yaw]);
      w.mgs.push([s * 45, STOREY, s * (21 - 5.9), yaw]);
      w.guns.push([s * 58, 0, s * 70, yaw]);
      k.bags(s * 58, s * 64, 7, 0.8, 0.84);
      for (const [x, z] of [[-5, 19.5], [31, 17.2], [-33, 33.2], [4, 8.2], [60.9, 30], [30, 21.8], [9, 16.8]]) w.posts.push([s * x, s * z, 0, yaw, side]);
      // Mauerreste zwischen den Höfen
      for (const [x, z, sx, sz, h] of [[-33.5, 65, 8, 0.4, 1.9], [56, 54, 0.4, 7, 1.4], [-56, 18, 0.4, 6, 2.2], [8, 41, 5, 0.4, 1.3], [24, 36, 0.4, 3.5, 1.2]]) w.box(s * x, 0, s * z, sx, h, sz, 0x7a6658);
    }
    // Brunnen in der Mitte
    for (const [x, z, sx, sz] of [[0, 2.6, 5.6, 0.5], [0, -2.6, 5.6, 0.5], [2.6, 0, 0.5, 4.7], [-2.6, 0, 0.5, 4.7]]) w.box(x, 0, z, sx, 0.8, sz, 0x8d8a84);
    w.box(0, 0, 0, 1.4, 1, 1.4, 0x97948d);   // Sockel: hier liegt der Geheimkoffer
    drums(w, 9, 41);
    border(w, 80, 9, 0x5f5750);
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) {   // Stadtkulisse dahinter
      k.deco(-80 + i * 20, 0, s * 92, roll(9, 16), roll(10, 26), 10, PLASTER[i % 5]);
      k.deco(s * 92, 0, -80 + i * 20, 10, roll(10, 26), roll(9, 16), PLASTER[(i + 2) % 5]);
    }
    w.addScenery([0x55565c, 0x4b4c52]);
  }

  // ---------- BLACK BEACH (180 × 180 m): Rot landet, Blau hält den Bunkergürtel ----------
  const BEACH = { HALF: 90, N: 90, CELL: 2, UNIT: 0.4, TOP: 2 };
  function beachGrid() {
    const { HALF, N, CELL } = BEACH;
    const grid = new Uint8Array(N * N);
    const roll = dice(606);
    const cell = (v) => Math.round((v + HALF) / CELL);
    const paint = (x0, z0, x1, z1, h) => { for (let j = Math.max(0, cell(z0)); j < Math.min(N, cell(z1)); j++) for (let i = Math.max(0, cell(x0)); i < Math.min(N, cell(x1)); i++) grid[j * N + i] = h; };
    paint(-90, 34, 90, 54, 1);
    paint(-90, 10, 90, 34, 2);
    paint(-90, -14, 90, 10, 3);
    paint(-90, -90, 90, -14, 5);
    // Krater im Sand: Deckung für die Angreifer
    for (let n = 0; n < 46; n++) {
      const ci = Math.floor(roll(3, N - 3)), cj = cell(roll(-9, 48)), r = Math.round(roll(1, 2.4));
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) < r + 0.3 && cj + j < cell(54) && cj + j > cell(-12)) grid[(cj + j) * N + ci + i] = Math.hypot(i, j) < r - 0.6 ? 0 : 1;
    }
    // Aufgänge durch die Böschung
    for (const x of [-70, -36, -2, 32, 66]) { paint(x, -14, x + 6, -12, 4); paint(x, -16, x + 6, -14, 4); }
    // Grabenlinie der Verteidiger (Zickzack), dahinter Laufgräben und zweite Linie
    for (let k = 0; k < 9; k++) {
      const x = -81 + k * 18, z = k % 2 ? -24 : -20;
      paint(x, z, x + 18, z + 2, 1);
      paint(x + 4, z + 2, x + 14, z + 4, 2);
      if (k) paint(x - 1, -24, x + 1, -18, 1);
    }
    for (const x of [-72, -28, 18, 62]) paint(x, -50, x + 2, -22, 1);
    paint(-72, -52, 64, -50, 1);
    for (const x of [-60, -10, 40]) paint(x, -50, x + 10, -48, 2);
    for (const x of [-50, 0, 48]) { paint(x, -54, x + 2, -52, 2); paint(x, -56, x + 2, -54, 3); paint(x, -58, x + 2, -56, 4); }
    return grid;
  }
  function beach(w) {
    const { HALF, N, CELL, UNIT, TOP } = BEACH;
    const grid = beachGrid();
    const at = (x, z) => { const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? 0 : grid[j * N + i] * UNIT; };
    const k = kit(w, 44, at);
    const { roll } = k;
    const tint = dice(8);
    terraces(w, grid, N, CELL, UNIT, (h, i, j) => (j * CELL - HALF < -14 ? (h === 5 ? [0x68734e, 0x616c49, 0x6c7450][Math.floor(tint(0, 3))] : 0x6b573f) : [0, 0xb3a27c, 0xbdab83, 0xc4b38b, 0xa2916d][h]));
    w.addFloor(0x9c8d6c, 0x958767, 0x8d8064);
    // Brandung: flaches Wasser über der untersten Stufe
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d5a66, transparent: true, opacity: 0.82, roughness: 0.25 }));
    sea.position.set(0, 0.26, 104);
    w.root.add(sea);
    for (let i = 0; i < 26; i++) k.deco(-88 + i * 7, 0.27, 54.4 + (i % 3) * 0.5, 5.5, 0.03, 0.5, 0xd8e2e4);
    // Landungsboote: Stahlwände, Rampe offen Richtung Strand
    for (const x of [-60, -30, 0, 30, 60]) {
      for (const e of [-1, 1]) w.box(x + e * 3, 0, 76, 0.3, 2.2, 13, 0x59626a);
      w.box(x, 0, 82.6, 6.3, 2.6, 0.3, 0x59626a);
      w.box(x, 2.6, 81.6, 3, 1.5, 2, 0x4c545c);
      k.prop(k.B(5.6, 0.16, 3.6), 0x4c545c, x, 0.12, 67.6, [0.08, 0, 0]);
      for (const e of [-1, 1]) k.deco(x + e * 3.18, 1.2, 72, 0.06, 0.6, 1.8, 0xd9d2c0);
    }
    for (const [x, z] of [[-74, 60], [-45, 58], [-14, 61], [16, 57], [46, 60], [76, 58], [-52, 40], [-20, 44], [8, 41], [38, 45], [70, 42], [-66, 22], [-38, 26], [-8, 24], [22, 20], [54, 25], [80, 22], [-80, 6], [-24, 8], [36, 4], [64, 6], [-54, 4], [4, 2]]) k.hedgehog(x, z);
    k.wreck(-28, 32, 1); k.wreck(44, 34, 1); k.wreck(8, 14, 1, 0x5d5a40); k.wreck(-62, 12, 1); k.wreck(68, 14, 1);
    for (const [x, z, sx] of [[-46, 30, 6], [-10, 34, 6], [28, 29, 6], [58, 31, 6], [-72, 32, 6], [-34, 14, 6], [24, 8, 6], [50, 12, 6], [-12, 10, 5], [-78, -4, 6], [-48, -6, 6], [-18, -5, 6], [16, -6, 6], [48, -5, 6], [78, -6, 6]]) k.bags(x, z, sx, 0.8, 1.12);
    for (const x of [-84, -58, -24, 8, 42, 74]) k.wire(x, x + 10, -10);
    // Bunker: Dach über dem Graben, MG schaut durch den Schlitz auf den Strand
    for (const x of [-54, 0, 54]) {
      for (const e of [-1, 1]) w.box(x + e * 4.6, TOP, -18, 0.8, 1.9, 9, 0x8b8b86);
      w.box(x, TOP, -14.6, 10, 0.55, 0.8, 0x8b8b86);
      w.box(x, TOP + 1.35, -14.6, 10, 0.55, 0.8, 0x8b8b86);
      w.box(x, TOP + 1.9, -18, 10.6, 0.6, 9.6, 0x7f807b);
      k.deco(x, TOP + 2.5, -18, 8, 0.25, 7, 0x68734e);
      w.mgs.push([x, TOP - 0.4, -15.8, Math.PI]);
      for (const e of [-1, 1]) w.posts.push([x + e * 2.5, -17, UNIT * 2, Math.PI, 1]);
    }
    for (let q = 0; q < 9; q++) for (const e of [-3, 0, 3]) {   // Schützenauftritte
      const x = -72 + q * 18 + e, z = (q % 2 ? -24 : -20) + 3;
      if (at(x, z) < 1) { w.posts.push([x, z, at(x, z), Math.PI, 1]); if (Math.abs(x % 54) > 6) k.bags(x, z + 1.4, 2.6, 0.5, 0.28, TOP); }
    }
    for (const [x, z] of [[-46, 31.4], [-10, 35.4], [28, 30.4], [58, 32.4], [-34, 15.4], [24, 9.4], [50, 13.4], [-12, 11.4], [-48, -4.6], [-18, -3.6], [16, -4.6], [48, -3.6]]) w.posts.push([x, z, at(x, z), 0, 0]);
    for (const x of [-70, -2, 66]) w.posts.push([x + 3, -11, at(x + 3, -11), 0, 2]);
    // Dorf auf der Klippe
    for (const [x, z, s, W, D, floors, roof] of [[-46, -36, 1, 12, 12, 2, true], [-6, -36, -1, 12, 12, 2, false], [42, -36, 1, 12, 14, 2, true], [-62, -68, -1, 12, 14, 1, true], [-22, -68, 1, 14, 12, 2, false], [22, -68, -1, 12, 12, 3, true], [62, -66, 1, 14, 12, 1, true]]) k.house(x, z, s, { W, D, floors, roof, wall: 0xb8ab90, trim: 0x7a5b45, side: 1 });
    w.guns.push([-38, TOP, -78, Math.PI]);
    w.guns.push([-15, 0, 64, 0]);   // Mörser der Angreifer im seichten Wasser
    k.bags(-15, 60, 7, 0.8, 0.84);
    w.crate(-11.5, 63, 0.9);
    for (const [x, z] of [[30, -44], [-33, -60], [6, -58], [50, -80], [-80, -40]]) w.crate(x, z, 1.2, TOP);
    for (const [x, z] of [[8, 9], [-62, 7], [22, -57]]) k.smoke(x, z);
    for (let n = 0; n < 34; n++) {
      const x = roll(-86, 86), z = roll(-88, -28);
      if (at(x, z) === TOP && !w.colliders.some((b) => b.min.y >= TOP - 0.3 && x > b.min.x - 2.4 && x < b.max.x + 2.4 && z > b.min.z - 2.4 && z < b.max.z + 2.4)) k.pine(x, z, false);
    }
    drums(w, 8, 44, at);
    border(w, HALF, 7, 0x6d6a5a);
    w.addScenery([0x5f6a70, 0x56616a]);
  }

  // ---------- WHITEOUT (180 × 180 m): Winternacht am zugefrorenen Fluss ----------
  const SNOW = { HALF: 90, N: 90, CELL: 2, UNIT: 0.4, TOP: 1.6 };
  function snowGrid() {
    const { HALF, N, CELL } = SNOW;
    const grid = new Uint8Array(N * N).fill(4);
    const cell = (v) => Math.round((v + HALF) / CELL);
    const set = (i, j, h) => { if (i >= 0 && j >= 0 && i < N && j < N) { grid[j * N + i] = h; grid[(N - 1 - j) * N + N - 1 - i] = h; } };
    const paint = (x0, z0, x1, z1, h) => { for (let j = cell(z0); j < cell(z1); j++) for (let i = cell(x0); i < cell(x1); i++) set(i, j, h); };
    // Fluss mit Böschung, zwei Furten aus Damm
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * CELL - HALF, c = Math.sin(x / 16) * 6;
      for (let j = 0; j < N; j++) {
        const d = Math.abs((j + 0.5) * CELL - HALF - c);
        const ford = Math.abs(Math.abs(x) - 44) < 4;
        if (d < 11 && !ford) grid[j * N + i] = d < 6 ? 1 : d < 8 ? 2 : 3;
      }
    }
    // Schützengraben vor den Hütten und Verbindung nach hinten
    for (let k = 0; k < 8; k++) {
      const x = -72 + k * 18, z = k % 2 ? 30 : 26;
      paint(x, z, x + 18, z + 2, 0);
      paint(x + 4, z - 2, x + 14, z, 1);
      if (k) paint(x, 26, x + 2, 32, 0);
    }
    for (const x of [-56, -20, 16, 52]) paint(x, 30, x + 2, 52, 0);
    for (const x of [-56, -20, 16, 52]) { paint(x, 52, x + 2, 54, 1); paint(x, 54, x + 2, 56, 2); paint(x, 56, x + 2, 58, 3); }
    // Schützenlöcher und Schneewehen
    const roll = dice(1939);
    for (let n = 0; n < 44; n++) {
      const i = Math.floor(roll(2, N - 3)), j = cell(roll(14, 84)), up = n % 3 === 0;
      const r = up ? 2 : 1;
      let free = true;
      for (let b = -r - 1; b <= r + 1; b++) for (let a = -r - 1; a <= r + 1; a++) if (i + a < 0 || i + a >= N || j + b >= N || grid[(j + b) * N + i + a] !== 4) free = false;
      if (!free || (Math.abs((i + 0.5) * CELL - HALF) < 52 && j > cell(70))) continue;
      if (up) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const d = Math.hypot(a, b); if (d < 2.5) set(i + a, j + b, d < 1.3 ? 6 : 5); }
      else { set(i, j, 1); set(i + 1, j, 1); set(i, j + 1, 2); set(i + 1, j + 1, 2); }
    }
    return grid;
  }
  function whiteout(w) {
    const { HALF, N, CELL, UNIT, TOP } = SNOW;
    const grid = snowGrid();
    const at = (x, z) => { const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? TOP : grid[j * N + i] * UNIT; };
    const k = kit(w, 77, at);
    const { roll } = k;
    const tint = dice(3);
    const ice = (j) => Math.abs((j + 0.5) * CELL - HALF) < 20;
    terraces(w, grid, N, CELL, UNIT, (h, i, j) => (h === 1 ? (ice(j) ? 0x9fc3d4 : 0x8b7c6a) : h < 4 ? 0xb9c6cf : [0xdde6ec, 0xe6edf1, 0xd3dee6][Math.floor(tint(0, 3))]));
    w.addFloor(0x6c6054, 0x655a4f, 0xd3dee6);
    for (const s of [1, -1]) {
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      for (const [x, z, W, D, floors, roof] of [[-38, 44, 12, 12, 1, true], [34, 46, 12, 12, 2, true], [-2, 44, 12, 12, 2, false], [68, 42, 12, 12, 1, true], [-70, 46, 10, 12, 1, true], [-32, 70, 14, 12, 1, true], [32, 72, 14, 12, 1, true]]) k.house(s * x, s * z, s, { W, D, floors, roof, wall: 0x6a4e37, trim: 0x4c3a27 });
      for (let q = 0; q < 8; q++) {
        const x = -72 + q * 18, z = q % 2 ? 30 : 26;
        for (const e of [6, 9, 12]) w.posts.push([s * (x + e), s * (z - 1), UNIT, yaw, side]);
        k.bags(s * (x + 9), s * (z - 2.3), 8, 0.5, 0.28, TOP);
      }
      for (const [x, z] of [[-27, 23.6], [45, 23.6]]) {
        w.mgs.push([s * x, TOP, s * z, yaw]);
        for (const e of [-1, 1]) k.bags(s * (x + e * 1.8), s * (z - 0.7), 1.1, 1.1, 0.9, TOP);
      }
      k.tower(s * -10, s * 62, s);
      k.tower(s * 54, s * 62, s);
      w.guns.push([s * 6, TOP, s * 78, yaw]);
      k.bags(s * 6, s * 72, 7, 0.8, 0.84);
      k.wreck(s * 44, s * 13, s, 0x6d7478);
      k.car(s * -44, s * 14, true, 0x59626a);
      k.car(s * 14, s * 60, false, 0x4f5a4a);
      for (const x of [-80, -62, -30, -8, 20, 60]) k.wire(s * x, s * (x + 8), s * 19);
      for (const [x, z, sx] of [[-24, 15, 5], [10, 16, 5], [30, 14, 5], [-60, 15, 5], [66, 16, 5]]) { if (at(s * x, s * z) === TOP) { k.bags(s * x, s * z, sx, 0.7, 1.12); w.posts.push([s * x, s * (z + 1.4), TOP, yaw, 2]); } }
      for (const [x, z] of [[-44, 60], [20, 66], [-22, 78], [46, 78], [-6, 56]]) w.crate(s * x, s * z, 1.2, at(s * x, s * z));
      for (const [x, z] of [[-26, 56], [20, 54]]) {   // Lagerfeuer am Holzstapel
        k.smoke(s * x, s * z);
        for (let q = 0; q < 6; q++) k.prop(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 6), 0x5c4630, s * (x + 2.4 + (q % 3) * 0.34 + (q > 2 ? 0.17 : 0)), TOP + 0.17 + (q > 2 ? 0.3 : 0), s * z, [Math.PI / 2, 0, 0], true);
      }
      k.lamp(s * -4, s * 70, s);
    }
    // Abgeschossenes Flugzeug auf dem Eis: Mitte der Map
    k.prop(new THREE.CylinderGeometry(1.5, 1.1, 15, 9), 0x6b7378, 0, 1.5, 0, [Math.PI / 2 - 0.05, 0, 0.5], true);
    k.prop(k.B(17, 0.3, 2.8), 0x5d656a, 0.6, 1.5, 1, [0, 0.5, 0.16], true);
    k.prop(k.B(0.25, 2.6, 2), 0x5d656a, 3.4, 3, 6.2, [0, 0.5, 0], true);
    for (const [x, z, sx, sz] of [[0, 0, 3, 4], [-2, -4, 3, 4], [2, 4, 3, 4]]) k.collider(x, 0.4, z, sx, 2.2, sz);
    k.smoke(-3, -8);
    for (let n = 0, tries = 0; n < 75 && tries < 900; tries++) {
      const x = roll(-87, 87), z = roll(13, 87);
      const clear = [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([a, b]) => at(x + a, z + b) === TOP);
      if (!clear || (Math.abs(x) < 50 && z > 76) || w.colliders.some((b) => b.min.y >= TOP - 0.3 && x > b.min.x - 1.6 && x < b.max.x + 1.6 && z > b.min.z - 1.6 && z < b.max.z + 1.6)) continue;
      for (const s of [1, -1]) k.pine(s * x, s * z, true);
      n++;
    }
    drums(w, 7, 39, at);
    border(w, HALF, 6, 0xc3ced6);
    w.addScenery([0x8a98a6, 0x7b8896]);
  }

  // ---------- FRONTLINE, zusätzliche Kulisse nur in der Kriegssimulation (world.extra) ----------
  function frontline(w) {
    const { layout, kept, HALF, TOP } = FPS.frontline;
    const { grid } = layout();
    const N = HALF;   // 2-m-Felder: 240 m / 2
    const at = (x, z) => { const i = Math.floor((x + HALF) / 2), j = Math.floor((z + HALF) / 2); return i < 0 || j < 0 || i >= N || j >= N ? TOP : grid[j * N + i] * 0.4; };
    const k = kit(w, 1917, at);
    const { roll } = k;
    /** Rechteck auf unberührtem Boden ohne andere Bauteile? */
    const free = (x, z, W, D) => {
      for (let a = -W / 2; a <= W / 2; a++) for (let b = -D / 2; b <= D / 2; b++) if (at(x + a, z + b) !== TOP || kept(x + a, z + b)) return false;
      return Math.abs(x) + W / 2 < HALF - 2 && Math.abs(z) + D / 2 < HALF - 2 && !w.colliders.some((b) => b.max.y > TOP + 0.05 && b.max.x > x - W / 2 && b.min.x < x + W / 2 && b.max.z > z - D / 2 && b.min.z < z + D / 2);
    };
    /** Nächster freier Platz um einen Wunschpunkt, für beide Seiten zugleich. */
    const place = (x, z, W, D, build) => {
      for (let r = 0; r < 14; r++) for (let q = 0; q < 8; q++) {
        const px = Math.round(x + Math.cos(q * 0.785) * r), pz = Math.round(z + Math.sin(q * 0.785) * r);
        if (!free(px, pz, W, D) || !free(-px, -pz, W, D)) continue;
        build(px, pz, 1); build(-px, -pz, -1);
        return true;
      }
      return false;
    };
    // Kirche, Gutshaus und Beobachtungsturm hinter der ersten Linie
    place(-104, 48, 13, 13, (x, z, s) => k.house(x, z, s, { W: 12, D: 12, floors: 3, wall: 0xb8ab90, trim: 0x7a6658, y: TOP }));
    place(104, 72, 13, 13, (x, z, s) => k.house(x, z, s, { W: 12, D: 12, floors: 2, roof: false, wall: 0x9a5a45, trim: 0x6d5236, y: TOP }));
    place(-40, 110, 13, 13, (x, z, s) => k.house(x, z, s, { W: 12, D: 12, floors: 1, wall: 0x6d5236, trim: 0x4c3a27, y: TOP }));
    place(26, 74, 6, 18, (x, z, s) => k.tower(x, z - s * 4, s, TOP));
    // Abgestürzter Doppeldecker, ausgebrannte Lastwagen, Wracks und Feuer im Niemandsland
    place(-44, 16, 8, 8, (x, z, s) => {
      k.prop(new THREE.CylinderGeometry(0.5, 0.22, 6, 7), 0x6b5a3a, x, TOP + 1, z, [Math.PI / 2 - 0.35 * s, 0, 0.3], true);
      for (const h of [0.7, 1.9]) k.prop(k.B(8, 0.1, 1.3), 0x7d6a45, x, TOP + h, z - s * 1.4, [0.2 * s, 0.2, 0.24], true);
      k.prop(k.B(0.12, 2.6, 0.24), 0x4c3a27, x, TOP + 1, z - s * 3.4, [0, 0, 0.8]);
      k.collider(x, TOP, z, 2.4, 1.6, 4);
      k.smoke(x + 2.6, z + 2, TOP);
    });
    for (const [x, z] of [[40, 12], [-20, 54], [70, 56], [-70, 74]]) place(x, z, 5, 6, (px, pz) => k.car(px, pz, true, 0x4d5a3c, TOP));
    for (const [x, z] of [[-60, 8], [60, 46]]) place(x, z, 5, 8, (px, pz, s) => k.wreck(px, pz, s, 0x5d5a40));
    for (const [x, z] of [[14, 20], [-84, 20], [88, 40]]) place(x, z, 3, 3, (px, pz) => k.smoke(px, pz, TOP));
    // Telegrafenmasten mit durchhängendem Draht
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) {
      const x = s * (-100 + i * 25), z = s * 82;
      if (at(x, z) !== TOP) continue;
      w.box(x, TOP, z, 0.22, 6.2, 0.22, 0x4c3a27);
      k.prop(k.B(1.6, 0.12, 0.12), 0x4c3a27, x, TOP + 5.8, z, [0, 0, roll(-0.15, 0.15)]);
      if (i < 8) for (const q of [0, 1]) k.prop(k.B(12.6, 0.03, 0.03), 0x2b2826, x + s * (6.25 + q * 12.5), TOP + 5.45, z, [0, 0, (q ? 1 : -1) * s * 0.05]);
    }
    // Lazarettzelt mit Kisten und Feldgräber (Gewehr mit Helm)
    place(60, 108, 9, 11, (x, z, s) => {
      for (const e of [-1, 1]) { w.box(x + e * 3.4, TOP, z, 0.2, 1.7, 8, 0xc9bda0); k.prop(k.B(4.3, 0.12, 8.6), 0xd9d2c0, x + e * 1.9, TOP + 2.35, z, [0, 0, -e * 0.42], true); }
      k.deco(x, TOP + 2.2, z - s * 4.32, 1.2, 0.4, 0.05, 0xb3261e); k.deco(x, TOP + 1.8, z - s * 4.32, 0.4, 1.2, 0.05, 0xb3261e);
      for (const b of [-2.4, 0, 2.4]) w.box(x - 2.2, TOP, z + b, 1, 0.5, 1.9, 0x6d5236);
      w.crate(x + 2.2, z + 2, 0.9, TOP);
    });
    for (let n = 0; n < 26; n++) {
      const x = roll(-100, 100), z = roll(40, 114);
      if (!free(Math.round(x), Math.round(z), 2, 2)) continue;
      for (const s of [1, -1]) {
        k.prop(k.B(0.07, 1.1, 0.07), 0x33302b, s * x, TOP + 0.5, s * z, [roll(-0.15, 0.15), 0, roll(-0.15, 0.15)]);
        k.prop(new THREE.SphereGeometry(0.17, 7, 4, 0, 6.3, 0, 1.6), 0x4d5a3c, s * x, TOP + 1.02, s * z);
      }
    }
    // Laternen in den Unterständen
    for (const s of [1, -1]) for (const [x, z] of [[-58, 63], [4, 63], [60, 63], [-40, 101], [0, 101], [40, 101]]) k.lantern(s * x, 2.05, s * z);
    FPS.warkit.drums(w, 12, 1918, (x, z) => (kept(x, z) ? Math.sin(x * 9) * 9 : at(x, z)));   // unebener Boden: dort steht kein Fass
  }

  // ---------- IRON VALLEY: abgestürzter Bomber, Artilleriestellung, Straßensperren, Feldlager (nur Kriegssimulation) ----------
  function valley(w) {
    const at = (x, z) => w.terrain.height(x, z);
    const k = kit(w, 1943, at);
    const { roll } = k;
    const slope = (x, z, r) => { const hs = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => at(x + a, z + b)); return Math.max(...hs) - Math.min(...hs); };
    const free = (x, z, r, steep) => Math.abs(x) < 190 && Math.abs(z) < 190 && slope(x, z, r) < steep
      && FPS.valley.roadGap(x, z) > r + 4 && !w.posts.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 1.5)
      && !w.colliders.some((b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r)
      && !w.breakables.list.some((i) => Math.hypot(i.at.x - x, i.at.z - z) < r + 1);
    /** Nächster freier, flacher Platz um einen Wunschpunkt, für beide Seiten zugleich. */
    const place = (x, z, r, steep, build) => {
      for (let d = 0; d < 26; d += 2) for (let q = 0; q < 8; q++) {
        const px = x + Math.cos(q * 0.785) * d, pz = z + Math.sin(q * 0.785) * d;
        if (free(px, pz, r, steep) && free(-px, -pz, r, steep)) { build(px, pz, 1); build(-px, -pz, -1); return true; }
      }
      return false;
    };
    const tube = (r0, r1, len) => new THREE.CylinderGeometry(r0, r1, len, 9).rotateX(Math.PI / 2);
    // Abgestürzter Bomber: Rumpf in zwei Teilen, abgerissene Tragfläche, Leitwerk
    place(74, 96, 7, 2.6, (x, z, s) => {
      const y = at(x, z);
      k.prop(tube(1.5, 1.25, 9), 0x59633f, x, y + 1.1, z, [0.05, 0.3 * s, 0], true);
      k.prop(tube(0.9, 1.5, 2.4), 0x7f8b93, x - s * 1.7, y + 1.0, z - 5.4, [0.05, 0.3 * s, 0], true);
      k.prop(tube(1.2, 0.5, 6), 0x59633f, x + 3.6 * s, at(x + 3.6 * s, z + 9) + 0.8, z + 9, [-0.12, 0.7 * s, 0], true);
      k.prop(k.B(11, 0.3, 2.6), 0x4e5838, x + 5.5 * s, at(x + 5.5 * s, z - 1) + 0.9, z - 1, [0, 0.5 * s, s * 0.16], true);
      k.prop(k.B(0.25, 3.2, 1.8), 0x4e5838, x + 5.2 * s, at(x + 5.2 * s, z + 11) + 1.8, z + 11, [0.2, 0.7 * s, 0.2], true);
      for (const d of [3, 7]) { k.prop(tube(0.6, 0.45, 2.2), 0x33363a, x + d * s, at(x + d * s, z - 2) + 1.1, z - 2.2, [0, 0.5 * s, 0], true); k.prop(k.B(0.18, 3, 0.06), 0x1b1c1f, x + d * s, at(x + d * s, z - 3.4) + 1.1, z - 3.5, [0, 0.5 * s, 0.6]); }
      k.collider(x, y - 0.5, z, 3, 3, 9);
      k.collider(x + 3.6 * s, at(x + 3.6 * s, z + 9) - 0.5, z + 9, 3, 2.3, 4.6);
      k.smoke(x - 2.4 * s, z - 1);
    });
    // Artilleriestellung: Geschütz im Sandsackring, Munition daneben
    place(-70, 128, 5, 1.8, (x, z, s) => {
      const y = at(x, z), yaw = s > 0 ? 0 : Math.PI;
      w.guns.push([x, y, z, yaw]);
      k.bags(x, z - 3.6 * s, 6, 0.7, 0.8);
      k.bags(x - 3.6, z, 0.7, 4.4, 0.9);
      k.bags(x + 3.6, z, 0.7, 4.4, 0.9);
      w.crate(x + 2, z + 3.4 * s, 0.9, at(x + 2, z + 3.4 * s) - 0.05);
      for (let i = 0; i < 6; i++) k.prop(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 7), 0xb98a3a, x - 1.8 + i * 0.26, at(x, z + 3.2 * s) + 0.35, z + 3.2 * s);
    });
    // MG-Nester an den Zufahrten zum Dorf
    for (const [x, z] of [[-22, 48], [54, 36]]) {
      place(x, z, 3, 1.4, (px, pz, s) => {
        w.mgs.push([px, at(px, pz), pz, s > 0 ? 0 : Math.PI]);
        k.bags(px, pz - 1.3 * s, 4.4, 0.7, 0.85);
        k.bags(px - 2.2, pz + 0.2 * s, 0.7, 2.4, 0.85);
        k.bags(px + 2.2, pz + 0.2 * s, 0.7, 2.4, 0.85);
      });
    }
    // Wachtürme, Zelte, Wracks, Rauch, Panzersperren und Draht
    place(92, 74, 6, 1.6, (x, z, s) => k.tower(x, z - 4 * s, s, at(x, z)));
    for (const [x, z] of [[-24, 128], [-34, 134], [112, 138]]) {
      place(x, z, 4, 1.4, (px, pz) => {
        const y = at(px, pz);
        for (const e of [-1, 1]) { k.prop(k.B(3.3, 0.1, 5.4), 0x5d623f, px + e * 1.25, y + 1.35, pz, [0, 0, -e * 0.95], true); k.collider(px + e * 2.1, y - 0.3, pz, 0.4, 1.4, 5.4); }
        k.prop(k.B(1, 0.25, 2), 0x4c3a27, px, y + 0.2, pz);
      });
    }
    for (const [x, z] of [[-40, 48], [60, 84], [-100, 112], [140, 96]]) place(x, z, 4.5, 1.8, (px, pz, s) => { k.wreck(px, pz, s, 0x5d5a40); if (x > 0) k.smoke(px + 3, pz); });
    for (const [x, z] of [[24, 48], [-60, 40], [100, 24], [-150, 84]]) place(x, z, 3, 1.4, (px, pz) => k.car(px, pz, true, 0x4d5a3c));
    for (let n = 0; n < 16; n++) place(roll(-150, 150), roll(30, 150), 1.2, 0.8, (x, z) => k.hedgehog(x, z));
    for (const [x, z] of [[-30, 56], [40, 56], [-104, 58], [88, 48]]) place(x, z, 5, 1.2, (px, pz) => k.wire(px - 4, px + 4, pz));
    for (let n = 0; n < 22; n++) {   // Granattrichter
      const x = roll(-170, 170), z = roll(20, 170), r = roll(1.4, 3);
      if (!free(x, z, r, 1.2) || !free(-x, -z, r, 1.2)) continue;
      for (const s of [1, -1]) {
        const slab = k.prop(new THREE.CylinderGeometry(r, r, 0.08, 11), 0x3a3128, x * s, at(x * s, z * s) + 0.03, z * s);
        const e = 0.6, hx = at(x * s + e, z * s) - at(x * s - e, z * s), hz = at(x * s, z * s + e) - at(x * s, z * s - e);
        slab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-hx / (2 * e), 1, -hz / (2 * e)).normalize());
      }
    }
    FPS.warkit.drums(w, 12, 1944, at);
  }

  Object.assign(FPS.MAPS, {
    city: {
      name: 'DEAD CITY', sim: true, step: 'stone',
      info: 'REALISTIC only: house-to-house fighting on 160 × 160 m. 24 buildings you can enter, stairs up to four floors, windows, rubble and burning streets.',
      half: 80, sky: 0x8f8a84, fog: [25, 150], sides: true, weather: 'ash',
      spawns: [[0, 74, 0], [0, -74, Math.PI], [38, 72, 0], [-38, -72, Math.PI], [-42, 72, 0], [42, -72, Math.PI]],
      zone: [0, 0, 0, 7],
      packs: [[-20, 26], [20, -26], [45, 24, STOREY], [-45, -24, STOREY], [0, 56], [0, -56], [-36, 0], [36, 0]],
      madVehicles: [['tank', 32, 72, 0, 0], ['tank', -32, -72, Math.PI, 1], ['jeep', -24, 72, 0, 0], ['jeep', 24, -72, Math.PI, 1]],
      build: city, targets: {}
    },
    beach: {
      name: 'BLACK BEACH', sim: true, old: true,
      info: 'REALISTIC only: Red storms the beach from landing craft, Blue holds the bunkers and the village on the cliff. 180 × 180 m.',
      half: 90, sky: 0x98a5ad, fog: [50, 220], sides: true, weather: 'storm', low: 1,
      spawns: [[0, 78, 0], [0, -84, Math.PI, 2], [30, 78, 0], [-40, -86, Math.PI, 2], [-30, 78, 0], [44, -84, Math.PI, 2], [60, 78, 0], [18, -82, Math.PI, 2]],
      zone: [0, -30, 2, 7],
      packs: [[-46, -34, 2], [42, -34, 2], [0, 70], [-12, 13, 1.2], [50, 15, 1.2], [22, -68, 2]],
      madVehicles: [['tank', 15, 66, 0, 0], ['jeep', -45, 66, 0, 0], ['heli', 45, 66, 0, 0], ['tank', 6, -78, Math.PI, 1], ['heli', -80, -78, Math.PI, 1]],
      build: beach, targets: {}
    },
    whiteout: {
      name: 'WHITEOUT', sim: true, step: 'snow', old: true,
      info: 'REALISTIC only: winter night at a frozen river. Flares light up the forest every now and then – L switches your night vision. 180 × 180 m.',
      half: 90, sky: 0x46566e, fog: [18, 120], sides: true, weather: 'snow', low: 1.2, night: 0.72, flood: 1.35,
      spawns: [[0, 84, 0, 1.6], [0, -84, Math.PI, 1.6], [34, 84, 0, 1.6], [-34, -84, Math.PI, 1.6], [-34, 84, 0, 1.6], [34, -84, Math.PI, 1.6]],
      zone: [7, 0, 0.4, 7],   // neben dem Wrack, nicht darin
      packs: [[-38, 46, 1.6], [38, -46, 1.6], [34, 48, 1.6], [-34, -48, 1.6], [16, 40], [-16, -40], [-44, 0, 1.6], [44, 0, 1.6]],
      madVehicles: [['tank', -46, 82, 0, 0], ['tank', 46, -82, Math.PI, 1], ['heli', 58, 82, 0, 0], ['heli', -58, -82, Math.PI, 1]],
      build: whiteout, targets: {}
    }
  });
  FPS.MAPS.valley.extra = valley;
  FPS.MAPS.frontline.extra = frontline;
  FPS.MAPS.frontline.old = true;   // Bots der Kriegssimulation tragen dort alte Waffen
})();
