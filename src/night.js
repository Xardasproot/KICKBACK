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
      this.thick = false;   // world.load hat den Nebel der Map gerade neu gesetzt
      this.flare.visible = false;
      this.dim = map.night || 0;
    }

    /** Grunddunkelheit: von der Map oder durch die Regel „Night battle“. */
    get level() { return this.map ? this.map.night || (this.ctx.match.sim && (this.ctx.match.rules.includes('n') || this.ctx.match.undead.active) ? 0.86 : 0) : 0; }
    get active() { return !!this.level && !!this.ctx.match.sim; }
    /** Wie schlecht man sieht, für die Bots: 0 = Tag. */
    get dark() { return (this.active ? this.level * (1 - glow(this.ctx.match.since)) : 0) + (this.thick ? 0.8 : 0); }

    /** Regel „Thick fog“: Sicht nur rund 50 m; danach gilt wieder der Nebel der Map. */
    mist() {
      const { match, scene } = this.ctx;
      const on = !!(match.sim && match.mode && match.rules.includes('f'));
      if (on === !!this.thick) return;
      this.thick = on;
      if (on) { this.clear = [scene.fog.near, scene.fog.far]; [scene.fog.near, scene.fog.far] = [2, 52]; } else [scene.fog.near, scene.fog.far] = this.clear;
    }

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
      this.mist();
      const { level } = this;
      if (!level) { this.dim = 0; this.flare.visible = false; if (this.goggles) this.wear(false); return; }
      if (this.goggles && (!playing || !this.active || match.dead > 0)) this.wear(false);
      const t = match.since || 0;
      const light = match.sim && match.mode ? glow(t) : 0;
      const base = level + (LIT - level) * light;
      this.dim = damp(this.dim, this.goggles ? base * 0.25 : base, 10, dt);
      const phase = t % CYCLE - START;
      const up = light > 0;
      if (up && !this.flare.visible) sound.flare();
      this.flare.visible = up;
      if (up) {   // jede Rakete steigt woanders auf, aber bei allen Spielern an derselben Stelle
        const n = Math.floor(t / CYCLE), half = FPS.CONFIG.arena.half * 0.6;
        this.flare.position.set(Math.sin(n * 2.4) * half + phase * 0.6, 66 - phase * 2.1, Math.cos(n * 3.7) * half * 0.5);
        this.flare.scale.setScalar(0.9 + Math.sin(t * 31) * 0.2);
      }
      // Verstärktes Bild: grün, und eine Leuchtrakete blendet
      if (this.goggles) this.ctx.canvas.style.filter = `grayscale(1) brightness(${(1.2 + clamp(light, 0, 1) * 1.7).toFixed(2)}) contrast(1.15) sepia(1) hue-rotate(70deg) saturate(2.6)`;
    }
  }

  FPS.Night = Night;
})();
