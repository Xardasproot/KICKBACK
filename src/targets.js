// Ziele: laufende Low-Poly-Gegner (zerplatzen) und Zielscheiben (fallen um).
(() => {
  const { flat, rand, clamp, damp } = FPS.util;

  const mesh = (parent, geometry, color, x, y, z) => {
    const m = new THREE.Mesh(geometry, flat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const boxGeo = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const ARENA_LIMIT = FPS.CONFIG.arena.half - 0.6;

  /** Freier Flug nach einer Explosion: trudeln, an Arena und Deckungen abprallen. */
  class Flight {
    constructor(object, pivot, colliders) {
      this.object = object;
      this.pivot = new THREE.Vector3(0, pivot, 0);   // Drehpunkt über dem Fußpunkt
      this.colliders = colliders;
      this.center = new THREE.Vector3();
      this.velocity = new THREE.Vector3();
      this.axis = new THREE.Vector3();
      this.turn = new THREE.Quaternion();
      this.active = false;
      this.attractor = null;   // schwarzes Loch der Supernova: { pos, strength }
      this.holding = false;    // im Sog gefangen, der Flug endet erst nach der Freigabe
    }

    /** Vom Sog erfasst: schwebt zum Zentrum, kreist und wartet auf die Detonation. */
    capture(attractor) {
      this.start(new THREE.Vector3());
      this.attractor = attractor;
      this.holding = true;
    }

    /** Detonation: aus dem Sog heraus nach außen schleudern. */
    release(velocity) {
      this.attractor = null;
      this.holding = false;
      this.velocity.copy(velocity);
      this.time = 0;
      this.bounces = 0;
    }

    start(velocity) {
      this.center.copy(this.object.position).add(this.pivot);
      this.velocity.copy(velocity);
      this.axis.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      this.spin = rand(9, 17);
      this.time = 0;
      this.bounces = 0;
      this.active = true;
    }

    /** Liefert true, sobald der Flug vorbei ist. */
    update(dt) {
      this.time += dt;
      const steps = Math.max(1, Math.ceil((this.velocity.length() * dt) / 0.25));
      for (let i = 0; i < steps; i++) this.step(dt / steps);

      this.object.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, this.spin * dt));
      this.object.position.copy(this.pivot).applyQuaternion(this.object.quaternion).negate().add(this.center);

      this.active = this.holding || (this.time < 1.8 && this.bounces < 3);
      return !this.active;
    }

    step(dt) {
      const c = this.center;
      const v = this.velocity;
      const field = this.attractor;
      if (field) {
        // Sog zum Zentrum mit seitlichem Drall: die Ziele umkreisen das Loch spiralförmig.
        const to = field.pos.clone().sub(c);
        const distance = Math.max(0.8, to.length());
        to.divideScalar(distance);
        v.addScaledVector(to, field.strength * dt);
        v.x += to.z * field.strength * 0.6 * dt;
        v.z -= to.x * field.strength * 0.6 * dt;
        v.multiplyScalar(Math.exp(-0.9 * dt));
      } else {
        v.y -= 20 * dt;
      }
      c.addScaledVector(v, dt);

      if (c.y < 0.45) {
        c.y = 0.45;
        v.y *= -0.45;
        v.x *= 0.72;
        v.z *= 0.72;
        this.bounces++;
      }
      for (const axis of ['x', 'z']) {
        if (Math.abs(c[axis]) > ARENA_LIMIT) {
          c[axis] = Math.sign(c[axis]) * ARENA_LIMIT;
          v[axis] *= -0.55;
          this.bounces++;
        }
      }
      for (const box of this.colliders) {
        if (!box.containsPoint(c)) continue;
        // Auf der Seite mit der geringsten Eindringtiefe hinausschieben.
        let best = null;
        for (const axis of ['x', 'y', 'z']) {
          for (const [edge, sign] of [[box.min[axis], -1], [box.max[axis], 1]]) {
            const depth = Math.abs(c[axis] - edge);
            if (!best || depth < best.depth) best = { axis, edge, sign, depth };
          }
        }
        c[best.axis] = best.edge + best.sign * 0.01;
        v[best.axis] = Math.abs(v[best.axis]) * best.sign * 0.5;
        this.bounces++;
      }
    }

    reset() {
      this.active = false;
      this.object.quaternion.identity();
    }
  }

  class Enemy {
    constructor(scene, ctx, { from, to, speed, color, y = 0 }) {
      this.ctx = ctx;   // { debris, smoke, sound, colliders }
      this.from = new THREE.Vector3(from[0], y, from[1]);
      this.to = new THREE.Vector3(to[0], y, to[1]);
      this.speed = speed;
      this.parts = [];
      this.group = new THREE.Group();
      scene.add(this.group);

      const dark = 0x2f3542;
      const skin = 0xf1c27d;
      const part = (parent, geometry, c, x, y, z, head = false) => {
        const m = mesh(parent, geometry, c, x, y, z);
        m.userData = { target: this, head, color: c };
        this.parts.push(m);
        return m;
      };

      this.body = new THREE.Group();
      this.group.add(this.body);
      this.legs = [-0.17, 0.17].map((x) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.75, 0);
        this.group.add(pivot);
        part(pivot, boxGeo(0.24, 0.75, 0.26), dark, 0, -0.375, 0);
        return pivot;
      });
      part(this.body, new THREE.CylinderGeometry(0.44, 0.3, 0.72, 6), color, 0, 1.12, 0);
      part(this.body, boxGeo(0.42, 0.28, 0.12), dark, 0, 1.18, 0.32);
      part(this.body, new THREE.IcosahedronGeometry(0.27, 0), skin, 0, 1.73, 0, true);
      part(this.body, boxGeo(0.42, 0.09, 0.08), dark, 0, 1.76, 0.24, true);
      part(this.body, new THREE.ConeGeometry(0.31, 0.22, 6), color, 0, 1.99, 0, true);
      this.arms = [-0.53, 0.53].map((x) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, 1.42, 0);
        this.body.add(pivot);
        part(pivot, boxGeo(0.18, 0.62, 0.2), color, 0, -0.26, 0);
        part(pivot, boxGeo(0.16, 0.14, 0.18), skin, 0, -0.64, 0);
        return pivot;
      });

      this.flight = new Flight(this.group, 1.1, ctx.colliders);
      this.spawn(rand(0, 1));
    }

    center() {
      return this.group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    }

    /** Von der Druckwelle erfasst: erst fliegen, dann zerplatzen. */
    launch(velocity) {
      this.alive = false;
      this.group.scale.setScalar(1);
      this.flight.start(velocity);
      return 150;
    }

    capture(attractor) {
      this.alive = false;
      this.group.scale.setScalar(1);
      this.flight.capture(attractor);
    }

    release(velocity) {
      this.flight.release(velocity);
      return 150;
    }

    spawn(progress = Math.random()) {
      this.alive = true;
      this.hp = 100;
      this.progress = progress;
      this.direction = Math.random() < 0.5 ? -1 : 1;
      this.phase = rand(0, 6);
      this.flinch = 0;
      this.grow = 0;
      this.timer = 0;
      this.flight.reset();
      this.group.visible = true;
      this.group.scale.setScalar(0.01);
      this.group.position.lerpVectors(this.from, this.to, progress);
    }

    update(dt, playerPosition) {
      if (this.flight.active) {
        const trail = this.center();
        this.ctx.smoke.spawn(trail, new THREE.Vector3(), { size: rand(0.14, 0.24), life: 0.5, color: 0xffa62b, opacity: 0.7, rise: 0.2 });
        if (this.flight.update(dt)) {
          this.shatter(this.flight.velocity.clone().normalize(), 1.4);
          this.ctx.sound.shatter();
        }
        return;
      }
      if (!this.alive) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.spawn();
          this.puff(0x7ee8ff);
        }
        return;
      }

      this.grow = Math.min(1, this.grow + dt * 3.5);
      const overshoot = 1 + Math.sin(this.grow * Math.PI) * 0.22;
      this.group.scale.setScalar(Math.max(0.01, this.grow * overshoot));

      const length = this.from.distanceTo(this.to);
      this.progress += (this.direction * this.speed * dt) / length;
      if (this.progress > 1 || this.progress < 0) {
        this.direction *= -1;
        this.progress = clamp(this.progress, 0, 1);
      }
      this.group.position.lerpVectors(this.from, this.to, this.progress);

      // Immer zum Spieler schauen.
      this.group.rotation.y = Math.atan2(playerPosition.x - this.group.position.x, playerPosition.z - this.group.position.z);

      this.phase += dt * this.speed * 3.4;
      const swing = Math.sin(this.phase) * 0.6;
      this.legs[0].rotation.x = swing;
      this.legs[1].rotation.x = -swing;
      this.arms[0].rotation.x = -swing * 0.7;
      this.arms[1].rotation.x = swing * 0.7;
      this.flinch = damp(this.flinch, 0, 9, dt);
      this.body.rotation.x = -this.flinch;
      this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.05;
    }

    puff(color) {
      const center = this.group.position.clone();
      for (let i = 0; i < 12; i++) {
        const at = center.clone().add(new THREE.Vector3(rand(-0.4, 0.4), rand(0.2, 1.9), rand(-0.4, 0.4)));
        this.ctx.smoke.spawn(at, new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1)), { size: rand(0.1, 0.22), life: rand(0.4, 0.7), color, rise: 0.3 });
      }
    }

    hit({ damage, direction, mesh: part, weapon }) {
      const head = part.userData.head;
      const total = damage * (head ? weapon.headMultiplier : 1);
      this.hp -= total;
      this.flinch = Math.min(0.55, this.flinch + total / 220);
      if (this.hp > 0) return { killed: false, head, points: 10 };

      this.shatter(direction, weapon.id === 'sniper' ? 2 : 1);
      this.ctx.sound.shatter();
      return { killed: true, head, points: head ? 200 : 100 };
    }

    shatter(direction, force) {
      this.group.updateMatrixWorld(true);
      const origin = new THREE.Vector3();
      for (const part of this.parts) {
        part.getWorldPosition(origin);
        for (let i = 0; i < 7; i++) {
          const at = origin.clone().add(new THREE.Vector3(rand(-0.16, 0.16), rand(-0.22, 0.22), rand(-0.16, 0.16)));
          const velocity = new THREE.Vector3(rand(-3.5, 3.5), rand(1, 7), rand(-3.5, 3.5)).addScaledVector(direction, rand(2, 7) * force);
          this.ctx.debris.spawn(at, velocity, rand(0.07, 0.19), part.userData.color, rand(1.2, 2.2));
        }
      }
      this.alive = false;
      this.group.visible = false;
      this.timer = 3.2;
    }

    get hittable() {
      return this.alive && this.grow > 0.5 ? this.parts : [];
    }
  }

  class Board {
    constructor(scene, ctx, { x, z, height = 1.55, travel = 0, speed = 0 }) {
      this.ctx = ctx;
      this.baseX = x;
      this.travel = travel;
      this.speed = speed;
      this.phase = rand(0, 6);

      this.z = z;
      this.group = new THREE.Group();    // Position auf der Bahn
      this.group.position.set(x, 0, z);
      scene.add(this.group);
      mesh(this.group, boxGeo(0.9, 0.14, 0.5), 0x2f3542, 0, 0.07, 0);
      this.pivot = new THREE.Group();    // klappt um den Fußpunkt
      this.pivot.position.y = 0.14;
      this.group.add(this.pivot);
      mesh(this.pivot, boxGeo(0.12, height, 0.08), 0x8a5424, 0, height / 2, -0.06);

      this.bullseyeHeight = height;
      this.parts = [];
      const rings = [[0.62, 0xf5f6fa], [0.46, 0xff4757], [0.3, 0xf5f6fa], [0.14, 0xff4757]];
      rings.forEach(([radius, color], i) => {
        const geometry = new THREE.CylinderGeometry(radius, radius, 0.07, 12);
        geometry.rotateX(Math.PI / 2);
        const ring = mesh(this.pivot, geometry, color, 0, height, i * 0.012);
        ring.userData = { target: this, color };
        this.parts.push(ring);
      });

      if (travel) mesh(scene, boxGeo(travel * 2 + 1, 0.05, 0.18), 0x2f3542, x, 0.025, z);
      this.flight = new Flight(this.group, height * 0.8, ctx.colliders);
      this.reset();
    }

    reset() {
      this.alive = true;
      this.timer = 0;
      this.angle = 0;
      this.spin = 0;
      this.flight.reset();
      this.group.visible = true;
      this.group.position.set(this.group.position.x, 0, this.z);
    }

    center() {
      return this.group.position.clone().add(new THREE.Vector3(0, this.parts[0].position.y, 0));
    }

    launch(velocity) {
      this.alive = false;
      this.blown = true;
      this.flight.start(velocity);
      return 75;
    }

    capture(attractor) {
      this.alive = false;
      this.blown = true;
      this.flight.capture(attractor);
    }

    release(velocity) {
      this.flight.release(velocity);
      return 75;
    }

    burst() {
      const at = this.flight.center;
      for (let i = 0; i < 28; i++) {
        const velocity = new THREE.Vector3(rand(-5, 5), rand(1, 8), rand(-5, 5));
        this.ctx.debris.spawn(at, velocity, rand(0.08, 0.2), [0xf5f6fa, 0xff4757, 0x8a5424][i % 3], rand(0.9, 1.8));
      }
      this.group.visible = false;
      this.timer = 3;
    }

    update(dt) {
      if (this.flight.active) {
        if (this.flight.update(dt)) this.burst();
        return;
      }
      if (this.blown) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.blown = false;
          this.group.position.x = this.baseX;
          this.reset();
        }
        return;
      }

      if (this.travel) {
        if (this.alive) this.phase += (dt * this.speed) / this.travel;
        this.group.position.x = this.baseX + Math.sin(this.phase) * this.travel;
      }

      if (!this.alive) {
        this.timer -= dt;
        this.spin -= 16 * dt;                  // Schwerkraft zieht die Scheibe um
        this.angle += this.spin * dt;
        if (this.angle < -1.52) {
          this.angle = -1.52;
          this.spin = Math.abs(this.spin) > 1.2 ? -this.spin * 0.32 : 0;
        }
        if (this.timer <= 0) this.alive = true;
      } else {
        this.angle = damp(this.angle, 0, 7, dt);
      }
      this.pivot.rotation.x = this.angle;
    }

    hit({ point, direction, mesh: part }) {
      const local = part.parent.worldToLocal(point.clone());
      const offset = Math.hypot(local.x, local.y - this.bullseyeHeight);
      const points = offset < 0.14 ? 100 : offset < 0.3 ? 50 : offset < 0.46 ? 30 : 15;

      this.alive = false;
      this.timer = 3;
      this.spin = -5;
      this.ctx.sound.clang();
      for (let i = 0; i < 22; i++) {
        const velocity = new THREE.Vector3(rand(-3, 3), rand(0, 5), rand(-3, 3)).addScaledVector(direction, rand(-2, 3));
        this.ctx.debris.spawn(point, velocity, rand(0.04, 0.1), i % 2 ? part.userData.color : 0xf5f6fa, rand(0.6, 1.3));
      }
      return { killed: true, head: offset < 0.14, points };
    }

    get hittable() {
      return this.alive ? this.parts : [];
    }
  }

  class Targets {
    constructor(scene, ctx) {
      const enemies = [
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
      ];
      const boards = [
        ...[-20, -13, -6, 6, 13, 20].map((x) => ({ x, z: -26 })),
        { x: 0, z: -28, height: 2.6 },
        { x: -7, z: -20, travel: 6, speed: 4 },
        { x: 7, z: -23, travel: 7, speed: 6 }
      ];
      this.list = [
        ...enemies.map((e) => new Enemy(scene, ctx, e)),
        ...boards.map((b) => new Board(scene, ctx, b))
      ];
    }

    hittables() {
      return this.list.flatMap((t) => t.hittable);
    }

    /** Druckwelle: schleudert alles im Radius (und das direkt getroffene Ziel) weg. */
    blast(point, direction, cfg, direct) {
      let count = 0;
      let points = 0;
      const forward = direction.clone().setY(0).normalize();
      for (const target of this.list) {
        if (!target.alive) continue;
        const at = target.center();
        const distance = at.distanceTo(point);
        if (target !== direct && distance > cfg.radius) continue;

        const push = at.sub(point).setY(0).normalize().addScaledVector(forward, 0.6).normalize();
        const falloff = 1 - 0.35 * clamp(distance / cfg.radius, 0, 1);
        const velocity = push.multiplyScalar(cfg.launchSpeed * falloff * rand(0.85, 1.15));
        velocity.y = cfg.launchLift * falloff * rand(0.8, 1.25);
        points += target.launch(velocity);
        count++;
      }
      return { count, points };
    }

    /** Fängt alle lebenden Ziele im Radius im Sog der Singularität ein. */
    capture(point, radius, attractor) {
      const caught = [];
      for (const target of this.list) {
        if (!target.alive || target.center().distanceTo(point) > radius) continue;
        target.capture(attractor);
        caught.push(target);
      }
      return caught;
    }

    update(dt, playerPosition) {
      for (const target of this.list) target.update(dt, playerPosition);
    }
  }

  FPS.Targets = Targets;
})();
