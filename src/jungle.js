// GREEN HELL (nur REALISTIC, MAYHEM & Co.): Dschungel mit Fluss, Tempelinsel, Reisfeldern, Dörfern und Tunneln, 180 × 180 m.
// Büsche verdecken wirklich: world.leafy() nimmt auch den Bots die Sicht. Kugeln fliegen hindurch.
(() => {
  const { kit, terraces, dice, drums } = FPS.warkit;
  const HALF = 90, CELL = 2, N = 90, UNIT = 0.4, TOP = 1.6;
  const WATER = new THREE.MeshStandardMaterial({ color: 0x3f7a78, transparent: true, opacity: 0.8, roughness: 0.2, metalness: 0.1 });
  const BAMBOO = 0x9a8550, THATCH = 0x8a7440, STONE = 0x7c8270, MOSS = 0x5f6f4a;
  const cell = (v) => Math.floor((v + HALF) / CELL);
  /** Mitte des Flusses; ungerade Funktion, damit beide Seiten gleich sind. */
  const river = (x) => 9 * Math.sin(x / 17);
  console.assert(Math.abs(river(20) + river(-20)) < 1e-9, 'jungle: both banks alike');

  /** Höhen in Stufen von 0,4 m: 4 = Boden, 0 = Graben, 1 = Flussbett. */
  function heights() {
    const grid = new Uint8Array(N * N).fill(4);
    const set = (i, j, h) => { if (i >= 0 && j >= 0 && i < N && j < N) { grid[j * N + i] = h; grid[(N - 1 - j) * N + N - 1 - i] = h; } };
    const paint = (x0, z0, x1, z1, h) => { for (let j = cell(z0); j < cell(z1); j++) for (let i = cell(x0); i < cell(x1); i++) set(i, j, h); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, r = Math.hypot(x, z);
      const d = Math.min(Math.abs(z - river(x)) - 6, Math.abs(r - 13.5) - 3.5);   // um die Tempelinsel teilt sich der Fluss
      if (r < 10) continue;
      if (d < 4) set(i, j, d < 0 ? 1 : d < 2 ? 2 : 3);
    }
    // Reisfelder: flache Becken mit Dämmen dazwischen
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) paint(46 + a * 12, 42 + b * 12, 56 + a * 12, 52 + b * 12, 3);
    // Graben vor dem Dorf, dahinter zwei überdachte Tunnel
    for (let k = 0; k < 6; k++) {
      const x = -62 + k * 18, z = k % 2 ? 32 : 28;
      paint(x, z, x + 18, z + 2, 0);
      paint(x + 4, z - 2, x + 14, z, 1);
      if (k) paint(x, 28, x + 2, 34, 0);
    }
    for (const x of [-46, 8]) { paint(x, 32, x + 2, 62, 0); paint(x, 62, x + 2, 64, 1); paint(x, 64, x + 2, 66, 2); paint(x, 66, x + 2, 68, 3); }
    return grid;
  }

  function jungle(w) {
    const grid = heights();
    const at = (x, z) => { const i = cell(x), j = cell(z); return i < 0 || j < 0 || i >= N || j >= N ? TOP : grid[j * N + i] * UNIT; };
    const k = kit(w, 1968, at);
    const { roll, prop, B } = k;
    const tint = dice(5);
    terraces(w, grid, N, CELL, UNIT, (h, i, j) => (h < 3 ? 0x5a4f38 : h === 3 && j > 60 ? 0x66703a : [0x4d6135, 0x546a3a, 0x475a32, 0x5b6b3c][Math.floor(tint(0, 4))]));
    w.addFloor(0x4a4030, 0x463c2d, 0x4d6135);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 44).rotateX(-Math.PI / 2), WATER);
    water.position.y = 0.72;
    w.root.add(water);

    const hut = (x, z, s) => {   // Bambushütte 6 × 6 m, Türen nach vorn und hinten, Fenster an den Seiten
      const wall = (dx, dz, sx, sz, y, h) => w.box(x + dx, TOP + y, z + dz, sx, h, sz, BAMBOO);
      for (const e of [-1, 1]) {
        for (const q of [-1, 1]) wall(q * 2, e * 2.9, 2, 0.16, 0, 2.3);
        wall(e * 2.9, -2, 0.16, 2, 0, 2.3); wall(e * 2.9, 2, 0.16, 2, 0, 2.3); wall(e * 2.9, 0, 0.16, 2, 0, 0.9);
        w.posts.push([x + e * 1.9, z, TOP, e > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? 0 : 1]);
      }
      prop(new THREE.ConeGeometry(5.2, 2.6, 4).rotateY(Math.PI / 4), THATCH, x, TOP + 3.5, z, [0, 0, 0], true);
      k.collider(x, TOP + 2.3, z, 6.4, 0.7, 6.4);
      w.box(x - 2 * s, TOP, z + 2 * s, 1, 0.45, 1.6, 0x6d5236);
      k.lantern(x + 2.4 * s, TOP + 1.9, z - 2.4 * s);
    };
    const palm = (x, z) => {
      const y = at(x, z), h = roll(6, 9), a = roll(0, 6.28), lean = roll(0.04, 0.16);
      prop(new THREE.CylinderGeometry(0.14, 0.24, h, 6), 0x6a5a40, x + Math.sin(lean) * h / 2, y + h / 2, z, [0, 0, -lean], true);
      for (let q = 0; q < 7; q++) prop(B(0.5, 0.06, 3.2).translate(0, 0, 1.5), q % 2 ? 0x4f7a34 : 0x5d8a3c, x + Math.sin(lean) * h, y + h, z, [0.45, a + q * 0.9, 0]);
      k.collider(x, y, z, 0.45, h * 0.7, 0.45);
    };
    const giant = (x, z) => {   // Urwaldriese mit Brettwurzeln
      const y = at(x, z), h = roll(12, 17);
      prop(new THREE.CylinderGeometry(0.4, 0.7, h, 7), 0x4d4030, x, y + h / 2, z, [0, 0, 0], true);
      for (let q = 0; q < 4; q++) prop(B(0.22, 1.8, 1.7), 0x4d4030, x + Math.sin(q * 1.57) * 0.8, y + 0.5, z + Math.cos(q * 1.57) * 0.8, [0.5, q * 1.57, 0]);
      for (let q = 0; q < 4; q++) prop(new THREE.IcosahedronGeometry(roll(2.6, 4), 0).scale(1, 0.55, 1), [0x35502a, 0x3d5c2f, 0x2e4826][q % 3], x + roll(-2.4, 2.4), y + h - roll(0, 3), z + roll(-2.4, 2.4), [0, roll(0, 3), 0]);
      for (let q = 0; q < 2; q++) prop(B(0.05, roll(4, 8), 0.05), 0x55703a, x + roll(-2, 2), y + h - 5, z + roll(-2, 2));
      k.collider(x, y, z, 1.1, h * 0.8, 1.1);
    };
    const bush = (x, z) => {
      const y = at(x, z), r = roll(1.1, 1.7);
      for (let q = 0; q < 3; q++) prop(new THREE.IcosahedronGeometry(r * roll(0.6, 0.85), 0), [0x476b30, 0x3f5f2c, 0x557a38][q], x + roll(-0.5, 0.5) * r, y + r * roll(0.45, 0.75), z + roll(-0.5, 0.5) * r, [roll(0, 3), roll(0, 3), 0]);
      w.bushes.push([x, y + r * 0.6, z, r]);
    };
    const fern = (x, z) => { const y = at(x, z), a = roll(0, 3); for (let q = 0; q < 4; q++) prop(B(0.16, 0.04, 0.9).translate(0, 0, 0.42), q % 2 ? 0x5f8a3e : 0x4c7332, x, y + 0.08, z, [-0.65, a + q * 1.57, 0]); };

    // Tempelruine auf der Insel: Sockel, Säulen, halbes Dach, Steinkopf
    for (const s of [1, -1]) {
      for (const [x, z] of [[4, -4], [4, 0], [4, 4]]) { w.box(s * x, TOP, s * z, 0.8, z === 4 ? 1.6 : 3.4, 0.8, STONE); k.deco(s * x, TOP, s * z, 1.1, 0.3, 1.1, MOSS); }
      w.box(s * 4, TOP + 3.4, s * -2, 1, 0.5, 5.2, STONE);
      w.box(s * 1.5, TOP, s * 5.4, 3, 1.1, 0.7, MOSS);
      k.rubble(s * 6.4, s * 5.4, 1.4, STONE, TOP);
      prop(new THREE.CylinderGeometry(0.42, 0.42, 3, 8), STONE, s * -1.2, TOP + 0.42, s * -6.2, [0, 0.5, Math.PI / 2], true);
      k.collider(s * -1.2, TOP, s * -6.2, 2.6, 0.8, 1.4);
    }
    w.box(0, TOP, 0, 2, 1.8, 2, STONE);
    prop(new THREE.IcosahedronGeometry(1.2, 0), MOSS, 0, TOP + 2.7, 0, [0.2, 0.4, 0], true);

    for (const s of [1, -1]) {
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      for (const [x, z] of [[-34, 46], [-22, 56], [-60, 52], [22, 46], [32, 60], [-6, 48]]) hut(s * x, s * z, s);
      k.tower(s * -14, s * 68, s);
      // Tunneldecken: alle 6 m ein Lichtloch
      for (const x of [-45, 9]) for (let z = 39; z < 60; z += 7) w.box(s * x, 2, s * z, 2.4, 0.3, 5, 0x5a4a30);
      // Schützenstände im Graben
      for (let q = 0; q < 6; q++) {
        const x = -62 + q * 18, z = q % 2 ? 32 : 28;
        for (const e of [6, 9, 12]) w.posts.push([s * (x + e), s * (z - 1), UNIT, yaw, side]);
        k.bags(s * (x + 9), s * (z - 2.3), 8, 0.5, 0.28, TOP);
      }
      for (const [x, z] of [[-35, 25.6], [19, 25.6]]) {
        w.mgs.push([s * x, TOP, s * z, yaw]);
        for (const e of [-1, 1]) k.bags(s * (x + e * 1.8), s * (z - 0.7), 1.1, 1.1, 0.9, TOP);
      }
      w.guns.push([s * 6, TOP, s * 78, yaw]);
      // Bambusbrücken über den Fluss
      for (const x of [34, 66]) {
        const z = river(x);
        w.box(s * x, TOP - 0.2, s * z, 2.4, 0.2, 22, BAMBOO);
        for (const e of [-1, 1]) { prop(B(0.1, 0.1, 21), 0x7d6a3e, s * x + e * 1.15, TOP + 0.9, s * z); for (let q = -2; q <= 2; q++) prop(B(0.1, 2.4, 0.1), 0x7d6a3e, s * x + e * 1.15, TOP - 0.2, s * z + q * 5); }
      }
      // Abgestürzter Hubschrauber und Wrack am Ufer
      k.wreck(s * -58, s * 20, s, 0x4f5a3a);
      for (const [x, z] of [[14, 22], [-26, 20], [50, 24], [74, 30]]) if (at(s * x, s * z) === TOP) { k.bags(s * x, s * z, 4, 0.7, 1.12); w.posts.push([s * x, s * (z + 1), TOP, yaw, 2]); }
      for (const [x, z] of [[-30, 66], [16, 66], [44, 72], [-52, 74]]) w.crate(s * x, s * z, 1.2, TOP);
      for (let q = 0; q < 3; q++) k.smoke(s * [-28, 40, 70][q], s * [50, 66, 36][q], TOP);
      // Reispflanzen in den Becken
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) for (let q = 0; q < 16; q++) prop(B(0.05, 0.6, 0.05), 0x8aa04a, s * (47 + a * 12 + (q % 4) * 2.6), 1.5, s * (43 + b * 12 + Math.floor(q / 4) * 2.6), [roll(-0.2, 0.2), 0, roll(-0.2, 0.2)]);
    }

    drums(w, 7, 68, at);
    /** Platz für eine Pflanze: ebener Boden, r Meter Abstand zu allem Gebauten. */
    const clear = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => at(x + a, z + b) === TOP)
      && !w.colliders.some((b) => b.max.y > TOP + 0.05 && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r)
      && !w.posts.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 0.6);
    const plant = (count, r, build, back = 86) => {
      for (let n = 0, tries = 0; n < count && tries < count * 14; tries++) {
        const x = roll(-86, 86), z = roll(8, back);
        if ((Math.abs(x) < 62 && z > 74) || !clear(x, z, r)) continue;
        build(x, z); build(-x, -z);
        n++;
      }
    };
    plant(34, 1.9, giant);
    plant(44, 1.4, palm);
    plant(70, 0.9, bush);
    plant(130, 0.3, fern);
    for (const s of [1, -1]) {
      w.box(0, 0, s * (HALF + 1.5), HALF * 2 + 6, 7, 3, 0x3c5230);
      w.box(s * (HALF + 1.5), 0, 0, 3, 7, HALF * 2, 0x3c5230);
    }
    w.addScenery([0x3f5a38, 0x4a6540]);
  }

  FPS.MAPS.jungle = {
    name: 'GREEN HELL', sim: true, step: 'soil',
    info: 'REALISTIC only: monsoon jungle, 180 × 180 m. A temple island in the river, villages, rice paddies and covered tunnels. Bushes hide you from everyone, bots included.',
    half: HALF, sky: 0x7f9180, fog: [14, 105], sides: true, weather: 'storm', low: 1.2, flood: 1.35,
    spawns: [[0, 84, 0, TOP], [0, -84, Math.PI, TOP], [34, 84, 0, TOP], [-34, -84, Math.PI, TOP], [-34, 84, 0, TOP], [34, -84, Math.PI, TOP]],
    zone: [2.4, 0, TOP, 7],
    packs: [[-34, 46, TOP], [34, -46, TOP], [22, 46, TOP], [-22, -46, TOP], [34, 14, TOP], [-34, -14, TOP]],
    madVehicles: [['tank', -46, 82, 0, 0], ['tank', 46, -82, Math.PI, 1], ['heli', 54, 82, 0, 0], ['heli', -54, -82, Math.PI, 1]],
    build: jungle, targets: {}
  };
})();
