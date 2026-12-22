// Nachtgefecht auf Maps mit night (WHITEOUT): Dunkelheit, Leuchtraketen und Nachtsichtgerät (L). Nur wenn match.sim gilt.
(() => {
  const { clamp, damp, segment } = FPS.util;
  const CYCLE = 46, START = 14, BURN = 17;   // alle 46 s steigt eine Leuchtrakete auf und brennt 17 s
  const LIT = 0.12;                           // so dunkel bleibt es unter der Leuchtrakete

  /** Helligkeit der Leuchtrakete zur Matchzeit t: 0 = dunkel, 1 = voll. */
  const glow = (t) => { const p = ((t % CYCLE) + CYCLE) % CYCLE - START; return segment(p, 0, 1.2) * (1 - segment(p, BURN - 4, BURN)); };
  console.assert(glow(0) === 0 && glow(START + 5) === 1 && glow(CYCLE + START + 5) === 1 && glow(START + BURN + 1) === 0, 'night: glow');

  class Night {
    /** ctx: { scene, match, sound, canvas } */
    constructor(ctx) {
      this.ctx = ctx;
      this.dim = 0;
      this.goggles = false;
      this.box = document.getElementById('nvg');
      this.flare = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
      this.flare.visible = false;
      ctx.scene.add(this.flare);
    }

    load(map) {
      this.map = map;
      this.wear(false);
      this.flare.visible = false;
      this.dim = map.night || 0;
    }

    get active() { return !!(this.map && this.map.night && this.ctx.match.sim); }
    /** Wie schlecht man sieht, für die Bots: 0 = Tag. */
    get dark() { return this.active ? this.map.night * (1 - glow(this.ctx.match.since)) : 0; }

    wear(on) {
      if (this.goggles === on) return;
      this.goggles = on;
      this.box.classList.toggle('hidden', !on);
      this.ctx.canvas.style.filter = '';
    }

    control(input) {
      if (!this.active || !input.pressed.has('KeyL')) return;
      this.wear(!this.goggles);
      this.ctx.sound.selector();
    }

    update(dt, playing) {
      const { match, sound } = this.ctx;
      if (!this.map || !this.map.night) { this.dim = 0; return; }
      if (this.goggles && (!playing || !this.active || match.dead > 0)) this.wear(false);
      const t = match.since || 0;
      const light = match.sim && match.mode ? glow(t) : 0;
      const base = this.map.night + (LIT - this.map.night) * light;
      this.dim = damp(this.dim, this.goggles ? base * 0.25 : base, 10, dt);
      const phase = t % CYCLE - START;
      const up = light > 0;
      if (up && !this.flare.visible) sound.flare();
      this.flare.visible = up;
      if (up) {   // jede Rakete steigt woanders auf, aber bei allen Spielern an derselben Stelle
        const n = Math.floor(t / CYCLE), half = this.map.half * 0.6;
        this.flare.position.set(Math.sin(n * 2.4) * half + phase * 0.6, 66 - phase * 2.1, Math.cos(n * 3.7) * half * 0.5);
        this.flare.scale.setScalar(0.9 + Math.sin(t * 31) * 0.2);
      }
      // Verstärktes Bild: grün, und eine Leuchtrakete blendet
      if (this.goggles) this.ctx.canvas.style.filter = `grayscale(1) brightness(${(1.7 + clamp(light, 0, 1) * 1.6).toFixed(2)}) contrast(1.15) sepia(1) hue-rotate(70deg) saturate(2.6)`;
    }
  }

  FPS.Night = Night;
})();
