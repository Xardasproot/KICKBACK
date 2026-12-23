// Killcam des Movement-Shooters: die letzten Sekunden vor dem eigenen Tod noch einmal, über die Schulter des Killers.
// Alles kommt aus einem Mitschnitt auf diesem Rechner. Die Wiederholung spielen eigene Figuren nach, das laufende Match bleibt unberührt.
(() => {
  const { lerp, damp, clamp, smooth } = FPS.util;
  const RATE = 1 / 30;     // Abstand der Aufnahmen (s)
  const KEEP = 4;          // so weit reicht der Mitschnitt zurück
  const LEAD = 0.7;        // erst kurz der eigene Körper …
  const BEFORE = 2.2;      // … dann so viel vor dem Tod …
  const AFTER = 0.5;       // … und so viel danach
  const SLOW = 0.4;        // Zeitlupe um den tödlichen Treffer
  const SLOW_SPAN = 0.18;
  const LENGTH = LEAD + BEFORE + AFTER + SLOW_SPAN * 2 * (1 / SLOW - 1);

  const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));   // Winkel b auf dem kurzen Weg von a aus
  /** Haltung [x, y, z, yaw, pitch, Pose, Waffe] zwischen zwei Aufnahmen. Bei einem Respawn-Sprung wird nicht geglitten. */
  function between(a, b, f) {
    if (!a || !b) return a || b || null;
    if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 8) return f < 0.5 ? a : b;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], near(a[3], b[3]), f), lerp(a[4], b[4], f), a[5], a[6]];
  }
  {
    const mid = between([0, 0, 0, 3, 0, 1, 'ar15'], [2, 0, 0, -3, 1, 0, 'ar15'], 0.5);
    console.assert(mid[0] === 1 && Math.abs(mid[3] - Math.PI) < 1e-9 && between([0, 0, 0, 0, 0, 0, ''], [50, 0, 0, 0, 0, 0, ''], 0.4)[0] === 0 && between(null, null, 0) === null, 'killcam: between');
  }

  class KillCam {
    /** ctx: { net, match, player, scene, space, hud, camera, tracers, sound, ragdolls, fall(args) = eigene Figur als Ragdoll ablegen } */
    constructor(ctx) {
      this.ctx = ctx;
      this.box = document.getElementById('killcam');
      this.frames = [];     // { t, men: Map id → Haltung }
      this.shots = [];      // { t, from, to, w }
      this.cast = new Map();   // id → { figure, last } Darsteller der Wiederholung
      this.now = 0;
      this.job = null;      // { by, me, died, t, doll, args } läuft gerade
      this.on = false;      // Wiederholung ist im Bild
    }

    get fits() { const { match } = this.ctx; return !!match.mode && !match.real && !(match.ending > 0); }

    /** Fremden Schuss für die Wiederholung merken. */
    shot(from, to, w) {
      if (this.fits) this.shots.push({ t: this.now, from, to, w });
    }

    record(dt) {
      const { net, match, player } = this.ctx;
      if (!this.fits) { this.frames.length = this.shots.length = 0; return; }
      this.now += dt;
      const last = this.frames[this.frames.length - 1];
      if (this.job ? this.now > this.job.died + AFTER : last && this.now - last.t < RATE) return;   // danach bleibt die Aufnahme stehen
      const men = new Map();
      for (const [id, r] of net.remotes) {
        const { x, y, z } = r.group.position;
        if (y > -50) men.set(id, [x, y, z, r.group.rotation.y, r.pitch || 0, r.pose || 0, r.weapon]);
      }
      if (!(match.dead > 0)) {
        const { x, y, z } = player.position;
        men.set(net.peer.id, [x, y, z, player.yaw, player.pitch, player.prone ? 4 : player.sliding ? 2 : player.crouchBlend > 0.5 ? 1 : !player.onGround ? 3 : 0, net.weapon]);
      }
      this.frames.push({ t: this.now, men });
      while (this.frames[0].t < this.now - KEEP) this.frames.shift();
      while (this.shots.length && this.shots[0].t < this.now - KEEP) this.shots.shift();
    }

    /** Nach dem eigenen Tod: by = Killer, doll = eigener Ragdoll, args = womit er noch einmal fällt. */
    begin(by, doll, args) {
      const { net, match } = this.ctx;
      const me = net.peer.id, first = this.frames[0];
      if (!this.fits || !by || by === me || !net.remotes.has(by) || !first || this.now - first.t < BEFORE * 0.6) return;
      this.job = { by, me, died: this.now, t: Math.max(first.t, this.now - BEFORE), wait: LEAD, spent: 0, doll, args };
      match.dead = Math.max(match.dead, LENGTH);
    }

    at(t) {
      const { frames } = this;
      let i = frames.length - 1;
      while (i > 0 && frames[i].t > t) i--;
      const a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)];
      const f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
      return new Map([...a.men].map(([id, pose]) => [id, between(pose, b.men.get(id), f)]));
    }

    /** Figur wie der Mitspieler selbst: Waffe, Hut, Farbe, Kopfgröße. */
    actor(id, gun) {
      const { net, match, scene } = this.ctx;
      let a = this.cast.get(id);
      const remote = net.remotes.get(id);
      if (!a) {
        const color = FPS.PLAYER_COLORS[net.color] !== undefined ? net.color : FPS.hashColor(id);
        a = { figure: new FPS.Figure(0xffffff), last: null, speed: 0, heading: 0 };
        a.figure.setMain((remote ? remote.wantMat || remote.mainMat : match.bodyMaterial(id)) || FPS.util.flat(FPS.PLAYER_COLORS[color]));
        a.figure.setHat(remote ? remote.hat : FPS.HAT_IDS[net.hat] || 'none');
        if (remote) a.figure.head.scale.copy(remote.figure.head.scale);
        scene.add(a.figure.root);
        this.cast.set(id, a);
      }
      if (gun && gun !== a.gun) a.figure.setGun(a.gun = gun);
      return a;
    }

    play(dt) {
      const { net, tracers, sound, camera } = this.ctx, { job } = this;
      const men = this.at(job.t);
      for (const a of this.cast.values()) a.figure.root.visible = false;
      for (const remote of net.remotes.values()) remote.group.visible = false;   // die Echten laufen unsichtbar weiter
      for (const [id, [x, y, z, yaw, pitch, pose, gun]] of men) {
        if (id === job.me && job.t >= job.died) continue;
        const a = this.actor(id, gun), root = a.figure.root, last = a.last || [x, z];
        const dx = x - last[0], dz = z - last[1], fast = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
        a.last = [x, z];
        if (fast > 0.4) a.heading = Math.atan2(-dx, -dz) - yaw;
        a.speed = fast > 60 ? 0 : damp(a.speed, fast, 12, dt);
        root.visible = true;
        root.position.set(x, y, z);
        root.rotation.y = yaw;
        a.figure.animate(dt, { speed: a.speed, heading: Math.atan2(Math.sin(a.heading), Math.cos(a.heading)), pitch, air: pose === 3, slide: pose === 2, crouch: pose === 1, prone: pose === 4 });
      }
      while (job.shot < this.shots.length && this.shots[job.shot].t <= job.t) {
        const { from, to, w } = this.shots[job.shot++];
        tracers.spawn(from, to, w === 'sniper' ? 0.06 : 0.035, 0.14, 0xff8a3d);
        sound.distantShot(from.distanceTo(camera.position));
      }
      if (job.t >= job.died && !job.fell) {
        job.fell = true;
        job.doll = this.ctx.fall(job.args);
      }
      return men.get(job.by);
    }

    /** Über die rechte Schulter des Killers, in seine Blickrichtung. Vor Wänden rückt die Kamera heran. */
    look(man, dt) {
      const { camera, space } = this.ctx, [x, y, z, yaw, pitch, pose] = man;
      const eye = new THREE.Vector3(x, y + (pose === 1 || pose === 2 ? 1.05 : pose === 4 ? 0.5 : 1.62), z);
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
      const back = new THREE.Vector3(0.75, 0.35, 2.5).applyQuaternion(turn);
      let room = 1;
      while (room > 0.15 && space.blocked(eye, eye.clone().addScaledVector(back, room + 0.1))) room -= 0.15;
      const seat = eye.addScaledVector(back, Math.max(0.1, room)), blend = this.job.seen ? 1 - Math.exp(-16 * dt) : 1;
      this.job.seen = true;
      camera.position.lerp(seat, camera.position.distanceTo(seat) > 8 ? 1 : blend);
      camera.quaternion.slerp(turn, blend);
      // Zum Treffer hin auf ein weit entferntes Opfer zoomen
      const { died, t, args: { at } } = this.job, far = Math.hypot(at[0] - x, at[1] - y, at[2] - z);
      camera.fov = FPS.CONFIG.camera.fov * lerp(1, clamp(26 / far, 0.3, 1), smooth(clamp((t - died + 0.9) / 0.7, 0, 1)));
      camera.updateProjectionMatrix();
    }

    /** Läuft jeden Frame, solange man tot ist. true: die Wiederholung führt die Kamera. */
    frame(dt, skip) {
      const { match, net, hud, ragdolls } = this.ctx, { job } = this;
      if (!job) return false;
      job.spent += dt;
      if (skip && this.on) {   // überspringen: Einstieg so früh wie ohne Killcam
        match.dead = Math.min(match.dead, Math.max(0.01, FPS.Match.DEATH_TIME - job.spent));
        this.stop();
        return false;
      }
      if ((job.wait -= dt) > 0) return false;
      if (!this.on) {
        const killer = net.remotes.get(job.by);
        this.on = true;
        job.shot = this.shots.filter((s) => s.t < job.t).length;
        this.box.querySelector('b').textContent = killer ? killer.name : '';
        this.box.querySelector('span').textContent = match.deathText.textContent.split(' · ')[1] || '';
        this.box.querySelector('small').textContent = `${FPS.keys.name('Space')} · SKIP`;
        hud.root.classList.add('replay');
        if (ragdolls.list.includes(job.doll)) ragdolls.remove(job.doll);   // er fällt gleich noch einmal
      }
      const step = dt * (Math.abs(job.t - job.died) < SLOW_SPAN ? SLOW : 1);
      job.t = Math.min(job.t + step, job.died + AFTER);
      const man = this.play(step) || job.man;
      if (!man) { this.stop(); return false; }
      job.man = man;
      this.look(man, dt);
      return true;
    }

    /** Beendet eine laufende Wiederholung, sobald man wieder lebt, das Match endet oder das Menü aufgeht. */
    update(dt, playing) {
      if (this.job && (!(this.ctx.match.dead > 0) || !this.fits || !playing)) this.stop();
      this.record(dt);
    }

    stop() {
      if (!this.job) return;
      const { net, hud } = this.ctx;
      this.job = null;
      this.on = false;
      this.frames.length = this.shots.length = 0;
      for (const { figure } of this.cast.values()) figure.clear(figure.root);
      this.cast.clear();
      for (const remote of net.remotes.values()) remote.group.visible = !remote.stowed;
      hud.root.classList.remove('replay');
    }
  }

  FPS.KillCam = KillCam;
})();
