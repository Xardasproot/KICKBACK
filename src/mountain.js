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

  /** Punkt auf einem Linienzug [[x, z], …] nach share 0..1 der Länge; Ecken werden abgerundet. Liefert [x, z, Gier]. */
  function follow(path, share) {
    const legs = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]));
    const total = legs.reduce((a, b) => a + b, 0);
    const at = (d) => {
      let i = 0;
      while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
      const t = d / legs[i];
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t];
    };
    const d = share * total, back = at(Math.max(0, d - 2.2)), mid = at(d), front = at(Math.min(total, d + 2.2));
    const inner = d > 2.2 && d < total - 2.2;
    return [inner ? (back[0] + mid[0] + front[0]) / 3 : mid[0], inner ? (back[1] + mid[1] + front[1]) / 3 : mid[1], Math.atan2(front[0] - back[0], front[1] - back[1])];
  }
  {
    const path = [[0, 0], [10, 0], [10, 10]];
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const [x, z] = follow(path, 0.25), corner = follow(path, 0.5), end = follow(path, 1);
    console.assert(near(x, 5) && near(z, 0) && corner[0] < 10 && corner[1] > 0 && near(end[0], 10) && near(end[1], 10) && near(end[2], 0), 'mountain: track');
  }

  /** Stärke des Schneesturms 0..1. */
  function stormAt(t) {
    const at = (t - STORM.first) % STORM.every;
    return t < STORM.first ? 0 : clamp(Math.min(at, STORM.lasts - at) / STORM.ramp, 0, 1);
  }
  console.assert(stormAt(50) === 0 && stormAt(STORM.first + 20) === 1 && stormAt(STORM.first + STORM.lasts + 1) === 0 && stormAt(STORM.first + STORM.every + 20) === 1, 'mountain: storm');

  /** Punkt auf einem Seil nach share (0 oben, 1 unten), mit Durchhang. */
  const along = ({ a, b, sag }, share) => a.clone().lerp(b, share).setY(a.y + (b.y - a.y) * share - sag * 4 * share * (1 - share));
  console.assert(along({ a: new THREE.Vector3(0, 10, 0), b: new THREE.Vector3(8, 2, 0), sag: 1 }, 0.5).distanceTo(new THREE.Vector3(4, 5, 0)) < 1e-9, 'mountain: rope');
  const HANG = 2.25;        // so weit unter dem Seil hängen die Füße

  class Mountain {
    /** ctx: { world, net, match, player, smoke, sound, rig, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.doors = new FPS.BlastDoors(ctx);
      this.lights = new FPS.Searchlights(ctx);
      this.power = new FPS.Power(ctx);
      this.dumps = new FPS.AmmoDumps(ctx);
      this.skis = new FPS.Skis(ctx);
      this.ice = new FPS.Ice(ctx);
      this.storm = 0;
      this.shake = 0;       // Lampen flackern so lange
      this.next = 20;
      this.label = document.getElementById('ride-hint');
      this.shown = '';
    }

    load() {
      this.on = null;       // { ride, from, off }: gerade an Bord
      this.rope = null;     // { line, d, v }: hängt gerade am Seil
      this.storm = 0;
      this.shake = 0;
      this.doors.load();
      this.lights.load();
      this.power.load();
      this.dumps.load();
      this.move();
    }

    get rides() { return this.ctx.world.rides; }

    /** Kabinen an ihren Platz setzen. */
    move() {
      const t = this.ctx.match.since || 0;
      for (const ride of this.rides) {
        ride.s = place(t, ride);
        ride.at.lerpVectors(ride.a, ride.b, ride.s);
        if (ride.track) [ride.at.x, ride.at.z, ride.mesh.rotation.y] = follow(ride.track, ride.s);
        ride.at.y -= ride.sag * 4 * ride.s * (1 - ride.s);
        ride.mesh.position.copy(ride.at);
      }
    }

    /** Kabine, in die man gerade einsteigen kann. */
    near() {
      const p = this.ctx.player.position;
      return this.rides.find((r) => (r.s === 0 || r.s === 1) && Math.hypot(p.x - r.at.x, p.z - r.at.z) < 2.9 && Math.abs(p.y - r.at.y) < 1.6);
    }

    /** Seil, an dessen oberem Ende man steht. */
    hook() {
      const p = this.ctx.player.position;
      return this.ctx.world.ropes.find(({ a }) => Math.hypot(p.x - a.x, p.z - a.z) < 2.4 && Math.abs(p.y + HANG - a.y) < 2);
    }

    /** Am Seil hinunter; loslassen geht jederzeit, der Fall tut weh. */
    slide(input, dt) {
      const { player } = this.ctx, { rope } = this;
      if (input.pressed.has('KeyF')) { input.pressed.delete('KeyF'); this.rope = null; return; }
      if (!this.glide(rope, player, dt)) return;
      this.rope = null;
      this.ctx.sound.heavyUnlock();
    }

    /** Ein Stück am Seil hinunter, für Spieler und Bots. Liefert true, wenn man unten ist. */
    glide(rope, player, dt) {
      rope.v = Math.min(17, rope.v + 7 * dt);
      rope.d += rope.v * dt;
      const share = Math.min(1, rope.d / rope.line.a.distanceTo(rope.line.b));
      player.position.copy(along(rope.line, share));
      player.position.y -= HANG;
      player.velocity.set(0, 0, 0);
      player.onGround = true;
      if (share < 1) return false;
      player.position.copy(rope.line.exit);
      return true;
    }

    /** Nach der Bewegung des Spielers: einsteigen, mitfahren, aussteigen. */
    control(input, dt) {
      const { player, sound } = this.ctx;
      if (this.rope) return this.slide(input, dt);
      if (!this.on) this.skis.control(input, dt);
      if (!this.on && (this.doors.control(input) || this.power.control(input) || this.dumps.control(input))) return;
      const line = !this.on && input.pressed.has('KeyF') && this.hook();
      if (line) {
        input.pressed.delete('KeyF');
        this.rope = { line, d: 0, v: 3 };
        sound.heavyUnlock();
        return;
      }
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
      this.doors.blast(at, radius);
      this.power.blast(at, radius);
      this.dumps.blast(at, radius);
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
      const under = match.real && match.mode && world.caves.length;   // Klang im Stollen, nur in den Kriegsmodi
      sound.cave = under ? world.space.cave(camera.position.x, camera.position.z, camera.position.y) : null;
      sound.inside = under ? (at) => world.space.cave(at.x, at.z, at.y + 0.5) : null;
      this.skis.update(dt, playing);
      this.ice.update(dt, playing);
      if (!this.rides.length) { sound.wind(0); if (this.shown) this.show(''); return; }
      this.move();
      this.doors.update(dt);
      this.lights.update(dt);
      this.power.update(dt);
      this.dumps.update(dt, playing);
      if (!match.real || match.dead > 0 || !playing) this.on = this.rope = null;
      for (const { group, target, speed } of this.ctx.net.remotes.values()) {   // Mitfahrer: kommen übers Netz etwas verspätet an und hingen sonst neben der Kabine
        const ride = speed > 1.5 && this.rides.find((r) => r.s > 0 && r.s < 1 && r.at.distanceTo(target) < (r.track ? 9 : 5));
        if (ride && (ride.track ? Math.abs(target.y - ride.at.y) < 0.2 : target.y - world.space.floor(target.x, target.z, target.y + 0.5) > 1.2)) group.position.copy(ride.at);
      }
      this.carts(dt, playing);
      this.shake = Math.max(0, this.shake - dt);
      world.flicker = this.shake > 0 ? 1 - Math.random() * Math.min(0.8, this.shake) : 1;
      const cave = world.space.cave(camera.position.x, camera.position.z, camera.position.y);
      sound.wind(playing ? Math.max(0.25 + this.storm * 0.75, this.rope ? this.rope.v / 17 : 0) * (cave ? 0.12 : 1) : 0);
      if (playing && cave && match.sim && (this.next -= dt) <= 0) { this.next = rand(18, 45); this.tremble(cave, rand(0.05, 0.3)); }   // fernes Trommelfeuer über dem Berg
      const ride = this.on ? this.on.ride : playing && !player.dead && !(match.dead > 0) && this.near();
      const key = FPS.keys.name('KeyF');
      const line = this.rope || (playing && !(match.dead > 0) && !ride && this.hook());
      this.show(line ? (this.rope ? `${key} LET GO` : `${key} SLIDE DOWN THE ROPE`) : !ride ? (playing && !(match.dead > 0) ? this.doors.hint || this.power.hint || this.dumps.hint || this.skis.hint : '') : this.on ? (ride.s === this.on.from ? `DEPARTING · ${key} GET OUT` : `${ride.name} · ${key} JUMP`) : `${key} ${ride.name} TO ${ride.ends[ride.s ? 0 : 1]}`);
    }

    /** Grubenbahn: rattert, öffnet Panzertore auf ihrem Weg und stößt weg, wer auf dem Gleis steht. */
    carts(dt, playing) {
      const { player, sound, match, camera } = this.ctx;
      this.clack = (this.clack || 0) - dt;
      this.bump = (this.bump || 0) - dt;
      for (const ride of this.rides) {
        if (!ride.track || ride.s === 0 || ride.s === 1) continue;
        const far = ride.at.distanceTo(camera.position);
        if (this.clack <= 0 && far < 40) { this.clack = 0.32; sound.place(ride.at, () => sound.clink(far)); }
        if (this.doors.host) { const door = this.doors.near(ride.at, 9); if (door && door.state === 1) this.doors.turn(door, 0); }
        const p = player.position, x = p.x - ride.at.x, z = p.z - ride.at.z, d = Math.hypot(x, z);
        if (!playing || this.bump > 0 || match.dead > 0 || (this.on && this.on.ride === ride) || d > 1.5 || Math.abs(p.y - ride.at.y) > 1.5) continue;
        this.bump = 1;
        player.velocity.set(x / (d || 1) * 7, 3, z / (d || 1) * 7);
        player.onGround = false;
        match.hurt(null, 30, 'cart');
      }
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
