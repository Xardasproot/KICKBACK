// Spaß-Regeln fürs Match: CHAOS (alle paar Sekunden eine neue Zufallsregel) und der Modus INFECTED.
// Der Host würfelt und schickt den Stand, alle anderen wenden ihn nur an. In den ernsten Modi ist beides aus.
(() => {
  const CHAOS = [
    { id: 'moon', name: 'LOW GRAVITY' },
    { id: 'speed', name: 'SUPER SPEED' },
    { id: 'heads', name: 'GIANT HEADS' },
    { id: 'tiny', name: 'TINY PLAYERS' },
    { id: 'giant', name: 'GIANTS' },
    { id: 'kick', name: 'KICKS ONLY' },
    { id: 'bounce', name: 'BOUNCY BULLETS' },
    { id: 'hot', name: 'KEEP MOVING OR BURN' },
    { id: 'insta', name: 'ONE HIT KILLS' },
    { id: 'vamp', name: 'KILLS HEAL YOU' },
    { id: 'boom', name: 'EXPLODING BODIES' }
  ];
  const CHAOS_TIME = 35;
  const CHAOS_FIRST = 6;            // Sekunden bis zur ersten Regel
  const ROUND = 300;                // INFECTED: so lange müssen die Überlebenden durchhalten
  const LIVES = 2;                  // INFECTED: beim wievielten Tod man die Seite wechselt
  const BOOM = { radius: 7, launchSpeed: 24, launchLift: 14 };
  const MELEE = ['kick', 'infect', 'hook', 'hot', 'bomb'];

  /** Nächste Regel: zufällig, aber nie dieselbe zweimal. */
  const next = (now, list = CHAOS) => {
    const free = list.map((_, i) => i).filter((i) => i !== now && (!list[i].when || list[i].when()));
    return free[Math.floor(Math.random() * free.length)];
  };
  for (let i = 0; i < 200; i++) {
    const n = next(i % CHAOS.length);
    console.assert(n !== i % CHAOS.length && CHAOS[n], 'party: chaos never repeats');
  }

  class Party {
    constructor(match) {
      this.match = match;
      this.reset();
    }

    reset() {
      this.rule = -1;               // Index in CHAOS, -1 = gerade nichts
      this.time = CHAOS_FIRST;
      this.burn = this.sync = 0;
      this.last = false;
      this.falls = new Map();       // INFECTED: Tode der Überlebenden
    }

    get chaotic() {
      const { match } = this;
      return !!match.mode && ((match.fun && !FPS.MODES[match.mode].calm) || (!match.real && match.rules.includes('c')));
    }

    /** Woraus gewürfelt wird: Chaos-Regeln oder im Modus MAYHEM die Kriegsereignisse (mayhem.js). */
    get list() { return this.match.fun ? FPS.Mayhem.EVENTS : CHAOS; }

    /** Kennung der laufenden Chaos-Regel (oder null). */
    get id() {
      return this.chaotic && this.rule >= 0 ? this.list[this.rule].id : null;
    }

    /** Größe der Mitspieler. */
    get size() {
      return this.id === 'tiny' ? 0.5 : this.id === 'giant' ? 1.8 : 1;
    }

    get gravity() { return this.id === 'moon' ? 0.35 : 1; }
    get speed() { return (this.id === 'speed' ? 1.6 : 1) * (this.match.fun ? this.match.mayhem.drag : 1); }
    get push() { return this.id === 'bounce' ? 2.5 : 1; }

    // ---------- INFECTED ----------
    get active() { return this.match.mode === 'inf'; }

    infected(id) {
      return this.active && this.match.red.has(id);
    }

    get left() {
      return Math.max(0, ROUND * (this.match.rules.includes('h') ? 0.5 : 1) - this.match.since);
    }

    /** Alle Spieler-IDs im Match. */
    get ids() {
      const { net } = this.match;
      return [net.peer.id, ...net.remotes.keys()];
    }

    get survivors() {
      return this.ids.filter((id) => !this.match.red.has(id));
    }

    /** Ein Überlebender ist gefallen: erst der letzte Tod macht ihn zum Infizierten. */
    fell(id) {
      if (!this.active || this.match.red.has(id)) return;
      const falls = (this.falls.get(id) || 0) + 1;
      this.falls.set(id, falls);
      if (falls >= LIVES) this.turn(id);
      else if (id === this.match.net.peer.id) this.match.announce('LAST LIFE');
    }

    /** Wechselt auf die Seite der Infizierten. */
    turn(id) {
      const { match } = this;
      if (!this.active || match.red.has(id)) return;
      match.red.add(id);
      if (id === match.net.peer.id) match.announce('YOU ARE INFECTED');
      const left = this.survivors;
      if (left.length === 1 && this.ids.length > 2 && !this.last) {
        this.last = true;
        match.announce(left[0] === match.net.peer.id ? 'YOU ARE THE LAST SURVIVOR' : 'ONE SURVIVOR LEFT');
      }
    }

    // ---------- Schaden ----------
    /** Schaden nach den geltenden Regeln. by: ID des Angreifers. */
    damage(d, cause, by) {
      if (this.infected(by)) return cause === 'hook' ? d : 200;
      if (this.id === 'disco') return 0;
      if (this.id === 'kick') return MELEE.includes(cause) ? 200 : 0;
      if (this.id === 'insta' || this.match.rules.includes('i')) return 250;
      return d;
    }

    /** Schadensfaktor beim Getroffenen: Infizierte halten mehr aus, denn sie müssen nah ran. */
    harm(id) {
      return this.infected(id) ? 0.85 : 1;
    }

    /** Nach einem Tod: Leichen, die explodieren. blast(at, cfg, damage, cause) rechnet derjenige, der gestorben ist. */
    burst(at, blast) {
      if (this.id !== 'boom') return;
      blast(new THREE.Vector3(at.x, at.y + 1, at.z), BOOM, 95, 'bomb');
    }

    // ---------- Netz ----------
    receive(msg) {
      if (msg.e === 'chaos' && this.chaotic && Number.isInteger(msg.n) && this.list[msg.n] && Number.isFinite(msg.d)) this.set(msg.n, msg.d, Number.isInteger(msg.p) ? msg.p : 0);
      if (msg.e === 'infect' && this.active && Array.isArray(msg.a) && msg.a.length <= 64) {
        for (const id of msg.a) if (typeof id === 'string') this.turn(id);
      }
    }

    /** Dauer einer Regel. */
    span(rule) { return this.list[rule].time || CHAOS_TIME; }

    /** seed: Startzahl der Kriegsereignisse, damit sie bei allen gleich ablaufen. */
    set(rule, time, seed = 0) {
      const { match } = this;
      const fresh = rule !== this.rule;
      this.rule = rule;
      this.seed = seed;
      this.time = Math.min(this.span(rule), Math.max(0, time));
      match.applyGravity();
      if (!fresh) return;
      this.burn = 0;
      if (match.fun) match.mayhem.begin(this.list[rule].id, seed, this.span(rule) - this.time);
      match.announce(this.list[rule].name);
      match.log(`${match.fun ? 'WAR EVENT' : 'CHAOS'}: ${this.list[rule].name}`);
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      const { match } = this;
      const { net } = match;
      const host = net.session.mode === 'host';
      this.sync -= dt;
      if (this.chaotic) {
        this.time -= dt;
        if (host && this.time <= 0) { const rule = next(this.rule, this.list); this.set(rule, this.span(rule), Math.floor(Math.random() * 1e9)); this.sync = 0; }
        if (host && this.sync <= 0 && this.rule >= 0) { this.sync = 3; net.event({ e: 'chaos', n: this.rule, d: Math.round(this.time * 10) / 10, p: match.fun ? this.seed : undefined }); }
        if (this.id === 'hot' && !(match.dead > 0) && !(match.safe > 0)) {
          this.burn = Math.max(0, this.burn + (match.player.speed < 3 ? dt : -dt * 2));
          if (this.burn > 1) { this.burn = 0.6; match.hurt(null, 9, 'hot'); }
        }
      }
      if (!this.active || !host) return;
      if (this.sync <= 0) { this.sync = 2; net.event({ e: 'infect', a: this.ids.filter((id) => match.red.has(id)) }); }
      if (match.since < 2 || this.ids.length < 2) return;
      const left = this.survivors.length;
      if (left === this.ids.length) this.turn(this.ids[Math.floor(Math.random() * left)]);   // der letzte Infizierte ist gegangen
      else if (left === 0) match.finish('INFECTED TEAM');
      else if (this.left <= 0) match.finish('SURVIVOR TEAM');
    }

    /** Zusatz für die Statuszeile oben. */
    get text() {
      const chaos = this.id ? `\n${this.match.fun ? 'EVENT' : 'CHAOS'}: ${this.list[this.rule].name} ${Math.ceil(this.time)}s${this.match.fun ? this.match.mayhem.text : ''}` : '';
      if (!this.active) return chaos;
      const me = this.infected(this.match.net.peer.id);
      const t = Math.ceil(this.left);
      return `\n${me ? 'YOU ARE INFECTED – HUNT WITH LMB' : 'SURVIVE'} · ${this.survivors.length} LEFT · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}${chaos}`;
    }
  }

  FPS.Party = Party;
})();
