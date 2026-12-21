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
  const ROUND = 120;                // INFECTED: so lange müssen die Überlebenden durchhalten
  const BOOM = { radius: 7, launchSpeed: 24, launchLift: 14 };
  const MELEE = ['kick', 'infect', 'hook', 'hot', 'bomb'];

  /** Nächste Regel: zufällig, aber nie dieselbe zweimal. */
  const next = (now) => {
    const n = Math.floor(Math.random() * (CHAOS.length - (now >= 0 ? 1 : 0)));
    return now >= 0 && n >= now ? n + 1 : n;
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
    }

    get chaotic() {
      const { match } = this;
      return !!match.mode && !match.real && match.rules.includes('c');
    }

    /** Kennung der laufenden Chaos-Regel (oder null). */
    get id() {
      return this.chaotic && this.rule >= 0 ? CHAOS[this.rule].id : null;
    }

    /** Größe der Mitspieler. */
    get size() {
      return this.id === 'tiny' ? 0.5 : this.id === 'giant' ? 1.8 : 1;
    }

    get gravity() { return this.id === 'moon' ? 0.35 : 1; }
    get speed() { return this.id === 'speed' ? 1.6 : 1; }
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

    /** Wer stirbt, wechselt die Seite. */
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
      if (msg.e === 'chaos' && this.chaotic && Number.isInteger(msg.n) && CHAOS[msg.n] && Number.isFinite(msg.d)) this.set(msg.n, msg.d);
      if (msg.e === 'infect' && this.active && Array.isArray(msg.a) && msg.a.length <= 64) {
        for (const id of msg.a) if (typeof id === 'string') this.turn(id);
      }
    }

    set(rule, time) {
      const { match } = this;
      const fresh = rule !== this.rule;
      this.rule = rule;
      this.time = Math.min(CHAOS_TIME, Math.max(0, time));
      match.applyGravity();
      if (!fresh) return;
      this.burn = 0;
      match.announce(CHAOS[rule].name);
      match.log(`CHAOS: ${CHAOS[rule].name}`);
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      const { match } = this;
      const { net } = match;
      const host = net.session.mode === 'host';
      this.sync -= dt;
      if (this.chaotic) {
        this.time -= dt;
        if (host && this.time <= 0) { this.set(next(this.rule), CHAOS_TIME); this.sync = 0; }
        if (host && this.sync <= 0 && this.rule >= 0) { this.sync = 3; net.event({ e: 'chaos', n: this.rule, d: Math.round(this.time * 10) / 10 }); }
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
      const chaos = this.id ? ` · CHAOS: ${CHAOS[this.rule].name} ${Math.ceil(this.time)}s` : '';
      if (!this.active) return chaos;
      const me = this.infected(this.match.net.peer.id);
      const t = Math.ceil(this.left);
      return ` · ${me ? 'YOU ARE INFECTED – HUNT WITH LMB' : 'SURVIVE'} · ${this.survivors.length} LEFT · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}${chaos}`;
    }
  }

  FPS.Party = Party;
})();
