// Zugefrorener See (COLD SUMMIT, map.lakes): Schollen auf eiskaltem Wasser. Granaten und Panzer brechen sie, der Abgleich läuft über breakables.js.
// Wer einbricht, verliert schnell Leben und muss über den Rand oder das flache Ufer hinaus. Fahrzeuge saufen ab.
(() => {
  const TOP = -0.15, WATER = -0.4, TILE = 2.5;   // Oberkante des Eises, Wasserspiegel, Kantenlänge einer Scholle
  const BITE = 4, EVERY = 0.5, SINK = 130;       // Schaden je Biss und Sekunden dazwischen; Schaden pro Sekunde an Fahrzeugen
  const BLUE = 0xb4d0df, CRACK = 0xe6f1f7, SNOW = 0xeaf1f6;
  const hash = (n) => { const v = Math.sin(n * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); };

  /** Eine Scholle: nahtloses Eis, darauf Risse und Schneeverwehungen, die mit ihr verschwinden. */
  function floe(w, x, z, seed) {
    const part = (shape, color, dx, y, dz, turn, sx, sy, sz) => ({ shape, color, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x + dx, y, z + dz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(sx, sy, sz)) });
    const h = (i) => hash(seed + i * 0.37), parts = [part('box', BLUE, 0, TOP - 0.12, 0, 0, TILE, 0.24, TILE)];
    for (let i = 0; i < 3; i++) if (h(i) > 0.35) parts.push(part('box', CRACK, (h(i + 3) - 0.5) * 1.1, TOP + 0.004, (h(i + 6) - 0.5) * 1.1, h(i + 9) * Math.PI, 0.5 + h(i + 12) * 1.1, 0.012, 0.02 + h(i + 15) * 0.03));
    if (h(20) > 0.62) parts.push(part('ball', SNOW, (h(21) - 0.5) * 0.7, TOP, (h(22) - 0.5) * 0.7, h(23) * 3, 0.5 + h(24) * 0.5, 0.05, 0.35 + h(25) * 0.4));
    const box = new THREE.Box3(new THREE.Vector3(x - TILE / 2, TOP - 0.24, z - TILE / 2), new THREE.Vector3(x + TILE / 2, TOP, z + TILE / 2));
    w.breakables.add({ kind: 'ice', parts, boxes: [box], at: new THREE.Vector3(x, TOP, z), size: TILE / 2 });
  }

  /** Schollen und Wasser bauen. lakes: [[x, z, Radius bis zum flachen Ufer], …] */
  function freeze(w, lakes) {
    const ground = (x, z) => w.terrain.height(x, z), done = new Set();
    for (const [cx, cz, r] of lakes) {
      const water = new THREE.Mesh(new THREE.CircleGeometry(r + 5, 32).rotateX(-Math.PI / 2), FPS.util.flat(0x1b3947, { roughness: 0.25 }));
      water.position.set(cx, WATER, cz);
      water.receiveShadow = true;
      w.root.add(water);
      const n = Math.ceil((r + 5) / TILE);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const a = Math.round(cx / TILE) + i, b = Math.round(cz / TILE) + j, x = a * TILE, z = b * TILE;
        if (done.has(`${a},${b}`) || Math.hypot(x - cx, z - cz) > r + 5) continue;
        if (![[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([u, v]) => ground(x + u * TILE / 2, z + v * TILE / 2) < TOP - 0.05)) continue;
        done.add(`${a},${b}`);
        floe(w, x, z, a * 57 + b * 131);
      }
    }
  }

  class Ice {
    /** ctx: { world, net, match, player, sound, bots() } */
    constructor(ctx) {
      this.ctx = ctx;
      this.wait = 0;
      this.time = 0;    // so lange ist man schon im Wasser
    }

    /** Steht hier jemand im Wasser? deep: so weit unter dem Wasserspiegel. */
    wet(p, deep = 0.45) {
      const { world } = this.ctx;
      return p.y < WATER - deep && p.y > -4 && FPS.MAPS[world.mapId].lakes.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r + 5);
    }

    update(dt, playing) {
      const { world, net, match, player, sound, bots } = this.ctx;
      if (!(FPS.MAPS[world.mapId] || {}).lakes || !match.mode) return;
      const mine = playing && !(match.dead > 0) && !match.vehicles.mine && this.wet(player.position);
      if (mine) {
        const drag = Math.exp(-6 * dt);
        player.velocity.x *= drag; player.velocity.z *= drag;
        if (!this.time) sound.noise({ duration: 0.6, gain: 0.7, from: 1500, to: 260 });
        this.time += dt;
        match.soldier.say('FREEZING WATER – CLIMB OUT');
      } else this.time = 0;
      if ((this.wait -= dt) > 0) return;
      this.wait = EVERY;
      if (mine && this.time > 0.8) match.hurt(null, BITE, 'ice');
      const { vehicles } = match;
      if (vehicles.host) for (const v of vehicles.list) if (!(v.dead > 0) && !v.air && this.wet(v.position, 0.3)) vehicles.damage(v, SINK * EVERY, null, 'ice');
      if (net.session && net.session.local) for (const bot of bots().list) if (!(bot.dead > 0) && this.wet(bot.player.position)) bots().hurt(bot, null, BITE, 'ice');
    }
  }

  FPS.freezeLakes = freeze;
  FPS.Ice = Ice;
})();
