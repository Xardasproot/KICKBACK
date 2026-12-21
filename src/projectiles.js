// Fliegende Geschosse: Panzergranate, Rakete, Handgranate, Rauch- und Schleudergranate.
// Alle sehen den Flug, aber nur der Schütze rechnet Treffer und schickt den Einschlagspunkt ("bang").
(() => {
  const { flat, rand, clamp } = FPS.util;
  const KINDS = FPS.CONFIG.projectiles;
  const round = (v) => Math.round(v * 100) / 100;
  const SMOKE_TIME = 16;
  const SMOKE_SIZE = 5;

  const MODELS = {
    shell: () => [[new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6).rotateX(Math.PI / 2), 0xffb347, 1]],
    rocket: () => [[new THREE.CylinderGeometry(0.05, 0.05, 0.55, 7).rotateX(Math.PI / 2), 0x55613f, 0], [new THREE.ConeGeometry(0.09, 0.26, 7).rotateX(-Math.PI / 2).translate(0, 0, -0.38), 0x3a404b, 0], [new THREE.BoxGeometry(0.3, 0.02, 0.12).translate(0, 0, 0.26), 0x3a404b, 0], [new THREE.BoxGeometry(0.02, 0.3, 0.12).translate(0, 0, 0.26), 0x3a404b, 0]],
    frag: () => [[new THREE.IcosahedronGeometry(0.11, 0), 0x3f4a30, 0], [new THREE.BoxGeometry(0.05, 0.08, 0.05).translate(0, 0.12, 0), 0xb9a678, 0]],
    smoke: () => [[new THREE.CylinderGeometry(0.07, 0.07, 0.24, 8), 0x9aa7b8, 0], [new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8), 0xffffff, 0]],
    boing: () => [[new THREE.IcosahedronGeometry(0.14, 1), 0xff4fd8, 1], [new THREE.TorusGeometry(0.17, 0.03, 4, 10), 0xffffff, 0]]
  };

  class Projectiles {
    /** ctx: { scene, world, net, match, player, bots(), vehicles(), explosions, smoke, debris, sound, rig, camera, covered } */
    constructor(ctx) {
      this.ctx = ctx;
      this.list = [];
      this.clouds = [];
      this.ray = new THREE.Raycaster();
      this.cloudGeometry = new THREE.IcosahedronGeometry(1, 1);
      this.cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xd3d6d8, flatShading: true, roughness: 1, transparent: true, opacity: 0.96 });
    }

    clear() {
      for (const p of this.list) this.remove(p, false);
      this.list = [];
      for (const c of this.clouds) c.group.removeFromParent();
      this.clouds = [];
    }

    /** by: 'me', ein Bot oder null (nur ansehen). skip: Fahrzeug, aus dem geschossen wurde. */
    fire(kind, at, velocity, by, skip = null, id = null) {
      const cfg = KINDS[kind];
      const mesh = new THREE.Group();
      for (const [geometry, color, glow] of MODELS[kind]()) mesh.add(new THREE.Mesh(geometry, flat(color, glow ? { emissive: color } : {})));
      mesh.position.copy(at);
      this.ctx.scene.add(mesh);
      const p = { kind, cfg, at: at.clone(), v: velocity.clone(), by, skip, id, mesh, age: 0, fuse: cfg.fuse || cfg.life || 6, trail: 0, hidden: 0 };
      this.list.push(p);
      if (this.list.length > 60) this.remove(this.list.shift(), false);
      if (by === 'me') this.ctx.net.event({ e: 'proj', w: kind, a: [...at.toArray(), ...velocity.toArray()].map(round) });
      return p;
    }

    /** Wurf aus dem Auge (Granaten). */
    throw(kind, eye, dir, by, base = null) {
      const v = dir.clone().multiplyScalar(KINDS[kind].speed);
      v.y += KINDS[kind].speed * 0.18;
      if (base) v.addScaledVector(base, 0.6);
      return this.fire(kind, eye.clone().addScaledVector(dir, 0.5), v, by);
    }

    /** Nachrichten der Mitspieler (aus dem Netz: prüfen). */
    receive(id, msg) {
      if (!Object.hasOwn(KINDS, msg.w) || !Array.isArray(msg.a) || !msg.a.every(Number.isFinite)) return;
      if (msg.e === 'proj' && msg.a.length === 6) {
        const v = new THREE.Vector3(msg.a[3], msg.a[4], msg.a[5]).clampLength(0, 200);
        const at = new THREE.Vector3(msg.a[0], msg.a[1], msg.a[2]);
        this.fire(msg.w, at, v, null, null, id);
        if (msg.w === 'rocket') this.ctx.sound.launch(at.distanceTo(this.ctx.camera.position));
        if (msg.w === 'shell') this.ctx.sound.cannon(at.distanceTo(this.ctx.camera.position));
      }
      if (msg.e === 'bang' && msg.a.length === 3) {
        const at = new THREE.Vector3(...msg.a);
        const own = this.list.filter((p) => p.id === id && p.kind === msg.w).sort((a, b) => a.at.distanceTo(at) - b.at.distanceTo(at))[0];
        if (own) this.remove(own);
        this.show(msg.w, at);
      }
    }

    remove(p, unlist = true) {
      p.mesh.removeFromParent();
      p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      if (unlist && this.list.includes(p)) this.list.splice(this.list.indexOf(p), 1);
    }

    /** Was man vom Einschlag sieht und hört. */
    show(kind, at) {
      const { explosions, sound, camera, rig, smoke } = this.ctx;
      const cfg = KINDS[kind];
      const distance = at.distanceTo(camera.position);
      if (kind === 'smoke') {
        this.cloud(at);
        sound.fizz(distance);
        return;
      }
      if (kind === 'boing') {
        for (let i = 0; i < 26; i++) smoke.spawn(at, new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 13)), { size: rand(0.2, 0.5), life: rand(0.3, 0.7), color: i % 2 ? 0xff4fd8 : 0xffffff, opacity: 0.8, rise: 0 });
        sound.boing(distance);
        return;
      }
      explosions.spawn(at, new THREE.Vector3(0, 1, 0), cfg);
      sound.explosion(distance);
      rig.addShake((cfg.radius / 6) * Math.max(0, 1 - distance / 40));
    }

    explode(p, vehicle = null) {
      const { match, net, player } = this.ctx;
      const { cfg, kind, by } = p;
      const at = p.at.clone();
      this.remove(p);
      if (!by) return;
      if (by === 'me') net.event({ e: 'bang', w: kind, a: at.toArray().map(round) });
      this.show(kind, at);
      if (kind === 'smoke') return;
      const covered = cfg.cover ? (body) => this.ctx.covered(at, body) : null;
      if (by === 'me') match.blast(at, cfg, cfg.damage, kind, covered, vehicle);
      else this.ctx.bots().blast(by, at, cfg, cfg.damage, kind, !!cfg.cover, vehicle);
      if (by !== 'me' || match.dead > 0) return;
      // Eigene Explosion: im ernsten Modus gefährlich, sonst ein Sprung (Rocket-Jump)
      const away = player.position.clone().setY(player.position.y + 0.9).sub(at);
      const d = away.length();
      if (match.real) {
        if (d < cfg.radius * 0.8 && kind !== 'shell' && !(covered && covered(player.position.clone().setY(player.position.y + 0.9)))) match.hurt(null, cfg.damage * 0.6 * (1 - d / cfg.radius), kind);
      } else if (d < cfg.radius + 1 && cfg.jump) {
        away.divideScalar(d || 1);
        const f = cfg.jump * (1 - 0.5 * d / (cfg.radius + 1));
        match.knock([away.x * f, Math.max(5, away.y * f), away.z * f]);
      }
    }

    // ---------- Rauch ----------
    cloud(at) {
      const group = new THREE.Group();
      group.position.copy(at);
      const puffs = Array.from({ length: 13 }, (_, i) => {
        const mesh = new THREE.Mesh(this.cloudGeometry, this.cloudMaterial);
        const a = i * 2.4, r = Math.sqrt(i / 13) * SMOKE_SIZE * 0.8;
        mesh.position.set(Math.cos(a) * r, rand(0.3, 2.4), Math.sin(a) * r);
        mesh.userData.size = rand(1.7, 2.7);
        mesh.scale.setScalar(0.01);
        group.add(mesh);
        return mesh;
      });
      this.ctx.scene.add(group);
      this.clouds.push({ group, puffs, at: at.clone().setY(at.y + 1.4), age: 0 });
      if (this.clouds.length > 6) this.clouds.shift().group.removeFromParent();
    }

    /** Verdeckt Rauch die Sicht zwischen zwei Punkten? (Bots) */
    hazy(a, b) {
      return this.clouds.some((c) => {
        if (c.age < 1 || c.age > SMOKE_TIME - 1.5) return false;
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const t = clamp(((c.at.x - a.x) * dx + (c.at.y - a.y) * dy + (c.at.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
        return Math.hypot(a.x + dx * t - c.at.x, a.y + dy * t - c.at.y, a.z + dz * t - c.at.z) < SMOKE_SIZE * 0.8;
      });
    }

    // ---------- Flug ----------
    update(dt) {
      for (const p of [...this.list]) this.fly(p, dt);
      for (const c of [...this.clouds]) {
        c.age += dt;
        const grow = Math.min(1, c.age / 1.2) * clamp((SMOKE_TIME - c.age) / 2.5, 0, 1);
        c.puffs.forEach((m, i) => { m.scale.setScalar(Math.max(0.01, m.userData.size * grow * (1 + Math.sin(c.age * 0.8 + i) * 0.06))); m.rotation.y += dt * 0.12; });
        if (c.age > SMOKE_TIME) { c.group.removeFromParent(); this.clouds.splice(this.clouds.indexOf(c), 1); }
      }
    }

    fly(p, dt) {
      const { cfg } = p;
      p.age += dt;
      p.fuse -= dt;
      if (p.hidden) {   // fremdes Geschoss ist eingeschlagen, der Schütze meldet gleich den Punkt
        if ((p.hidden -= dt) <= 0) this.remove(p);
        return;
      }
      p.v.y -= cfg.gravity * dt;
      const step = p.v.clone().multiplyScalar(dt);
      const length = step.length();
      const dir = step.clone().divideScalar(length || 1);
      const hit = length > 1e-4 ? this.hit(p, dir, length) : null;
      if (hit && !cfg.fuse) {
        p.at.addScaledVector(dir, Math.max(0, hit.distance - 0.05));
        if (p.by) return this.explode(p, hit.vehicle);
        p.hidden = 1;
        p.mesh.visible = false;
        return;
      }
      if (hit) {   // Handgranate prallt ab
        p.at.addScaledVector(dir, Math.max(0, hit.distance - 0.02));
        const n = hit.normal;
        if (n) p.v.addScaledVector(n, -1.4 * Math.min(0, p.v.dot(n))).multiplyScalar(0.55);
        else p.v.multiplyScalar(-0.2);
        if (n) p.at.addScaledVector(n, 0.03);
        if (length / dt > 3) this.ctx.sound.clink(p.at.distanceTo(this.ctx.camera.position));
      } else p.at.add(step);
      p.mesh.position.copy(p.at);
      if (cfg.fuse) { p.mesh.rotation.x += dt * Math.min(12, p.v.length()); p.mesh.rotation.z += dt * 3; }
      else if (length > 1e-4) p.mesh.lookAt(p.at.clone().sub(dir));
      if (cfg.trail && (p.trail -= dt) <= 0) {
        p.trail = 0.018;
        this.ctx.smoke.spawn(p.at, new THREE.Vector3(rand(-0.4, 0.4), rand(-0.2, 0.5), rand(-0.4, 0.4)), { size: rand(0.14, 0.32), life: rand(0.4, 1.1), color: p.age < 0.12 ? 0xffb347 : 0xc9c9c4, opacity: 0.6, rise: 0.4 });
      }
      if (p.fuse <= 0) {
        if (p.by) this.explode(p);
        else if (p.fuse < -1) this.remove(p);
      }
    }

    /** Was liegt auf dem nächsten Stück der Bahn? */
    hit(p, dir, length) {
      const { world, net } = this.ctx;
      this.ray.set(p.at, dir);
      this.ray.far = length;
      const solids = p.skip ? world.solids.filter((o) => o.userData.vehicle !== p.skip) : world.solids;
      const found = this.ray.intersectObjects(p.by === 'me' ? solids.concat(net.hittables()) : solids, false)[0];
      let best = found ? { distance: found.distance, normal: found.face.normal.clone().transformDirection(found.object.matrixWorld), vehicle: found.object.userData.vehicle || null } : null;
      if (p.by && p.by !== 'me') {
        for (const foe of this.ctx.bots().enemies(p.by)) {
          const body = this.ctx.bots().bodyHit(p.at, dir, foe);
          if (body && body.t < length && (!best || body.t < best.distance)) best = { distance: body.t, normal: null, vehicle: null };
        }
      }
      return best;
    }
  }

  /** Abschusswinkel, damit ein Geschoss mit Tempo v und Fallbeschleunigung g die Strecke d und Höhe h trifft. */
  FPS.lob = (d, h, v, g) => {
    if (g < 0.01) return Math.atan2(h, d);
    const root = v ** 4 - g * (g * d * d + 2 * h * v * v);
    return root < 0 ? Math.PI / 4 : Math.atan((v * v - Math.sqrt(root)) / (g * d));
  };
  {
    const [v, g, a] = [60, 5, FPS.lob(100, 3, 60, 5)];
    const t = 100 / (v * Math.cos(a));
    console.assert(Math.abs(v * Math.sin(a) * t - g * t * t / 2 - 3) < 1e-6, 'projectiles: lob hits the target');
  }

  FPS.Projectiles = Projectiles;
})();
