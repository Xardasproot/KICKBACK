// Strom im Berg (COLD SUMMIT): zwei Generatoren, jeder versorgt die Lampen in seiner Hälfte der Stollen (Ost: x > 0, West: x < 0).
// Mit F schaltet man sie aus und an, eine Explosion daneben legt sie auch lahm. Nach einer Weile springt der Notstrom an. Der Host gleicht ab.
(() => {
  const { damp, rand } = FPS.util;
  const REACH = 3.2, BACK = 90, SYNC = 5;
  const NAMES = ['EAST', 'WEST'];
  const half = (x) => (x > 0 ? 0 : 1);

  class Power {
    /** ctx wie Mountain */
    constructor(ctx) {
      this.ctx = ctx;
      this.load();
    }

    get list() { return this.ctx.world.generators; }

    get host() {
      const { session } = this.ctx.net;
      return !session || session.mode === 'host';
    }

    load() {
      this.sync = SYNC;
      this.smoke = 0;
      this.ctx.world.power = [1, 1];
      for (const g of this.list) { g.off = 0; g.glow.color.copy(g.bright); }
    }

    /** Liegt p in einem Stollen ohne Licht? */
    out(p) {
      const g = this.list[half(p.x)];
      return !!(g && g.off > 0 && this.ctx.world.space.cave(p.x, p.z, p.y));
    }

    near(p) { return this.list.find((g) => Math.hypot(p.x - g.at.x, p.z - g.at.z) < REACH && Math.abs(p.y - g.at.y) < 1.6); }

    get hint() {
      const g = this.near(this.ctx.player.position);
      return g ? `${FPS.keys.name('KeyF')} ${g.off > 0 ? 'START' : 'CUT'} THE GENERATOR` : '';
    }

    control(input) {
      const g = input.pressed.has('KeyF') && this.near(this.ctx.player.position);
      if (!g) return false;
      input.pressed.delete('KeyF');
      this.turn(g, g.off > 0 ? 1 : 0);
      return true;
    }

    /** Hier umgeschaltet: auch den anderen sagen. on: 1 = an. */
    turn(g, on) {
      this.set(g, on);
      this.ctx.net.event({ e: 'power', n: this.list.indexOf(g), o: on });
    }

    set(g, on) {
      if (on === (g.off > 0 ? 0 : 1)) return;
      const { sound, match, camera } = this.ctx;
      g.off = on ? 0 : BACK;
      if (g.at.distanceTo(camera.position) < 70) sound.place(g.at, () => { sound.heavyLock(); sound.rumble(0); });
      if (match.mode) match.announce(`${NAMES[this.list.indexOf(g)]} TUNNELS: ${on ? 'POWER RESTORED' : 'LIGHTS OUT'}`);
    }

    /** Aus dem Netz: prüfen. */
    receive(msg) {
      if (typeof msg.d === 'string') {
        if (!this.host) this.list.forEach((g, i) => { if ('01'.includes(msg.d[i] || 'x')) this.set(g, Number(msg.d[i])); });
        return;
      }
      const g = Number.isInteger(msg.n) && this.list[msg.n];
      if (g && (msg.o === 0 || msg.o === 1)) this.set(g, msg.o);
    }

    blast(at, radius) {
      if (radius < 3 || !this.host) return;
      for (const g of this.list) if (!(g.off > 0) && g.at.distanceTo(at) < radius * 0.7) this.turn(g, 0);
    }

    update(dt) {
      if (!this.list.length) return;
      const { world, net, match, camera, smoke } = this.ctx;
      this.list.forEach((g, i) => {
        if (g.off > 0 && (g.off -= dt) <= 0) {
          g.off = 0.001;   // der Host schaltet ein, die anderen warten auf ihn
          if (this.host) this.turn(g, 1);
        }
        const was = world.power[i];
        world.power[i] = damp(was, g.off > 0 ? 0 : 1, g.off > 0 ? 9 : 3, dt);
        if (Math.abs(was - world.power[i]) > 1e-4) g.glow.color.copy(g.bright).multiplyScalar(0.12 + 0.88 * world.power[i]);
      });
      if ((this.smoke -= dt) <= 0) {   // laufender Generator: Abgas am Rohr
        this.smoke = 0.35;
        for (const g of this.list) if (!(g.off > 0) && g.at.distanceTo(camera.position) < 40) smoke.spawn(new THREE.Vector3(g.at.x, g.at.y + 4.2, g.at.z), new THREE.Vector3(rand(-0.2, 0.2), 0.5, rand(-0.2, 0.2)), { size: rand(0.2, 0.45), life: 1.8, color: 0x3a3a3a, opacity: 0.4, rise: 0.3 });
      }
      if (this.host && net.peer && match.mode && (this.sync -= dt) <= 0) { this.sync = SYNC; net.event({ e: 'power', d: this.list.map((g) => (g.off > 0 ? 0 : 1)).join('') }); }
    }
  }
  console.assert(half(3) === 0 && half(-3) === 1, 'power: halves');

  FPS.Power = Power;
})();
