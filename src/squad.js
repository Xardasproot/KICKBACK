// Trupp im Modus REALISTIC gegen Bots: Befehle an die nächsten vier Kameraden (O) und kurze Funksprüche.
// Bots gibt es nur im lokalen Spiel, deshalb geht hier nichts übers Netz.
(() => {
  const { rand, clamp } = FPS.util;
  const SIZE = 4;
  const ORDERS = [
    { id: 'follow', name: 'FOLLOW ME', reply: 'MOVING WITH YOU', spread: 7, hurry: 3 },
    { id: 'attack', name: 'ATTACK THAT POSITION', reply: 'ON OUR WAY', spread: 9, hurry: 25 },
    { id: 'hold', name: 'HOLD THAT POSITION', reply: 'HOLDING', spread: 6, hurry: 9 },
    { id: 'free', name: 'FIGHT AT WILL', reply: 'ROGER', spread: 0, hurry: 0 }
  ];

  class Squad {
    /** ctx: { net, match, player, bots(), sound, aimPoint } */
    constructor(ctx) {
      this.ctx = ctx;
      this.clear();
    }

    clear() {
      this.order = ORDERS.length - 1;   // frei
      this.members = [];
      this.at = null;
      this.quiet = 0;
    }

    get active() {
      const { net, match } = this.ctx;
      return !!match.sim && match.teams && !!net.session && !!net.session.local && !(match.ending > 0);
    }

    control(input) {
      if (!input.pressed.has('KeyO') || !this.active) return;
      const { match, net, player, sound, aimPoint } = this.ctx;
      const mates = this.ctx.bots().list.filter((b) => this.ctx.bots().friends(b.id, net.peer.id));
      if (!mates.length) { match.soldier.say('NO SQUAD'); return; }
      this.order = (this.order + 1) % ORDERS.length;
      const order = ORDERS[this.order];
      this.at = aimPoint();
      // Beim ersten Befehl die nächsten vier; danach bleibt der Trupp zusammen
      if (order.id === 'follow' || !this.members.length) this.members = mates.sort((a, b) => (a.dead > 0) - (b.dead > 0) || a.player.position.distanceTo(player.position) - b.player.position.distanceTo(player.position)).slice(0, SIZE);
      for (const bot of this.members) if (!bot.climbing) bot.goal = bot.cover = null;
      match.soldier.say(`SQUAD: ${order.name}`);
      sound.selector();
      const mate = this.members.find((b) => !(b.dead > 0));
      if (mate) match.log(`${mate.name.toUpperCase()}: ${order.reply}`);
    }

    /** Auftrag für einen Bot des Trupps oder null (dann entscheidet er selbst). */
    goal(bot) {
      const order = ORDERS[this.order];
      if (order.id === 'free' || !this.active || !this.members.includes(bot)) return null;
      const { match, player } = this.ctx;
      if (order.id === 'follow' && match.dead > 0) return null;
      const to = order.id === 'follow' ? player.position : this.at;
      const { nav } = this.ctx.bots();
      const half = FPS.CONFIG.arena.half - 3;
      const a = rand(0, Math.PI * 2), r = rand(2, order.spread);
      const x = clamp(to.x + Math.cos(a) * r, -half, half), z = clamp(to.z + Math.sin(a) * r, -half, half);
      return { at: nav.near(x, to.y, z), hurry: order.hurry };
    }

    /** Funkspruch eines Kameraden in Rufweite, höchstens alle paar Sekunden einer. */
    radio(bot, text) {
      const { match, net, player } = this.ctx;
      if (!this.active || this.quiet > match.since || match.dead > 0 || !this.ctx.bots().friends(bot.id, net.peer.id) || bot.player.position.distanceTo(player.position) > 40) return;
      this.quiet = match.since + 7;
      match.log(`${bot.name.toUpperCase()}: ${text}`);
    }

    get line() { return this.active && this.members.length ? `\nSQUAD      ${ORDERS[this.order].name} – ${FPS.keys.name('KeyO')}` : this.active ? `\nSQUAD      ORDERS – ${FPS.keys.name('KeyO')}` : ''; }
  }

  FPS.Squad = Squad;
})();
