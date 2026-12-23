// Bots am Steuer: grobes Wegenetz für Fahrzeuge (4-m-Felder), Fahren, Kanone und MG.
(() => {
  const { rand, clamp } = FPS.util;
  const CELL = 4;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /** Wegenetz für Fahrzeuge; benutzt die Suche von FPS.Nav mit eigenen Feldern. */
  function driveNav(world) {
    const nav = Object.create(FPS.Nav.prototype);
    const { space, breakables } = world;
    const half = FPS.CONFIG.arena.half;
    const size = Math.floor(half * 2 / CELL);
    const soft = new Set(breakables.list.filter((b) => b.kind === 'tree' || b.soft).flatMap((b) => b.boxes));
    const count = size * size;
    Object.assign(nav, {
      half, size, space, terrain: world.terrain, links: [], run: 0,
      cell: Array.from({ length: count }, (_, i) => i), y: new Float64Array(count),
      cost: new Float64Array(count), from: new Int32Array(count), mark: new Int32Array(count)
    });
    nav.x = (c) => ((c % size) + 0.5) * CELL - half;
    nav.z = (c) => (Math.floor(c / size) + 0.5) * CELL - half;
    const price = new Float32Array(count);
    for (let c = 0; c < count; c++) {
      const x = nav.x(c), z = nav.z(c), y = nav.y[c] = space.floor(x, z);
      const boxes = space.near(x - 2, z - 2, x + 2, z + 2).filter((b) => b.max.y > y + 0.7 && b.min.y < y + 1.8);
      price[c] = boxes.some((b) => !soft.has(b)) ? Infinity : 1 + boxes.length * 2 + (Math.max(Math.abs(x), Math.abs(z)) > half - 6 ? 6 : 0);
    }
    nav.around = (n) => {
      if (nav.links[n]) return nav.links[n];
      const list = [];
      const i = n % size, j = Math.floor(n / size);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if ((!di && !dj) || a < 0 || b < 0 || a >= size || b >= size) continue;
        const m = b * size + a, far = Math.hypot(di, dj);
        const slope = Math.abs(nav.y[m] - nav.y[n]) / (far * CELL);
        if (price[m] === Infinity || slope > 0.6 || (di && dj && (price[j * size + a] === Infinity || price[b * size + i] === Infinity))) continue;
        list.push(m, far * (price[m] + slope * 3));
      }
      return (nav.links[n] = list);
    };
    nav.near = (x, y, z) => {
      let best = -1, least = Infinity;
      const ci = clamp(Math.floor((x + half) / CELL), 0, size - 1), cj = clamp(Math.floor((z + half) / CELL), 0, size - 1);
      for (let r = 0; r <= 5 && best < 0; r++) for (let j = Math.max(0, cj - r); j <= Math.min(size - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(size - 1, ci + r); i++) {
        const c = j * size + i;
        if (price[c] === Infinity) continue;
        const d = Math.hypot(nav.x(c) - x, nav.z(c) - z);
        if (d < least) { least = d; best = c; }
      }
      return best;
    };
    // Abgeschnittene Felder (z. B. zwischen Sandsäcken) streichen: nur was vom ersten Fahrzeug aus erreichbar ist, zählt
    const open = [nav.near(world.vehicles[0][1], 0, world.vehicles[0][2])];
    const seen = new Uint8Array(count);
    seen[open[0]] = 1;
    while (open.length) {
      const list = nav.around(open.pop());
      for (let i = 0; i < list.length; i += 2) if (!seen[list[i]]) { seen[list[i]] = 1; open.push(list[i]); }
    }
    for (let c = 0; c < count; c++) if (!seen[c]) price[c] = Infinity;
    return nav;
  }

  class BotDrivers {
    constructor(bots) {
      this.bots = bots;
      this.nav = null;
    }

    get ctx() { return this.bots.ctx; }

    prepare() {
      const { world } = this.ctx;
      if (!world.vehicles.length) this.nav = null;
      else if (!this.nav || this.nav.root !== world.root) {
        this.nav = driveNav(world);
        this.nav.root = world.root;
      }
    }

    /** Freies eigenes Fahrzeug in der Nähe, mit dem dieser Bot losfahren soll (oder null). */
    ride(bot) {
      const { vehicles, match, net } = this.ctx;
      const at = bot.player.position;
      const team = match.teamOf(bot.id);
      const human = match.teams && [net.peer.id, ...net.remotes.keys()].some((id) => !FPS.isBot(id) && match.teamOf(id) === team);
      const free = vehicles.list.filter((v) => v.dead <= 0 && v.seats[0] === null && v.seats[1] === null && (v.team === team || (v.team === 2 && v.kind !== 'sled')) && /* Gipfelschlitten: das Wegenetz reicht nicht hinauf */ v.position.distanceTo(at) < 45 && !this.bots.list.some((b) => b.goal && b.goal.ride === v));
      // Dem Spieler bleibt von jeder Sorte eins am Hauptquartier
      const allowed = free.filter((v) => !human || v.team === 2 || free.filter((o) => o.kind === v.kind).length > 1);
      const rank = { tank: 1, heli: Math.random() < 0.5 ? 0 : 2, jeep: 3, sled: 4 };
      return allowed.sort((a, b) => rank[a.kind] - rank[b.kind])[0] || null;
    }

    /** Platz am MG eines Verbündeten, der gerade langsam vorbeifährt oder wartet. */
    hitch(bot) {
      const { vehicles, match } = this.ctx;
      const p = bot.player.position;
      return vehicles.list.find((v) => v.dead <= 0 && v.seats[0] !== null && v.seats[1] === null && Math.abs(v.speed) < 3 && v.position.distanceTo(p) < 7 && match.teams && match.teamOf(v.seats[0]) === match.teamOf(bot.id)) || null;
    }

    board(bot, v, seat) {
      v.seats[seat] = bot.id;
      bot.ride = { v, seat, look: 0, stuck: 0, back: 0, step: 1, path: null, flag: null, wait: 0, alone: 0, err: [0, 0] };
      bot.goal = bot.target = bot.lost = null;
      bot.player.halt();
      this.bots.tell(bot, { e: 'seat', n: v.n, d: seat, p: 1 });
    }

    leave(bot) {
      const { ride } = bot;
      if (!ride) return;
      bot.ride = null;
      if (ride.v.seats[ride.seat] === bot.id) ride.v.seats[ride.seat] = null;
      this.bots.tell(bot, { e: 'seat', n: ride.v.n, d: ride.seat, p: 0 });
      if (ride.seat === 0) this.ctx.vehicles.share(ride.v, bot);
      bot.player.seatEye = null;
      if (!(bot.dead > 0)) this.ctx.vehicles.exitSpot(ride.v, bot.player);
    }

    /** Gegner, die von hier aus zu sehen sind: Fahrzeuge zuerst, dann Fußvolk. */
    look(bot, from, range) {
      const { vehicles } = this.ctx;
      const { bots } = this;
      const list = [];
      if (bot.ride.v.kind === 'tank' || bot.ride.v.kind === 'heli') for (const v of vehicles.list) {
        if (v === bot.ride.v || v.dead > 0 || !vehicles.hostile(v, bot.id) || (v.kind === 'heli' && bot.ride.v.kind === 'tank')) continue;   // so steil kommt das Rohr nicht hoch
        list.push({ v, at: v.position, height: 2, d: v.position.distanceTo(from) * 0.6 });
      }
      for (const foe of bots.enemies(bot)) list.push({ foe, at: foe.at, height: foe.height, d: foe.at.distanceTo(from) });
      list.sort((a, b) => a.d - b.d);
      for (const t of list) {
        if (t.d > range) break;
        if (!this.bots.blocked(from, new THREE.Vector3(t.at.x, t.at.y + t.height * 0.7, t.at.z))) return t;
      }
      return null;
    }

    /** Ein Frame im Fahrzeug. */
    pilot(bot, dt) {
      const { ride } = bot;
      const { v, seat } = ride;
      const p = bot.player;
      if (v.dead > 0 || v.seats[seat] !== bot.id) return this.leave(bot);
      if (seat === 0) (v.kind === 'heli' ? this.fly : this.drive).call(this, bot, dt); else this.gun(bot, dt);
      if (!bot.ride) return;
      this.ctx.vehicles.sit(v, p, seat);
      // Gäste: Lage des Fahrzeugs wie von einem fahrenden Mitspieler, dazu ab und zu der Platz (Nachzügler, verlorene Pakete)
      if ((ride.claim = (ride.claim ?? 2) - dt) <= 0) { ride.claim = 2; this.bots.relay(bot, { e: 'seat', n: v.n, d: seat, p: 1 }); }
      if ((ride.send = (ride.send || 0) - dt) > 0) return;
      ride.send = 1 / 15;
      if (seat === 0) this.ctx.vehicles.share(v, bot); else this.ctx.vehicles.shareGun(v, bot);
    }

    gun(bot, dt) {
      const { ride } = bot;
      const { v } = ride;
      const { vehicles, match } = this.ctx;
      const eye = vehicles.gunEye(v);
      ride.alone = v.seats[0] === null ? ride.alone + dt : 0;
      if (ride.alone > 5) return this.leave(bot);
      if ((ride.look -= dt) <= 0) {
        ride.look = 0.3;
        ride.target = this.look(bot, eye, 110);
        ride.err = [rand(-1, 1) * this.bots.level.error, rand(-1, 1) * this.bots.level.error * 0.6];
      }
      const t = ride.target;
      if (!t || !t.foe) { this.bots.turn(bot, v.yaw + Math.sin(performance.now() / 1700) * 0.7, 0, dt, 1.5); v.gunYaw = bot.player.yaw; v.gunPitch = 0; return; }
      const to = new THREE.Vector3(t.at.x, t.at.y + t.height * 0.6, t.at.z).sub(eye);
      const off = this.bots.turn(bot, Math.atan2(-to.x, -to.z) + ride.err[0], Math.atan2(to.y, Math.hypot(to.x, to.z)) + ride.err[1], dt, 4);
      v.gunYaw = bot.player.yaw;
      v.gunPitch = bot.player.pitch;
      ride.burst = (ride.burst ?? 0) - dt;
      if (ride.burst < -0.8) ride.burst = rand(0.5, 1.3);
      if (off < 0.07 && ride.burst > 0 && v.mgCooldown <= 0 && !(match.ending > 0)) {
        v.mgCooldown = FPS.CONFIG.vehicles.mg.fireInterval;
        this.bots.shoot(bot, FPS.CONFIG.vehicles.mg, 'mg', eye, v);
      }
    }

    /** Helikopter: über der umkämpften Flagge kreisen und Raketen auf alles schießen, was zu sehen ist. */
    fly(bot, dt) {
      const { ride } = bot;
      const { v } = ride;
      const { vehicles, world, match } = this.ctx;
      const p = v.position;
      if ((ride.look -= dt) <= 0) {
        ride.look = 0.4;
        ride.target = this.look(bot, p.clone().setY(p.y + 1), 130);
        const miss = this.bots.level.error * 60;
        ride.err = [rand(-1, 1) * miss, rand(-1, 1) * miss];
      }
      if ((ride.wait -= dt) <= 0) { ride.wait = rand(14, 25); ride.flag = this.bots.objective(bot, true) || { x: rand(-90, 90), z: rand(-90, 90) }; ride.turn = Math.random() < 0.5 ? -1 : 1; }
      const t = ride.target && !(ride.target.v && ride.target.v.dead > 0) ? ride.target.at : null;
      const goal = t || ride.flag;
      const dx = goal.x - p.x, dz = goal.z - p.z, far = Math.hypot(dx, dz);
      const f = v.forward;
      // Höhe halten, auch über dem Hügel, der gleich kommt
      const floor = Math.max(...[0, 14, 28].map((s) => world.space.floor(p.x + f.x * s, p.z + f.z * s)));
      const up = clamp((floor + 27 - p.y) / 6, -0.8, 1);
      const yaw = Math.atan2(-dx, -dz);
      const ahead = p.y < floor + 10 ? 0 : far > 60 ? 1 : far < 35 ? -0.4 : 0.15;
      vehicles.fly(v, ahead, far < 75 ? ride.turn * 0.7 : 0, up, yaw, dt);
      if (v.dead > 0) return;
      if (t && far < 120 && Math.abs(wrap(yaw - v.yaw)) < 0.25 && v.cooldown <= 0 && v.rockets > 0 && !(match.ending > 0)) {
        vehicles.salvo(v, new THREE.Vector3(t.x + ride.err[0], t.y + 0.4, t.z + ride.err[1]), bot);
        v.cooldown *= rand(1, 2);
      }
      bot.player.yaw = v.yaw;
    }

    drive(bot, dt) {
      const { ride } = bot;
      const { v } = ride;
      const { vehicles, match } = this.ctx;
      const tank = v.kind === 'tank';
      if (v.hp < v.cfg.hp * 0.12 && v.hurtBy) return this.leave(bot);
      // ---- Ziel suchen und schießen ----
      if (tank) {
        const eye = v.position.clone().setY(v.position.y + 2.3);
        if ((ride.look -= dt) <= 0) {
          ride.look = 0.4;
          ride.target = this.look(bot, eye, 150);
          ride.err = [rand(-1, 1) * this.bots.level.error * 0.5, rand(-1, 1) * this.bots.level.error * 0.3];
        }
        const t = ride.target;
        if (t && !(t.v && t.v.dead > 0)) {
          const { shell } = FPS.CONFIG.projectiles;
          const from = v.barrel.getWorldPosition(new THREE.Vector3());
          const dx = t.at.x - from.x, dz = t.at.z - from.z, far = Math.hypot(dx, dz);
          const off = vehicles.slew(v, Math.atan2(-dx, -dz) + ride.err[0], FPS.lob(far, t.at.y + (t.v ? 1.1 : 0.3) - from.y, shell.speed, shell.gravity) + ride.err[1], dt);
          if (off < 0.025 && v.cooldown <= 0 && !(match.ending > 0)) { vehicles.cannon(v, bot); v.cooldown *= rand(1.1, 1.6); }
        } else vehicles.slew(v, v.yaw, 0, dt);
      }
      // ---- Wohin ----
      if (!ride.path && !this.bots.busy) {
        this.bots.busy = true;
        const flag = this.bots.objective(bot, true);
        const goal = flag ? { x: flag.x, z: flag.z, r: flag.r } : { x: rand(-120, 120), z: rand(-120, 120), r: 8 };
        ride.flag = goal;
        ride.path = this.nav.path(this.nav.near(v.position.x, 0, v.position.z), this.nav.near(goal.x + rand(-6, 6), 0, goal.z + rand(-6, 6)));
        ride.step = 1;
        ride.wait = tank ? rand(10, 22) : 0;
        if (!ride.path) { if (++ride.stuck > 4) return this.leave(bot); }
      }
      let throttle = 0, steer = 0;
      if (ride.path) {
        const { path } = ride;
        while (ride.step < path.length && Math.hypot(path[ride.step].x - v.position.x, path[ride.step].z - v.position.z) < 5.5) ride.step++;
        if (ride.step >= path.length) {   // angekommen: Jeep absitzen, Panzer sichert die Flagge
          if (!tank) return this.leave(bot);
          if ((ride.wait -= dt) <= 0) ride.path = null;
        } else {
          const point = path[Math.min(path.length - 1, ride.step + 1)];
          const err = wrap(Math.atan2(v.position.x - point.x, v.position.z - point.z) - v.yaw);
          steer = clamp(-err * 2, -1, 1);
          throttle = Math.abs(err) > 0.9 ? (tank ? 0.1 : 0.45) : tank && ride.target ? 0.55 : 1;
        }
      }
      // Festgefahren: zurücksetzen und neu planen
      if (ride.back > 0) {
        ride.back -= dt;
        throttle = -0.8;
        steer = ride.turn;
        if (ride.back <= 0) ride.path = null;
      } else if (Math.abs(throttle) > 0.3 && Math.abs(v.speed) < 0.8) {
        ride.still = (ride.still || 0) + dt;
        if (ride.still > 1.8) { ride.still = 0; ride.back = rand(1, 1.8); ride.turn = Math.random() < 0.5 ? -1 : 1; if (++ride.stuck > 7) return this.leave(bot); }
      } else ride.still = 0;
      vehicles.drive(v, throttle, steer, dt);
      bot.player.yaw = v.yaw;
    }
  }

  FPS.BotDrivers = BotDrivers;
})();
