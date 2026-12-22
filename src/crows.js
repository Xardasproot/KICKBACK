// Krähenschwärme auf den Kriegsmaps (über dem Meer Möwen): sie fliegen auf, wenn jemand nahe kommt oder schießt, und verraten so Stellungen.
// Jeder rechnet sie für sich aus: Die Plätze hängen nur an der Map, aufgescheucht werden sie von Dingen, die ohnehin alle mitbekommen.
(() => {
  const FLOCKS = 6, BIRDS = 6;
  const STEP = 7.5;          // so nah darf man heran (Meter)
  const NOISE = 34;          // so weit scheucht ein lauter Schuss
  const FLIGHT = 9, AWAY = 26;   // Sekunden
  const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  /** Lage eines Vogels t Sekunden nach dem Auffliegen, relativ zum Sitzplatz. */
  const path = (t, turn, i) => {
    const a = turn + t * 0.22, out = 1.6 * t + 6.5 * t * Math.min(1, t / 3), wide = Math.min(1, t) * (1.2 + (i % 3) * 0.9);
    return [Math.sin(a) * out + Math.sin(i * 2.4) * wide, 4.2 * t - 0.12 * t * t + (i % 2) * 0.5 * Math.min(1, t), Math.cos(a) * out + Math.cos(i * 2.4) * wide];
  };
  console.assert(path(0, 1, 3).every((v) => Math.abs(v) < 1e-9) && path(FLIGHT, 1, 0)[1] > 25, 'crows: path');

  class Crows {
    /** ctx: { scene, world, net, match, player, bots(), sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.flocks = [];
      this.map = null;
      this.tick = 0;
      this.time = 0;
      const wing = new THREE.BufferGeometry();
      wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.46, 0.02, 0.06], 3));
      wing.computeVertexNormals();
      this.material = new THREE.MeshStandardMaterial({ color: 0x1a1c22, flatShading: true, side: THREE.DoubleSide });
      const body = new THREE.ConeGeometry(0.09, 0.5, 5).rotateX(-Math.PI / 2);
      this.parts = [body, wing, wing.clone().scale(-1, 1, 1)].map((g) => {
        const m = new THREE.InstancedMesh(g, this.material, FLOCKS * BIRDS);
        m.frustumCulled = false;
        m.visible = false;
        ctx.scene.add(m);
        return m;
      });
      this.dummy = new THREE.Object3D();
    }

    /** Sitzplätze der Map: oberste Fläche, nicht im Wasser. */
    settle() {
      const { world } = this.ctx, map = FPS.MAPS[world.mapId];
      this.map = world.mapId;
      this.flocks = [];
      this.material.color.setHex(map.sea !== undefined ? 0xe8ecef : 0x1a1c22);
      const { half } = FPS.CONFIG.arena;   // nicht jede Map nennt ihre eigene Größe
      if (map.roof) return;   // unter der Erde gibt es keine
      for (let k = 0; k < 60 && this.flocks.length < FLOCKS; k++) {
        const x = (hash(k) - 0.5) * half * 1.6, z = (hash(k + 0.5) - 0.5) * half * 1.6, y = world.space.ground(x, 30, z);
        if (y < -1 || y > 22 || this.flocks.some((f) => Math.hypot(f.at.x - x, f.at.z - z) < half * 0.35)) continue;
        this.flocks.push({ at: new THREE.Vector3(x, y, z), state: 'sit', t: 0, wait: 0, turn: 0, stale: true });
      }
    }

    /** Ein Knall: loud wie bei den Waffen, by = wer ihn verursacht hat. */
    noise(at, loud, by) {
      for (const f of this.flocks) if (f.state === 'sit' && f.at.distanceTo(at) < NOISE * loud) this.flush(f, at, by);
    }

    flush(f, from, by) {
      const { sound, camera, net, bots, match } = this.ctx;
      f.state = 'up';
      f.t = 0;
      f.turn = Math.atan2(f.at.x - from.x, f.at.z - from.z);
      sound.place(f.at, () => sound.caw(f.at.distanceTo(camera.position)));
      // Auch Bots merken, dass dort jemand ist
      if (by && net.session && net.session.local && match.mode) bots().tactics.hear(by, f.at, 0.3);
    }

    /** Wer steht zu nah? */
    watch() {
      const { net, player, match } = this.ctx;
      const people = [...net.remotes].map(([id, r]) => [id, r.group.position]);
      if (!(match.dead > 0) && net.peer) people.push([net.peer.id, player.position]);
      for (const f of this.flocks) {
        if (f.state !== 'sit') continue;
        const near = people.find(([, p]) => Math.abs(p.y - f.at.y) < 5 && Math.hypot(p.x - f.at.x, p.z - f.at.z) < STEP);
        if (near) this.flush(f, near[1], near[0]);
      }
    }

    update(dt) {
      const { match, world } = this.ctx;
      const on = match.sim && !!match.mode;
      if (!on) { if (this.map) { this.map = null; this.flocks = []; for (const m of this.parts) m.visible = false; } return; }
      if (this.map !== world.mapId) { this.settle(); for (const m of this.parts) { m.visible = this.flocks.length > 0; m.count = this.flocks.length * BIRDS; } }
      this.time += dt;
      if ((this.tick -= dt) <= 0) { this.tick = 0.25; this.watch(); }
      let changed = false;
      this.flocks.forEach((f, n) => {
        if (f.state === 'up' && (f.t += dt) >= FLIGHT) { f.state = 'away'; f.wait = AWAY; }
        else if (f.state === 'away' && (f.wait -= dt) <= 0) f.state = 'down';
        else if (f.state === 'down' && (f.t -= dt * 0.8) <= 0) { f.state = 'sit'; f.t = 0; f.stale = true; }
        if (f.state === 'sit' && !f.stale) return;
        f.stale = false;
        changed = true;
        this.pose(f, n);
      });
      if (changed) for (const m of this.parts) m.instanceMatrix.needsUpdate = true;
    }

    pose(f, n) {
      const { dummy } = this, flying = f.state === 'up' || f.state === 'down';
      for (let i = 0; i < BIRDS; i++) {
        const late = Math.max(0, f.t - i * 0.12), [x, y, z] = path(late, f.turn, i);
        const seat = n * 10 + i, flap = flying ? Math.sin(this.time * 17 + i * 1.7) * 0.8 : -1.25;
        dummy.position.set(f.at.x + (hash(seat) - 0.5) * 4 + x, f.at.y + 0.13 + y, f.at.z + (hash(seat + 0.3) - 0.5) * 4 + z);
        dummy.scale.setScalar(f.state === 'away' ? 0 : 1);
        const yaw = flying ? f.turn + late * 0.22 + (f.state === 'up' ? Math.PI : 0) : hash(seat + 0.7) * 6.3;
        this.parts.forEach((m, k) => {
          dummy.rotation.set(0, yaw, k ? (k === 1 ? flap : -flap) : 0, 'YXZ');
          dummy.updateMatrix();
          m.setMatrixAt(n * BIRDS + i, dummy.matrix);
        });
      }
    }
  }

  FPS.Crows = Crows;
})();
