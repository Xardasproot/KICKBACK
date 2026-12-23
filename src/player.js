// Bewegung, Sprung, Kollision und Rückstoß-Knockback.
(() => {
  const { damp } = FPS.util;
  const MAX_SLOPE = 1.5;   // steilster begehbarer Hang (Höhe pro Meter)
  const CLIMB_HOLD = 0.15;   // so lange (Sekunden in der Luft) muss die Leertaste gehalten sein, bis man klettert (Kriegssimulation)

  class Player {
    /** space: Raum-Abfragen der Welt (world.space). */
    constructor(space, sound, rig) {
      this.space = space;
      this.cover = null;  // Zwischenspeicher: Boxen in der Umgebung, bis man sie verlässt
      this.sound = sound;
      this.rig = rig;
      this.position = new THREE.Vector3();
      this.velocity = new THREE.Vector3();
      this.knock = new THREE.Vector3();
      this.onEvent = null;       // (name, data) => {} für Effekte im Spiel
      this.side = new THREE.Vector3();   // Versatz des Oberkörpers beim Lehnen (nur REALISTIC, soldier.js)
      this.spawn();
    }

    spawn() {
      const [x, z, , y = this.space.world.terrain ? this.space.floor(x, z) : 0] = FPS.CONFIG.arena.spawn;
      this.position.set(x, y, z);
      this.velocity.set(0, 0, 0);
      this.knock.set(0, 0, 0);
      this.yaw = FPS.CONFIG.arena.spawn[2] || 0;   // optionale Blickrichtung des Startpunkts
      this.pitch = 0;
      this.onGround = true;
      this.bobPhase = 0;
      this.speed = 0;
      this.launched = false;   // von der Rail-Cannon durch die Luft geschleudert
      this.airTime = 0;
      this.tumble = 0;
      // Wallrunning
      this.wall = null;          // { box, nx, nz, tx, tz, side, point }
      this.wallTime = 0;
      this.wallCooldown = 0;
      this.wallLock = 0;
      this.lastWallBox = null;
      this.wallJumpTimer = 0;
      this.wallTilt = 0;         // Kamerarollen
      this.wallBlend = 0;        // 0..1, Sichtfeld-Zuschlag
      this.scrape = 0;
      // Movement
      this.crouched = false;
      this.sliding = false;
      this.slideTime = 0;
      this.slideCooldown = 0;
      this.slideBlend = 0;       // 0..1, Kamera tief + gekippt
      this.crouchBlend = 0;      // 0..1, Augenhöhe
      this.slideTilt = 0;
      this.slideSound = 0;
      this.slamming = false;
      this.jumpsLeft = FPS.CONFIG.player.move.airJumps;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.groundTime = 0;
      this.dashCharge = FPS.CONFIG.player.move.dash.charges;
      this.dashTime = 0;
      this.mantle = null;        // { from, to, t }
      this.hook = null;          // Greifhaken: { point, time }
      this.speedBlend = 0;       // 0..1, Tempo-Sichtfeld und Speedlines
      this.seatEye = null;       // Augenhöhe am aufgestellten MG (sonst null)
      this.prone = false;        // liegt (nur REALISTIC)
      this.proneBlend = 0;
      this.lean = 0;             // -1 links … 1 rechts (nur REALISTIC)
      this.side.set(0, 0, 0);
    }

    /** Bewegung sofort beenden und aufrecht hinstellen (MG besetzen). */
    halt() {
      this.velocity.set(0, 0, 0);
      this.knock.set(0, 0, 0);
      this.wall = this.mantle = this.hook = null;
      this.crouched = this.sliding = this.slamming = this.launched = this.prone = false;
      this.proneBlend = this.lean = 0;
      this.side.set(0, 0, 0);
      this.slideBlend = this.crouchBlend = this.wallBlend = this.speedBlend = this.wallTilt = this.slideTilt = this.tumble = this.speed = 0;
      this.onGround = true;
    }

    /** Hinlegen und aufstehen, vor der Bewegung. Liefert true, wenn man sich gerade hinwirft. */
    lie(dt, input) {
      let down = false;
      // Weggeschleudert, am Haken oder im Dash (nur Movement-Shooter): liegen geht nur am Boden
      if (this.prone && (this.launched || this.hook || this.dashTime > 0) && this.canStand()) this.prone = false;
      // KeyY dazu: auf deutschen Tastaturen liegen Y und Z vertauscht
      if (input.pressed.has('KeyZ') || input.pressed.has('KeyY') || (this.prone && (input.pressed.has('KeyC') || input.pressed.has('Space')))) {
        input.pressed.delete('Space');
        input.pressed.delete('KeyC');
        if (!this.prone) {
          if (this.onGround && !this.mantle) { this.prone = down = true; this.crouched = this.sliding = false; this.sound.land(); this.rig.dip.kick(-0.14); }
        } else if (this.canStand()) this.prone = false;
        else if (this.canStand(FPS.CONFIG.player.move.crouchHeight)) { this.prone = false; this.crouched = true; }
      }
      if (this.prone) {
        for (const key of ['Space', 'KeyC', 'ShiftRight']) input.keys.delete(key);
        input.pressed.delete('Space');
        if (!input.aim) input.keys.delete('ShiftLeft');
      }
      this.proneBlend = damp(this.proneBlend, this.prone ? 1 : 0, 7, dt);
      return down;
    }

    /** Darf er sich gerade an Kanten hochziehen? In der Kriegssimulation nur mit gehaltener Leertaste, damit ein kurzer Sprung im Graben nicht nach oben führt. Bots immer. */
    climbs(input) {
      return !FPS.realistic || !!input.walk || (input.down('Space') && this.airTime > CLIMB_HOLD);
    }

    /** Boxen im Umkreis r. Gemerkt wird ein größeres Stück, damit nicht jeder Teilschritt neu sucht. */
    near(x, z, r) {
      this.space.refresh();
      let c = this.cover;
      if (!c || c.version !== this.space.version || x - r < c.x0 || x + r > c.x1 || z - r < c.z0 || z + r > c.z1) {
        const m = r + 3;
        c = this.cover = { x0: x - m, z0: z - m, x1: x + m, z1: z + m, boxes: this.space.near(x - m, z - m, x + m, z + m), version: this.space.version };
      }
      return c.boxes;
    }

    emit(name, data) {
      if (this.onEvent) this.onEvent(name, data);
    }

    get height() {
      const { height, move } = FPS.CONFIG.player;
      return this.prone ? FPS.CONFIG.milsim.proneHeight : this.crouched || this.sliding ? move.crouchHeight : height;
    }

    /** Augenhöhe über den Füßen (geduckt und im Slide tiefer). */
    get eye() {
      if (this.seatEye !== null) return this.seatEye;
      const { eyeHeight, move } = FPS.CONFIG.player;
      const eye = eyeHeight + (move.crouchEye - eyeHeight) * this.crouchBlend;
      return eye + (FPS.CONFIG.milsim.proneEye - eye) * this.proneBlend;
    }

    /** Gesamtes Kamerarollen aus Wallrun, Slide und Flug. */
    get roll() {
      return this.wallTilt + this.slideTilt - this.lean * FPS.CONFIG.milsim.lean.tilt + Math.sin(this.rig.time * 4.4) * 0.022 * this.proneBlend * Math.min(1, this.speed / 0.6);   // Kriechen schaukelt
    }

    /** Ist über dem Spieler Platz zum Aufstehen? */
    canStand(height = FPS.CONFIG.player.height) {
      const { radius } = FPS.CONFIG.player;
      const p = this.position;
      return !this.near(p.x, p.z, radius).some((box) =>
        p.x + radius > box.min.x && p.x - radius < box.max.x &&
        p.z + radius > box.min.z && p.z - radius < box.max.z &&
        p.y + height > box.min.y && p.y < box.max.y - 0.001);
    }

    /** Freier Platz für den ganzen Körper an (x, y, z)? */
    fits(x, y, z) {
      const { radius, height } = FPS.CONFIG.player;
      const half = FPS.CONFIG.arena.half;
      if (Math.abs(x) > half - radius || Math.abs(z) > half - radius || y < this.space.floor(x, z, y) - 0.05) return false;
      return !this.near(x, z, radius).some((box) =>
        x + radius > box.min.x && x - radius < box.max.x &&
        z + radius > box.min.z && z - radius < box.max.z &&
        y + height > box.min.y && y < box.max.y - 0.001);
    }

    /** Sucht vor dem Spieler eine Kante, auf die er sich hochziehen kann. */
    probeLedge(fx, fz) {
      const { radius, move } = FPS.CONFIG.player;
      const p = this.position;
      const px = p.x + fx * (radius + 0.35);
      const pz = p.z + fz * (radius + 0.35);
      const tops = [this.space.floor(px, pz, p.y)];   // auch steile Geländekanten (Graben)
      for (const box of this.near(px, pz, 0.1)) if (px >= box.min.x && px <= box.max.x && pz >= box.min.z && pz <= box.max.z) tops.push(box.max.y);
      for (const top of tops) {
        if (top <= p.y + 0.45 || top > p.y + move.mantle.reach) continue;
        const tx = p.x + fx * (radius + 0.55);
        const tz = p.z + fz * (radius + 0.55);
        if (!this.fits(tx, top + 0.01, tz)) continue;
        // Auf dem ganzen Weg nach oben darf nichts im Weg sein, sonst zieht man sich durch eine Decke (Minen).
        let clear = true;
        for (let y = p.y + 0.25; y < top && clear; y += 0.25) clear = this.fits(p.x, y, p.z);
        if (!clear || !this.fits(p.x, top + 0.01, p.z)) continue;
        return new THREE.Vector3(tx, top + 0.01, tz);
      }
      return null;
    }

    startMantle(to) {
      this.hook = null;
      this.mantle = { from: this.position.clone(), to, t: 0 };
      this.velocity.set(0, 0, 0);
      this.knock.set(0, 0, 0);
      this.sliding = false;
      this.slamming = false;
      this.launched = false;
      this.wall = null;
      this.sound.mantle();
      this.rig.dip.kick(-0.06);
      this.emit('mantle');
    }

    updateMantle(dt, fx, fz) {
      const mv = FPS.CONFIG.player.move;
      const m = this.mantle;
      m.t = Math.min(1, m.t + dt / mv.mantle.time);
      // Erst hoch, dann nach vorn über die Kante.
      const up = FPS.util.smooth(Math.min(1, m.t / 0.65));
      const over = FPS.util.smooth(Math.max(0, (m.t - 0.35) / 0.65));
      this.position.set(
        m.from.x + (m.to.x - m.from.x) * over,
        m.from.y + (m.to.y - m.from.y) * up,
        m.from.z + (m.to.z - m.from.z) * over
      );
      if (m.t >= 1) {
        this.mantle = null;
        this.onGround = true;
        this.groundTime = 0;
        const exit = Math.max(mv.mantle.exitSpeed, (m.speed || 0) * 0.85);
        this.velocity.set(fx * exit, 0, fz * exit);
        this.jumpsLeft = mv.airJumps;
      }
    }

    startSlide(boost, fx, fz) {
      const mv = FPS.CONFIG.player.move;
      const s = mv.slide;
      if (Math.hypot(this.velocity.x, this.velocity.z) < 0.1) {
        // Senkrechter Slam ohne Tempo: in Blickrichtung losrutschen.
        this.velocity.x = fx * 0.1;
        this.velocity.z = fz * 0.1;
      }
      const speed = Math.hypot(this.velocity.x, this.velocity.z);
      // Der Schub gibt es nur, wenn der letzte Slide etwas her ist (kein Dauer-Spammen).
      const fresh = this.slideCooldown <= 0;
      const extra = (fresh ? s.boost : 0) + boost;
      if (fresh) this.slideCooldown = s.cooldown;
      let target = speed + extra;
      if (fresh) target = Math.max(target, s.startSpeed);
      target = Math.min(target, Math.max(speed, s.maxEntry + boost));
      this.velocity.x *= target / speed;
      this.velocity.z *= target / speed;
      this.sliding = true;
      this.crouched = false;
      this.slideTime = 0;
      this.sound.slideStart(extra > 0);
      this.rig.dip.kick(-0.05);
      this.emit('slide', { boost: extra });
    }

    endSlide(crouchHeld) {
      this.sliding = false;
      this.crouched = crouchHeld || !this.canStand();
    }

    dash(wishX, wishZ, fx, fz) {
      const d = FPS.CONFIG.player.move.dash;
      let dx = wishX;
      let dz = wishZ;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) { dx = fx; dz = fz; } else { dx /= len; dz /= len; }
      const along = this.velocity.x * dx + this.velocity.z * dz;
      const speed = Math.max(d.speed, along);
      this.velocity.x = dx * speed;
      this.velocity.z = dz * speed;
      if (!this.onGround) this.velocity.y = Math.max(this.velocity.y, d.lift);
      this.dashCharge -= 1;
      this.dashTime = d.time;
      this.slamming = false;
      this.launched = false;
      this.knock.multiplyScalar(0.3);
      if (this.wall) this.leaveWall(true);
      this.sound.dash();
      this.rig.fovKick = Math.max(this.rig.fovKick, d.fovKick);
      this.emit('dash', { x: dx, z: dz });
    }

    /**
     * Sucht eine Wand neben dem Spieler, an der er entlanglaufen kann.
     * (fx, fz) ist die Blickrichtung; die Wand muss ungefähr parallel dazu liegen.
     */
    probeWall(fx, fz, prefer = null) {
      const { radius, wallrun } = FPS.CONFIG.player;
      const reach = radius + wallrun.reach;
      const p = this.position;
      let best = null;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = -dx;
        const nz = -dz;
        let tx = -nz;
        let tz = nx;
        let align = tx * fx + tz * fz;
        if (align < 0) { tx = -tx; tz = -tz; align = -align; }
        if (align < wallrun.minAlign) continue;
        const px = p.x + dx * reach;
        const pz = p.z + dz * reach;
        let found = null;
        for (const box of this.near(px, pz, 0.1)) {
          if (px > box.min.x && px < box.max.x && pz > box.min.z && pz < box.max.z &&
              box.min.y < p.y + 0.4 && box.max.y > p.y + 1.5) {
            found = box;
            break;
          }
        }
        if (!found) continue;
        const score = align + (found === prefer ? 2 : 0);
        if (!best || score > best.score) {
          const right = Math.cos(this.yaw) * dx - Math.sin(this.yaw) * dz;   // Wand rechts (+) oder links (-)
          best = {
            box: found, nx, nz, tx, tz, score, side: Math.sign(right) || 1,
            point: new THREE.Vector3(p.x + dx * (radius + 0.02), p.y + 1.1, p.z + dz * (radius + 0.02))
          };
        }
      }
      return best;
    }

    leaveWall(lock) {
      if (!this.wall) return;
      if (lock) {
        this.lastWallBox = this.wall.box;
        this.wallLock = FPS.CONFIG.player.wallrun.sameWallLock;
        this.wallCooldown = FPS.CONFIG.player.wallrun.cooldown;
      }
      this.wall = null;
    }

    updateWall(dt, input, forwardKey, fx, fz) {
      const wr = FPS.CONFIG.player.wallrun;
      if (!wr.maxTime) return;   // REALISTIC
      this.wallCooldown = Math.max(0, this.wallCooldown - dt);
      this.wallJumpTimer = Math.max(0, this.wallJumpTimer - dt);
      this.wallLock = Math.max(0, this.wallLock - dt);
      if (this.wallLock === 0) this.lastWallBox = null;

      if (this.onGround) {
        this.wall = null;
        this.lastWallBox = null;
        return;
      }

      if (this.wall) {
        this.wallTime += dt;
        const contact = this.probeWall(fx, fz, this.wall.box);
        if (!forwardKey || !contact || contact.box !== this.wall.box || this.wallTime > wr.maxTime) {
          this.leaveWall(true);
          return;
        }
        this.wall = contact;
        if (input.pressed.has('Space')) this.wallJump(contact);
        return;
      }

      if (this.wallCooldown > 0 || !forwardKey || this.slamming || this.launched && this.knock.length() > 22) return;
      const contact = this.probeWall(fx, fz);
      if (!contact || contact.box === this.lastWallBox) return;

      this.wall = contact;
      this.wallTime = 0;
      this.launched = false;
      this.slamming = false;
      this.jumpsLeft = FPS.CONFIG.player.move.airJumps;
      this.knock.set(0, 0, 0);
      const along = this.velocity.x * contact.tx + this.velocity.z * contact.tz;
      const run = Math.max(wr.speed, along);
      this.velocity.x = contact.tx * run;
      this.velocity.z = contact.tz * run;
      this.velocity.y = Math.max(this.velocity.y, wr.entryLift);
      this.sound.wallGrab();
      this.rig.dip.kick(-0.05);
    }

    wallJump(contact) {
      const wr = FPS.CONFIG.player.wallrun;
      const run = Math.hypot(this.velocity.x, this.velocity.z) * wr.jumpAlong;
      this.velocity.x = contact.nx * wr.jumpOut + contact.tx * run;
      this.velocity.z = contact.nz * wr.jumpOut + contact.tz * run;
      this.velocity.y = wr.jumpUp;
      this.wallJumpTimer = 0.45;
      this.jumpUsed = true;
      this.leaveWall(true);
      this.sound.wallJump();
      this.rig.dip.kick(-0.08);
    }

    /** Schleudert den Spieler entgegen der Schussrichtung durch die Luft. */
    launch(direction, { impulse, lift, maxRise }) {
      this.knock.x -= direction.x * impulse;
      this.knock.z -= direction.z * impulse;
      const rise = Math.max(this.velocity.y, 0) - direction.y * impulse + lift;
      this.velocity.y = Math.min(maxRise, rise);
      this.onGround = false;
      this.launched = true;
      this.airTime = 0;
      this.wall = null;
      this.wallCooldown = 0.35;
    }

    /** Steht er auf einem Sprungpad, wirft es ihn hoch. Liefert true, wenn es ausgelöst hat. */
    usePads() {
      const p = this.position;
      const pad = this.onGround && this.space.world.pads.find((k) => p.y <= k.y + 0.05 && p.y > k.y - 0.3 && Math.hypot(p.x - k.x, p.z - k.z) < k.radius + 0.15);
      if (pad) this.bounce(pad.power, pad.push);
      return !!pad;
    }

    /** Sprungpad: schleudert den Spieler senkrecht hoch, horizontales Tempo bleibt. */
    bounce(power, push) {
      this.velocity.y = power;
      this.velocity.x += push[0];
      this.velocity.z += push[1];
      this.onGround = false;
      this.launched = false;
      this.sliding = false;
      this.slamming = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpsLeft = FPS.CONFIG.player.move.airJumps;
      if (this.crouched && this.canStand()) this.crouched = false;
      this.sound.pad();
      this.rig.dip.kick(-0.1);
      this.emit('pad');
    }

    /** Greifhaken (E): zieht den Spieler zum Punkt, bis er da ist, springt oder loslässt. */
    startHook(point) {
      this.hook = { point, time: 0 };
      this.sliding = this.slamming = this.launched = false;
      if (this.crouched && this.canStand()) this.crouched = false;
      this.wall = null;
      this.velocity.y = Math.max(this.velocity.y, 3);
      this.jumpsLeft = FPS.CONFIG.player.move.airJumps;
    }

    updateHook(dt, input) {
      const h = FPS.CONFIG.player.move.hook;
      const { point } = this.hook;
      this.hook.time += dt;
      const to = new THREE.Vector3(point.x - this.position.x, point.y - this.position.y - 1.1, point.z - this.position.z);
      const distance = to.length();
      if (distance < h.release || this.hook.time > h.maxTime || input.pressed.has('Space')) {
        if (input.pressed.has('Space')) this.velocity.y = Math.max(this.velocity.y, h.jump);
        this.jumpUsed = true;
        this.jumpBuffer = 0;
        this.hook = null;
        this.wallCooldown = 0;
        return;
      }
      to.divideScalar(distance);
      const along = Math.max(h.speed, this.velocity.dot(to));
      this.velocity.lerp(to.multiplyScalar(along), 1 - Math.exp(-h.pull * dt));
    }

    /** Boost-Ring: Tempo in Bewegungsrichtung. */
    boost(speed) {
      const v = Math.hypot(this.velocity.x, this.velocity.z);
      if (v < 1) return;
      const next = Math.min(FPS.CONFIG.player.move.maxSpeed, Math.max(v + 8, speed));
      this.velocity.x *= next / v;
      this.velocity.z *= next / v;
      if (!this.onGround) this.velocity.y = Math.max(this.velocity.y, 3.5);
      this.dashTime = Math.max(this.dashTime, 0.25);   // kurz ohne Schwerkraft und Bodenreibung
      this.jumpsLeft = FPS.CONFIG.player.move.airJumps;
      this.rig.fovKick = Math.max(this.rig.fovKick, 16);
    }

    /** Druckwelle: wirft den Spieler in die angegebene Richtung (horizontal) und nach oben. */
    shove(direction, { impulse, lift, maxRise }) {
      this.knock.x += direction.x * impulse;
      this.knock.z += direction.z * impulse;
      this.velocity.y = Math.min(maxRise, Math.max(this.velocity.y, 0) + lift);
      this.onGround = false;
      this.launched = true;
      this.airTime = 0;
      this.wall = null;
      this.wallCooldown = 0.35;
    }

    /** Stößt den Spieler entgegen der Schussrichtung weg. */
    applyKnockback(direction, strength) {
      this.knock.x -= direction.x * strength;
      this.knock.z -= direction.z * strength;
      // Nach unten geschossen: kleiner Rückstoß-Hüpfer.
      if (direction.y < -0.5 && strength > 3) {
        this.velocity.y = Math.max(this.velocity.y, -direction.y * strength * 0.6);
        this.onGround = false;
      }
    }

    update(dt, input, aiming, speedFactor = 1) {
      const cfg = FPS.CONFIG.player;
      const mv = cfg.move;
      // Bots geben die Laufrichtung stufenlos vor (input.walk), Spieler über die Tasten
      const forward = input.walk ? input.walk.forward : (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0);
      const strafe = input.walk ? input.walk.strafe : (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
      const moving = forward !== 0 || strafe !== 0;
      const length = Math.hypot(forward, strafe) || 1;
      const crouchKey = input.down('KeyC');
      const crouchPressed = input.pressed.has('KeyC');
      const sprint = (input.down('ShiftLeft') || input.down('ShiftRight')) && forward > 0 && !aiming;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const fx = -sin;
      const fz = -cos;
      const dirX = (-sin * forward + cos * strafe) / length;   // Wunschrichtung (Einheitsvektor oder 0)
      const dirZ = (-cos * forward - sin * strafe) / length;
      let base = (sprint ? mv.sprint : cfg.speed) * speedFactor * (aiming ? cfg.adsSpeedFactor : 1);
      if (this.crouched) base *= mv.crouchSpeed;

      // Zeitgeber
      this.slideCooldown = Math.max(0, this.slideCooldown - dt);
      this.dashTime = Math.max(0, this.dashTime - dt);
      this.coyote = Math.max(0, this.coyote - dt);
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      this.dashCharge = Math.min(mv.dash.charges, this.dashCharge + dt / mv.dash.recharge);
      if (input.pressed.has('Space')) this.jumpBuffer = mv.jumpBuffer;
      this.jumpUsed = false;

      // Hochziehen an einer Kante läuft als kurze Animation ohne Physik.
      if (this.mantle) {
        this.updateMantle(dt, fx, fz);
        this.blends(dt, strafe);
        this.speed = 0;
        return;
      }

      if (this.hook) this.onGround = false;
      else this.updateWall(dt, input, forward > 0 && !this.sliding, fx, fz);
      if (this.jumpUsed) this.jumpBuffer = 0;

      // Klettern: in der Luft mit W gegen eine Kante, die nicht zu hoch ist (Kriegssimulation: Leertaste halten).
      if (!this.onGround && !this.wall && forward > 0 && !this.slamming && this.velocity.y < 7 && this.climbs(input)) {
        const ledge = this.probeLedge(fx, fz);
        if (ledge) {
          const keep = Math.hypot(this.velocity.x, this.velocity.z);
          this.startMantle(ledge);
          this.mantle.speed = keep;
          this.blends(dt, strafe);
          return;
        }
      }

      // Dash (Q): kurzer, harter Schub in Laufrichtung, auch in der Luft.
      if (input.pressed.has('KeyQ') && this.dashCharge >= 1) this.dash(dirX, dirZ, fx, fz);

      // Ducken, Slide und Slam (C)
      if (this.onGround) {
        const horizontal = Math.hypot(this.velocity.x, this.velocity.z);
        if (this.sliding) {
          if (!crouchKey) this.endSlide(false);
          else if (horizontal < mv.slide.endSpeed) this.endSlide(true);
        } else if (crouchKey && (!this.crouched || crouchPressed) && horizontal > mv.slide.minSpeed) {
          this.startSlide(0, fx, fz);
        } else if (crouchKey) {
          this.crouched = true;
        } else if (this.crouched && this.canStand()) {
          this.crouched = false;
        }
      } else {
        if (this.sliding) this.endSlide(false);
        if (this.crouched && this.canStand()) this.crouched = false;
        if (crouchPressed && !this.wall && !this.slamming && this.airTime > mv.slam.minAirTime) {
          this.slamming = true;
          this.launched = false;
          this.knock.multiplyScalar(0.3);
          this.velocity.x *= 0.7;
          this.velocity.z *= 0.7;
          this.velocity.y = -mv.slam.speed;
          this.sound.slamStart();
          this.emit('slamStart');
        }
      }

      const hs = Math.hypot(this.velocity.x, this.velocity.z);
      if (this.wall) {
        // Wallrun: an der Wand entlang, kaum Schwerkraft, leichter Druck gegen die Wand.
        const wr = cfg.wallrun;
        const w = this.wall;
        this.velocity.x = damp(this.velocity.x, w.tx * wr.speed - w.nx * wr.stick, 10, dt);
        this.velocity.z = damp(this.velocity.z, w.tz * wr.speed - w.nz * wr.stick, 10, dt);
        this.velocity.y = Math.max(-wr.fallLimit, this.velocity.y - cfg.gravity * wr.gravity * dt);
        this.knock.set(0, 0, 0);
        this.scrape -= dt;
        if (this.scrape <= 0) {
          this.scrape = 0.15;
          this.sound.wallScrape();
        }
      } else if (this.onGround && this.sliding) {
        // Slide: kaum Reibung, leicht lenkbar.
        const s = mv.slide;
        this.slideTime += dt;
        if (this.space.world.terrain) this.slope(dt);
        if (moving && hs > 0.1) this.steer(dirX, dirZ, s.steer * dt);
        const next = Math.max(0, hs - (hs * s.friction + s.drag) * (this.space.world.terrain ? s.glide : 1) * dt);
        if (hs > 0) {
          this.velocity.x *= next / hs;
          this.velocity.z *= next / hs;
        }
        this.slideSound -= dt;
        if (this.slideSound <= 0) {
          this.slideSound = 0.09;
          this.sound.slideLoop(Math.min(1, hs / 18));
        }
      } else if (this.onGround && this.skis) {
        this.skis.glide(this, fx, fz, forward, dt);
      } else if (this.onGround) {
        // Am Boden: normales Laufen. Übertempo (Slide, Dash, Bunnyhop) wird nur langsam abgebaut,
        // und kurz nach der Landung gar nicht – so lässt sich Tempo durch Springen mitnehmen.
        const wishX = dirX * base;
        const wishZ = dirZ * base;
        if (hs > base + 0.5) {
          const grip = this.groundTime < mv.bhopGrace || this.dashTime > 0 ? 0 : mv.overspeedGrip;
          if (moving && hs > 0.1) this.steer(dirX, dirZ, 6 * dt);
          if (grip > 0) {
            this.velocity.x = damp(this.velocity.x, wishX, grip, dt);
            this.velocity.z = damp(this.velocity.z, wishZ, grip, dt);
          }
        } else {
          this.velocity.x = damp(this.velocity.x, wishX, 13, dt);
          this.velocity.z = damp(this.velocity.z, wishZ, 13, dt);
        }
      } else if (this.launched) {
        // Nach einem Rail-Schuss hat man in der Luft kaum noch Kontrolle.
        this.velocity.x = damp(this.velocity.x, dirX * base, 0.7, dt);
        this.velocity.z = damp(this.velocity.z, dirZ * base, 0.7, dt);
      } else if (this.dashTime <= 0) {
        // Luft: unterhalb des Grundtempos normal steuern, darüber Air-Strafing wie in Quake.
        const air = mv.air;
        if (hs <= base + 0.3) {
          const grip = this.wallJumpTimer > 0 ? 0.9 : air.grip;
          this.velocity.x = damp(this.velocity.x, dirX * base, grip, dt);
          this.velocity.z = damp(this.velocity.z, dirZ * base, grip, dt);
        } else if (moving) {
          const current = this.velocity.x * dirX + this.velocity.z * dirZ;
          const add = Math.min(air.cap - current, air.accel * dt);
          if (add > 0) {
            this.velocity.x += dirX * add;
            this.velocity.z += dirZ * add;
          }
          this.steer(dirX, dirZ, air.turn * dt);
        }
      }

      if (this.hook) this.updateHook(dt, input);

      // Tempolimit (ohne Rückstoß-Knockback)
      const capped = Math.hypot(this.velocity.x, this.velocity.z);
      if (capped > mv.maxSpeed) {
        this.velocity.x *= mv.maxSpeed / capped;
        this.velocity.z *= mv.maxSpeed / capped;
      }

      // Springen: Bodensprung (mit Coyote-Time und Puffer), Slide-Jump, Doppelsprung.
      if (!this.jumpUsed && !this.wall) {
        const holdJump = input.down('Space') && this.onGround;   // gedrückt halten = Bunnyhop
        if ((this.jumpBuffer > 0 || holdJump) && (this.onGround || this.coyote > 0)) {
          if (this.sliding) {
            const boost = mv.slide.jumpBoost;
            const h = Math.hypot(this.velocity.x, this.velocity.z) || 1;
            this.velocity.x *= (h + boost) / h;
            this.velocity.z *= (h + boost) / h;
            this.sliding = false;
            this.emit('slideJump');
          }
          if (this.crouched && this.canStand()) this.crouched = false;
          this.velocity.y = cfg.jumpVelocity;
          this.onGround = false;
          this.coyote = 0;
          this.jumpBuffer = 0;
          this.jumpsLeft = mv.airJumps;
          this.sound.jump();
        } else if (input.pressed.has('Space') && !this.onGround && this.jumpsLeft > 0) {
          const aj = mv.airJump;
          this.velocity.y = aj.velocity;
          if (moving) {
            const keep = Math.max(Math.hypot(this.velocity.x, this.velocity.z), base);
            this.velocity.x += (dirX * keep - this.velocity.x) * aj.redirect;
            this.velocity.z += (dirZ * keep - this.velocity.z) * aj.redirect;
          }
          this.jumpsLeft -= 1;
          this.jumpBuffer = 0;
          this.slamming = false;
          this.sound.doubleJump();
          this.rig.dip.kick(-0.04);
          this.emit('doubleJump');
        }
      }

      if (!this.wall) {
        this.velocity.y -= cfg.gravity * (this.hook ? 0.1 : this.dashTime > 0 ? 0.15 : 1) * dt;
        if (this.slamming) this.velocity.y = Math.min(this.velocity.y, -mv.slam.speed);
      }

      const wasGrounded = this.onGround;
      const { terrain } = this.space.world;
      const fallSpeed = this.velocity.y;
      this.onGround = false;

      // Achsweise bewegen; kleine Teilschritte verhindern Durchtunneln.
      const dx = (this.velocity.x + this.knock.x) * dt;
      const dy = this.velocity.y * dt;
      const dz = (this.velocity.z + this.knock.z) * dt;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.15));
      for (let i = 0; i < steps; i++) {
        this.move('x', dx / steps);
        this.move('z', dz / steps);
        this.move('y', dy / steps);
      }
      // Bergab auf dem Gelände bleiben, statt bei jedem Schritt kurz abzuheben
      if (terrain && wasGrounded && !this.onGround && this.velocity.y <= 0) {
        const floor = this.space.floor(this.position.x, this.position.z, this.position.y);
        if (this.position.y - floor < 0.4 && this.position.y - floor < hs * dt * 1.5 + 0.05) {
          this.position.y = floor;
          this.velocity.y = 0;
          this.onGround = true;
        }
      }

      this.knock.multiplyScalar(Math.exp(-(this.onGround ? 6 : this.launched ? 0.45 : 2.5) * dt));

      this.airTime = this.onGround ? 0 : this.airTime + dt;
      if (this.onGround) {
        this.groundTime = wasGrounded ? this.groundTime + dt : 0;
        this.coyote = mv.coyote;
        this.jumpsLeft = mv.airJumps;
      }
      if (this.launched && this.onGround) this.launched = false;
      const wobble = this.launched ? Math.sin(this.airTime * 5.5) * 0.2 * Math.min(1, this.knock.length() / 12) : 0;
      this.tumble = damp(this.tumble, wobble, 8, dt);

      if (this.onGround && !wasGrounded) {
        if (this.slamming) {
          // Aufprall nach dem Slam: Druckwelle, und mit gehaltenem C direkt in den Slide.
          this.slamming = false;
          this.rig.dip.kick(-0.26);
          this.sound.slam();
          this.emit('slam', { speed: -fallSpeed });
          if (crouchKey) this.startSlide(mv.slam.slideBoost, fx, fz);
        } else if (fallSpeed < -4) {
          this.rig.dip.kick(Math.max(-0.22, fallSpeed * 0.018));
          this.sound.land();
        }
      }

      this.blends(dt, strafe);

      this.speed = Math.hypot(this.velocity.x, this.velocity.z);
      if ((this.onGround || this.wall) && !this.sliding && this.speed > 1) {
        const before = Math.floor(this.bobPhase / Math.PI);
        this.bobPhase += dt * Math.min(this.speed, 12) * 1.55;
        if (this.onGround && Math.floor(this.bobPhase / Math.PI) !== before) this.sound.step();
      }
    }

    /** Slide auf dem Gelände: bergab schneller, bergauf langsamer; wo der Hang unter einem wegkippt, hebt man ab. */
    slope(dt) {
      const { terrain } = this.space.world, { x, z } = this.position, v = this.velocity;
      const s = FPS.CONFIG.player.move.slide, g = FPS.CONFIG.player.gravity;
      if (this.position.y > terrain.height(x, z) + 0.3) { this.rise = 0; return; }   // rutscht auf einer Brücke
      const gx = (terrain.height(x + 1, z) - terrain.height(x - 1, z)) / 2, gz = (terrain.height(x, z + 1) - terrain.height(x, z - 1)) / 2;
      const rise = v.x * gx + v.z * gz;
      const pull = g * (rise < 0 ? s.downhill : s.uphill) * dt;
      v.x -= gx * pull;
      v.z -= gz * pull;
      if (this.slideTime > dt && this.rise > 3 && rise < this.rise - g * dt) {
        v.y = Math.min(this.rise, s.crest);
        this.onGround = false;
      }
      this.rise = rise;
    }

    /** Dreht die horizontale Geschwindigkeit um höchstens maxAngle zur Wunschrichtung, Tempo bleibt. */
    steer(dirX, dirZ, maxAngle) {
      const vx = this.velocity.x;
      const vz = this.velocity.z;
      const speed = Math.hypot(vx, vz);
      if (speed < 0.01) return;
      const current = Math.atan2(vx, vz);
      let delta = Math.atan2(dirX, dirZ) - current;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      // Nicht nach hinten umlenken: Rückwärts-Eingaben bremsen stattdessen über die Luftsteuerung.
      if (Math.abs(delta) > 2.2) return;
      const angle = current + Math.max(-maxAngle, Math.min(maxAngle, delta));
      this.velocity.x = Math.sin(angle) * speed;
      this.velocity.z = Math.cos(angle) * speed;
    }

    /** Kamera- und Sichtfeld-Übergänge. */
    blends(dt, strafe) {
      const cfg = FPS.CONFIG.player;
      this.wallTilt = damp(this.wallTilt, this.wall ? this.wall.side * cfg.wallrun.tilt : 0, 9, dt);
      this.wallBlend = damp(this.wallBlend, this.wall ? 1 : 0, 6, dt);
      this.slideBlend = damp(this.slideBlend, this.sliding ? 1 : 0, 10, dt);
      this.crouchBlend = damp(this.crouchBlend, this.sliding || this.crouched || this.mantle ? 1 : 0, this.mantle ? 6 : 12, dt);
      const lean = this.sliding ? cfg.move.slide.tilt * (strafe < 0 ? -1.4 : 1) : 0;
      this.slideTilt = damp(this.slideTilt, lean, 8, dt);
      const total = Math.hypot(this.velocity.x + this.knock.x, this.velocity.z + this.knock.z);
      this.speedBlend = damp(this.speedBlend, FPS.util.clamp((total - 9) / 17, 0, 1), 5, dt);
    }

    move(axis, amount) {
      const { radius } = FPS.CONFIG.player;
      const height = this.height;
      const p = this.position;
      p[axis] += amount;

      // Unsichtbare Wand: auch im hohen Flug verlässt man die Arena nicht.
      const limit = FPS.CONFIG.arena.half - radius;
      if (axis !== 'y' && Math.abs(p[axis]) > limit) {
        p[axis] = Math.sign(p[axis]) * limit;
        this.velocity[axis] = 0;
        this.knock[axis] = 0;
      }

      if (axis === 'y') {
        const floor = this.space.floor(p.x, p.z, p.y);
        if (p.y <= floor) {
          p.y = floor;
          this.velocity.y = 0;
          this.onGround = true;
        }
      } else if (this.space.world.terrain) {
        // Hang: flache gehen von selbst, zu steile (Grabenwand) halten auf wie eine Mauer
        const rise = this.space.floor(p.x, p.z, p.y) - p.y;
        if (rise > Math.abs(amount) * MAX_SLOPE + 0.02) {
          p[axis] -= amount;
          this.velocity[axis] = this.knock[axis] = 0;
        } else if (rise > 0) p.y += rise;
      }

      for (const box of this.near(p.x, p.z, radius + 0.1)) {
        const overlaps =
          p.x + radius > box.min.x && p.x - radius < box.max.x &&
          p.y + height > box.min.y && p.y < box.max.y - 0.001 &&
          p.z + radius > box.min.z && p.z - radius < box.max.z;
        if (!overlaps) continue;

        if (axis === 'y') {
          if (amount <= 0) {
            p.y = box.max.y;
            this.onGround = true;
          } else {
            // Kleiner Abstand, sonst steckt der Kopf durch Rundung minimal in der Decke und der nächste Seitenschritt schiebt einen ans Ende der Box (durch die Minendecke).
            p.y = box.min.y - height - 0.002;
          }
          this.velocity.y = 0;
        } else if (amount !== 0) {
          // Niedrige Stufen (Plattformen, Kanten) werden einfach überlaufen, ohne Tempo zu verlieren.
          const step = box.max.y - p.y;
          if (step > 0 && step <= 0.45 && this.velocity.y <= 0.5 && this.fits(p.x, box.max.y + 0.001, p.z)) {
            p.y = box.max.y + 0.001;
            // Kamera bleibt erst auf der alten Höhe und federt weich hoch, statt hochzuspringen.
            this.rig.dip.kick(-step, 0.5);
            continue;
          }
          p[axis] = amount > 0 ? box.min[axis] - radius : box.max[axis] + radius;
          this.velocity[axis] = 0;
          this.knock[axis] = 0;
        }
      }
    }
  }

  {
    const was = FPS.realistic;
    const can = (space, airTime) => Player.prototype.climbs.call({ airTime }, { down: () => space });
    FPS.realistic = true;
    console.assert(can(true, 0.3) && !can(true, 0.05) && !can(false, 1), 'player: climbs only with space held');
    FPS.realistic = was;
  }

  FPS.Player = Player;
})();
