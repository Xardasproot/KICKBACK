// Körper eines Soldaten im Modus REALISTIC: Leben, Platte und Helm, Blutung, verletzte Arme und Beine.
// Der Spieler und jeder Bot hat einen eigenen. Schaden rechnet immer der Getroffene.
(() => {
  const CFG = FPS.CONFIG.milsim;

  class Body {
    constructor() {
      this.reset();
    }

    reset(hp = 100) {
      Object.assign(this, { hp, plate: 1, helmet: 1, bleed: 0, arm: 0, leg: 0, foe: null, cause: null, hits: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
      this.supply();
    }

    supply() {
      this.bandages = CFG.heal.bandages;
      this.kits = CFG.heal.kits;
    }

    get armHurt() { return this.arm >= CFG.limb; }
    get legHurt() { return this.leg >= CFG.limb; }

    /**
     * Treffer: d = Schaden ohne Weste (schon um den Geschwindigkeitsverlust gekürzt), zone 1–5 oder undefined (Explosion, Tritt, Sturz).
     * Liefert den tatsächlichen Schaden.
     */
    hit(d, zone, cause, from) {
      const gun = Object.hasOwn(FPS.milsim.GUNS, cause) && FPS.milsim.GUNS[cause];
      const z = gun && CFG.zones[zone];
      let stopped = false;
      if (z) {
        const slug = gun.pellets && d > gun.damage * 1.5;   // Flintenlaufgeschoss (Aufsatz): eine einzelne Schrotkugel macht nie so viel Schaden
        const energy = slug ? 1 : Math.min(1.3, d / gun.damage);
        d *= zone === 1 && gun.headMultiplier && gun.pellets && !slug ? gun.headMultiplier : z.damage;
        if (z.armor && this[z.armor] > 0) {
          const pen = gun.pen * (slug ? 5.2 : 1) * Math.sqrt(energy);
          const wall = CFG.armor[z.armor] * (0.3 + 0.7 * this[z.armor]);
          stopped = pen < wall;
          d *= stopped ? z.blunt : 1 - 0.5 * wall / pen;
          this[z.armor] = Math.max(0, this[z.armor] - CFG.armor.wear * Math.min(1, pen / CFG.armor[z.armor]) * (gun.pellets && !slug ? 0.25 : 1));
        }
        this.hits[zone]++;
        if (zone === 3) this.arm += d;
        if (zone === 4) this.leg += d;
      } else if (cause !== 'bleed' && cause !== 'kick' && cause !== 'fall') {
        d *= 1 - 0.25 * this.plate;   // Splitter: die Platte fängt etwas ab
        if (d > 30) this[Math.random() < 0.5 ? 'leg' : 'arm'] += d * 0.4;
      }
      this.hp -= d;
      if (from) { this.foe = from; this.cause = cause; }
      if (!stopped && d >= CFG.bleed.threshold && cause !== 'kick' && cause !== 'fall') this.bleed = Math.min(CFG.bleed.max, this.bleed + d * CFG.bleed.rate);
      return d;
    }

    /** Blutverlust. */
    update(dt) {
      if (this.bleed > 0) this.hp -= this.bleed * dt;
    }

    /** Was als Nächstes zu tun wäre: 'bandage', 'kit' oder null. */
    get need() {
      if (this.bleed > 0) return this.bandages > 0 ? 'bandage' : null;
      return this.kits > 0 && (this.hp < 70 || this.armHurt || this.legHurt) ? 'kit' : null;
    }

    treat(kind) {
      if (kind === 'bandage') { this.bandages--; this.bleed = 0; return; }
      this.kits--;
      this.arm = this.leg = 0;
      this.hp = Math.max(this.hp, Math.min(CFG.heal.kitMax, this.hp + CFG.heal.kitHp));
    }
  }

  // Selbsttest: Gewehr braucht mehrere Treffer durch die Platte, Kopf ist tödlich, Pistole prallt ab, Verband stoppt die Blutung.
  {
    const shots = (id, zone) => {
      const b = new Body();
      let n = 0;
      while (b.hp > 0 && n < 40) { b.hit(FPS.milsim.GUNS[id].damage, zone, id); n++; }
      return n;
    };
    console.assert(shots('ar15', 2) === 3 && shots('ar15', 1) === 1 && shots('sniper', 2) === 1 && shots('dmr', 2) === 2 && shots('smg', 5) === 3 && shots('smg', 2) > shots('ar15', 2), 'body: shots to kill');
    const chest = new Body(), taken = chest.hit(97, 2, 'pump');   // Slug: durch die Weste schwer, aber ein zweiter ist nötig
    console.assert(taken > 25 && chest.hp > 0 && new Body().hit(97, 1, 'pump') > 100, 'body: slug');
    const b = new Body();
    b.hit(58, 4, 'ar15', 'x');
    console.assert(b.legHurt && b.bleed > 0 && b.need === 'bandage' && b.foe === 'x', 'body: leg wound');
    b.treat('bandage');
    console.assert(b.bleed === 0 && b.need === 'kit', 'body: bandage');
    b.treat('kit');
    console.assert(!b.legHurt && b.hp > 70 && b.need === null, 'body: kit');
  }

  FPS.Body = Body;
})();
