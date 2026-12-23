// REALISTIC: ONE LIFE – Runden ohne Wiedereinstieg. Wer fällt, schaut einem Kameraden zu, bis die Runde vorbei ist.
// Der Host zählt, wer noch steht, und meldet das Rundenende; alle anderen stellen sich danach neu auf.
(() => {
  const CFG = FPS.CONFIG.milsim.rounds;
  const NAMES = ['RED', 'BLUE'];
  /** Rundensieger aus den Lebenden je Team; null = Runde läuft noch, 2 = unentschieden. */
  const verdict = (alive, late) => {
    if (alive[0] && alive[1] && !late) return null;
    return alive[0] === alive[1] ? 2 : alive[0] > alive[1] ? 0 : 1;
  };
  console.assert(verdict([3, 2], false) === null && verdict([3, 0], false) === 0 && verdict([0, 1], false) === 1 && verdict([0, 0], false) === 2 && verdict([1, 2], true) === 1, 'onelife: verdict');

  class OneLife {
    /** ctx: { net, match, player, bots(), sound, projectiles } */
    constructor(ctx) {
      this.ctx = ctx;
      this.start();
    }

    get active() { return this.ctx.match.byRounds; }
    /** Rundensiege bis zum Matchsieg. */
    get goal() { return Math.ceil(CFG.wins * (this.ctx.match.rules.includes('h') ? 0.5 : 1)); }
    get span() { return CFG.time; }
    get charge() { return this.ctx.match.charge; }   // Munitionslager im Modus SABOTAGE

    start() { Object.assign(this, { wins: [0, 0], round: 1, time: this.span, pause: 0, gap: 0, watching: null }); this.charge.begin(); }

    /** Lebende je Team: [Rot, Blau]. */
    get alive() {
      const { net, match } = this.ctx;
      const out = [0, 0];
      if (!(match.dead > 0)) out[match.teamOf(net.peer.id)]++;
      for (const [id, r] of net.remotes) if (r.target.y > -50) out[match.teamOf(id)]++;
      return out;
    }

    update(dt) {
      if (!this.active || this.ctx.match.ending > 0) return;
      const { net, match, sound } = this.ctx;
      if (this.pause > 0) {
        if ((this.pause -= dt) <= 0) this.next();
        return;
      }
      const before = Math.ceil(this.time);
      this.time -= dt;
      if (Math.ceil(this.time) !== before && [60, 30, 10].includes(before - 1)) match.log(`${before - 1} SECONDS LEFT`);
      this.gap += dt;
      if (net.session.mode !== 'host' || this.gap < CFG.settle) return;   // Aufstellen dauert übers Netz einen Moment
      const winner = this.charge.active ? this.charge.judge(this.alive, this.time <= 0) : verdict(this.alive, this.time <= 0);
      if (winner === null) return;
      const wins = [...this.wins];
      if (winner < 2) wins[winner]++;
      net.event({ e: 'round', n: winner, a: [...wins, this.round] });
      this.finish(winner, wins);
      const lead = wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1;
      if (winner < 2 && wins[winner] >= this.goal) match.finish(`${NAMES[winner]} TEAM`);
      else if (match.left <= 0 && lead >= 0) match.finish(`${NAMES[lead]} TEAM`);   // Zeit um: wer nach Runden führt
      else sound.streakReady();
    }

    /** Nur vom Host (net.js lässt nichts anderes durch). */
    receive(msg) {
      if (!this.active || ![0, 1, 2].includes(msg.n) || !Array.isArray(msg.a) || msg.a.length !== 3 || !msg.a.every((v) => Number.isInteger(v) && v >= 0 && v < 100)) return;
      this.round = msg.a[2];
      this.finish(msg.n, msg.a.slice(0, 2));
    }

    finish(winner, wins) {
      const { match } = this.ctx;
      this.wins = wins;
      this.charge.over(winner);
      this.pause = CFG.pause;
      match.announce(winner === 2 ? 'ROUND DRAW' : `${NAMES[winner]} WINS THE ROUND`);
      match.log(`RED ${wins[0]} : ${wins[1]} BLUE · FIRST TO ${this.goal}`, true);
    }

    next() {
      const { match, projectiles, bots } = this.ctx;
      this.round++;
      this.pause = this.gap = 0;
      this.time = this.span;
      this.watching = null;
      projectiles.clear();
      match.hazards.reset();
      this.charge.begin();
      match.respawn();
      if (this.ctx.net.hosting) for (const bot of bots().list) bots().spawn(bot);
      match.announce(`ROUND ${this.round}`);
    }

    /** Lebender Kamerad für die Kamera; Leertaste schaltet weiter. */
    watch(skip) {
      const { net, match } = this.ctx;
      const team = match.teamOf(net.peer.id);
      const list = [...net.remotes].filter(([id, r]) => r.target.y > -50 && match.teamOf(id) === team).map(([id]) => id);
      if (!list.length) return null;
      const i = list.indexOf(this.watching);
      this.watching = list[i < 0 ? 0 : (i + (skip ? 1 : 0)) % list.length];
      return net.remotes.get(this.watching);
    }

    get text() {
      const [r, b] = this.alive, t = Math.max(0, Math.ceil(this.time));
      return `\nROUND ${this.round} · RED ${this.wins[0]} : ${this.wins[1]} BLUE · ${r} v ${b} ALIVE · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}${this.charge.active ? this.charge.text : ` · YOU ARE ${NAMES[this.ctx.match.teamOf(this.ctx.net.peer.id)]}`}`;
    }
  }

  FPS.OneLife = OneLife;
})();
