// Nachtgefecht auf Maps mit night (WHITEOUT): Dunkelheit, Leuchtraketen und Nachtsichtgerät (L). Nur wenn match.sim gilt.
(() => {
  const { clamp, damp, segment } = FPS.util;
  const CYCLE = 46, START = 14, BURN = 17, STAR = 32;   // alle 46 s steigt eine Leuchtrakete auf und brennt 17 s
  const LIT = 0.12;                           // so dunkel bleibt es unter der Leuchtrakete

  /** Helligkeit der Leuchtrakete zur Matchzeit t: 0 = dunkel, 1 = voll. */
  const glow = (t) => { const p = ((t % CYCLE) + CYCLE) % CYCLE - START; return segment(p, 0, 1.2) * (1 - segment(p, BURN - 4, BURN)); };
  console.assert(glow(0) === 0 && glow(START + 5) === 1 && glow(CYCLE + START + 5) === 1 && glow(START + BURN + 1) === 0, 'night: glow');

  // Maps mit dusk (COLD SUMMIT): erst Tag, dann Dämmerung, Nacht und Morgen, immer im Kreis
  const DUSK = { round: 600, falls: 210, night: 290, dawn: 450, day: 530, dark: 0.86 };
  const duskAt = (t) => { const p = ((t % DUSK.round) + DUSK.round) % DUSK.round; return DUSK.dark * segment(p, DUSK.falls, DUSK.night) * (1 - segment(p, DUSK.dawn, DUSK.day)); };
  console.assert(duskAt(100) === 0 && duskAt(350) === DUSK.dark && duskAt(560) === 0 && duskAt(DUSK.round + 350) === DUSK.dark, 'night: dusk');

  class Night {
    /** ctx: { scene, match, sound, canvas, player, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.dim = 0;
      this.goggles = false;
      this.box = document.getElementById('nvg');
      this.flare = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
      this.flare.visible = false;
      this.stars = [0, 1, 2].map(() => { const m = this.flare.clone(); m.left = 0; ctx.scene.add(m); return m; });   // Leuchtgranaten der Artillerie
      this.torch = new THREE.SpotLight(0xfff0d0, 0, 60, 0.36, 0.6, 1.3);
      ctx.scene.add(this.flare, this.torch);
      this.sky = new FPS.NightSky(ctx.scene, ctx.camera);
      this.alpine = new FPS.Alpine(ctx);
    }

    load(map) {
      this.map = map;
      this.wear(false);
      this.thick = false;
      this.clear = [this.ctx.scene.fog.near, this.ctx.scene.fog.far];   // world.load hat den Nebel der Map gerade neu gesetzt
      this.flare.visible = false;
      for (const s of this.stars) { s.left = 0; s.visible = false; }
      this.dim = map.night || 0;
      this.was = 1;
    }

    /** Leuchtgranate: platzt hoch über dem Ziel und sinkt am Fallschirm. */
    star(at) {
      const star = [...this.stars].sort((a, b) => a.left - b.left)[0];
      star.left = STAR;
      star.position.copy(at).setY(at.y + 58);
      this.ctx.sound.flare();
    }

    /** Helligkeit durch Leuchtraketen und Leuchtgranaten, 0..1. */
    get light() {
      const { match } = this.ctx;
      return !match.sim || !match.mode ? 0 : Math.max(glow(match.since || 0), ...this.stars.map((s) => segment(s.left, 0, 4)));
    }

    /** Grunddunkelheit: von der Map oder durch die Regel „Night battle“. */
    get level() { return this.map ? this.map.night || (this.ctx.match.sim && (this.ctx.match.rules.includes('n') || this.ctx.match.undead.active) ? 0.86 : this.map.dusk && this.ctx.match.sim && this.ctx.match.mode ? duskAt(this.ctx.match.since) : 0) : 0; }
    get active() { return (this.level > (this.map && this.map.dusk ? 0.3 : 0) || this.blackout) && !!this.ctx.match.sim; }
    /** Steht man in einem Stollen ohne Strom? */
    get blackout() { return this.ctx.match.mountain.power.out(this.ctx.camera.position); }
    /** Wie schlecht man sieht, für die Bots: 0 = Tag. */
    get dark() { return (this.level > 0 && this.active ? this.level * (1 - this.light) : 0) + (this.thick ? 0.8 : 0.6 * this.ctx.match.mountain.storm); }

    /** Regel „Thick fog“: Sicht nur rund 50 m; danach gilt wieder der Nebel der Map. */
    mist() {
      const { match, scene } = this.ctx;
      this.thick = !!(match.sim && match.mode && match.rules.includes('f'));
      const { storm } = match.mountain;   // Schneesturm auf COLD SUMMIT: Sicht rund 85 m
      const [near, far] = this.clear, goal = match.airborne() ? [200, 800] : this.thick ? [2, 52] : [near + (4 - near) * storm, far + (85 - far) * Math.sqrt(storm)];
      if (scene.fog.near !== goal[0] || scene.fog.far !== goal[1]) [scene.fog.near, scene.fog.far] = goal;
    }

    wear(on) {
      if (this.goggles === on) return;
      this.goggles = on;
      this.box.classList.toggle('hidden', !on);
      this.ctx.canvas.style.filter = '';
    }

    control(input) {
      if (!input.pressed.has('KeyL')) return;
      const { player, match } = this.ctx;
      const lamp = !!match.soldier.cfg.torch;
      if (!this.active && !lamp) return;
      // Reihum: Lampe (falls montiert), Nachtsichtgerät (nur nachts), aus
      const next = player.torch ? (this.active ? 'wear' : '') : this.goggles ? '' : lamp ? 'torch' : 'wear';
      player.torch = next === 'torch';
      this.wear(next === 'wear');
      this.ctx.sound.selector();
    }

    /** Lampe an der eigenen Waffe: leuchtet, wohin man zielt. */
    shine() {
      const { player, match, camera } = this.ctx;
      if (player.torch && (!match.sim || match.dead > 0 || !match.soldier.cfg.torch)) player.torch = false;
      this.torch.visible = !!match.sim;   // fest in der Szene: ein Licht mehr oder weniger lässt alle Shader neu bauen
      this.torch.intensity = player.torch ? 160 : 0;
      if (!player.torch) return;
      this.torch.position.copy(camera.position);
      this.torch.target.position.set(0, -0.02, -1).applyQuaternion(camera.quaternion).add(camera.position);
      this.torch.target.updateMatrixWorld();
    }

    update(dt, playing) {
      const { match, sound } = this.ctx;
      this.shine();
      this.mist();
      for (const s of this.stars) {
        s.left = Math.max(0, s.left - dt);
        s.position.y -= dt * 1.7;
        s.visible = s.left > 0;
        s.scale.setScalar(0.9 + Math.sin(s.left * 31) * 0.2);
      }
      const { level } = this;
      this.sky.update(match.since || 0, this.map.dusk ? level : 0, match.mountain.storm);
      this.alpine.update(this.map.dusk ? level : 0, match.mountain.storm);
      if (playing && this.map.dusk && level > this.was && !this.was) match.announce('NIGHT IS FALLING');
      this.was = level;
      const cut = playing && match.sim && this.blackout;
      if (!level && !cut && this.dim < 0.01) { this.dim = 0; this.flare.visible = false; if (this.goggles) this.wear(false); return; }
      if (this.goggles && (!playing || !this.active || match.dead > 0)) this.wear(false);
      const t = match.since || 0;
      const { light } = this;
      const base = cut ? 0.93 : level + Math.min(0, LIT - level) * light;
      this.dim = damp(this.dim, this.goggles ? base * 0.25 : base, 10, dt);
      const phase = t % CYCLE - START;
      const up = glow(t) > 0 && !!match.sim && !!match.mode && this.active && level > 0;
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
