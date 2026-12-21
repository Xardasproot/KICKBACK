// Geschoss der Supernova: fliegt als schwarzes Loch, saugt die Arena zusammen,
// kollabiert und detoniert als gewaltige Supernova.
(() => {
  const { rand, clamp, lerp } = FPS.util;
  const UP = new THREE.Vector3(0, 1, 0);

  const additive = (color, opacity, extra) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, ...extra
  });
  const DEBRIS_COLORS = [0x9aa7b8, 0xe09a3e, 0x6b7c8f, 0x9b5cff, 0xffffff, 0x3d5170];

  /** Ein einzelnes Geschoss samt Sog- und Detonationsphase. */
  class Shot {
    constructor(scene) {
      this.group = new THREE.Group();
      this.group.visible = false;
      scene.add(this.group);
      this.pos = this.group.position;

      const sphere = new THREE.IcosahedronGeometry(1, 1);
      this.core = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: 0x000000 }));
      this.halo = new THREE.Mesh(sphere, additive(0x7a3cff, 0.35));
      this.halo.scale.setScalar(1.3);
      this.cage = new THREE.Mesh(sphere, additive(0xd8b8ff, 0.5, { wireframe: true }));
      this.cage.scale.setScalar(1.8);
      this.discs = [
        [1.45, 3.4, 0xff9a3d, 0.85, 1.25],
        [1.2, 2.3, 0xb066ff, 0.75, -0.8],
        [2.2, 4.6, 0xff5a8a, 0.35, 0.4]
      ].map(([inner, outer, color, opacity, tilt]) => {
        const disc = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40, 1), additive(color, opacity));
        disc.rotation.x = tilt;
        return disc;
      });
      this.rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 4, 40), additive(0xffffff, 0.9));
      this.rim.rotation.x = 1.25;
      this.group.add(this.core, this.halo, this.cage, this.rim, ...this.discs);
      this.state = 'idle';
    }

    get busy() {
      return this.state !== 'idle';
    }

    start(sys, origin, direction, cfg, power) {
      this.sys = sys;
      this.cfg = cfg;
      this.power = power;
      this.scale = 0.6 + 0.4 * power;
      this.radius = cfg.pullRadius * this.scale;
      this.dir = direction.clone();
      this.normal = UP.clone();
      this.air = true;
      this.pos.copy(origin);
      this.age = 0;
      this.t = 0;
      this.size = 0.5;
      this.dim = 0;
      this.carry = 0;
      this.captured = [];
      this.attractor = null;
      this.state = 'flight';
      this.group.visible = true;
      this.group.scale.setScalar(this.size);
      this.shape(0, 0.5);
    }

    /** Scheiben drehen sich, je weiter das Loch ist, desto schneller. */
    shape(dt, speed) {
      this.discs.forEach((disc, i) => { disc.rotation.z += dt * speed * (i % 2 ? -1.3 : 1) * (1 + i * 0.4); });
      this.cage.rotation.y += dt * speed * 0.6;
      this.cage.rotation.x += dt * speed * 0.35;
      this.rim.rotation.z -= dt * speed * 1.5;
    }

    update(dt) {
      const { ctx } = this.sys;
      if (this.state === 'flight') this.fly(dt, ctx);
      else if (this.state === 'pull') this.pull(dt, ctx);
      else if (this.state === 'collapse') this.collapse(dt, ctx);
    }

    fly(dt, ctx) {
      const cfg = this.cfg;
      this.age += dt;
      const step = cfg.speed * dt;
      this.sys.raycaster.set(this.pos, this.dir);
      this.sys.raycaster.far = step + 0.6;
      const hit = this.sys.raycaster.intersectObjects(ctx.solids(), false)[0];

      if (hit) {
        this.normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : UP.clone();
        this.pos.copy(hit.point).addScaledVector(this.normal, 0.6);
        this.air = false;
        this.beginPull(ctx);
        return;
      }
      this.pos.addScaledVector(this.dir, step);
      this.shape(dt, 6);

      // Violette Schleppe
      ctx.smoke.spawn(this.pos, new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), {
        size: rand(0.25, 0.5), life: rand(0.35, 0.7), color: Math.random() < 0.5 ? 0x9b5cff : 0xd8b8ff, opacity: 0.8, rise: 0
      });
      this.sys.light.position.copy(this.pos);
      this.sys.light.intensity = 160;

      if (this.age > cfg.maxFlight) this.beginPull(ctx);
    }

    beginPull(ctx) {
      this.state = 'pull';
      this.t = 0;
      this.attractor = { pos: this.pos, strength: 0 };
      this.captured = ctx.targets.capture(this.pos, this.radius, this.attractor);
      ctx.sound.novaPull(this.pos.distanceTo(ctx.camera.position), this.cfg.pullTime);
      for (const target of this.captured) target.puff?.(0xb48cff);
    }

    pull(dt, ctx) {
      const cfg = this.cfg;
      this.t += dt;
      const p = clamp(this.t / cfg.pullTime, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      this.size = lerp(0.9, cfg.coreRadius * this.scale, ease);
      this.group.scale.setScalar(this.size);
      this.shape(dt, 1.5 + p * 7);
      this.halo.material.opacity = 0.35 + p * 0.3;
      this.dim = Math.pow(p, 0.6) * cfg.darkness * this.scale;
      this.attractor.strength = cfg.pullStrength * (0.35 + 0.65 * p);

      this.sys.light.position.copy(this.pos);
      this.sys.light.intensity = 300 + 1500 * p;

      // Trümmer aus der ganzen Arena stürzen ins Zentrum.
      this.carry += cfg.debrisRate * dt;
      while (this.carry >= 1) {
        this.carry -= 1;
        const angle = rand(0, Math.PI * 2);
        const r = rand(4, this.radius * 0.7);
        const at = new THREE.Vector3(this.pos.x + Math.cos(angle) * r, Math.max(0.3, this.pos.y + rand(-1.5, 5)), this.pos.z + Math.sin(angle) * r);
        const life = rand(0.55, 1);
        const to = this.pos.clone().sub(at);
        const velocity = to.clone().divideScalar(life);
        velocity.x += (to.z * 0.45) / life;
        velocity.z -= (to.x * 0.45) / life;
        ctx.debris.spawn(at, velocity, rand(0.08, 0.3), DEBRIS_COLORS[(Math.random() * DEBRIS_COLORS.length) | 0], life, 0);
      }

      // Sog auf den Spieler
      const player = ctx.player;
      const dx = this.pos.x - player.position.x;
      const dy = this.pos.y - (player.position.y + 1);
      const dz = this.pos.z - player.position.z;
      const d = Math.hypot(dx, dy, dz);
      const reach = this.radius * 1.1;
      if (d < reach && d > 0.5) {
        const f = 1 - d / reach;
        const a = cfg.playerPull * f * (0.3 + 0.7 * p);
        player.knock.x += (dx / d) * a * dt;
        player.knock.z += (dz / d) * a * dt;
        player.velocity.y += (dy / d) * a * dt * 0.6;
        this.sys.pullAmount = Math.max(this.sys.pullAmount, p * Math.min(1, f * 1.6));
      }
      const near = clamp(1.2 - d / 80, 0.15, 1);
      ctx.rig.trauma = Math.max(ctx.rig.trauma, (0.1 + 0.5 * p * p) * near);

      if (p >= 1) {
        this.state = 'collapse';
        this.t = 0;
        this.collapseFrom = this.size;
        ctx.sound.novaCollapse();
      }
    }

    collapse(dt, ctx) {
      const cfg = this.cfg;
      this.t += dt;
      const q = clamp(this.t / cfg.collapseTime, 0, 1);
      this.size = lerp(this.collapseFrom, 0.4, q * q) * (1 + Math.sin(this.t * 90) * 0.04);
      this.group.scale.setScalar(this.size);
      this.shape(dt, 9 + q * 30);
      this.rim.material.opacity = 0.9 + q * 0.1;
      this.halo.material.opacity = 0.7 + q * 0.3;
      this.sys.light.position.copy(this.pos);
      this.sys.light.intensity = 1800 + 2500 * q;
      this.dim = this.cfg.darkness * this.scale;
      ctx.rig.trauma = Math.max(ctx.rig.trauma, 0.5 + 0.4 * q);
      if (q >= 1) this.detonate(ctx);
    }

    detonate(ctx) {
      const cfg = this.cfg;
      const b = cfg.blast;
      const k = this.scale;
      const radius = b.radius * k;
      const pos = this.pos.clone();
      const normal = this.normal.clone();

      ctx.explosions.spawn(pos, normal, { ...b, radius, debris: Math.round(b.debris * k) });
      ctx.explosions.light.intensity = 3500;
      this.sys.later(0.15, () => ctx.explosions.spawn(pos, normal, { ...b, radius: radius * 0.62, shockwaveTime: b.shockwaveTime * 0.8, debris: 140 }));
      this.sys.later(0.32, () => ctx.explosions.spawn(pos, normal, { ...b, radius: radius * 1.3, shockwaveTime: b.shockwaveTime * 1.15, debris: 90 }));
      if (!this.air) ctx.decals.spawn(pos.clone().addScaledVector(normal, -0.55), normal, 9);

      // Alle, die im Sog hängen, werden nach außen geschleudert, der Rest von der Druckwelle erfasst.
      let points = 0;
      let count = 0;
      for (const target of this.captured) {
        const out = target.center().sub(pos).setY(0);
        if (out.lengthSq() < 0.01) out.set(rand(-1, 1), 0, rand(-1, 1));
        const velocity = out.normalize().multiplyScalar(b.launchSpeed * k * rand(0.8, 1.25));
        velocity.y = b.launchLift * rand(0.8, 1.3);
        points += target.release(velocity);
        count++;
      }
      const rest = ctx.targets.blast(pos, this.dir, { radius, launchSpeed: b.launchSpeed * k, launchLift: b.launchLift }, null);
      points += rest.points;
      count += rest.count;
      if (count) {
        ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× SUPERNOVA` });
        ctx.sound.hit(false);
      }

      // Der Spieler wird von der Druckwelle erfasst.
      const player = ctx.player;
      const dx = player.position.x - pos.x;
      const dz = player.position.z - pos.z;
      const d = Math.hypot(dx, player.position.y + 1 - pos.y, dz);
      const reach = radius * 1.15;
      if (d < reach) {
        const s = 1 - 0.75 * clamp(d / reach, 0, 1);
        const away = new THREE.Vector3(dx, 0, dz);
        if (away.lengthSq() < 0.01) away.set(rand(-1, 1), 0, rand(-1, 1));
        away.normalize();
        player.shove(away, { impulse: b.playerImpulse * s, lift: b.playerLift * s + 3, maxRise: b.playerMaxRise });
      }

      const near = clamp(1.15 - d / 120, 0.3, 1);
      ctx.rig.addShake(b.shake * near);
      ctx.rig.fovKick = Math.max(ctx.rig.fovKick, b.fovPunch * near);
      ctx.rig.fovRecover = 4;
      ctx.hud.flash(b.flash, 1.5);
      ctx.freeze(b.hitstop);
      ctx.sound.supernova(d);
      this.sys.blow(pos, radius);

      this.state = 'idle';
      this.dim = 0;
      this.group.visible = false;
    }
  }

  class Singularities {
    /**
     * ctx: { scene, targets, world, debris, smoke, decals, explosions, sound, hud, rig, player, camera,
     *        solids(), freeze(seconds) }
     */
    constructor(ctx) {
      this.ctx = ctx;
      this.raycaster = new THREE.Raycaster();
      this.shots = Array.from({ length: 3 }, () => new Shot(ctx.scene));
      this.timers = [];
      this.dim = 0;
      this.pullAmount = 0;   // 0..1, wie stark der Sog gerade am Spieler zerrt

      // Licht bleibt immer in der Szene, damit keine Shader neu kompiliert werden.
      this.light = new THREE.PointLight(0xb48cff, 0, 120, 1.6);
      ctx.scene.add(this.light);

      // Lichtsäule und Blitzkugel der Detonation
      this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.6, 110, 14, 1, true), additive(0xe6d4ff, 0));
      this.pillar.visible = false;
      this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0xffffff, 0));
      this.dome.visible = false;
      ctx.scene.add(this.pillar, this.dome);
      this.blast = null;
    }

    get active() {
      return this.shots.some((s) => s.busy);
    }

    fire(origin, direction, cfg, power) {
      const shot = this.shots.find((s) => !s.busy) || this.shots[0];
      shot.start(this, origin, direction, cfg, power);
    }

    later(delay, fn) {
      this.timers.push({ delay, fn });
    }

    blow(point, radius) {
      this.blast = { age: 0, radius };
      this.pillar.position.set(point.x, 55, point.z);
      this.dome.position.copy(point);
      this.pillar.visible = this.dome.visible = true;
    }

    update(dt) {
      this.pullAmount = 0;
      for (const timer of this.timers) timer.delay -= dt;
      const due = this.timers.filter((t) => t.delay <= 0);
      this.timers = this.timers.filter((t) => t.delay > 0);
      due.forEach((t) => t.fn());

      let dim = 0;
      for (const shot of this.shots) {
        if (!shot.busy) continue;
        shot.update(dt);
        dim = Math.max(dim, shot.dim);
      }
      // Himmel dunkelt langsam ab und springt bei der Detonation zurück.
      this.dim += (dim - this.dim) * (1 - Math.exp(-(dim > this.dim ? 5 : 40) * dt));
      this.ctx.world.setDim(this.dim);

      const blast = this.blast;
      if (blast) {
        blast.age += dt;
        const t = blast.age;
        const r = blast.radius;
        const fade = Math.max(0, 1 - t / 1.1);
        this.pillar.scale.set(1 + t * 1.2, 1, 1 + t * 1.2);
        this.pillar.material.opacity = fade * fade * 0.85;
        const grow = 1 - Math.pow(1 - Math.min(1, t / 0.55), 3);
        this.dome.scale.setScalar(1 + grow * r * 1.25);
        this.dome.material.opacity = Math.max(0, 1 - t / 0.55) * 0.85;
        if (t > 1.1) {
          this.blast = null;
          this.pillar.visible = this.dome.visible = false;
        }
      }
      if (!this.active) this.light.intensity *= Math.exp(-9 * dt);
    }
  }

  FPS.Singularities = Singularities;
})();
