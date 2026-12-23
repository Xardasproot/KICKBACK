// Bots, allein oder zusammen mit Freunden. Jeder Bot ist ein Mitspieler ohne Netz: er schickt dieselben Pakete wie ein echter Gast
// (net.receive) und bekommt Treffer über net.onSend und net.onGuest. Dadurch gelten für ihn alle Modi, Waffen und Anzeigen.
// Gerechnet werden sie nur beim Host; der verteilt ihre Pakete an die Gäste wie die eines Mitspielers.
(() => {
  const { rand, clamp } = FPS.util;
  const NAMES = ['Rusty', 'Bolt', 'Pixel', 'Moss', 'Turbo', 'Nacho', 'Biscuit', 'Ziggy', 'Gizmo', 'Waffle', 'Tank', 'Pepper',
    'Echo', 'Tofu', 'Rocket', 'Mango', 'Sarge', 'Noodle', 'Comet', 'Pickle', 'Dozer', 'Kiwi', 'Static', 'Bagel', 'Vector'];
  // react: Sekunden bis zum ersten Schuss · turn: Drehtempo (rad/s) · error: Zielfehler (Radiant) · damage: Anteil am Schaden
  const LEVELS = {
    easy: { name: 'EASY', react: 0.75, turn: 3.2, error: 0.06, damage: 0.6 },
    normal: { name: 'NORMAL', react: 0.42, turn: 6, error: 0.033, damage: 0.8 },
    hard: { name: 'HARD', react: 0.2, turn: 11, error: 0.014, damage: 1 }
  };
  const SEND = 1 / 20;
  const SEND_ONLINE = 1 / 15;   // mit Gästen: so oft wie echte Spieler
  const REVIVE = FPS.CONFIG.revive;
  const SAFE = 1.5;             // Sekunden unverwundbar nach dem Respawn
  const GUNS = ['ar15', 'ar15', 'shotgun', 'sniper', 'deagle'];
  const GUNS_REAL = ['ar15', 'lmg', 'sniper', 'ar15', 'shotgun'];
  const GUNS_CONQUEST = ['ar15', 'rocket', 'lmg', 'ar15', 'sniper'];
  const quiet = new Proxy({}, { get: () => () => {} });          // Schritte und Sprünge der Bots bleiben stumm
  const noRig = { dip: { kick() {} }, fovKick: 0 };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const round = (v) => Math.round(v * 100) / 100;

  class Bot {
    constructor(id, name, world) {
      this.id = id;
      this.name = name;
      this.hat = Math.floor(rand(0, FPS.HAT_IDS.length));
      this.color = Math.floor(rand(0, FPS.PLAYER_COLORS.length));
      this.player = new FPS.Player(world.space, quiet, noRig);
      this.input = { keys: new Set(), pressed: new Set(), walk: { forward: 0, strafe: 0 }, down(code) { return this.keys.has(code); } };
      this.score = this.kills = this.deaths = this.best = this.run = 0;   // run = Kills ohne Tod
      this.weapon = 'ar15';
      this.send = rand(0, SEND);
      this.reset();
    }

    /** Zustand eines frischen Lebens. */
    reset() {
      Object.assign(this, {
        hp: 100, dead: 0, told: 0, safe: SAFE, target: null, seen: 0, lost: null, alert: null, look: rand(0, 0.2), path: null, goal: null, wait: 0,
        stuck: 0, stuckTime: 0, stuckAt: null, side: 1, strafe: 0, errX: 0, errY: 0, errTime: 0,
        ...FPS.BotTactics.fresh(), ammo: FPS.gun(this.weapon).magSize, cooldown: 0, reload: 0, burst: 0, turret: null, headOnly: false, ride: null,
        frags: FPS.CONFIG.support.frags, smokes: FPS.CONFIG.support.smokes, nade: rand(0.4, 2.5)
      });
      this.body = new FPS.Body();   // zählt nur im Modus REALISTIC
    }

    get eye() {
      const p = this.player.position;
      return new THREE.Vector3(p.x, p.y + this.player.eye, p.z);
    }
  }

  /** Körper eines Gasts, so weit ihn die Bots sehen: aus seinen Positionspaketen, mit denselben Feldern wie FPS.Player. */
  class Ghost {
    constructor(remote) {
      this.remote = remote;
      this.position = remote.group.position.clone();
      this.velocity = new THREE.Vector3();
      this.speed = 0;
    }

    get height() {
      const { height, move } = FPS.CONFIG.player;
      const { pose } = this.remote;
      return pose === 4 ? FPS.CONFIG.milsim.proneHeight : pose === 1 || pose === 2 ? move.crouchHeight : height;
    }

    get eye() {
      const { eyeHeight, move } = FPS.CONFIG.player;
      const { pose } = this.remote;
      return pose === 4 ? FPS.CONFIG.milsim.proneEye : pose === 1 || pose === 2 ? move.crouchEye : eyeHeight;
    }

    update(dt) {
      const at = this.remote.group.position;
      if (dt > 0) {
        const now = at.clone().sub(this.position).divideScalar(dt);
        if (now.length() > 60) this.velocity.set(0, 0, 0); else this.velocity.lerp(now, 1 - Math.exp(-10 * dt));   // Respawn ist kein Tempo
        this.speed = Math.hypot(this.velocity.x, this.velocity.z);
      }
      this.position.copy(at);
    }
  }

  class Bots {
    /** ctx: { world, net, match, player, turrets, artillery, projectiles, vehicles, conquest, tactics, sound, camera } */
    constructor(ctx) {
      this.drivers = new FPS.BotDrivers(this);
      this.ctx = ctx;
      this.tactics = new FPS.BotTactics(this);
      this.list = [];
      this.nav = null;
      this.level = LEVELS.normal;
      this.ray = new THREE.Raycaster();
      this.ray.far = 250;
      this.ghosts = new Map();   // Gast-ID → Ghost
      this.beaten = 0;
      ctx.net.onSend = (msg) => this.receive(msg);
      ctx.net.onGuest = (id, msg) => { if (this.list.length && !this.byId(id)) this.receive(msg, id); };
      ctx.net.onBeat = () => this.beat();
    }

    /** Rechnet dieser Rechner die Bots? */
    get host() {
      return this.ctx.net.hosting;
    }

    byId(id) {
      return this.list.find((b) => b.id === id);
    }

    /** Anzahl und Stärke einstellen (Lobby). */
    setup(count, level) {
      const { net, world } = this.ctx;
      this.level = LEVELS[level];
      while (this.list.length > count) {
        const { id } = this.list.pop();
        net.drop(id);
        net.broadcast({ id, gone: true });
      }
      while (this.list.length < count) {
        const n = this.list.length;
        this.list.push(new Bot(`bot${n}`, NAMES[n], world));
      }
      this.park();
    }

    /** Lobby: Bots stehen bei den Startpunkten herum. */
    park() {
      if (!this.host) { this.list = []; return; }   // Reste der letzten Bot-Runde nicht als Gast mitnehmen
      const { spawns } = FPS.MAPS[this.ctx.net.map];
      this.list.forEach((bot, i) => {
        const [x, z, yaw = 0] = spawns[i % spawns.length];
        bot.player.spawn();
        bot.player.position.set(x + rand(-2, 2), 0, z + rand(-2, 2));
        if (this.ctx.world.terrain) bot.player.position.y = this.ctx.world.space.floor(bot.player.position.x, bot.player.position.z);
        bot.player.yaw = yaw;
        this.state(bot);
      });
    }

    clear() {
      this.list = [];
      this.nav = null;
    }

    /** Matchstart: Wegenetz der Map bauen, alle neu aufstellen. */
    start() {
      const { world, match, net } = this.ctx;
      const map = FPS.MAPS[net.map];
      if (!this.nav || this.nav.root !== world.root) {
        this.nav = new FPS.Nav(world, map.spawns, map.low);
        this.nav.root = world.root;
        this.nav.shut = world.breakables.shut;
      }
      this.drivers.prepare();
      this.tactics.reset();
      this.list.forEach((bot, i) => {
        bot.score = bot.zoneTime = bot.kills = bot.deaths = bot.best = bot.run = 0;
        const kit = match.fun ? FPS.BotTactics.FUN : FPS.MAPS[net.map].old ? FPS.BotTactics.OLD : FPS.BotTactics.GUNS;
        bot.weapon = match.sim && !match.steps ? kit[Math.floor(i / 2) % kit.length] : match.steps ? match.steps[0] : (this.ctx.conquest.active ? GUNS_CONQUEST : match.real ? GUNS_REAL : GUNS)[Math.floor(i / (match.teams ? 2 : 1)) % 5];
        this.spawn(bot);
        bot.wait = rand(0, 1.5);
      });
    }

    spawn(bot) {
      const { match, net, conquest } = this.ctx;
      const map = FPS.MAPS[net.map];
      bot.player.spawn();
      const { stand } = this.ctx;
      if (stand.active) stand.arm(bot);
      bot.reset();
      let at, up;
      // CONQUEST: meist an einer eigenen Flagge nahe der Front, sonst am Hauptquartier (dort stehen die Fahrzeuge)
      const team = conquest.active ? match.teamOf(bot.id) : 0;
      const gap = (f) => Math.min(...conquest.open.filter((o) => o.owner !== team).map((o) => Math.hypot(o.x - f.x, o.z - f.z)));
      const owned = conquest.active ? conquest.options(team).slice(1).sort((a, b) => gap(a) - gap(b)).slice(0, 2) : [];
      const deploy = owned.length && Math.random() < 0.75 && conquest.spot(pick(owned), team);
      if (stand.active) at = stand.place(bot, this.nav);
      else if (match.convoy.active) {
        const [x, z, yaw, y] = match.convoy.seat(match.teamOf(bot.id));
        at = this.nav.at(this.nav.near(x, y, z));
        bot.player.yaw = yaw;
      } else if (deploy) {
        at = this.nav.at(this.nav.near(deploy[0], this.ground(deploy[0], deploy[1]), deploy[1]));
        bot.player.yaw = deploy[2];
      } else if (match.teams && (up = match.forward(match.teamOf(bot.id)))) {
        at = this.nav.at(this.nav.near(up[0], up[3], up[1]));
        bot.player.yaw = up[2];
      } else if (map.sides && match.teams) {
        const [x, z, yaw] = pick(map.spawns.filter((_, i) => i % 2 === match.teamOf(bot.id)));
        at = this.nav.at(this.nav.near(x + rand(-4, 4), this.ground(x, z), z + rand(-3, 3)));
        bot.player.yaw = yaw;
      } else {
        // weit weg von allen Gegnern: der beste aus ein paar zufälligen Punkten
        const others = this.enemies(bot).map((e) => e.at);
        let best = -1;
        for (let i = 0; i < 12; i++) {
          const spot = this.nav.at(this.nav.random());
          const score = Math.min(45, ...others.map((p) => p.distanceTo(spot)));
          if (score > best) { best = score; at = spot; }
        }
        bot.player.yaw = rand(-3, 3);
      }
      bot.player.position.copy(at);
      this.state(bot);
    }

    /** Bodenhöhe für die Wegsuche. Ohne Gelände zählen niedrige Boxen mit: FRONTLINEs Boden liegt auf 1,6 m. */
    ground(x, z, from = Infinity) {
      const { terrain, space } = this.ctx.world;
      return terrain ? space.floor(x, z, from) : space.ground(x, FPS.MAPS[this.ctx.world.mapId].deck ?? 2, z);   // deck: Bohrinsel
    }

    /** Positionspaket, genau wie von einem echten Mitspieler. */
    state(bot) {
      const p = bot.player;
      const pose = p.prone ? 4 : p.sliding ? 2 : p.crouchBlend > 0.5 ? 1 : !p.onGround && !bot.turret ? 3 : 0;
      p.torch = bot.color % 3 === 0 && this.ctx.match.sim && !this.ctx.match.undead.is(bot.id) && !!this.ctx.world.space.cave(p.position.x, p.position.z, p.position.y + 0.5);   // im Stollen leuchtet jeder dritte
      const winter = this.ctx.match.sim && bot.color % 2 === 0 && FPS.MAPS[this.ctx.net.map].step === 'snow' ? 'winter' : undefined;
      this.ctx.net.receive(bot.id, {
        name: bot.name, p: [p.position.x, bot.dead > 0 ? -60 : p.position.y, p.position.z, p.yaw],
        s: Math.max(0, bot.score), w: bot.weapon, k: winter, c: pose + (p.torch ? 8 : 0), f: bot.reload > 0 ? 1 : undefined, u: round(p.pitch), h: bot.hat, o: bot.color
      });
    }

    tell(bot, msg) {
      this.ctx.net.receive(bot.id, msg);
    }

    /** Nur an die Gäste: was der Host selbst schon ausgeführt hat (Kugeln, Granaten, Fahrzeuge). */
    relay(bot, msg) {
      this.ctx.net.broadcast({ ...msg, id: bot.id });
    }

    /** Etwas melden, das der Spieler oder ein Bot (Objekt oder ID) getan hat. */
    post(by, msg) {
      const bot = by && (typeof by === 'object' ? by : this.byId(by));
      if (bot) this.relay(bot, msg); else this.ctx.net.event(msg);
    }

    /** Host-Tab im Hintergrund: die Spielschleife steht, aber die Bots sollen bei den Gästen nicht verschwinden. */
    beat() {
      if (!this.host || performance.now() - this.beaten < 700) return;
      this.beaten = performance.now();
      for (const bot of this.list) this.state(bot);
    }

    // ---------- Wer ist da, wer ist zu sehen ----------
    friends(a, b) {
      const { match } = this.ctx;
      return match.teams && match.teamOf(a) === match.teamOf(b);
    }

    /** Lebende echte Spieler: { id, at, body } – der Host selbst (me) und seine Gäste. */
    people() {
      const { match, player, net } = this.ctx;
      const list = [];
      if (!(match.dead > 0)) list.push({ id: net.peer.id, at: match.sim ? match.soldier.at : player.position, body: player, me: true });
      for (const [id, remote] of net.remotes) {
        if (FPS.isBot(id) || remote.target.y < -50) continue;
        let ghost = this.ghosts.get(id);
        if (!ghost || ghost.remote !== remote) this.ghosts.set(id, ghost = new Ghost(remote));
        list.push({ id, at: ghost.position, body: ghost });
      }
      return list;
    }

    /** Wo steht dieser Spieler oder Bot? */
    whereIs(id) {
      if (id === this.ctx.net.peer.id) return this.ctx.player.position;
      const bot = this.byId(id), remote = this.ctx.net.remotes.get(id);
      return bot ? bot.player.position : remote ? remote.group.position : null;
    }

    /** Steht ein echter Spieler aus dem Team des Bots näher als r an dieser Stelle? */
    mateNear(bot, at, r) {
      return this.people().some((p) => this.friends(bot.id, p.id) && Math.hypot(p.body.position.x - at.x, p.body.position.z - at.z) < r);
    }

    /** Ist dieses Ziel inzwischen gefallen oder weg? */
    fallen(foe) {
      if (foe.vehicle) return foe.vehicle.dead > 0;
      if (foe.me) return this.ctx.match.dead > 0;
      if (foe.bot) return foe.bot.dead > 0;
      const remote = this.ctx.net.remotes.get(foe.id);
      return !remote || remote.target.y < -50;
    }

    /** Lebende Gegner: { id, at, height, eye, body }, dazu me (der Host) oder bot. */
    enemies(bot) {
      const list = [];
      const { vehicles } = this.ctx;   // wer im Panzer sitzt, ist kein Ziel – der Panzer schon
      for (const p of this.people()) if (!this.friends(bot.id, p.id) && !vehicles.armored(p.id)) list.push({ ...p, height: p.body.height, eye: p.body.eye });
      for (const other of this.list) {
        if (other === bot || other.dead > 0 || this.friends(bot.id, other.id) || (other.ride && vehicles.armored(other.id))) continue;
        list.push({ id: other.id, at: other.player.position, height: other.player.height, eye: other.player.eye, body: other.player, bot: other });
      }
      return list;
    }

    /** Steht etwas zwischen zwei Punkten? Wände, Hügel oder Rauch. */
    blocked(a, b) {
      return this.nav.blocked(a, b) || this.ctx.world.leafy(a, b) || this.ctx.projectiles.hazy(a, b);
    }

    canSee(bot, foe) {
      const eye = bot.eye;
      const { at } = foe;
      return !this.blocked(eye, { x: at.x, y: at.y + foe.eye, z: at.z }) || !this.blocked(eye, { x: at.x, y: at.y + foe.height * 0.55, z: at.z });
    }

    /** Sichtweite: an festen Waffen weiter, im Schneesturm kaum etwas. */
    sight(bot, base) {
      const far = bot.turret && bot.turret.fixed ? 220 : base;
      return far + (Math.min(far, 80) - far) * this.ctx.match.mountain.storm;
    }

    /** Alle paar Zehntelsekunden: nächsten sichtbaren Gegner im Blickfeld suchen. */
    observe(bot) {
      const p = bot.player;
      const range = this.sight(bot, this.ctx.match.real ? 120 : 95);
      const foes = this.enemies(bot).map((foe) => ({ foe, d: foe.at.distanceTo(p.position) }));
      if (this.ctx.match.teams) {   // Raketenschütze: Fahrzeuge gehen vor. Auf Helikopter schießen alle.
        const { vehicles } = this.ctx;
        for (const v of vehicles.list) if (v.dead <= 0 && (bot.weapon === 'rocket' || v.kind === 'heli' || (bot.turret && bot.turret.cfg.id === 'fort')) && vehicles.hostile(v, bot.id)) foes.push({ foe: { id: `veh${v.n}`, at: v.position, height: 2, eye: 1.6, vehicle: v }, d: v.position.distanceTo(p.position) * (bot.weapon === 'rocket' ? 0.4 : 1.3) });
      }
      foes.sort((a, b) => a.d - b.d);
      let found = null;
      for (const { foe, d } of foes) {
        if (d > range) break;
        const facing = Math.abs(wrap(Math.atan2(p.position.x - foe.at.x, p.position.z - foe.at.z) - p.yaw));
        const known = (bot.alert && bot.alert.id === foe.id) || (bot.target && bot.target.id === foe.id);
        if (facing > 1.05 && d > 7 && !known) continue;
        if (!this.canSee(bot, foe)) continue;
        found = foe;
        break;
      }
      if (found) bot.headOnly = this.nav.blocked(bot.eye, { x: found.at.x, y: found.at.y + found.height * 0.62, z: found.at.z });
      if (found && (!bot.target || bot.target.id !== found.id)) bot.seen = 0;
      if (found && !found.vehicle && bot.seen > 0.6 && this.ctx.match.real && this.friends(bot.id, this.ctx.net.peer.id)) this.ctx.tactics.mark(found.id, 3);   // Kameraden melden, was sie sehen
      if (found && !found.vehicle && bot.seen > 0.6 && this.ctx.match.real && this.ctx.match.since > bot.told) {   // den Gästen im selben Team auch
        bot.told = this.ctx.match.since + 3;
        this.relay(bot, { e: 'spot', to: found.id });
      }
      if (!found && bot.target) bot.lost = { at: bot.target.at.clone(), time: 6 };
      bot.target = found;
    }

    // ---------- Schaden ----------
    /** Nachrichten des Spielers oder eines Gasts (from): Treffer auf Bots, Kills, Hilfe, Bombe. */
    receive(msg, from = this.ctx.net.peer?.id) {
      if (!this.host) return;
      const own = from === this.ctx.net.peer.id;
      if (msg.e === 'hit') {
        const bot = this.byId(msg.to);
        if (!bot) return;
        // trust boundary: Gäste schicken nur endliche Zahlen, höchstens einen tödlichen Treffer und gültige Körperzonen
        if (Array.isArray(msg.k) && msg.k.length === 3 && msg.k.every(Number.isFinite) && !(bot.dead > 0)) this.ctx.match.knock(msg.k, bot.player);
        const zone = Number.isInteger(msg.n) && msg.n >= 1 && msg.n <= 5 ? msg.n : undefined;
        if (Number.isFinite(msg.d) && msg.d > 0) this.hurt(bot, from, Math.min(msg.d, 1000), String(msg.w || ''), zone === 1, zone);
      }
      const at = msg.e === 'shot' && this.ctx.match.sim && this.whereIs(from);
      if (at) this.tactics.hear(from, at, msg.n & 1 ? 0.25 : Object.hasOwn(FPS.milsim.GUNS, msg.w) ? FPS.milsim.GUNS[msg.w].loud : 1, !(msg.n & 5));
      if (msg.e === 'died' && msg.by) this.credit(this.byId(msg.by));
      if (msg.e === 'aid') this.aided(this.byId(msg.to), from, msg.n);
      if (!own) return;
      if (msg.e === 'end') for (const bot of this.list) this.tell(bot, { e: 'stats', a: [bot.kills, bot.deaths, 0, 0, bot.best] });
      if (msg.e === 'boom') {
        for (const bot of this.list) if (bot.id === msg.to) this.die(bot, null, 'bomb'); else bot.score++;
      }
    }

    credit(bot) {
      const { mode, steps } = this.ctx.match;
      if (!bot) return;
      bot.kills++;
      bot.best = Math.max(bot.best, ++bot.run);
      if (mode === 'koth' || mode === 'bomb') return;
      bot.score++;
      if (steps && bot.score < steps.length) this.arm(bot, steps[bot.score]);
    }

    arm(bot, weapon) {
      bot.weapon = weapon;
      bot.ammo = FPS.gun(weapon).magSize;
      bot.reload = 0;
      bot.cooldown = 0.6;
    }

    /** Schaden an einem Bot, vom Spieler oder von einem anderen Bot (from = ID). */
    hurt(bot, from, damage, cause, head = false, zone = undefined) {
      const { match } = this.ctx;
      if (bot.dead > 0 || bot.safe > 0 || !match.mode || match.ending > 0) return;
      if (damage < 900 && bot.ride && this.ctx.vehicles.armored(bot.id)) return;
      damage *= match.shelter(bot.player, cause);
      if (match.undead.is(bot.id)) match.undead.hurt(bot, damage, zone, cause);
      else if (match.sim) {
        const before = bot.hp;
        bot.body.hp = bot.hp;
        bot.body.hit(zone || cause === 'kick' || cause === 'fall' ? damage : damage * match.harm(bot.id), zone, cause, from);
        bot.hp = bot.body.hp;
        if (match.range.active) match.range.note(bot, before, zone, cause);
        const shooter = this.whereIs(from);
        if (shooter) this.tactics.suppress(bot, 0.4, shooter);
      } else bot.hp -= damage * match.harm(bot.id);
      if (cause === 'cryo') match.mayhem.chill(bot.player);
      bot.alert = { id: from, time: 4 };
      bot.look = Math.min(bot.look, 0.1);
      if (bot.hp <= 0) this.die(bot, from, cause, head);
    }

    die(bot, from, cause, head = false) {
      const { match, net } = this.ctx;
      if (bot.dead > 0) return;
      this.leaveTurret(bot);
      this.leaveVehicle(bot);
      const p = bot.player;
      this.tell(bot, { e: 'died', by: from || undefined, w: cause, n: head ? 1 : undefined, k: match.fling(from, p, cause), a: [...p.position.toArray(), p.yaw].map(round) });
      this.credit(this.byId(from));
      match.setback(bot, from, cause);
      if (match.steps) bot.weapon = match.steps[Math.min(bot.score, match.steps.length - 1)];
      bot.deaths++;
      bot.run = 0;
      bot.dead = match.deathTime(bot.id);
      bot.rope = null;
      p.knock.set(0, 0, 0);
      this.state(bot);
      match.party.burst(p.position, (point, cfg, d, why) => this.blast(bot, point, cfg, d, why));
      match.undead.burst(bot);
    }

    /** Jemand hilft einem gefallenen Bot: 0 = fängt an (der Respawn wartet), 1 = fertig. */
    aided(bot, by, n) {
      const fallen = bot && this.ctx.medic.fallen.get(bot.id);
      if (!fallen || !(bot.dead > 0)) return;
      if (n !== 1) { bot.dead = Math.max(bot.dead, REVIVE.time + 0.6); return; }
      const { frags, smokes, player } = bot;
      bot.reset();
      Object.assign(bot, { hp: this.ctx.match.sim ? FPS.CONFIG.milsim.reviveHp : REVIVE.hp, frags, smokes });
      player.position.copy(fallen.at);
      player.velocity.set(0, 0, 0);
      player.knock.set(0, 0, 0);
      this.state(bot);
      this.tell(bot, { e: 'up', by });
    }

    /** Ein Bot kniet neben einem Gefallenen. */
    help(bot, dt) {
      const { goal } = bot;
      const { medic } = this.ctx;
      const { aid } = goal;
      if (aid.done || medic.fallen.get(aid.id) !== aid || aid.at.distanceTo(bot.player.position) > REVIVE.reach * 1.5) { bot.goal = null; return; }
      bot.input.keys.add('KeyC');
      const n = goal.time === undefined ? 0 : (goal.time += dt) >= REVIVE.time ? 1 : -1;
      if (n < 0) return;
      goal.time = goal.time || 0;
      const mate = this.byId(aid.id);
      if (mate) this.aided(mate, bot.id, n); else this.tell(bot, { e: 'aid', to: aid.id, n });
      if (n === 1) { aid.done = true; bot.goal = null; }
    }

    /** Treffer eines Bots auf einen Gegner. */
    strike(bot, foe, damage, head, k, cause, zone) {
      const { match } = this.ctx;
      if (match.mode === 'bomb') return;
      damage = match.party.damage(damage, cause, bot.id);
      if (damage <= 0 && !k) return;
      if (!foe.bot) this.tell(bot, { e: 'hit', to: foe.id, d: damage * (match.sim ? 1 : this.level.damage), w: cause, k, n: zone || (head ? 1 : undefined) });
      else {
        if (k) match.knock(k, foe.bot.player);
        this.hurt(foe.bot, bot.id, damage, cause, head, zone);
      }
    }

    leaveVehicle(bot) {
      this.drivers.leave(bot);
    }

    /** Explosion eines Bots (Rail-Cannon, Artillerie, Geschosse). cover: Wände schützen, direct: getroffenes Fahrzeug. */
    blast(bot, point, cfg, damage, cause, cover = false, direct = null) {
      const { match, vehicles } = this.ctx;
      vehicles.blast(point, cfg, damage, cause, bot.id, direct);
      for (const foe of this.enemies(bot)) {
        const center = foe.at.clone().setY(foe.at.y + 1);
        const distance = center.distanceTo(point);
        if (distance > cfg.radius || (cover && this.nav.blocked(point, center))) continue;
        const f = FPS.util.falloff(distance, cfg);
        const dir = center.sub(point).setY(0).normalize();
        this.strike(bot, foe, damage * f, false, match.soften([dir.x * cfg.launchSpeed * f, cfg.launchLift * f, dir.z * cfg.launchSpeed * f]), cause);
      }
    }

    // ---------- Schießen ----------
    /** Trifft der Strahl den Körper? Liefert { t, head } oder null. */
    bodyHit(origin, dir, foe) {
      const ray = this.ray.ray;
      ray.origin.copy(origin);
      ray.direction.copy(dir);
      const { x, y, z } = foe.at;
      const { size } = this.ctx.match.party;
      const top = y + foe.height * size;
      const point = new THREE.Vector3();
      const scale = (this.ctx.match.rules.includes('b') || this.ctx.match.party.id === 'heads' ? 2.2 : 1) * size;
      if (ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(x, top - 0.18 * size, z), 0.23 * scale), point)) return { t: point.distanceTo(origin), head: true };
      const body = new THREE.Box3(new THREE.Vector3(x - 0.36 * size, y, z - 0.36 * size), new THREE.Vector3(x + 0.36 * size, top - 0.36 * size, z + 0.36 * size));
      return ray.intersectBox(body, point) ? { t: point.distanceTo(origin), head: false } : null;
    }

    aimDir(bot, spread) {
      const { yaw, pitch } = bot.player;
      const y = yaw + rand(-spread, spread), p = pitch + rand(-spread, spread);
      return new THREE.Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
    }

    /** Handgranate auf das Ziel (oder dorthin, wo es verschwunden ist), wenn es in Wurfweite ist und kein Mitspieler daneben steht. */
    lobFrag(bot, foe, dt) {
      const { match } = this.ctx;
      if (!match.real || bot.frags <= 0 || foe.vehicle || (bot.nade -= dt) > 0) return;
      const eye = bot.eye;
      const dx = foe.at.x - eye.x, dz = foe.at.z - eye.z, d = Math.hypot(dx, dz);
      if (d < 9 || d > 23) return;
      bot.nade = 1;   // steht gerade jemand im Weg: gleich noch einmal prüfen
      const team = match.teamOf(bot.id);
      const near = (p) => Math.hypot(p.x - foe.at.x, p.z - foe.at.z) < 8;
      if (this.list.some((b) => b.dead <= 0 && match.teamOf(b.id) === team && near(b.player.position))) return;
      if (this.mateNear(bot, foe.at, 8)) return;
      bot.nade = rand(6, 14);
      bot.frags--;
      if (match.sim) this.ctx.squad.radio(bot, 'FRAG OUT');
      this.toss(bot, 'frag', foe.at);
    }

    /** Unterwegs zu einer Flagge unter Beschuss: Rauch vor den Schützen legen und darunter weiter vorrücken. */
    lobSmoke(bot, foe) {
      const { conquest, projectiles } = this.ctx;
      const flag = bot.goal && bot.goal.flag;
      const p = bot.player.position;
      if (!conquest.active || !flag || bot.smokes <= 0 || foe.vehicle || bot.seen < 0.5 || conquest.inside(flag, p)) return;
      const d = foe.at.distanceTo(p);
      if (d < 26 || projectiles.clouds.length + projectiles.list.filter((s) => s.kind === 'smoke').length > 3) return;   // höchstens 6 Wolken gleichzeitig: Platz für den Spieler lassen
      bot.smokes--;
      this.toss(bot, 'smoke', p.clone().lerp(foe.at, 15 / d));
    }

    /** Wurf, der ungefähr bei at landet. */
    toss(bot, kind, at) {
      const eye = bot.eye;
      const { speed, gravity } = FPS.CONFIG.projectiles[kind];
      const dx = at.x - eye.x, dz = at.z - eye.z;
      const up = FPS.lob(Math.hypot(dx, dz), at.y - eye.y, speed, gravity);
      const yaw = Math.atan2(-dx, -dz) + rand(-1, 1) * this.level.error * 2;
      this.ctx.projectiles.fire(kind, eye, new THREE.Vector3(-Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up)).multiplyScalar(speed), bot);
    }

    /** Modus REALISTIC: Kugeln fliegen lassen (ballistics.js). range = Entfernung, auf die er das Visier stellt. */
    volley(bot, gun, origin, skip, range) {
      const { ballistics, turrets } = this.ctx;
      const forward = this.aimDir(bot, 0);
      const right = new THREE.Vector3(Math.cos(bot.player.yaw), 0, -Math.sin(bot.player.yaw));
      const start = origin.clone().addScaledVector(forward, 0.8).addScaledVector(right, 0.12).setY(origin.y - 0.12 + forward.y * 0.8);
      if (gun.flame) { this.relayShot(bot, gun, start, forward); return this.ctx.fire.jet(start, forward, gun, bot); }
      for (let i = 0; i < (gun.pellets || 1); i++) ballistics.fire({ gun, origin, dir: this.aimDir(bot, gun.spread.ads), by: bot, start, skip, zero: range });
      ballistics.report(gun, start, forward, false);
      this.relayShot(bot, gun, start, forward);
      if (bot.turret) turrets.fired(bot.id);
      this.tactics.hear(bot.id, bot.player.position, gun.loud);
    }

    /** Schuss der Kriegssimulation für die Gäste: dieselbe Nachricht wie von einem Mitspieler (soldier.js). */
    relayShot(bot, gun, start, dir) {
      this.relay(bot, { e: 'shot', a: [...start.toArray(), ...start.clone().addScaledVector(dir, 100).toArray()].map(round), w: gun.id });
    }

    /** Ein Schuss (oder eine Schrotladung) in Blickrichtung. */
    shoot(bot, cfg, cause, origin = bot.eye, vehicle = null, range = 80) {
      const { world, match, projectiles, sound, camera, vehicles } = this.ctx;
      const forward = this.aimDir(bot, 0);
      if (cfg.projectile) {
        const flight = FPS.CONFIG.projectiles[cfg.projectile];
        projectiles.fire(cfg.projectile, origin.clone().addScaledVector(forward, 0.7), forward.clone().multiplyScalar(flight.speed), bot);
        sound.launch(origin.distanceTo(camera.position));
        return;
      }
      if (match.sim && FPS.gun(cause).velocity) return this.volley(bot, FPS.gun(cause), origin, bot.turret || vehicle, range);
      this.ray.set(origin, forward);
      const solids = bot.turret ? world.solids.filter((o) => o.userData.turret !== bot.turret) : vehicle ? world.solids.filter((o) => o.userData.vehicle !== vehicle) : world.solids;
      const wall = this.ray.intersectObjects(solids, false)[0];
      const reach = wall ? wall.distance : bot.turret && bot.turret.fixed ? 240 : 120;
      const foes = this.enemies(bot);
      const rays = cfg.pellets ? 8 : 1;
      const sums = new Map();
      let end = reach;
      for (let i = 0; i < rays; i++) {
        const dir = this.aimDir(bot, cfg.pellets ? cfg.spread.ads : (cfg.spread.ads ?? cfg.spread) * 1.5);
        let best = null;
        for (const foe of foes) {
          const hit = this.bodyHit(origin, dir, foe);
          if (hit && hit.t < reach && (!best || hit.t < best.t)) best = { ...hit, foe };
        }
        if (!best) continue;
        if (rays === 1) end = best.t;
        const fall = cfg.falloff ? clamp(1 - (best.t - cfg.falloff[0]) / (cfg.falloff[1] - cfg.falloff[0]), 0.1, 1) : 1;
        const sum = sums.get(best.foe) || { damage: 0, count: 0, head: false };
        sum.damage += cfg.damage * fall * (cfg.pellets ? cfg.pellets / rays : 1) * (best.head ? cfg.headMultiplier : 1);
        sum.count++;
        sum.head = sum.head || best.head;
        sums.set(best.foe, sum);
      }
      const right = new THREE.Vector3(Math.cos(bot.player.yaw), 0, -Math.sin(bot.player.yaw));
      const start = origin.clone().addScaledVector(forward, 0.8).addScaledVector(right, 0.16).setY(origin.y - 0.2 + forward.y * 0.8);
      const stop = origin.clone().addScaledVector(forward, end);
      this.tell(bot, { e: 'shot', a: [...start.toArray(), ...stop.toArray()].map(round), w: cause });
      if (cfg.explosion) return this.blast(bot, stop, cfg.explosion, 120, cause);
      const hull = !sums.size && wall && wall.object.userData.vehicle;
      if (hull) vehicles.hit(hull, cfg.damage * hull.cfg.bullet, bot.id, cause);
      for (const [foe, sum] of sums) {
        const share = sum.count / rays;
        const k = cfg.push && share > 0.2 ? match.soften([forward.x * cfg.push.speed * share, cfg.push.lift * share, forward.z * cfg.push.speed * share]) : undefined;
        this.strike(bot, foe, sum.damage, sum.head, k, cause);
      }
    }

    /** Auf das Ziel drehen und feuern, sobald es passt. */
    fight(bot, dt) {
      const foe = bot.target;
      const p = bot.player;
      const { level } = this;
      const turret = bot.turret;
      const cfg = turret ? turret.cfg : FPS.CONFIG.weapons[bot.weapon];
      const eye = bot.eye;
      bot.seen += dt;
      bot.errTime -= dt;
      if (bot.errTime <= 0) {
        bot.errTime = rand(0.25, 0.5);
        const size = level.error * (1 - 0.45 * clamp(bot.seen / 2.5, 0, 1)) * (1 + Math.min(1, p.speed / 12)) * (turret && turret.fixed ? 0.45 : 1);   // auf Lafette ruhiger
        bot.errX = (rand(-1, 1) + rand(-1, 1)) * size;
        bot.errY = (rand(-1, 1) + rand(-1, 1)) * size * 0.7;
      }
      // Zielpunkt: Brust; ist nur der Kopf zu sehen, eben der Kopf
      const chest = new THREE.Vector3(foe.at.x, foe.at.y + foe.height * 0.62, foe.at.z);
      const aim = bot.headOnly ? chest.setY(foe.at.y + foe.eye) : chest;
      const dx = aim.x - eye.x, dy = aim.y - eye.y, dz = aim.z - eye.z;
      const yaw = Math.atan2(-dx, -dz) + bot.errX;
      const flight = cfg.projectile && FPS.CONFIG.projectiles[cfg.projectile];
      const pitch = (flight ? FPS.lob(Math.hypot(dx, dz), dy - (foe.vehicle ? 0 : 0.6), flight.speed, flight.gravity) : Math.atan2(dy, Math.hypot(dx, dz))) + bot.errY;
      const off = this.turn(bot, yaw, pitch, dt, level.turn);

      if (turret) {
        bot.burst -= dt;
        if (bot.burst < -0.7) bot.burst = rand(0.6, 1.5);
        if (bot.burst > 0 && bot.seen > level.react && off < 0.06 && bot.cooldown <= 0) {
          bot.cooldown = cfg.fireInterval;
          this.shoot(bot, cfg, cfg.id, eye, null, Math.hypot(dx, dz));
        }
        return;
      }
      this.lobFrag(bot, foe, dt);
      this.lobSmoke(bot, foe);
      if (bot.reload > 0 || this.ctx.match.mode === 'bomb') return;
      if (bot.ammo <= 0) { bot.reload = cfg.reloadTime; return; }
      const distance = Math.hypot(dx, dz);
      if (cfg.falloff && distance > cfg.falloff[1] * 0.8) return;
      bot.burst -= dt;
      if (cfg.auto && bot.burst < -rand(0.15, 0.5)) bot.burst = distance > 40 ? 0.25 : rand(0.4, 1);
      const steady = level.react + (bot.weapon === 'sniper' ? 0.55 : 0);
      if (bot.seen < steady || off > 0.07 || bot.cooldown > 0 || (cfg.auto && bot.burst <= 0)) return;
      bot.ammo--;
      bot.cooldown = cfg.fireInterval * (cfg.auto ? 1.15 : bot.weapon === 'deagle' ? rand(1.4, 2.6) : rand(1.05, 1.4));
      this.shoot(bot, cfg, bot.weapon);
      p.pitch += (cfg.recoil.pitch || 0) * rand(0.2, 0.5);
    }

    /** Dreht den Bot höchstens rate rad/s weit, liefert den Restwinkel. */
    turn(bot, yaw, pitch, dt, rate) {
      const p = bot.player;
      const dy = wrap(yaw - p.yaw), dp = pitch - p.pitch;
      const ease = 1 - Math.exp(-rate * 1.6 * dt);
      p.yaw += clamp(dy * ease, -rate * dt, rate * dt);
      p.pitch = clamp(p.pitch + clamp(dp * ease, -rate * dt, rate * dt), -1.4, 1.4);
      return Math.max(Math.abs(wrap(yaw - p.yaw)), Math.abs(pitch - p.pitch));
    }

    // ---------- Ziele und Wege ----------
    /** CONQUEST: Flagge, um die sich dieser Bot kümmern soll. Nahe und nicht (sicher) eigene zuerst. */
    objective(bot, vehicle = false) {
      const { match, conquest } = this.ctx;
      if (!conquest.active) return null;
      const team = match.teamOf(bot.id);
      const p = bot.player.position;
      let best = null, least = Infinity;
      for (const f of conquest.open) {
        const safe = f.owner === team && Math.abs(f.value) === 1 && !f.count[1 - team];
        const helpers = this.list.filter((b) => b !== bot && match.teamOf(b.id) === team && b.flag === f.name).length;
        const cost = Math.hypot(f.x - p.x, f.z - p.z) * (vehicle ? 0.5 : 1) + (safe ? 170 : 0) + helpers * 45 + rand(0, 60);
        if (cost < least) { least = cost; best = f; }
      }
      bot.flag = best && best.name;
      return best;
    }

    /** Wohin als Nächstes? Setzt bot.goal = { at: Knoten, … }. */
    choose(bot) {
      const { match, turrets, artillery, world, player, net } = this.ctx;
      const { nav } = this;
      const p = bot.player.position;
      const node = (v) => nav.near(v.x, v.y, v.z);
      const foes = this.enemies(bot);
      const nearest = foes.sort((a, b) => a.at.distanceTo(p) - b.at.distanceTo(p))[0];
      if (match.mode === 'bomb') {
        const { bomb } = match;
        if (bomb && bomb.to === bot.id && nearest) return { at: node(nearest.at), hurry: 0.6 };
        return { at: nav.random() };
      }
      if (match.party.infected(bot.id)) return nearest ? { at: node(nearest.at), hurry: 0.8 } : { at: nav.random() };
      const aid = match.real && this.ctx.medic.near(bot.id, p, REVIVE.help, true);
      if (aid) {   // ein Helfer pro Gefallenem
        aid.helper = bot.id;
        return { at: node(aid.at), aid };
      }
      if (bot.hp < 55 && !match.sim) {   // verletzt: nächstes Medipack
        const packs = match.packs.filter((k) => !k.power && k.mesh.visible).map((k) => k.mesh.position).sort((a, b) => a.distanceTo(p) - b.distanceTo(p));
        if (packs[0] && packs[0].distanceTo(p) < 60) return { at: node(packs[0]) };
      }
      if (match.mode === 'koth') {
        const z = match.zone.position, r = match.zone.scale.x * 0.6;
        return { at: nav.near(z.x + rand(-r, r), z.y, z.z + rand(-r, r)), wait: rand(2, 6) };
      }
      const siege = match.teams && !match.holds && p.y < 5 && artillery.guns.find((g) => g.kind === 'siege' && g.cooldown <= 0 && g !== artillery.active);
      if (siege && Math.hypot(p.x - siege.at[0], p.z - siege.at[2]) < 70 && Math.random() < 0.4 && !this.list.some((b) => b !== bot && b.goal && b.goal.gun === siege)) {
        return { at: nav.near(siege.seat.x, siege.seat.y, siege.seat.z), gun: siege, wait: 10, shells: 1 };
      }
      const { hot: big } = FPS.MAPS[world.mapId];   // Riesenmap: feste Waffen sind hier das Wichtigste
      if (big && match.teams && !match.holds && Math.random() < 0.2) {
        const gun = this.emplacement(bot);
        if (gun) return gun;
      }
      if (this.ctx.conquest.active) {
        const ride = this.drivers.nav && this.drivers.ride(bot);
        if (ride && Math.random() < 0.8) {
          const spot = this.ctx.vehicles.exitSpot(ride, { fits: () => true, position: new THREE.Vector3() });
          return { at: nav.near(spot.x, spot.y, spot.z), ride };
        }
        const f = this.objective(bot);
        if (f) {
          const a = rand(0, Math.PI * 2), r = f.r * Math.sqrt(Math.random()) * 0.85;
          const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
          return { at: nav.near(x, this.ground(x, z, f.y + 2), z), flag: f, face: rand(-3, 3), wait: rand(5, 12) };
        }
      }
      const raid = match.mountain.dumps.goal(bot);
      if (raid) return raid;
      const toy = match.toys.goal(bot);
      if (toy) return toy;
      const { hot } = match;
      if (hot && Math.random() < 0.6) {   // Riesenmap: dorthin, wo gerade gekämpft wird
        const s = pick(world.posts.filter((q) => Math.hypot(q[0] - hot.x, q[1] - hot.z) + Math.abs(q[2] - hot.y) * 2 < 42));
        return { at: nav.near(s[0], s[2], s[1]), face: rand(-3, 3), wait: rand(4, 9) };
      }
      if (world.posts.length) {   // Karte mit Stellungen: halten, vorrücken, MG oder Geschütz besetzen
        const team = match.teams ? match.teamOf(bot.id) : Math.floor(rand(0, 2));
        const south = team === 0 ? 1 : -1;
        const dice = Math.random();
        const taken = (kind, thing) => this.list.some((b) => b !== bot && b.goal && b.goal[kind] === thing);
        if (dice < 0.2) {
          const gun = this.emplacement(bot, south);
          if (gun) return gun;
        }
        if (dice < 0.3 && match.teams) {
          const free = artillery.guns.filter((g) => g.at[2] * south > 0 && g.ammo > 0 && g !== artillery.active && !taken('gun', g));
          const gun = free.length && pick(free);
          if (gun) return { at: nav.near(gun.seat.x, gun.seat.y, gun.seat.z), gun, wait: 24, shells: 3 };
        }
        if (dice < 0.8) {
          const front = world.posts.filter((s) => (dice < 0.62 ? s[4] === team && Math.abs(s[1]) < (FPS.MAPS[world.mapId].front || 40) : s[4] === 2 || s[4] !== team));
          let near = front.filter((s) => Math.abs(s[0] - p.x) < 55);
          if (!front.length) {   // Karte ohne Seiten (IRON VALLEY): Stellungen auf halbem Weg zum nächsten Gegner
            const mid = nearest ? nearest.at.clone().lerp(p, 0.4) : new THREE.Vector3();
            const far = (s) => Math.hypot(s[0] - mid.x, s[1] - mid.z);
            near = [...world.posts].sort((a, b) => far(a) - far(b)).slice(0, 10);
          }
          const s = pick(near.length ? near : front);
          return { at: nav.near(s[0], s[2], s[1]), face: s[4] === 2 ? (south > 0 ? 0 : Math.PI) : s[4] === team ? s[3] : s[3] + Math.PI, wait: rand(6, 14) };
        }
      }
      if (nearest && Math.random() < 0.7) return { at: node(nearest.at.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)))), hurry: 3 };
      return { at: nav.random(), wait: rand(0, 1.5) };
    }

    leaveTurret(bot) {
      if (!bot.turret) return;
      this.tell(bot, { e: 'mgu', to: bot.turret.owner, n: 0 });
      bot.turret = null;
      bot.player.seatEye = null;
    }

    /** Am Ziel angekommen: MG besetzen, schießen lassen oder Ausschau halten. */
    arrive(bot, dt) {
      const { goal } = bot;
      const { artillery } = this.ctx;
      bot.wait -= dt;
      if (goal.aid) return this.help(bot, dt);
      if (goal.ride) {
        const v = goal.ride;
        if (v.dead <= 0 && v.seats[0] === null && this.ctx.vehicles.gapTo(v, bot.player.position) < 5) return this.drivers.board(bot, v, 0);
        bot.goal = null;
        return;
      }
      if (goal.turret && !bot.turret && !goal.turret.user) {
        bot.turret = goal.turret;
        bot.player.halt();
        this.tell(bot, { e: 'mgu', to: goal.turret.owner, n: 1 });
      }
      if (goal.gun && goal.shells > 0 && bot.wait < goal.wait - 2) {
        const foes = this.enemies(bot).filter((e) => artillery.reaches(goal.gun, e.at));
        goal.wait = bot.wait;
        if (bot.wait > 0 && foes.length && goal.gun.cooldown <= 0 && goal.gun.ammo > 0) {
          const foe = pick(foes);
          artillery.fire(goal.gun, new THREE.Vector3(foe.at.x + rand(-9, 9), 0, foe.at.z + rand(-9, 9)), bot);
          goal.shells--;
        }
      }
      const base = goal.turret ? goal.turret.at[3] : goal.gun ? goal.gun.at[3] : goal.face;
      if (!bot.target && base !== undefined) this.turn(bot, base + Math.sin(bot.wait * 0.7) * 0.6, 0, dt, 1.6);
      if (bot.wait <= 0) {
        this.leaveTurret(bot);
        bot.goal = null;
      }
    }

    /** Ein Frame Leben: sehen, entscheiden, laufen, schießen. */
    live(bot, dt) {
      const { match } = this.ctx;
      const { input } = bot;
      const p = bot.player;
      const real = match.real;
      input.keys.clear();
      input.pressed.clear();
      input.walk.forward = input.walk.strafe = 0;
      bot.safe -= dt;
      bot.cooldown -= dt;
      bot.strafe -= dt;
      if (bot.alert && (bot.alert.time -= dt) <= 0) bot.alert = null;
      if (bot.reload > 0 && (bot.reload -= dt) <= 0) bot.ammo = FPS.gun(bot.weapon).magSize;
      if ((bot.look -= dt) <= 0) { bot.look = rand(0.15, 0.25); if (match.undead.is(bot.id)) match.undead.look(bot); else if (match.sim && !bot.ride) this.tactics.look(bot, 0.2); else this.observe(bot); }
      if (bot.target && this.fallen(bot.target)) { if (!bot.target.vehicle) bot.lost = null; bot.target = null; }
      if (bot.target && !bot.target.vehicle) {   // Körperhaltung des Ziels kann sich seit dem letzten Blick geändert haben
        const { body } = bot.target;
        bot.target.height = body.height;
        bot.target.eye = body.eye;
      }

      if (bot.ride) {
        bot.target = null;
        this.drivers.pilot(bot, dt);
        return;
      }
      if (bot.rope) {   // hängt am Seil (mountain.js)
        const { a, b } = bot.rope.line;
        this.turn(bot, Math.atan2(a.x - b.x, a.z - b.z), 0, dt, 5);
        if (match.mountain.glide(bot.rope, p, dt)) bot.rope = null;
        return;
      }
      if (this.drivers.nav && match.teams && (bot.hitch = (bot.hitch || 0) - dt) <= 0) {
        bot.hitch = 1.5;
        const v = this.drivers.hitch(bot);
        if (v) return this.drivers.board(bot, v, 1);
      }

      // Vom MG gerissen, MG weg oder neuer Befehl (Squad, Sabotage, Funkspruch löschen den Auftrag)
      if (bot.turret && (!bot.goal || bot.turret.user !== bot.id || Math.hypot(p.knock.x, p.knock.z) > FPS.CONFIG.turret.throwOff)) { this.leaveTurret(bot); bot.goal = null; }
      if (bot.turret) {
        const [x, y, z] = bot.turret.at;
        if ((bot.claim = (bot.claim || 0) - dt) <= 0) { bot.claim = 2; this.relay(bot, { e: 'mgu', to: bot.turret.owner, n: 1 }); }   // für Nachzügler und verlorene Pakete
        p.position.set(x + Math.sin(p.yaw) * 0.95, y, z + Math.cos(p.yaw) * 0.95);
        p.seatEye = 1.58;
        p.velocity.set(0, 0, 0);
        if (bot.target) { this.fight(bot, dt); if (bot.turret.fixed && !bot.goal.stay) { bot.goal.stay = true; bot.wait += 15; } }   // lohnt sich: länger bleiben
        this.arrive(bot, dt);
        return;
      }

      if (match.undead.is(bot.id)) return match.undead.live(bot, dt);
      if (match.sim) return this.tactics.live(bot, dt);

      if (real && !bot.target && bot.goal && !bot.goal.aid && !bot.climbing && this.ctx.medic.near(bot.id, p.position, REVIVE.help, true)) bot.goal = null;   // Kamerad gefallen: hin da
      // Neues Ziel suchen. Pro Frame rechnet höchstens ein Bot einen Weg aus.
      if (bot.goal && bot.goal.hurry !== undefined && (bot.goal.hurry -= dt) <= 0 && !bot.climbing) bot.goal = null;
      if (bot.lost && (bot.lost.time -= dt) <= 0) bot.lost = null;
      if (!bot.goal && !this.busy && p.onGround) {
        this.busy = true;
        const lost = !bot.target && bot.lost && !real;
        bot.goal = lost ? { at: this.nav.near(bot.lost.at.x, bot.lost.at.y, bot.lost.at.z) } : this.choose(bot);
        if (lost) bot.lost = null;
        bot.path = this.nav.path(this.nav.near(p.position.x, p.position.y, p.position.z), bot.goal.at);
        bot.step = 1;
        bot.wait = bot.goal.wait || 0;
        if (!bot.path) {
          bot.goal = null;
          if (++bot.stuck > 5) return this.spawn(bot);   // sitzt irgendwo fest
        }
      }

      const target = bot.target;
      if (!target && bot.lost) this.lobFrag(bot, bot.lost, dt);
      const arrived = bot.goal && bot.path && bot.step >= bot.path.length;
      let dir = null;
      let sprint = !target;
      bot.climbing = false;
      if (arrived) this.arrive(bot, dt);
      else if (bot.path && bot.goal) dir = this.follow(bot, input);
      if (bot.ride) return;   // eben eingestiegen: ab hier lenkt bot-drivers.js

      const hunter = match.party.infected(bot.id);
      bot.claw = (bot.claw || 0) - dt;
      if (hunter && target && !bot.climbing) {   // Infizierte rennen hin und schlagen zu
        const to = target.at.clone().sub(p.position);
        const d = to.length();
        to.setY(0).normalize();
        if (d < 9 && Math.abs(target.at.y - p.position.y) < 1.2 && this.safeStep(p.position, to)) dir = to;
        sprint = true;
        if (d < 2.2 && bot.claw <= 0 && bot.seen > 0.35) {
          bot.claw = 0.9;
          this.tell(bot, { e: 'kick' });
          this.strike(bot, target, 200, false, [to.x * 16, 6, to.z * 16].map(round), 'infect');
        }
      } else if (target && !bot.climbing && match.mode !== 'bomb') {
        const d = target.at.distanceTo(p.position);
        const close = bot.weapon === 'shotgun';
        if (real) {
          // Realistic: stehen bleiben und schießen, zum Nachladen ducken; nur die Shotgun muss ran
          // Unterwegs zu einer Flagge: im Wechsel feuern und weiter vorrücken, sonst kommt nie jemand übers Feld
          const rush = bot.goal && (bot.goal.flag || bot.goal.aid) && d > 12 && (match.since + this.list.indexOf(bot) * 1.7) % 4.5 > 1.8 && !(bot.reload > 0);   // Takt nach der Uhr: bot.seen springt bei jedem Zielwechsel auf 0
          if (!rush && (!close || d < 14)) dir = null;
          if (bot.reload > 0 || (bot.hp < 50 && bot.cooldown > 0.3)) input.keys.add('KeyC');
        } else if (d < 45 && match.mode !== 'koth') {
          if (bot.strafe <= 0) { bot.strafe = rand(0.4, 1.3); bot.side = Math.random() < 0.5 ? -1 : 1; }
          const to = target.at.clone().sub(p.position).setY(0).normalize();
          const want = match.party.active ? 22 : close ? 5 : bot.weapon === 'sniper' ? 32 : 14;
          const push = d > want * 1.4 ? 0.9 : d < want * 0.6 ? -0.7 : 0;
          const move = new THREE.Vector3(to.x * push - to.z * bot.side, 0, to.z * push + to.x * bot.side).normalize();
          if (this.safeStep(p.position, move)) {
            dir = move;
            if (p.onGround && Math.random() < dt * 0.7) input.pressed.add('Space');
            if (Math.random() < dt * 0.35) input.pressed.add('KeyQ');
          } else bot.side *= -1;
        }
      }

      if (target && hunter) { bot.seen += dt; this.turn(bot, Math.atan2(p.position.x - target.at.x, p.position.z - target.at.z), 0, dt, 9); }
      else if (target) this.fight(bot, dt);
      else if (dir) this.turn(bot, Math.atan2(-dir.x, -dir.z), 0, dt, bot.climbing ? 14 : 7);
      else if (bot.alert && !arrived) {   // getroffen, aber niemand zu sehen: umdrehen
        const from = this.whereIs(bot.alert.id);
        if (from) this.turn(bot, Math.atan2(p.position.x - from.x, p.position.z - from.z), 0, dt, 6);
      }

      if (dir) {
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        input.walk.forward = -(sin * dir.x + cos * dir.z);
        input.walk.strafe = cos * dir.x - sin * dir.z;
        if (sprint) input.keys.add('ShiftLeft');
      }
      this.unstick(bot, dt, !!dir, input);
      const cfg = FPS.CONFIG.weapons[bot.weapon];
      if (this.ctx.vehicles.list.length) this.ctx.vehicles.pushOut(p);
      p.update(dt, input, !!target && real, (cfg.moveSpeedFactor || 1) * (match.bomb && match.bomb.to === bot.id ? 1.2 : 1) * (hunter ? 0.98 : 1) * (match.fun ? match.mayhem.pace(p) : 1) * match.party.speed * 0.92);
      if (p.usePads() && bot.path) {   // Weg führt übers Pad nach oben: ab jetzt auf den Landepunkt zuhalten
        const up = bot.path.findIndex((q, k) => k >= bot.step && k < bot.step + 5 && q.y - p.position.y > 2);
        if (up >= 0) bot.step = up;
      }
    }

    /** Ist ein Schritt in diese Richtung sicher (Boden auf ähnlicher Höhe)? */
    safeStep(at, dir) {
      const { nav } = this;
      const i = Math.floor(at.x + dir.x * 1.6 + nav.half), j = Math.floor(at.z + dir.z * 1.6 + nav.half);
      return i >= 0 && j >= 0 && i < nav.size && j < nav.size && nav.level(j * nav.size + i, at.y, 1.2) >= 0;
    }

    /** Freies festes MG oder Geschütz in der Nähe: auf der eigenen Seite (south: 1 = Rot, -1 = Blau), ohne south eines, von dem aus gerade ein Gegner zu sehen ist. */
    emplacement(bot, south) {
      const p = bot.player.position, far = (t) => Math.hypot(t.at[0] - p.x, t.at[2] - p.z);
      const foes = south ? [] : this.enemies(bot);
      const busy = ([x, y, z, yaw]) => foes.some(({ at }) => {
        const d = Math.hypot(at.x - x, at.z - z);
        return d > 25 && d < 190 && Math.abs(wrap(Math.atan2(x - at.x, z - at.z) - yaw)) < 0.8
          && !this.blocked({ x: x + Math.sin(yaw) * 0.95, y: y + 1.58, z: z + Math.cos(yaw) * 0.95 }, { x: at.x, y: at.y + 1.4, z: at.z });
      });
      const free = [...this.ctx.turrets.map.values()].filter((t) => t.fixed && !t.user && (south ? t.at[2] * south > 0 : busy(t.at)) && !this.list.some((b) => b !== bot && b.goal && b.goal.turret === t));
      if (!free.length) return null;
      const t = pick(free.sort((a, b) => far(a) - far(b)).slice(0, south ? 6 : 4));
      return { at: this.nav.near(t.at[0] + Math.sin(t.at[3]), t.at[1], t.at[2] + Math.cos(t.at[3])), turret: t, wait: south ? rand(12, 25) : rand(9, 14) };
    }

    /** Richtung zum nächsten Wegpunkt; springt und klettert, wo es hoch geht. */
    follow(bot, input) {
      const p = bot.player;
      let point = bot.path[bot.step];
      let dx = point.x - p.position.x, dz = point.z - p.position.z;
      while (Math.hypot(dx, dz) < 0.5 && point.y - p.position.y < 0.5) {
        if (++bot.step >= bot.path.length) return null;
        point = bot.path[bot.step];
        dx = point.x - p.position.x;
        dz = point.z - p.position.z;
      }
      const d = Math.hypot(dx, dz) || 1;
      const line = d > 12 && this.ctx.world.ropes.find(({ a }) => Math.hypot(p.position.x - a.x, p.position.z - a.z) < 2.4 && Math.abs(p.position.y + 2.9 - a.y) < 1.5);
      if (line) { bot.rope = { line, d: 0, v: 3 }; return null; }   // der Weg führt über ein Seil
      if (point.y - p.position.y > 0.5) {
        bot.climbing = true;
        // erst zur Kante schauen, dann springen; hochziehen passiert mit W von selbst
        const facing = Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw));
        this.turn(bot, Math.atan2(-dx, -dz), 0, 1 / 60, 14);
        if (facing < 0.5 && p.onGround && d < 1.4) input.pressed.add('Space');
      }
      return new THREE.Vector3(dx / d, 0, dz / d);
    }

    /** Kommt der Bot nicht voran: springen, neuer Weg, zuletzt neu aufstellen. */
    unstick(bot, dt, moving, input) {
      bot.stuckTime += dt;
      if (bot.stuckTime < 1.2) return;
      const p = bot.player.position;
      const still = moving && bot.stuckAt && bot.stuckAt.distanceTo(p) < 0.5;
      bot.stuckTime = 0;
      bot.stuckAt = p.clone();
      bot.stuck = still ? bot.stuck + 1 : 0;
      if (!still) return;
      input.pressed.add('Space');
      bot.goal = null;
      if (bot.stuck > 5) this.spawn(bot);
    }

    /** Medipacks, Zone und Bombe: alles, wofür man nur irgendwo stehen muss. */
    touch(bot, dt) {
      const { match, net, player } = this.ctx;
      const p = bot.player.position;
      if (bot.hp < 100 && !match.sim) {
        for (const pack of match.packs) {
          const m = pack.mesh.position;
          if (pack.power || pack.timer > 0 || Math.hypot(p.x - m.x, p.z - m.z) > 1.3 || Math.abs(p.y + 0.8 - m.y) > 1.5) continue;
          match.usePack(pack);
          bot.hp = Math.min(100, bot.hp + 50);
        }
      }
      if (match.mode === 'koth') {
        const z = match.zone.position;
        if (Math.hypot(p.x - z.x, p.z - z.z) < match.zone.scale.x && p.y > z.y - 0.6) bot.zoneTime += dt;
        bot.score = Math.floor(bot.zoneTime);
      }
      const { bomb } = match;
      if (match.mode === 'bomb' && bomb && bomb.to === bot.id && bomb.held > 0.7) {
        const foe = this.enemies(bot).find((e) => e.at.distanceTo(p) < 1.7);
        if (foe) match.passBomb(bot.id, foe.id);
      }
    }

    update(dt) {
      if (!this.host) {
        if (this.list.length) this.clear();
        return;
      }
      if (!this.list.length) return;
      const { match, net } = this.ctx;
      this.beaten = performance.now();
      for (const [id, ghost] of this.ghosts) if (net.remotes.get(id) === ghost.remote) ghost.update(dt); else this.ghosts.delete(id);
      this.busy = false;
      const running = !(match.cheats && match.cheats.has('freeze')) && match.mode && !(match.ending > 0) && this.nav;
      // reihum anfangen, damit nicht immer derselbe Bot zuerst einen Weg bekommt
      this.turnOf = ((this.turnOf || 0) + 1) % Math.max(1, this.list.length);
      this.list.forEach((_, i) => {
        const bot = this.list[(i + this.turnOf) % this.list.length];
        if (running && match.range.active) match.range.stand(bot, this.list.indexOf(bot), dt);
        else if (running) {
          if (bot.dead > 0) {
            if ((bot.dead -= dt) <= 0) this.spawn(bot);
          } else {
            this.live(bot, dt);
            this.touch(bot, dt);
          }
        }
        if ((bot.send -= dt) <= 0) {
          bot.send = net.links.size ? SEND_ONLINE : SEND;
          this.state(bot);
        }
      });
    }
  }

  FPS.BOT_LEVELS = LEVELS;
  FPS.MAX_BOTS = NAMES.length;
  FPS.Bots = Bots;
})();
