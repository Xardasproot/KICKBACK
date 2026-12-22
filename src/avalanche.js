// Lawinen: Ein Granateinschlag (Geschütz, Mörser, Sperrfeuer) nahe am Anriss löst den Hang aus (world.slides).
// Einschläge sehen alle Spieler, deshalb rechnet jeder die Lawine selbst. Schaden macht sie nur dem eigenen Spieler und den Bots des lokalen Hosts.
(() => {
  const { rand, clamp } = FPS.util;
  const SPEED = 24;        // m/s
  const BODY = 20;         // Meter von der Spitze bis zum Ende
  const LUMPS = 150;
  const TRIGGER = 20;      // so nah am Anriss muss es knallen
  const REST = 50;         // Sekunden, bis neuer Schnee liegt
  const DAMAGE = 130;

  /** Punkt nach s Metern auf dem Weg [[x, z], …]: { x, z, dx, dz }. */
  function along(path, s) {
    for (let i = 1; i < path.length; i++) {
      const [x0, z0] = path[i - 1], [x1, z1] = path[i];
      const long = Math.hypot(x1 - x0, z1 - z0);
      if (s <= long || i === path.length - 1) {
        const t = clamp(s / long, 0, 1);
        return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, dx: (x1 - x0) / long, dz: (z1 - z0) / long };
      }
      s -= long;
    }
  }

  class Avalanche {
    /** ctx: { scene, world, player, match, artillery, mayhem, smoke, debris, sound, rig, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.slopes = [];
      this.snow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xf2f6fa, flatShading: true, roughness: 1 }), LUMPS);
      this.snow.frustumCulled = false;
      this.snow.castShadow = true;
      this.snow.visible = false;
      ctx.scene.add(this.snow);
      this.lumps = Array.from({ length: LUMPS }, () => ({ back: Math.random() ** 1.5 * BODY, side: rand(-1, 1), size: rand(0.4, 1.7), hop: rand(0, 6), spin: rand(2, 7) }));
      ctx.artillery.onBurst = (at) => this.shock(at);
    }

    load() {
      this.slopes = this.ctx.world.slides.map(({ path, width }) => {
        let length = 0;
        for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        return { path, width, length, s: -1, rest: 0 };
      });
      this.snow.visible = false;
    }

    shock(at) {
      for (const slope of this.slopes) {
        const [x, z] = slope.path[0];
        if (slope.s < 0 && slope.rest <= 0 && Math.hypot(at.x - x, at.z - z) < TRIGGER && at.y > this.ctx.world.terrain.height(x, z) - 14) this.release(slope);
      }
    }

    release(slope) {
      const { sound, camera, match } = this.ctx;
      Object.assign(slope, { s: 0, rest: REST, hit: new Set() });
      const [x, z] = slope.path[0];
      const near = Math.hypot(camera.position.x - x, camera.position.z - z);
      if (near < 160) {
        match.announce('AVALANCHE!');
        for (let i = 0; i < 4; i++) sound.rumble(i * 0.7);
      }
    }

    update(dt) {
      const { world, mayhem, smoke, rig, camera } = this.ctx;
      let n = 0;
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
      for (const slope of this.slopes) {
        if (slope.s < 0) { slope.rest -= dt; continue; }
        slope.s += SPEED * dt;
        const front = along(slope.path, slope.s);
        if (n < LUMPS) for (const lump of this.lumps) {   // zwei Lawinen zugleich: nur die erste mit Brocken
          const s = slope.s - lump.back;
          if (s < 0 || s > slope.length) continue;
          const p = along(slope.path, s);
          const wide = lump.side * slope.width / 2 * Math.min(1, 0.4 + s / 30);
          at.set(p.x - p.dz * wide, 0, p.z + p.dx * wide);
          at.y = world.terrain.height(at.x, at.z) + Math.abs(Math.sin(s * 0.3 + lump.hop)) * 1.3;
          q.setFromEuler(e.set(s * lump.spin * 0.2, lump.hop, s * 0.3));
          m.compose(at, q, size.setScalar(lump.size * clamp((slope.length - s) / 6, 0.05, 1)));
          this.snow.setMatrixAt(n++, m);
        }
        if (slope.s < slope.length) {
          for (let i = 0; i < 3; i++) {   // Schneestaub vor der Walze
            const wide = rand(-0.5, 0.5) * slope.width;
            const x = front.x - front.dz * wide, z = front.z + front.dx * wide;
            smoke.spawn(new THREE.Vector3(x, world.terrain.height(x, z) + 1, z), new THREE.Vector3(front.dx * 9, rand(1, 4), front.dz * 9), { size: rand(1, 2.4), life: rand(0.8, 1.8), color: 0xf4f8fc, opacity: 0.6, rise: 0.5 });
          }
          rig.addShake(dt * 5 * Math.max(0, 1 - Math.hypot(camera.position.x - front.x, camera.position.z - front.z) / 60));
        }
        mayhem.bodies((body, hurt) => {
          if (slope.hit.has(body)) return;
          const p = body.position;
          const [near] = [0, 5, 10].map((back) => along(slope.path, clamp(slope.s - back, 0, slope.length))).filter((c) => Math.hypot(p.x - c.x, p.z - c.z) < slope.width / 2);
          if (!near || slope.s - BODY > slope.length || Math.abs(p.y - world.terrain.height(p.x, p.z)) > 2.2) return;   // im Tunnel ist man sicher
          slope.hit.add(body);
          this.ctx.match.knock([near.dx * 16, 5, near.dz * 16], body);
          hurt(DAMAGE, 'slide');
        });
        if (slope.s > slope.length + BODY) slope.s = -1;
      }
      this.snow.count = n;
      this.snow.visible = n > 0;
      this.snow.instanceMatrix.needsUpdate = n > 0;
    }
  }

  {
    const path = [[0, 0], [10, 0], [10, 10]];
    const mid = along(path, 15), end = along(path, 99);
    console.assert(along(path, 5).x === 5 && mid.x === 10 && mid.z === 5 && mid.dz === 1 && end.z === 10, 'avalanche: path');
  }

  FPS.Avalanche = Avalanche;
})();
