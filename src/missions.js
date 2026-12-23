// Aufträge der Kriegssimulation (REALISTIC und MAYHEM): Nachschub aus der Luft und der Geheimkoffer.
// Zeiten und Orte ergeben sich aus der Matchzeit, deshalb sehen alle dasselbe; übers Netz gehen nur „geholt“ und „fallen gelassen“.
(() => {
  const { flat, clamp } = FPS.util;
  const CFG = FPS.CONFIG.milsim.missions;
  const WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  /** Fester Pseudozufall 0–1 aus der Nummer. */
  const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const wind = (dx, dz) => WINDS[Math.round((Math.atan2(dx, -dz) / (Math.PI * 2) + 1) * 8) % 8];
  console.assert(wind(0, -5) === 'N' && wind(5, 0) === 'E' && wind(-5, 5) === 'SW' && hash(3) >= 0 && hash(3) < 1, 'missions: wind');

  class Missions {
    /** ctx: { scene, world, net, match, player, bots(), sound } */
    constructor(ctx) {
      this.ctx = ctx;
      this.crates = new Map();   // Nummer → { mesh, chute, at, time }
      this.taken = new Set();
      this.case = this.briefcase();
      this.clear();
    }

    briefcase() {
      const g = new THREE.Group();
      const add = (geometry, color, x, y, z) => { const m = new THREE.Mesh(geometry, typeof color === 'number' ? flat(color) : color); m.position.set(x, y, z); g.add(m); };
      add(new THREE.BoxGeometry(0.62, 0.42, 0.18), 0x3b2a1c, 0, 0.21, 0);
      add(new THREE.BoxGeometry(0.64, 0.06, 0.2), 0xc9a13b, 0, 0.3, 0);
      add(new THREE.TorusGeometry(0.09, 0.02, 4, 8, Math.PI), 0x1b1c1f, 0, 0.42, 0);
      g.visible = false;
      this.ctx.scene.add(g);
      return g;
    }

    clear() {
      for (const c of this.crates.values()) c.mesh.removeFromParent();
      this.crates.clear();
      this.taken.clear();
      this.holder = null;          // ID des Trägers
      this.lies = null;            // Koffer liegt hier
      this.back = CFG.intel.first; // Matchzeit, zu der er (wieder) auftaucht
      this.case.visible = false;
      this.text = '';
    }

    name(id) { return id === this.ctx.net.peer.id ? 'YOU' : this.ctx.match.nameOf(id).toUpperCase(); }
    get active() { const { match } = this.ctx; return !!match.sim && !!match.mode && match.mode !== 'drill' && !(match.ending > 0); }

    surface(x, z) { return new THREE.Vector3(x, this.ctx.world.space.ground(x, FPS.MAPS[this.ctx.world.mapId].roof ?? 30, z), z); }

    /** Hauptquartier eines Teams: dort wird der Koffer abgegeben. */
    base(team) {
      const map = FPS.MAPS[this.ctx.net.map];
      const [x, z, , y = 0] = map.spawns[map.sides ? team : 0];
      return new THREE.Vector3(x, y, z);
    }

    home() { const [x, z, y] = FPS.MAPS[this.ctx.net.map].zone; return new THREE.Vector3(x, y, z); }

    // ---------- Netz ----------
    receive(id, msg) {
      const { match } = this.ctx;
      if (!match.sim || !Number.isInteger(msg.n)) return;
      if (msg.e === 'crate') { if (msg.n >= 0 && msg.n < 1e4) this.open(msg.n, id); return; }
      if (msg.n === 1) {
        if (this.holder === this.ctx.net.peer.id && this.holder < id) return;   // gleichzeitig gegriffen: die kleinere ID behält ihn
        this.grab(id);
      } else if (this.holder !== null && this.holder !== id) return;
      else if (msg.n === 2) this.deliver(id);
      else if (Array.isArray(msg.a) && msg.a.length === 3 && msg.a.every(Number.isFinite)) this.fall(new THREE.Vector3(...msg.a));
    }

    grab(id) {
      const { match, sound } = this.ctx;
      this.holder = id;
      this.lies = null;
      match.log(`${this.name(id)} ${id === this.ctx.net.peer.id ? 'HAVE' : 'HAS'} THE INTEL`, true);
      sound.selector();
    }
    fall(at) { this.holder = null; this.lies = at; this.back = Infinity; this.idle = this.ctx.match.since; }
    deliver(id) {
      const { match, sound } = this.ctx;
      this.holder = this.lies = null;
      this.back = match.since + CFG.intel.pause;
      match.log(`${this.name(id)} DELIVERED THE INTEL · +${CFG.intel.points}`, true);
      sound.streakReady();
    }

    /** Jemand (id) hat eine Kiste geöffnet. */
    open(n, id) {
      const crate = this.crates.get(n);
      this.taken.add(n);
      if (crate) { crate.mesh.removeFromParent(); this.crates.delete(n); }
      this.ctx.match.log(`${this.name(id)} OPENED THE SUPPLY DROP`);
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      const { match } = this.ctx;
      if (!this.active) { if (this.crates.size || this.case.visible) this.clear(); return; }
      this.drops(dt);
      if (!match.holds && match.mode !== 'sab' && match.teams) this.intel(dt);
    }

    spot(n) {
      if (this.ctx.match.holds) {   // LAST STAND: vor die Stellung, holen kostet Mut
        const a = hash(n) * Math.PI * 2, { home } = this.ctx.match.stand;
        return this.surface(home.x + Math.cos(a) * 17, home.z + Math.sin(a) * 17);
      }
      const half = FPS.CONFIG.arena.half, wide = FPS.MAPS[this.ctx.world.mapId].lane ?? half * 1.3;
      for (let f = 1; f > 0; f -= 0.15) {   // nicht ins Meer: zur Mitte rücken, bis Boden darunter ist
        const at = this.surface((hash(n * 3 + 1) - 0.5) * wide * f, (hash(n * 7 + 2) - 0.5) * half * 0.7 * f);
        if (at.y > -5) return at;
      }
      return this.home();
    }

    drops(dt) {
      const { match, scene, player, sound, net } = this.ctx;
      const { first, every, fall, height, stay } = CFG.drop;
      const n = Math.floor((match.since - first) / every);
      if (n >= 0 && !this.taken.has(n) && !this.crates.has(n) && match.since - first - n * every < stay) {
        const at = this.spot(n);
        const mesh = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.9), flat(0x4d5a3c));
        box.position.y = 0.45;
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.94), flat(0xd9d2c0));
        band.position.y = 0.55;
        const chute = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.5, 9, 1, true), flat(0xd9d2c0));
        chute.position.y = 4.4;
        mesh.add(box, band, chute);
        mesh.traverse((o) => { o.castShadow = true; });
        scene.add(mesh);
        this.crates.set(n, { mesh, chute, at, since: first + n * every });
        match.log(`SUPPLY DROP INCOMING · ${this.where(at)}`, true);
        sound.flyby(at.distanceTo(player.position) * 0.4);
      }
      for (const [k, c] of this.crates) {
        const age = match.since - c.since;
        if (age > stay) { c.mesh.removeFromParent(); this.crates.delete(k); this.taken.add(k); continue; }
        const p = clamp(age / fall, 0, 1);
        c.mesh.position.set(c.at.x + (1 - p) * 9, c.at.y + (1 - p) * height, c.at.z);
        c.mesh.rotation.z = Math.sin(age * 1.6) * 0.12 * (1 - p);
        c.chute.visible = p < 1;
        if (p < 1) continue;
        if (!(match.dead > 0) && player.position.distanceTo(c.at) < CFG.reach) {
          net.event({ e: 'crate', n: k });
          this.open(k, net.peer.id);
          this.ctx.match.soldier.airdrop(CFG.drop.points);
          continue;
        }
        const bot = this.local && this.ctx.bots().list.find((b) => !(b.dead > 0) && b.player.position.distanceTo(c.at) < CFG.reach);
        if (bot) { bot.body.reset(100); bot.hp = 100; bot.frags = 2; bot.goal = null; this.ctx.bots().relay(bot, { e: 'crate', n: k }); this.open(k, bot.id); }
      }
    }

    /** Rechnet dieser Rechner die Bots? */
    get local() { return this.ctx.net.hosting; }

    /** Position eines Trägers (ich, Bot oder Mitspieler) oder null, wenn er tot oder weg ist. */
    carrier() {
      const { net, player, match } = this.ctx;
      if (this.holder === net.peer.id) return match.dead > 0 ? null : player.position;
      const bot = this.local && this.ctx.bots().byId(this.holder);
      if (bot) return bot.dead > 0 ? null : bot.player.position;
      const remote = net.remotes.get(this.holder);
      return remote ? remote.group.position : null;
    }

    intel() {
      const { net, player, match } = this.ctx;
      const me = net.peer.id;
      if (this.holder === null && !this.lies && match.since >= this.back) {
        this.lies = this.home();
        this.lies.y = this.ctx.world.space.ground(this.lies.x, this.lies.y + 1.9, this.lies.z);
        this.back = Infinity;
        this.idle = match.since;
        match.log(`ENEMY INTEL SPOTTED · ${this.where(this.lies)} · BRING IT TO YOUR HQ`, true);
      }
      if (this.lies) {
        if (this.lies.distanceTo(this.home()) > 6 && match.since - this.idle > CFG.intel.idle) { this.lies = null; this.back = match.since; }   // niemand holt ihn: zurück zur Mitte
        else if (!(match.dead > 0) && player.position.distanceTo(this.lies) < CFG.reach) { net.event({ e: 'intel', n: 1 }); this.grab(me); }
        else if (this.local) {
          const bot = this.ctx.bots().list.find((b) => !(b.dead > 0) && b.player.position.distanceTo(this.lies) < CFG.reach);
          if (bot) { this.ctx.bots().relay(bot, { e: 'intel', n: 1 }); this.grab(bot.id); bot.goal = bot.cover = null; }
        }
      }
      if (this.holder !== null) {
        const mine = this.holder === me;
        const bot = this.local && !mine && this.ctx.bots().byId(this.holder);
        const at = this.carrier();
        if (at) {
          this.last = at.clone();
          if ((mine || bot) && at.distanceTo(this.base(match.teamOf(this.holder))) < CFG.intel.radius) {
            if (mine) { net.event({ e: 'intel', n: 2 }); net.score += CFG.intel.points; match.tactics.earn(3); } else { this.ctx.bots().relay(bot, { e: 'intel', n: 2 }); bot.score += CFG.intel.points; bot.goal = null; }
            this.deliver(this.holder);
          }
        } else if (mine || bot || !net.remotes.has(this.holder)) {   // gefallen oder Verbindung weg
          const down = this.surface((this.last || this.home()).x, (this.last || this.home()).z);
          if (this.last) down.y = this.ctx.world.space.ground(this.last.x, this.last.y + 0.5, this.last.z);
          if (mine || bot) this.ctx.bots().post(bot, { e: 'intel', n: 0, a: down.toArray().map((v) => Math.round(v * 100) / 100) });
          match.log('THE INTEL WAS DROPPED');
          this.fall(down);
        }
      }
      // Sichtbar am Boden oder auf dem Rücken des Trägers
      const at = this.holder !== null ? this.carrier() : this.lies;
      this.case.visible = !!at && this.holder !== me;
      if (at) this.case.position.copy(at).setY(at.y + (this.holder !== null ? 1.05 : 0.05 + Math.sin(match.since * 2) * 0.04));
      this.case.rotation.y = this.holder !== null ? 0 : match.since;
    }

    where(at) { const p = this.ctx.player.position; return `${Math.round(Math.hypot(at.x - p.x, at.z - p.z))} m ${wind(at.x - p.x, at.z - p.z)}`; }

    /** Tempo des Trägers: der Koffer ist schwer. */
    get pace() { return this.holder === this.ctx.net.peer.id && this.ctx.match.sim ? 0.88 : 1; }

    /** Auftrag für einen Bot: Koffer tragen, holen, Träger begleiten, Kiste öffnen. null = nichts davon. */
    goal(bot) {
      if (!this.active) return null;
      const { match } = this.ctx;
      const { nav } = this.ctx.bots();
      const p = bot.player.position;
      const go = (at, hurry) => ({ at: nav.near(at.x, at.y, at.z), hurry });
      if (this.holder === bot.id) return go(this.base(match.teamOf(bot.id)), 30);
      const busy = (at) => this.ctx.bots().list.filter((b) => b !== bot && b.goal && b.goal.errand === at && match.teamOf(b.id) === match.teamOf(bot.id)).length;
      if (this.lies && busy('intel') < 2 && p.distanceTo(this.lies) < 90) return { ...go(this.lies, 25), errand: 'intel' };
      const at = this.holder !== null && this.carrier();
      if (at && busy('hunt') < 2 && p.distanceTo(at) < 90) return { ...go(at, 4), errand: 'hunt' };
      for (const c of this.crates.values()) if (!c.chute.visible && !busy('crate') && p.distanceTo(c.at) < 70) return { ...go(c.at, 20), errand: 'crate' };
      return null;
    }

    /** Zeilen für die Anzeige links oben. */
    get lines() {
      if (!this.active) return '';
      const { net, match } = this.ctx;
      let out = '';
      if (this.holder === net.peer.id) out += `\nINTEL      YOU CARRY IT – HQ ${this.where(this.base(match.teamOf(net.peer.id)))}`;
      else if (this.holder !== null) { const at = this.carrier(); out += `\nINTEL      ${this.name(this.holder)}${at ? ` · ${this.where(at)}` : ''}`; }
      else if (this.lies) out += `\nINTEL      ${this.where(this.lies)}`;
      for (const c of this.crates.values()) out += `\nSUPPLIES   ${this.where(c.at)}`;
      return out;
    }
  }

  FPS.Missions = Missions;
})();
