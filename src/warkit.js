// Baukasten für die Kriegsmaps (warmaps.js): Erdterrassen, begehbare Häuser, Barrikaden, Wracks.
// frontline.js hat eigene Bausteine und bleibt unberührt, weil FRONTLINE auch in anderen Modi läuft.
(() => {
  const { flat } = FPS.util;
  const DECO = { collide: false, solid: false };
  const SNOW = 0xf0f5f9;
  const STOREY = 3.2;
  const WOOD = 0x6d5236, WOOD_DARK = 0x4c3a27, BAG = 0xb9a678, STEEL = 0x4a5058, SOOT = 0x2b2826;

  /** Fester Zufall: die Map muss bei allen Spielern gleich aussehen. */
  function dice(seed) {
    return (a = 0, b = 1) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return a + (seed / 4294967296) * (b - a);
    };
  }

  /** w = Welt, seed = Zufall, ground(x, z) = Höhe der Erdoberfläche. */
  function kit(w, seed, ground = () => 0) {
    const roll = dice(seed);
    const box3 = (x, y, z, sx, sy, sz) => new THREE.Box3(new THREE.Vector3(x - sx / 2, y, z - sz / 2), new THREE.Vector3(x + sx / 2, y + sy, z + sz / 2));
    const collider = (x, y, z, sx, sy, sz, wire = false) => {
      const box = box3(x, y, z, sx, sy, sz);
      box.wire = wire;   // Stacheldraht: hält Spieler auf, aber weder Kugeln noch Blicke
      w.colliders.push(box);
    };
    /** Beliebige Form; solid = Kugeln treffen sie. */
    const prop = (geometry, color, x, y, z, turn = [0, 0, 0], solid = false) => {
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.userData.still = true;
      w.root.add(mesh);
      if (solid) w.solids.push(mesh);
      return mesh;
    };
    const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const deco = (x, y, z, sx, sy, sz, color) => w.box(x, y, z, sx, sy, sz, color, DECO);

    const bags = (x, z, sx, sz, h, y = ground(x, z)) => {
      w.box(x, y, z, sx, h, sz, BAG);
      const long = sx > sz;
      for (let r = 0; r * 0.28 < h - 0.05; r++) {
        for (let p = -(long ? sx : sz) / 2 + (r % 2 ? 0.7 : 0.35); p < (long ? sx : sz) / 2; p += 0.7) {
          deco(x + (long ? p : 0), y + r * 0.28 + 0.01, z + (long ? 0 : p), long ? 0.64 : sx + 0.14, 0.25, long ? sz + 0.14 : 0.64, r % 2 ? 0xc4b286 : 0xa9966a).rotation.y = roll(-0.06, 0.06);
        }
      }
    };
    const wire = (x0, x1, z) => {
      for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x += 2) {
        const y = ground(x + 1, z);
        for (const lean of [-0.6, 0.6]) prop(B(0.08, 1.3, 0.08), 0x5c4630, x + 1, y + 0.5, z, [lean, 0, 0]);
        for (const [h, dz] of [[0.35, -0.3], [0.35, 0.3], [0.7, 0], [1, -0.22], [1, 0.22]]) prop(B(2, 0.03, 0.03), 0x8a8078, x + 1, y + h, z + dz, [0, roll(-0.05, 0.05), roll(-0.07, 0.07)]);
        collider(x + 1, y, z, 2, 0.95, 0.8, true);
      }
    };
    const hedgehog = (x, z) => {
      const y = ground(x, z), turn = roll(0, 1.5);
      for (const [rx, rz] of [[0.75, 0], [-0.75, 0.5], [0, 0.95]]) prop(B(0.14, 2.1, 0.14), STEEL, x, y + 0.7, z, [rx, turn, rz], true);
      collider(x, y, z, 1, 1.2, 1);
    };
    /** Schutthaufen, in flachen Stufen begehbar. */
    const rubble = (x, z, r, color, y = ground(x, z)) => {
      const n = Math.min(4, Math.max(1, Math.round(r)));
      for (let k = 0; k < n; k++) { const s = 2 * r * (1 - k / (n + 0.6)); w.box(x + roll(-0.2, 0.2), y + k * 0.4, z + roll(-0.2, 0.2), s, 0.4, s * roll(0.8, 1), k % 2 ? 0x6a645c : color); }
      for (let k = 0; k < r * 6; k++) {
        const a = roll(0, 6.28), d = roll(0.3, r * 1.25);
        prop(B(roll(0.3, 1), roll(0.15, 0.45), roll(0.3, 0.8)), k % 3 ? color : 0x57524c, x + Math.cos(a) * d, y + Math.max(0.08, (1 - d / r) * n * 0.4 + 0.05), z + Math.sin(a) * d, [roll(-0.5, 0.5), roll(0, 3), roll(-0.5, 0.5)]);
      }
      for (let k = 0; k < r; k++) prop(B(0.06, roll(1, 2.2), 0.06), 0x7a4a2c, x + roll(-r, r) * 0.6, y + 0.8, z + roll(-r, r) * 0.6, [roll(-0.7, 0.7), 0, roll(-0.7, 0.7)]);
    };
    /** Ausgebranntes Auto; along = steht in z-Richtung. */
    const car = (x, z, along, color = 0x5a4a42, y = ground(x, z)) => {
      const part = (dl, dy, dw, l, h, t, c, opts) => w.box(x + (along ? dw : dl), y + dy, z + (along ? dl : dw), along ? t : l, h, along ? l : t, c, opts);
      part(0, 0.35, 0, 4.2, 0.6, 1.8, color);
      part(-0.25, 0.95, 0, 2, 0.55, 1.6, SOOT);
      part(-0.25, 1.5, 0, 1.9, 0.08, 1.55, color, DECO);
      for (const l of [-1.35, 1.35]) for (const t of [-0.8, 0.8]) part(l, 0, t, 0.65, 0.62, 0.24, 0x1b1c1f, DECO);
    };
    /** Umgekippter Bus: hohe Deckung quer über die Straße. */
    const bus = (x, z, along, color = 0x8a5a36) => {
      const y = ground(x, z);
      w.box(x, y, z, along ? 2.6 : 9, 2.5, along ? 9 : 2.6, color);
      for (let k = -3; k <= 3; k++) deco(x + (along ? 0 : k * 1.2), y + 2.5, z + (along ? k * 1.2 : 0), along ? 1.4 : 0.9, 0.04, along ? 0.9 : 1.4, SOOT);
      for (const k of [-3, 2.6]) for (const s of [-1, 1]) prop(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 9), 0x1b1c1f, x + (along ? s * 1.35 : k), y + 0.7 + (s > 0 ? 1.1 : 0), z + (along ? k : s * 1.35), along ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]);
    };
    /** Zerstörter Panzer in Längsrichtung z. */
    const wreck = (x, z, s, hull = 0x7a4a2c) => {
      const y = ground(x, z);
      for (const k of [-1, 1]) {
        prop(B(0.8, 1.3, 6.4), 0x33363a, x + k * 1.5, y + 0.6, z, [0, 0, 0], true);
        for (let i = -2; i <= 2; i++) prop(new THREE.CylinderGeometry(0.42, 0.42, 0.86, 8), 0x24272b, x + k * 1.5, y + 0.45, z + i * 1.2, [0, 0, Math.PI / 2]);
      }
      prop(B(2.4, 1.2, 5.4), hull, x, y + 1.05, z, [0, 0, 0], true);
      prop(B(2, 0.8, 2.4), 0x6b4630, x, y + 2, z + 0.3 * s, [0, 0.35, 0.06], true);
      prop(new THREE.CylinderGeometry(0.1, 0.13, 3, 7), 0x33363a, x - 0.75 * s, y + 1.85, z - 1.9 * s, [Math.PI / 2 - 0.16, 0, s * 0.35], true);
      collider(x, y, z, 3.8, 1.7, 6.4);
      collider(x, y, z + 0.3 * s, 2.2, 2.45, 2.6);
    };
    /** Rauchsäule aus einem Brand, steht fest in der Landschaft. */
    const smoke = (x, z, y = ground(x, z)) => {
      for (let k = 0; k < 9; k++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + k * 0.45, 0), SMOKE);
        m.position.set(x + k * k * 0.13, y + 1.2 + k * 2.3, z + k * 0.3);
        m.rotation.set(k, k * 2, 0);
        w.root.add(m);
      }
      prop(B(0.9, 0.7, 0.9), SOOT, x, y + 0.35, z, [0, roll(0, 1.5), 0]);
      const glow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.1, 5), GLOW);
      glow.position.set(x, y + 1, z);
      w.root.add(glow);
    };

    /**
     * Begehbares Haus mit Fenstern, Treppen in jeder Etage und Schützenständen an den Fenstern Richtung Gegner.
     * x, z ganzzahlig, W und D gerade (D mindestens 12): dann liegen Türen und Treppen mitten in den Feldern des Bot-Wegenetzes.
     * s = 1 / -1 dreht es um 180°. roof = begehbares Flachdach, sonst ist die oberste Etage aufgerissen. side = Team der Stände.
     */
    const house = (x, z, s, { W = 12, D = 12, floors = 2, wall = 0x9b8f7e, trim = 0x6f675c, roof = true, y = ground(x, z), side = s > 0 ? 0 : 1, snow = false }) => {
      const T = 0.3;
      const P = (u, h0, v, su, h, sv, color, opts) => (su > 0.02 && h > 0.02 && sv > 0.02 ? w.box(x + s * u, y + h0, z + s * v, su, h, sv, color, opts) : null);
      const stair = W / 2 - T - 2;   // ab hier (in u) liegt der Treppenschacht
      for (let f = 0; f < floors; f++) {
        const base = f * STOREY;
        const torn = !roof && f === floors - 1;
        for (const [along, sign] of [[true, 1], [true, -1], [false, 1], [false, -1]]) {
          const length = along ? W : D - 2 * T;
          const off = sign * ((along ? D : W) / 2 - T / 2);
          const bit = (a, b, h0, h1, color = wall) => (along ? P((a + b) / 2, base + h0, off, b - a, h1 - h0, T, color) : P(off, base + h0, (a + b) / 2, T, h1 - h0, b - a, color));
          const door = along && f === 0;
          let n = Math.max(1, Math.floor((length - 1) / 3));
          if (n % 2 === 0 && door) n--;
          const gap = length / n;
          if (torn) {   // abgebrochene Mauerkrone
            for (let k = 0; k < n * 2; k++) {
              const a = -length / 2 + k * gap / 2, high = roll(0.5, k % 2 ? 2.6 : 1.3);
              bit(a, a + gap / 2, 0, high);
              if (!snow) continue;
              const mid = a + gap / 4, thick = 0.12 + (k % 3) * 0.05;
              if (along) P(mid, base + high, off, gap / 2 + 0.06, thick, T + 0.12, SNOW, DECO); else P(off, base + high, mid, T + 0.12, thick, gap / 2 + 0.06, SNOW, DECO);
            }
            continue;
          }
          let a = -length / 2;
          for (let k = 0; k < n; k++) {
            const mid = -length / 2 + (k + 0.5) * gap;
            const way = door && k === (n - 1) / 2;
            const half = way ? 1 : 0.7;
            bit(a, mid - half, 0, STOREY);
            if (!way) bit(mid - half, mid + half, 0, 0.95);
            bit(mid - half, mid + half, way ? 2.3 : 2.15, STOREY);
            const lip = way ? 2.3 : 2.15;
            if (along) P(mid, base + lip, off + sign * 0.18, half * 2 + 0.4, 0.16, 0.1, trim, DECO); else P(off + sign * 0.18, base + lip, mid, 0.1, 0.16, half * 2 + 0.4, trim, DECO);
            if (along && sign < 0 && f > 0) w.posts.push([x + s * mid, z + s * (-D / 2 + 1.1), y + base, s > 0 ? 0 : Math.PI, side]);
            a = mid + half;
          }
          bit(a, length / 2, 0, STOREY);
        }
        // Einrichtung: Trennwand mit Durchgang, umgestürzte Möbel
        if (!torn) {
          P((-W / 2 + T + -2) / 2, base, 0.1, W / 2 - T - 2, STOREY - 0.25, 0.2, trim);
          P(-W / 2 + 1.4, base, D / 2 - 1.2, 1.6, 0.8, 0.8, WOOD);
          P(-W / 2 + 1.1, base, -D / 2 + 2.6, 0.7, 1.7, 1.2, WOOD_DARK);
        }
        if (torn) continue;
        // Decke mit Treppenschacht und Treppe hinauf
        const top = base + STOREY - 0.25;
        P((stair - W / 2) / 2, top, 0, stair + W / 2, 0.25, D, trim);
        for (const e of [-1, 1]) P(stair + (W / 2 - stair) / 2, top, e * (4 + (D / 2 - 4) / 2), W / 2 - stair, 0.25, D / 2 - 4, trim);
        for (let k = 0; k < 8; k++) P(stair + 1, base + k * 0.4, -3.5 + k, 2, 0.4, 1, WOOD);
        P(stair - 0.06, base + STOREY, -0.5, 0.12, 0.9, 7, WOOD_DARK);
      }
      if (roof) {
        const h = floors * STOREY;
        for (const e of [-1, 1]) { P(0, h, e * (D / 2 - T / 2), W, 0.9, T, wall); P(e * (W / 2 - T / 2), h, 0, T, 0.9, D - 2 * T, wall); }
        if (snow) {   // Schnee auf der Brüstung und in den Ecken des Dachs, dazu Eiszapfen
          for (const e of [-1, 1]) {
            P(0, h + 0.9, e * (D / 2 - T / 2), W + 0.1, 0.16, T + 0.14, SNOW, DECO);
            P(e * (W / 2 - T / 2), h + 0.9, 0, T + 0.14, 0.16, D - 2 * T, SNOW, DECO);
            P(-W / 4, h, e * (D / 2 - 0.8), W / 2 - 0.4, 0.2, 1, SNOW, DECO);
            for (let k = 0; k < 9; k++) { const long = 0.2 + ((k * 7) % 5) * 0.09; P(-W / 2 + 0.7 + k * (W - 1.4) / 8, h - long, e * (D / 2 + 0.03), 0.07, long, 0.07, 0xd4ecfa, DECO); }
          }
        }
        w.posts.push([x - s * 2.4, z + s * (-D / 2 + 1.1), y + h, s > 0 ? 0 : Math.PI, side]);
      } else rubble(x - s * (W / 2 + 1), z + s * (D / 2 - 2), 1.6, wall, y);
    };

    /** Wachturm mit Treppe rundherum: Plattform auf 4,8 m. */
    const tower = (x, z, s, y = ground(x, z)) => {
      for (const a of [-1, 1]) for (const b of [-1, 1]) w.box(x + a * 1.8, y, z + b * 1.8, 0.3, 7.4, 0.3, WOOD_DARK);
      w.box(x, y + 4.55, z, 4, 0.25, 4, WOOD);
      for (let k = 0; k < 12; k++) w.box(x + s * 3.05, y + k * 0.4, z + s * (11.5 - k), 1.9, 0.4, 1, WOOD);   // letzte Stufe liegt neben der Plattform
      for (const [dx, dz, sx, sz] of [[0, -1.9, 4, 0.2], [-1.9, 0, 0.2, 4], [0, 1.9, 4, 0.2]]) w.box(x + s * dx, y + 4.8, z + s * dz, sx, 1, sz, WOOD);
      w.box(x, y + 7.4, z, 4.8, 0.2, 4.8, WOOD_DARK);
      w.posts.push([x + s * 0.4, z - s * 0.9, y + 4.8, s > 0 ? 0 : Math.PI, s > 0 ? 0 : 1]);
    };
    const pine = (x, z, snow) => {
      const y = ground(x, z), h = roll(6, 10);
      prop(new THREE.CylinderGeometry(0.12, 0.28, h * 0.7, 6), 0x3d2f24, x, y + h * 0.35, z, [0, 0, 0], true);
      for (let k = 0; k < 3; k++) prop(new THREE.ConeGeometry(2.1 - k * 0.55, h * 0.36, 7), k === 2 && snow ? 0xdfe8ee : snow && k === 1 ? 0x7f958e : 0x2f4a3a, x, y + 2.5 + h * (0.14 + k * 0.23), z, [0, roll(0, 3), 0]);
      collider(x, y, z, 0.5, h * 0.7, 0.5);
    };
    const lamp = (x, z, s) => {
      const y = ground(x, z);
      w.box(x, y, z, 0.18, 5.4, 0.18, STEEL);
      prop(B(1.6, 0.1, 0.14), STEEL, x + s * 0.7, y + 5.3, z, [0, 0, roll(-0.3, 0.3)]);
    };
    const lantern = (x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), GLOW); m.position.set(x, y, z); w.root.add(m); };
    return { lantern, roll, collider, prop, B, deco, bags, wire, hedgehog, rubble, car, bus, wreck, smoke, house, tower, pine, lamp };
  }
  const SMOKE = new THREE.MeshBasicMaterial({ color: 0x2a2b2d, transparent: true, opacity: 0.42, depthWrite: false });
  const GLOW = new THREE.MeshBasicMaterial({ color: 0xff8a3a });

  /** Höhenraster (N × N Felder, Stufen von unit Metern) zu möglichst großen Quadern zusammenfassen. */
  function terraces(w, grid, N, cell, unit, color) {
    const half = N * cell / 2;
    const done = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const h = grid[j * N + i];
        if (!h || done[j * N + i]) continue;
        const fits = (a, b) => a < N && b < N && grid[b * N + a] === h && !done[b * N + a];
        let a = 1, b = 1;
        while (a < 6 && fits(i + a, j)) a++;
        const row = (jj) => { for (let k = 0; k < a; k++) if (!fits(i + k, jj)) return false; return true; };
        while (b < 6 && row(j + b)) b++;
        for (let q = 0; q < b; q++) for (let k = 0; k < a; k++) done[(j + q) * N + i + k] = 1;
        w.box((i + a / 2) * cell - half, 0, (j + b / 2) * cell - half, a * cell, h * unit, b * cell, color(h, i, j));
      }
    }
  }

  /** n Paare Treibstofffässer an freien Stellen, punktgespiegelt; am Ende des Mapbaus aufrufen. */
  function drums(w, n, seed, ground = () => 0) {
    const roll = dice(seed), half = FPS.CONFIG.arena.half - 8;
    const clear = (x, z) => {
      const y = ground(x, z);
      return [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => Math.abs(ground(x + a, z + b) - y) < 0.1)
        && !w.colliders.some((b) => b.max.y > y + 0.1 && b.min.y < y + 2 && x > b.min.x - 1.1 && x < b.max.x + 1.1 && z > b.min.z - 1.1 && z < b.max.z + 1.1)
        && ![...w.posts, ...w.mgs.map(([a, , c]) => [a, c])].some((p) => Math.hypot(p[0] - x, p[1] - z) < 2);
    };
    for (let tries = 0; n > 0 && tries < 900; tries++) {
      const x = roll(-half, half), z = roll(3, half - 12);
      if (!clear(x, z) || !clear(-x, -z)) continue;
      for (const s of [1, -1]) w.barrel(x * s, ground(x * s, z * s), z * s);
      n--;
    }
  }

  FPS.warkit = { kit, terraces, dice, drums, STOREY };
})();
