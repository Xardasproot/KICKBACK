// Testwerkzeuge im Einstellungsmenü. Gelten nur allein oder gegen Bots, online sind sie wirkungslos.
(() => {
  const FLAGS = {
    god: 'Invincible',
    ammo: 'Endless ammo, grenades and points',
    fly: 'Fly through walls (Space up, C down)',
    freeze: 'Freeze bots'
  };
  const SPEEDS = { 1: 'Normal', 0.5: 'Half', 0.25: 'Quarter' };

  class Cheats {
    /** ctx: { net, match, player, weapons, gadgets, tactics, vehicles, bots, giveStreak } */
    constructor(ctx) {
      this.ctx = ctx;
      this.on = {};
      this.time = 1;
      const box = document.getElementById('cheats');
      const label = (text, input) => {
        const el = document.createElement('label');
        const span = document.createElement('span');
        span.textContent = text;
        el.append(input, span);
        box.append(el);
      };
      for (const [id, text] of Object.entries(FLAGS)) {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.addEventListener('change', () => { this.on[id] = input.checked; });
        label(text, input);
      }
      const speed = document.createElement('select');
      for (const [value, text] of Object.entries(SPEEDS).sort((a, b) => b[0] - a[0])) speed.append(new Option(text, value));
      speed.addEventListener('change', () => { this.time = Number(speed.value); });
      label('Game speed', speed);
      const button = (text, run) => {
        const el = document.createElement('button');
        el.textContent = text;
        el.addEventListener('click', () => { if (this.allowed) run(); });
        box.append(el);
      };
      button('All killstreaks', () => { ctx.giveStreak(); ctx.tactics.points = FPS.CONFIG.support.max; });
      button('Spawn tank', () => this.vehicle('tank'));
      button('Spawn jeep', () => this.vehicle('jeep'));
      button('Spawn helicopter', () => this.vehicle('heli'));
      button('Kill all bots', () => { for (const bot of ctx.bots.list) { bot.safe = 0; ctx.bots.hurt(bot, null, 9999, 'fall'); } });
      button('Next chaos rule', () => { ctx.match.party.time = 0; });
      button('Win the match', () => { if (ctx.match.mode && !(ctx.match.ending > 0)) ctx.match.finish(ctx.net.session.name); });
    }

    get allowed() {
      const { session } = this.ctx.net;
      return !session || !!session.local;
    }

    /** Gilt dieser Schalter gerade? */
    has(id) {
      return !!this.on[id] && this.allowed;
    }

    /** Fahrzeug vor den Spieler stellen. */
    vehicle(kind) {
      const { player, vehicles, match, net } = this.ctx;
      const p = player.position;
      vehicles.add([kind, p.x - Math.sin(player.yaw) * 10, p.z - Math.cos(player.yaw) * 10, player.yaw, match.teams ? match.teamOf(net.peer.id) : 2]);
    }

    /** Liefert true, wenn der Spieler gerade fliegt (dann keine normale Bewegung). */
    frame(dt, input) {
      if (this.has('ammo')) {
        const { weapons, gadgets, tactics, match } = this.ctx;
        weapons.current.ammo = weapons.current.cfg.magSize;
        gadgets.hookCooldown = gadgets.kickCooldown = tactics.boing = 0;
        if (match.real) { tactics.refill(); tactics.points = FPS.CONFIG.support.max; }
      }
      if (!this.has('fly')) return false;
      const { player } = this.ctx;
      const along = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0), side = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
      const up = (input.down('Space') ? 1 : 0) - (input.down('KeyC') ? 1 : 0);
      const speed = (input.down('ShiftLeft') ? 60 : 22) * dt;
      const { yaw, pitch } = player;
      player.halt();
      player.position.x += (-Math.sin(yaw) * Math.cos(pitch) * along + Math.cos(yaw) * side) * speed;
      player.position.z += (-Math.cos(yaw) * Math.cos(pitch) * along - Math.sin(yaw) * side) * speed;
      player.position.y += (Math.sin(pitch) * along + up) * speed;
      return true;
    }
  }

  FPS.Cheats = Cheats;
})();
