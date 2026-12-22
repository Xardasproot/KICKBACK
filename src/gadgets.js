// Tritt (V) und Greifhaken (E): beide wirken auf Wände, Übungsgegner und Mitspieler.
(() => {
  const { flat, segment } = FPS.util;
  const { box, tube } = FPS.viewmodelKit;
  const UP = new THREE.Vector3(0, 1, 0);

  /** Seil mit Haken zwischen zwei Punkten. */
  class Rope {
    constructor(scene) {
      this.group = new THREE.Group();
      this.line = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffb52e }));
      this.claw = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), flat(0xdfe5ee, { emissive: 0x7a4a00 }));
      this.group.add(this.line, this.claw);
      this.group.visible = false;
      scene.add(this.group);
      this.point = new THREE.Vector3();
      this.time = 0;
    }

    show(point, time) {
      this.point.copy(point);
      this.time = time;
    }

    update(dt, from) {
      this.time -= dt;
      this.group.visible = this.time > 0 && !!from;
      if (!this.group.visible) return;
      this.line.position.copy(from).add(this.point).multiplyScalar(0.5);
      this.line.lookAt(this.point);
      this.line.scale.set(0.035, 0.035, from.distanceTo(this.point));
      this.claw.position.copy(this.point);
      this.claw.rotation.y += dt * 9;
    }
  }

  class Gadgets {
    /** ctx: { scene, viewScene, player, net, match, targets, world, sound, hud, rig, eye(), aim(), dust(at), freeze(s) } */
    constructor(ctx) {
      this.ctx = ctx;
      this.ray = new THREE.Raycaster();
      this.kickCooldown = 0;
      this.kickTime = 1;       // 0 → 1 läuft die Trittanimation
      this.hookCooldown = 0;
      this.rope = new Rope(ctx.scene);
      this.ropes = new Map();  // Seile der Mitspieler: ID → Rope
      this.bar = document.querySelector('#hook b');
      this.label = document.querySelector('#hook span');

      // Bein in der Ego-Ansicht, die Sohle zeigt nach vorn
      this.leg = new THREE.Group();
      tube(this.leg, 0x2a303c, 0.075, 0.55, 0, 0, 0.3, 7);
      box(this.leg, 0xff7a3d, 0.1, 0.05, 0.34, 0, 0.07, 0.2);
      box(this.leg, 0x1b1f28, 0.14, 0.3, 0.12, 0, 0.05, -0.02);
      box(this.leg, 0x35e8ff, 0.15, 0.31, 0.025, 0, 0.05, -0.09);
      for (let i = 0; i < 4; i++) box(this.leg, 0x15181f, 0.152, 0.03, 0.02, 0, -0.05 + i * 0.07, -0.1);
      this.leg.visible = false;
      ctx.viewScene.add(this.leg);
    }

    cast(range, objects) {
      this.ray.set(this.ctx.eye(), this.ctx.aim());
      this.ray.far = range;
      return this.ray.intersectObjects(objects, false)[0];
    }

    /** Steuerung, nur solange der Spieler lebt und selbst läuft. */
    control(dt, input) {
      const { player, net, sound } = this.ctx;
      if (input.pressed.has('KeyV') && this.kickCooldown <= 0) this.kick();
      if (input.pressed.has('KeyE') && FPS.CONFIG.player.move.hook.range) {
        if (player.hook) player.hook = null;
        else if (this.hookCooldown <= 0) this.hook();
        else sound.empty();
      }
      if (this.hooked && !player.hook) {
        this.hooked = false;
        this.rope.time = 0;
        net.event({ e: 'rope' });
        sound.hookEnd();
      }
    }

    kick() {
      const { player, net, match, targets, world, sound, hud, rig } = this.ctx;
      if (FPS.sim && !FPS.fun) { this.kickCooldown = match.soldier.stab(); return; }   // Kriegssimulation: Messer statt Tritt
      const cfg = FPS.CONFIG.player.move.kick;
      this.kickCooldown = cfg.cooldown;
      this.kickTime = 0;
      sound.kick();
      net.event({ e: 'kick' });

      // Alles im Kegel vor dem Spieler
      const dir = this.ctx.aim();
      const at = player.position.clone().setY(player.position.y + 1);
      const inReach = (center) => {
        const to = center.clone().sub(at);
        const distance = to.length();
        return distance < cfg.range && (distance < 0.8 || to.divideScalar(distance).dot(dir) > 0.5);
      };
      const fling = () => new THREE.Vector3(dir.x * cfg.speed, Math.max(cfg.lift, dir.y * cfg.speed + cfg.lift), dir.z * cfg.speed);
      let landed = false;
      for (const [id, remote] of net.remotes) {
        if (!inReach(remote.group.position.clone().setY(remote.group.position.y + 1))) continue;
        match.kick(id, cfg.damage, fling().toArray());
        landed = true;
      }
      let count = 0;
      let points = 0;
      for (const target of targets.list) {
        if (!target.alive || !inReach(target.center())) continue;
        points += target.launch(fling());
        count++;
      }
      if (count) hud.registerHit({ points, killed: true, head: false, kills: count, label: ' KICKED' });
      if (count || landed) {
        sound.kickHit();
        rig.addShake(0.55);
        this.ctx.freeze(0.04);
        return;
      }
      // Kein Gegner: in der Luft von der Wand abstoßen
      const hit = this.cast(2.4, world.solids);
      if (!hit || player.onGround || !cfg.wallJump) return;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (Math.abs(n.y) > 0.7) return;
      const into = Math.min(0, player.velocity.x * n.x + player.velocity.z * n.z);
      player.velocity.x += n.x * (cfg.wallJump - into);
      player.velocity.z += n.z * (cfg.wallJump - into);
      player.velocity.y = Math.max(player.velocity.y, cfg.wallLift);
      player.jumpsLeft = FPS.CONFIG.player.move.airJumps;
      player.wallCooldown = 0.25;
      player.wall = null;
      player.hook = null;
      sound.kickHit();
      rig.addShake(0.4);
      this.ctx.dust(hit.point);
    }

    hook() {
      const { player, net, match, targets, world, sound, rig } = this.ctx;
      const cfg = FPS.CONFIG.player.move.hook;
      const hit = this.cast(cfg.range, world.solids.concat(targets.hittables(), net.hittables()));
      if (!hit) {
        sound.empty();
        return;
      }
      this.hookCooldown = cfg.cooldown;
      sound.hook();
      rig.fovKick = Math.max(rig.fovKick, 6);
      const { remote, target } = hit.object.userData;
      const back = player.position.clone().sub(hit.point).setY(0).normalize();
      let time = 0.35;
      if (remote) {
        match.pull(remote, back);       // Gegner zu sich herziehen
      } else if (target) {
        target.launch(back.multiplyScalar(20).setY(9));
        this.ctx.hud.registerHit({ points: 150, killed: true, head: false, kills: 1, label: ' HOOKED' });
      } else {
        player.startHook(hit.point.clone());
        this.hooked = true;
        time = cfg.maxTime + 0.2;
      }
      this.rope.show(hit.point, time);
      net.event({ e: 'rope', a: hit.point.toArray().map((v) => Math.round(v * 10) / 10), d: time });
    }

    /** Seil eines Mitspielers anzeigen oder einholen (Daten aus dem Netz: prüfen). */
    remoteRope(id, a, d) {
      if (!this.ropes.has(id)) this.ropes.set(id, new Rope(this.ctx.scene));
      const rope = this.ropes.get(id);
      if (!Array.isArray(a) || a.length !== 3 || !a.every(Number.isFinite)) rope.time = 0;
      else rope.show(new THREE.Vector3(...a), Math.min(3, Number.isFinite(d) ? d : 1));
    }

    /** Läuft jeden Frame, auch im Menü und beim Zuschauen. */
    update(dt) {
      const { player, net } = this.ctx;
      const cfg = FPS.CONFIG.player.move;
      this.kickCooldown -= dt;
      if (!player.hook) this.hookCooldown = Math.max(0, this.hookCooldown - dt);
      const ready = this.hookCooldown <= 0;
      this.bar.style.width = `${(1 - this.hookCooldown / cfg.hook.cooldown) * 100}%`;
      this.label.classList.toggle('ready', ready);
      const name = `${FPS.keys.name('KeyE')} HOOK`;
      if (this.label.textContent !== name) this.label.textContent = name;

      this.kickTime = Math.min(1, this.kickTime + dt * 2.4);
      const t = this.kickTime;
      this.leg.visible = t < 1;
      if (t < 1) {
        const out = segment(t, 0, 0.18) * (1 - segment(t, 0.45, 1));
        this.leg.position.set(0.1 - out * 0.07, -0.95 + out * 0.72, -0.25 - out * 0.65);
        this.leg.rotation.set(0.9 - out * 0.75, 0.05, out * 0.12);
      }

      const right = new THREE.Vector3().crossVectors(this.ctx.aim(), UP).normalize();
      this.rope.update(dt, this.rope.time > 0 ? this.ctx.eye().addScaledVector(right, -0.35).add(new THREE.Vector3(0, -0.45, 0)).addScaledVector(this.ctx.aim(), 0.5) : null);
      for (const [id, rope] of this.ropes) {
        const remote = net.remotes.get(id);
        rope.update(dt, remote ? remote.group.position.clone().setY(remote.group.position.y + 1.3) : null);
      }
    }
  }

  FPS.Gadgets = Gadgets;
})();
