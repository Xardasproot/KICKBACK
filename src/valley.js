// IRON VALLEY (400 × 400 m): offene Hügel-Map für CONQUEST mit Dorf, zwei Höfen, zwei Funkhügeln, Wäldern und Straßen.
// Alles ist punktsymmetrisch: Süden (z > 0) = Rot, Norden = Blau.
(() => {
  const { flat, clamp, smooth, lerp } = FPS.util;
  const HALF = 200;
  const EDGE = 260;          // so weit reicht das Gelände (die Berge am Rand sind nur Kulisse)
  const noise = FPS.terrainNoise;
  const DECO = { collide: false, solid: false };

  // Ebene Flächen: [x, z, Radius, Höhe, Übergang]
  const PADS = [[0, 0, 40, 0, 26], [-125, 15, 26, 2, 20], [-50, 85, 13, 10, 30], [0, 174, 27, 1, 22], [165, 140, 13, -2.6, 16]];
  const ROADS = [
    [[0, 172], [12, 125], [-8, 70], [0, 30], [0, 0]],
    [[0, 172], [-60, 150], [-110, 95], [-125, 15], [-115, -60], [-75, -135], [0, -172]],
    [[-125, 15], [-60, -8], [0, 0]],
    [[-8, 70], [-34, 80], [-50, 85]]
  ];
  // Laufgräben: [x0, z0, x1, z1]
  const DITCHES = [[-34, 62, -16, 40], [-72, 74, -84, 52], [-96, -4, -78, -26], [30, 60, 52, 48], [-150, 38, -165, 60]];
  const WOODS = [[72, 48, 34, 60], [-165, 100, 30, 44], [165, 62, 26, 30], [48, 128, 20, 22]];   // [x, z, Radius, Bäume]
  const POND = 1;   // Wasserspiegel über der Teichsohle

  function dice(seed) {
    return (a = 0, b = 1) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return a + (seed / 4294967296) * (b - a);
    };
  }

  /** Abstand eines Punkts zu einer Strecke. */
  function gap(x, z, [x0, z0], [x1, z1]) {
    const dx = x1 - x0, dz = z1 - z0;
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
  }
  /** Abstand zur nächsten Straße (samt gespiegelten). */
  function roadGap(x, z) {
    let best = Infinity;
    for (const road of ROADS) {
      for (let i = 1; i < road.length; i++) best = Math.min(best, gap(x, z, road[i - 1], road[i]), gap(-x, -z, road[i - 1], road[i]));
    }
    return best;
  }
  const both = (f) => (x, z) => (f(x, z) + f(-x, -z)) / 2;
  const swell = both((x, z) => noise(x, z, 78, 1) * 8);
  const bumps = both((x, z) => noise(x, z, 27, 2) * 3 + noise(x, z, 9, 3) * 0.5);

  function shape(x, z) {
    let h = swell(x, z) + bumps(x, z);
    const road = 1 - smooth(clamp((roadGap(x, z) - 4) / 9, 0, 1));
    h = lerp(h, swell(x, z) * 0.8, road);
    for (const s of [1, -1]) {
      for (const [px, pz, r, y, fall] of PADS) {
        const w = 1 - smooth(clamp((Math.hypot(x - px * s, z - pz * s) - r) / fall, 0, 1));
        h = lerp(h, y, w);
      }
      for (const [x0, z0, x1, z1] of DITCHES) {
        const d = gap(x * s, z * s, [x0, z0], [x1, z1]);
        if (d < 5) h += d < 1.6 ? -1.5 : d < 2.9 ? -1.5 * (2.9 - d) / 1.3 : 0.55 * (1 - Math.abs(d - 3.7) / 1.3);
      }
    }
    const out = Math.max(Math.abs(x), Math.abs(z)) - 186;
    if (out > 0) h += smooth(clamp(out / 74, 0, 1)) * (44 + noise(x, z, 30, 4) * 16);
    return h;
  }

  const FLAGS = [
    { name: 'A', title: 'WEST FARM', x: -125, z: 15, r: 16 },
    { name: 'B', title: 'SOUTH RADIO', x: -50, z: 85, r: 13 },
    { name: 'C', title: 'VILLAGE', x: 0, z: 0, r: 17 },
    { name: 'D', title: 'NORTH RADIO', x: 50, z: -85, r: 13 },
    { name: 'E', title: 'EAST FARM', x: 125, z: -15, r: 16 }
  ];

  function build(w) {
    const T = w.terrain = new FPS.Terrain(EDGE, 2.5, shape);
    const B = w.breakables;
    const roll = dice(404);
    const y = (x, z) => T.height(x, z);

    // ---------- Boden ----------
    const GRASS = [0x71843f, 0x7a8c46, 0x687a3a];
    for (const mesh of T.meshes((x, z, h, slope, color) => {
      const n = noise(x, z, 14, 6), g = Math.floor((noise(x, z, 3, 7) + 1) * 1.49);
      const road = roadGap(x, z);
      const mirror = Math.max(-1, Math.min(1, noise(x, z, 5, 8)));
      const farm = Math.min(Math.hypot(x + 160, z - 0), Math.hypot(x - 160, z));
      if (Math.hypot(x, z) < 21 + mirror * 2) color.set(0x8f887a);
      else if (road < 3.6 + mirror) color.set(0x8d7650);
      else if (Math.max(Math.abs(x), Math.abs(z)) > 205 && (slope > 0.75 || h > 26)) color.set(h > 34 ? 0xdfe3e6 : 0x7a746a);
      else if (slope > 0.85) color.set(0x6d5f48);
      else if (farm < 24 && slope < 0.5) color.set(Math.floor((x + 400) / 2.5) % 2 ? 0xb39f52 : 0x9b8a45);
      else color.set(n > 0.45 ? 0x8f8f4a : GRASS[g]);
      color.multiplyScalar(1 + noise(x, z, 2.6, 9) * 0.07);
    })) {
      w.root.add(mesh);
      w.solids.push(mesh);
    }
    const water = new THREE.MeshStandardMaterial({ color: 0x3f7f96, transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.2 });
    for (const s of [1, -1]) {
      const pond = new THREE.Mesh(new THREE.CircleGeometry(24, 28).rotateX(-Math.PI / 2), water);
      pond.position.set(165 * s, -2.6 + POND, 140 * s);
      w.root.add(pond);
    }

    // ---------- Bausteine ----------
    /** Feste Form als Kulisse. */
    const prop = (geometry, color, x, py, z, turn = [0, 0, 0], solid = true) => {
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.set(x, py, z);
      mesh.rotation.set(...turn);
      mesh.userData.still = true;
      mesh.castShadow = mesh.receiveShadow = true;
      w.root.add(mesh);
      if (solid) w.solids.push(mesh);
      return mesh;
    };
    const collider = (x, py, z, sx, sy, sz, wire = false) => {
      const box = new THREE.Box3(new THREE.Vector3(x - sx / 2, py, z - sz / 2), new THREE.Vector3(x + sx / 2, py + sy, z + sz / 2));
      box.wire = wire;
      w.colliders.push(box);
    };
    /** Block, der auch am Hang bis in den Boden reicht. */
    const block = (x, z, sx, h, sz, color, lift = 0) => {
      const low = Math.min(...[-1, 1].flatMap((a) => [-1, 1].map((b) => y(x + a * sx / 2, z + b * sz / 2))));
      const top = Math.max(low, y(x, z)) + h + lift;
      return w.box(x, low - 0.4, z, sx, top - low + 0.4, sz, color);
    };
    const bags = (x, z, long, along, h = 1) => {
      const [sx, sz] = along ? [long, 0.7] : [0.7, long];
      block(x, z, sx, h, sz, 0xb9a678);
      const top = y(x, z) + h;
      for (let r = 0; r < 3; r++) for (let p = -long / 2 + 0.4; p < long / 2; p += 0.8) w.box(x + (along ? p : 0), top - 0.3 * (r + 1), z + (along ? 0 : p), along ? 0.74 : 0.84, 0.27, along ? 0.84 : 0.74, (r + Math.round(p * 5)) % 2 ? 0xc4b286 : 0xa9966a, DECO);
    };
    /** Bretterzaun oder Steinmauer: Fahrzeuge walzen sie nieder. */
    const fence = (x, z, long, along, stone = false) => {
      for (let p = -long / 2 + 1.25; p < long / 2; p += 2.5) {
        const px = x + (along ? p : 0), pz = z + (along ? 0 : p);
        if (roadGap(px, pz) < 4.5) continue;
        const py = y(px, pz);
        const [sx, sz] = along ? [2.5, stone ? 0.5 : 0.12] : [stone ? 0.5 : 0.12, 2.5];
        const item = B.wall(stone ? [[px, py - 0.4, pz, sx, 1.45, sz]] : [[px, py + 0.3, pz, sx, 0.2, sz], [px, py + 0.8, pz, sx, 0.2, sz], [px - (along ? 1.1 : 0), py - 0.3, pz - (along ? 0 : 1.1), 0.16, 1.5, 0.16]], stone ? 0x8b8577 : 0x7a5c3c);
        item.soft = true;
      }
    };

    /**
     * Haus aus zerstörbaren Wandstücken um feste Eckpfosten. W × D Meter, 1 oder 2 Geschosse, doors: Seiten mit Tür (0 = -z, 1 = +z, 2 = -x, 3 = +x).
     */
    const house = (x, z, W, D, floors, wall, roof, doors = [0, 1]) => {
      const base = y(x, z) - 0.05;
      const H = 3;
      const t = 0.3;
      for (const a of [-1, 1]) for (const b of [-1, 1]) w.box(x + a * (W / 2 - 0.2), base - 0.6, z + b * (D / 2 - 0.2), 0.42, H * floors + 0.6, 0.42, 0x5f5346);
      for (let side = 0; side < 4; side++) {
        const along = side < 2;
        const length = (along ? W : D) - 0.8;
        const n = Math.max(3, Math.round(length / 2.2));
        const step = length / n;
        const off = (side % 2 ? 1 : -1) * ((along ? D : W) / 2 - t / 2);
        for (let f = 0; f < floors; f++) {
          for (let k = 0; k < n; k++) {
            const p = -length / 2 + (k + 0.5) * step;
            const door = f === 0 && doors.includes(side) && k === Math.floor(n / 2);
            const window = !door && (k + side + f) % 2 === 1;
            const by = base + f * H;
            const part = (p0, len, y0, h) => (along ? [x + p0, by + y0, z + off, len, h, t] : [x + off, by + y0, z + p0, t, h, len]);
            const boxes = door ? [part(p, step, 2.3, H - 2.3)]
              : window ? [part(p, step, f ? 0 : -0.5, f ? 0.95 : 1.45), part(p, step, 2.1, H - 2.1)]
              : [part(p, step, f ? 0 : -0.5, f ? H : H + 0.5)];
            B.wall(boxes, wall, 4);
          }
        }
        w.box(along ? x : x + off, base + H * floors, along ? z + off : z, along ? W + 0.1 : t + 0.1, 0.22, along ? t + 0.1 : D + 0.1, 0x6d5236, { solid: false, collide: false });
      }
      if (floors > 1) {   // Obergeschoss mit Treppe an der Wand
        const sx = x + W / 2 - 1.15;
        w.box(x - 0.85, base + H - 0.25, z, W - 2.5, 0.25, D - 0.7, 0x8a6a45);
        const run = 0.55, count = 8;
        for (let k = 0; k < count; k++) w.box(sx, base, z + D / 2 - 0.9 - (k + 0.5) * run, 1.5, (k + 1) * H / count, run, k % 2 ? 0x6d5236 : 0x7b5e3e);
        const rest = D - 1.2 - count * run;
        if (rest > 0.8) w.box(sx, base + H - 0.25, z - D / 2 + 0.35 + rest / 2, 1.6, 0.25, rest, 0x8a6a45);
      }
      // Satteldach: zwei schräge Platten, darunter eine flache Decke, die Kugeln und Granaten aufhält
      const top = base + H * floors + 0.1;
      const ridge = W >= D;
      const span = (ridge ? D : W) / 2 + 0.5;
      const rise = span * 0.62;
      const slope = Math.hypot(span, rise);
      const parts = [{ shape: 'box', color: 0x6d5236, matrix: new THREE.Matrix4().makeTranslation(x, top + 0.12, z).scale(new THREE.Vector3(W, 0.22, D)) }];
      for (const k of [-1, 1]) {
        const q = new THREE.Quaternion().setFromEuler(ridge ? new THREE.Euler(k * Math.atan2(rise, span), 0, 0) : new THREE.Euler(0, 0, -k * Math.atan2(rise, span)));
        const at = new THREE.Vector3(x + (ridge ? 0 : k * span / 2), top + rise / 2 + 0.2, z + (ridge ? k * span / 2 : 0));
        parts.push({ shape: 'box', color: roof, matrix: new THREE.Matrix4().compose(at, q, ridge ? new THREE.Vector3(W + 0.8, 0.18, slope) : new THREE.Vector3(slope, 0.18, D + 0.8)) });
      }
      const cover = new THREE.Box3(new THREE.Vector3(x - W / 2, top, z - D / 2), new THREE.Vector3(x + W / 2, top + 0.24, z + D / 2));
      B.add({ kind: 'wall', parts, boxes: [cover], at: new THREE.Vector3(x, top, z), size: 1.5, tough: 6, color: roof });
    };
    const wreck = (x, z, turn) => {
      const by = y(x, z) - 0.15;
      const c = Math.cos(turn), s = Math.sin(turn);
      const part = (sx, sy, sz, dx, dy, dz, color, extra = 0) => prop(new THREE.BoxGeometry(sx, sy, sz), color, x + dx * c + dz * s, by + dy, z - dx * s + dz * c, [0, turn + extra, 0]);
      for (const k of [-1, 1]) part(0.7, 1.1, 5.8, k * 1.4, 0.55, 0, 0x33363a);
      part(2.4, 1, 5, 0, 1.1, 0, 0x7a4a2c);
      part(1.9, 0.8, 2.2, 0.1, 1.95, 0.3, 0x6b4630, 0.6);
      collider(x, by, z, 3 + Math.abs(s) * 2.2, 1.9, 3 + Math.abs(c) * 2.2);
    };
    const crates = (x, z) => {
      for (const [dx, dz, size] of [[0, 0, 1.2], [1.35, 0.2, 1], [0.4, 1.3, 0.9]]) w.crate(x + dx, z + dz, size, y(x + dx, z + dz) - 0.05);
    };
    const mirror = (f) => { f(1); f(-1); };

    // ---------- Dorf (C) ----------
    mirror((s) => {
      const flip = (list) => (s > 0 ? list : list.map((d) => d ^ 1));
      house(-17 * s, 20 * s, 10, 9, 2, 0xcbb894, 0x9a4b36, flip([0, 3]));
      house(16 * s, 24 * s, 9, 8, 1, 0xd9cdb4, 0x7a3f33, flip([0, 1]));
      house(27 * s, 6 * s, 8, 10, 2, 0xb9a083, 0x8f4a38, flip([2, 1]));
      house(-31 * s, 3 * s, 8, 8, 1, 0xc9c0ae, 0x6f4a3a, flip([3, 0]));
      house(-2 * s, 37 * s, 11, 8, 1, 0xbfae92, 0x91503b, flip([0, 2]));
      bags(-7 * s, 10 * s, 4, true);
      bags(9 * s, 12 * s, 3.5, false);
      bags(12 * s, -3 * s, 4, false);
      wreck(-8 * s, 26 * s, 0.7);
      fence(-24 * s, 32 * s, 12, true, true);
      fence(36 * s, 20 * s, 12, false, true);
      crates(7 * s, 17 * s);
    });
    // Brunnen auf dem Platz, Kirchturm daneben
    prop(new THREE.CylinderGeometry(2.2, 2.4, 0.9, 10), 0x9d968a, 0, y(0, 0) + 0.35, 0);
    collider(0, y(0, 0), 0, 3.9, 0.8, 3.9);

    // ---------- Höfe (A, E) ----------
    mirror((s) => {
      const flip = (list) => (s > 0 ? list : list.map((d) => d ^ 1));
      house(-134 * s, 28 * s, 12, 9, 2, 0xc7b490, 0x8a4335, flip([0, 3]));
      house(-137 * s, 2 * s, 14, 10, 1, 0x8f3f30, 0x5b4a3c, flip([3, 2]));   // Scheune
      house(-113 * s, 31 * s, 7, 7, 1, 0xbdb09a, 0x7a4c3a, flip([0, 1]));
      for (const [x, z] of [[-124, 4], [-121.5, 5], [-117, 22], [-129, 17]]) {
        prop(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 10), 0xc9a94e, x * s, y(x * s, z * s) + 0.85, z * s, [0, 0.4, Math.PI / 2]);
        collider(x * s, y(x * s, z * s), z * s, 1.6, 1.75, 1.7);
      }
      fence(-160 * s, 24 * s, 45, true);
      fence(-160 * s, -24 * s, 45, true);
      fence(-104 * s, 16 * s, 20, false);
      bags(-112 * s, 8 * s, 4, false);
      bags(-122 * s, 28 * s, 4, true);
      crates(-110 * s, 18 * s);
    });

    // ---------- Funkhügel (B, D) ----------
    mirror((s) => {
      const yaw = s > 0 ? 0 : Math.PI;
      const [x, z] = [-50 * s, 85 * s];
      const by = y(x, z);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop(new THREE.CylinderGeometry(0.1, 0.16, 26, 5), 0xa33a2c, x + a * 0.75, by + 13, z + b * 0.75, [b * -0.045, 0, a * 0.045]);
      for (let k = 1; k < 9; k++) prop(new THREE.BoxGeometry(2.4 - k * 0.2, 0.1, 2.4 - k * 0.2), k % 2 ? 0xe8e3d5 : 0xa33a2c, x, by + k * 2.8, z, [0, 0, 0], false);
      prop(new THREE.IcosahedronGeometry(0.3, 0), 0xff3b3b, x, by + 26.3, z, [0, 0, 0], false);
      collider(x, by, z, 2.4, 8, 2.4);
      // Bunker mit offenem Eingang nach hinten
      const [bx, bz] = [x + 7 * s, z - 6 * s];
      const h = y(bx, bz) - 0.1;
      for (const k of [-1, 1]) w.box(bx + k * 3.3, h - 0.5, bz, 0.5, 2.9, 5, 0x7d7f78);
      w.box(bx, h - 0.5, bz - 2.3 * s, 6.2, 1.5, 0.5, 0x7d7f78);
      w.box(bx, h + 1.75, bz - 2.3 * s, 6.2, 0.65, 0.5, 0x7d7f78);
      w.box(bx, h + 2.4, bz, 7.4, 0.5, 5.6, 0x6a6c66);
      w.mgs.push([x - 8 * s, y(x - 8 * s, z - 9 * s), z - 9 * s, yaw]);
      bags(x - 8 * s, z - 10.2 * s, 4, true, 0.85);
      bags(x - 10.4 * s, z - 8.6 * s, 2.6, false, 0.85);
      bags(x + 1 * s, z + 10 * s, 4, true);
      bags(x + 10 * s, z + 5 * s, 4, false);
      crates(x - 4 * s, z + 6 * s);
    });

    // ---------- Hauptquartiere ----------
    mirror((s) => {
      const team = s > 0 ? 0x8a3b34 : 0x34548a;
      for (const x of [-19, 19]) {   // Zelte
        const [px, pz] = [x * s, 186 * s];
        const by = y(px, pz);
        for (const k of [-1, 1]) prop(new THREE.BoxGeometry(3.6, 0.12, 9), 0x6b7048, px + k * 1.45, by + 1.7, pz, [0, 0, -k * 0.95]);
        w.box(px, by, pz + 4.3 * s, 3.4, 2.2, 0.15, 0x5d623f);
        for (const k of [-1, 1]) collider(px + k * 2.5, by, pz, 0.5, 1.6, 9);
      }
      prop(new THREE.CylinderGeometry(0.07, 0.1, 9, 6), 0xd5d9e0, 0, y(0, 190 * s) + 4.5, 190 * s);
      prop(new THREE.BoxGeometry(2.6, 1.6, 0.06), team, 1.35, y(0, 190 * s) + 8.1, 190 * s, [0, 0, 0], false);
      bags(0, 158 * s, 8, true);   // Mitte: links und rechts fahren die Panzer los
      crates(6 * s, 187 * s);
      crates(-8 * s, 188 * s);
      w.guns.push([34 * s, y(34 * s, 178 * s), 178 * s, s > 0 ? 0 : Math.PI]);
      bags(34 * s, 173 * s, 5, true, 0.7);
      // Fahrzeuge: [Art, x, z, Blickrichtung, Team]
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      w.vehicles.push(['tank', -11 * s, 168 * s, yaw, side], ['tank', 11 * s, 168 * s, yaw, side], ['jeep', -19 * s, 171 * s, yaw, side], ['jeep', 19 * s, 171 * s, yaw, side], ['heli', 31 * s, 164 * s, yaw, side]);
    });
    w.vehicles.push(['jeep', 23, 14, Math.PI, 2], ['jeep', -23, -14, 0, 2]);

    // ---------- Natur ----------
    const free = (x, z, r) => {
      if (roadGap(x, z) < 5 + r || Math.max(Math.abs(x), Math.abs(z)) > 194) return false;
      if (Math.min(Math.hypot(x + 160, z), Math.hypot(x - 160, z)) < 25) return false;
      return [1, -1].every((s) => PADS.every(([px, pz, pr]) => Math.hypot(x - px * s, z - pz * s) > pr + r) && DITCHES.every(([a, b, c, d]) => gap(x * s, z * s, [a, b], [c, d]) > 4 + r));
    };
    const plant = (x, z) => {
      if (!free(x, z, 1)) return;
      const size = roll(0.85, 1.5), turn = roll(0, 6.28), pine = roll() < 0.62;
      const crown = pine ? [0x35582f, 0x2f4f2f, 0x41663a][Math.floor(roll(0, 3))] : [0x6d8a37, 0x7f9340, 0xa68a35][Math.floor(roll(0, 3))];
      for (const s of [1, -1]) B.tree(x * s, y(x * s, z * s), z * s, size, turn, { pine, crown });
    };
    for (const [cx, cz, r, count] of WOODS) {
      for (let k = 0; k < count; k++) {
        const a = roll(0, 6.28), d = Math.sqrt(roll()) * r;
        plant(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
      }
    }
    for (let k = 0; k < 46; k++) plant(roll(-190, 190), roll(8, 190));
    for (let k = 0; k < 34; k++) {
      const x = roll(-185, 185), z = roll(6, 185), r = roll(0.7, 2.1);
      if (!free(x, z, r)) continue;
      const turn = roll(0, 6);
      for (const s of [1, -1]) {
        const by = y(x * s, z * s);
        prop(new THREE.IcosahedronGeometry(r, 0), 0x7f7b72, x * s, by + r * 0.25, z * s, [turn, turn * 2, 0]);
        collider(x * s, by - 0.5, z * s, r * 1.4, r * 0.95 + 0.5, r * 1.4);
      }
    }
    // Steinmauern entlang der Straßen und Wracks im Gelände: Deckung auf den langen Wegen
    mirror((s) => {
      fence(4 * s, 100 * s, 20, false, true);
      fence(-90 * s, 132 * s, 18, true, true);
      fence(-104 * s, -38 * s, 22, false, true);
      fence(-62 * s, 14 * s, 20, true, true);
      fence(26 * s, 78 * s, 16, true, true);
      wreck(-70 * s, 2 * s, 1.1);
      wreck(20 * s, 100 * s, 0.4);
      wreck(-138 * s, 72 * s, 2.2);
      for (const [x, z, along] of [[-40, 24, true], [-20, 62, false], [44, 30, false], [-92, 60, true], [-86, -14, false], [10, 145, true], [-142, -44, true]]) bags(x * s, z * s, 4, along);
    });

    // Stellungen für Bots rund um die Flaggen: [x, z, y, Blickrichtung, Seite 2 = beide]
    for (const { x, z, r } of FLAGS) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.3;
        const px = x + Math.sin(a) * r * 0.85, pz = z + Math.cos(a) * r * 0.85;
        w.posts.push([px, pz, y(px, pz), a + Math.PI, 2]);
      }
    }
  }

  FPS.valley = { build, FLAGS, HALF, roadGap };
})();
