// Leben im Berg (COLD SUMMIT): Seilbahn und Lastenaufzüge (world.rides), Schneesturm, Erschütterung und Staub im Stollen bei Beschuss.
// Fahrplan und Sturm hängen nur an der Uhr des Matches, deshalb sehen alle dasselbe, ohne dass etwas über das Netz geht.
(() => {
  const { rand, clamp, smooth } = FPS.util;
  const STORM = { every: 230, first: 100, lasts: 55, ramp: 9 };

  /** Fahrplan: Anteil 0..1 der Strecke zur Zeit t. wait: Halt an beiden Enden, travel: Fahrzeit, phase: 0..1 des Umlaufs. */
  function place(t, { wait, travel, phase }) {
    const round = 2 * (wait + travel);
    const at = (((t / round + phase) % 1) + 1) % 1 * round;
    if (at < wait) return 0;
    if (at < wait + travel) return smooth((at - wait) / travel);
    if (at < 2 * wait + travel) return 1;
    return 1 - smooth((at - 2 * wait - travel) / travel);
  }
  {
    const plan = { wait: 5, travel: 10, phase: 0 };
    const right = [[2, 0], [10, 0.5], [17, 1], [25, 0.5], [31, 0]].every(([t, want]) => Math.abs(place(t, plan) - want) < 1e-9);
    console.assert(right && place(2, { ...plan, phase: 0.5 }) === 1, 'mountain: timetable');
  }

  /** Stärke des Schneesturms 0..1. */
  function stormAt(t) {
    const at = (t - STORM.first) % STORM.every;
    return t < STORM.first ? 0 : clamp(Math.min(at, STORM.lasts - at) / STORM.ramp, 0, 1);
  }
  console.assert(stormAt(50) === 0 && stormAt(STORM.first + 20) === 1 && stormAt(STORM.first + STORM.lasts + 1) === 0 && stormAt(STORM.first + STORM.every + 20) === 1, 'mountain: storm');

  class Mountain {
    /** ctx: { world, net, match, player, smoke, sound, rig, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.storm = 0;
      this.shake = 0;       // Lampen flackern so lange
      this.next = 20;
      this.label = document.getElementById('ride-hint');
      this.shown = '';
    }

    load() {
      this.on = null;       // { ride, from, off }: gerade an Bord
      this.storm = 0;
      this.shake = 0;
      this.move();
    }

    get rides() { return this.ctx.world.rides; }

    /** Kabinen an ihren Platz setzen. */
    move() {
      const t = this.ctx.match.since || 0;
      for (const ride of this.rides) {
        ride.s = place(t, ride);
        ride.at.lerpVectors(ride.a, ride.b, ride.s);
        ride.at.y -= ride.sag * 4 * ride.s * (1 - ride.s);
        ride.mesh.position.copy(ride.at);
      }
    }

    /** Kabine, in die man gerade einsteigen kann. */
    near() {
      const p = this.ctx.player.position;
      return this.rides.find((r) => (r.s === 0 || r.s === 1) && Math.hypot(p.x - r.at.x, p.z - r.at.z) < 2.9 && Math.abs(p.y - r.at.y) < 1.6);
    }

    /** Nach der Bewegung des Spielers: einsteigen, mitfahren, aussteigen. */
    control(input) {
      const { player, sound } = this.ctx;
      if (!this.on) {
        if (!this.rides.length || !input.pressed.has('KeyF')) return;
        const ride = this.near();
        if (!ride) return;
        input.pressed.delete('KeyF');
        this.on = { ride, from: ride.s, x: 0, z: 0, last: player.position.clone() };
        sound.heavyUnlock();
        player.position.copy(ride.at);
        this.on.last.copy(player.position);
        player.velocity.set(0, 0, 0);
        return;
      }
      const { ride, from, last } = this.on;
      const { on } = this;
      if (input.pressed.has('KeyF')) { input.pressed.delete('KeyF'); this.leave(ride.s === from ? from : null); return; }
      if (ride.s === 1 - from) { this.leave(ride.s); return; }
      // Schritte in der Kabine zählen, die Fahrt kommt obendrauf
      on.x = clamp(on.x + player.position.x - last.x, -ride.room, ride.room);
      on.z = clamp(on.z + player.position.z - last.z, -ride.room, ride.room);
      player.position.set(ride.at.x + on.x, ride.at.y, ride.at.z + on.z);
      player.velocity.set(0, 0, 0);
      player.onGround = true;
      last.copy(player.position);
    }

    /** end: 0 oder 1 = Station, null = unterwegs abgesprungen. */
    leave(end) {
      const { ride } = this.on;
      this.on = null;
      this.ctx.sound.heavyUnlock();
      if (end === null) return;
      this.ctx.player.position.copy(end ? ride.exitB : ride.exitA);
    }

    /** Einschlag: im Stollen rieselt Staub, die Lampen flackern. */
    blast(at, radius) {
      const { camera, world } = this.ctx;
      if (!this.rides.length || radius < 3) return;
      const cave = world.space.cave(camera.position.x, camera.position.z, camera.position.y);
      if (!cave) return;
      const near = 1 - at.distanceTo(camera.position) / 70;
      if (near > 0) this.tremble(cave, near);
    }

    tremble(cave, power) {
      const { camera, smoke, sound, rig } = this.ctx;
      this.shake = Math.max(this.shake, 0.5 + power);
      rig.addShake(0.25 * power);
      sound.rumble(0);
      const { x, z } = camera.position, up = Math.min(cave.top, camera.position.y + 6) - 0.1;
      for (let i = 0; i < 6 + power * 16; i++) {
        const p = new THREE.Vector3(x + rand(-6, 6), up, z + rand(-6, 6));
        if (!this.ctx.world.space.cave(p.x, p.z, camera.position.y)) continue;
        smoke.spawn(p, new THREE.Vector3(rand(-0.1, 0.1), rand(-1.6, -0.5), rand(-0.1, 0.1)), { size: rand(0.12, 0.45), life: rand(1.2, 2.4), color: 0xa39a8c, opacity: 0.45, rise: -0.4 });
      }
    }

    update(dt, playing) {
      const { match, world, camera, sound, player } = this.ctx;
      const map = FPS.MAPS[world.mapId] || {};
      const before = this.storm;
      this.storm = map.blizzard && match.real && match.mode ? stormAt(match.since) : 0;
      if (this.storm && !before && playing) match.announce('BLIZZARD');
      if (!this.rides.length) { sound.wind(0); if (this.shown) this.show(''); return; }
      this.move();
      if (this.on && (!match.sim || match.dead > 0 || !playing)) this.on = null;
      this.shake = Math.max(0, this.shake - dt);
      world.flicker = this.shake > 0 ? 1 - Math.random() * Math.min(0.8, this.shake) : 1;
      const cave = world.space.cave(camera.position.x, camera.position.z, camera.position.y);
      sound.wind(playing ? (0.25 + this.storm * 0.75) * (cave ? 0.12 : 1) : 0);
      if (playing && cave && match.sim && (this.next -= dt) <= 0) { this.next = rand(18, 45); this.tremble(cave, rand(0.05, 0.3)); }   // fernes Trommelfeuer über dem Berg
      const ride = this.on ? this.on.ride : playing && !player.dead && !(match.dead > 0) && this.near();
      const key = FPS.keys.name('KeyF');
      this.show(!ride ? '' : this.on ? (ride.s === this.on.from ? `DEPARTING · ${key} GET OUT` : `${ride.name} · ${key} JUMP`) : `${key} ${ride.name} TO ${ride.ends[ride.s ? 0 : 1]}`);
    }

    show(text) {
      if (text === this.shown) return;
      this.shown = text;
      this.label.textContent = text;
      this.label.classList.toggle('hidden', !text);
    }
  }

  FPS.Mountain = Mountain;
})();
