// FIRING RANGE (nur gegen Bots): alle Waffen der Kriegssimulation in Ruhe ausprobieren. Die Bots sind Zielpuppen auf festen Plätzen,
// jeder Treffer wird angesagt: Körperstelle, Platte, Schaden, Entfernung. Dazu die Map: Bahnen bis 300 m und Wände zum Durchschießen.
(() => {
  const { kit } = FPS.warkit;
  const HALF = 165, LINE = 150;   // Schützenstand bei z = LINE, geschossen wird nach -z
  const BACK = 2.5;               // Sekunden, bis eine Puppe wieder steht
  const ZONES = ['', 'HEAD', 'CHEST', 'ARM', 'LEG', 'STOMACH'];
  const WALLS = [['WOOD', 0x8a6a45, 0.12], ['PLASTER', 0xd9d2c0, 0.18], ['BRICK', 0x9a5a45, 0.22], ['SANDBAG', 0xb9a678, 0.45], ['STEEL', 0x4a5058, 0.08]];
  // [x, Entfernung, Schwung in Metern (läuft hin und her)]; die Reihenfolge entscheidet, was bei wenigen Bots steht
  const POSTS = [[1.5, 25], [4, 50], [-4, 100], [-18, 21.3], [-15, 21.3], [8, 75, 5], [0, 150], [-12, 21.3], [10, 200], [-9, 21.3], [-6, 21.3], [14, 40, 8], [-10, 250], [4, 300], [18, 15], [16, 25], [22, 120, 10], [-22, 60], [-24, 130]];

  function range(w) {
    const k = kit(w, 77);
    w.box(0, -0.5, 0, 400, 0.5, HALF * 2 + 60, 0x71904c, { collide: false });
    k.deco(0, 0, -10, 66, 0.01, 300, 0x86a05a);
    for (const s of [1, -1]) k.prop(new THREE.CylinderGeometry(1, 9, 7, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 26), 0x5f7a3c, s * 42, 3.4, 0, [0, 0, 0], true);
    w.box(0, 0, -HALF + 5, 90, 9, 6, 0x6d5a3c);
    for (const s of [1, -1]) k.collider(s * 38, 0, 0, 3, 7, HALF * 2, true);
    // Schützenstand: Dach auf Pfosten, Tische, Waffenständer
    w.box(0, 0, LINE + 3, 56, 0.12, 12, 0x6a6c6b);
    w.box(0, 3.3, LINE + 4, 56, 0.2, 9, 0x4a5058);
    for (let x = -19.5; x <= 20; x += 13) { w.box(x, 0.12, LINE + 0.2, 0.25, 3.2, 0.25, 0x6d5236); w.box(x, 0.12, LINE + 8, 0.25, 3.2, 0.25, 0x6d5236); }
    for (let x = -26; x <= 26; x += 13) if (x) { w.box(x, 0.12, LINE - 0.6, 4.4, 0.9, 0.7, 0x8a6a45); k.bags(x, LINE - 1.4, 3, 0.6, 0.7, 0); }
    w.box(0, 0.12, LINE + 8.4, 40, 2.6, 0.2, 0x6d5236);
    for (let x = -18; x <= 18; x += 1.5) { k.deco(x, 0.9, LINE + 8.2, 0.07, 1.1, 0.09, x % 3 ? 0x262a31 : 0x5e3520); k.deco(x, 1.5, LINE + 8.18, 0.05, 0.5, 0.05, 0x3a404b); }
    // Bahnen: Querstreifen und Schilder
    for (const d of [25, 50, 75, 100, 150, 200, 250, 300]) {
      k.deco(0, 0.01, LINE - d, 70, 0.02, 0.25, 0xd9d2c0);
      for (const s of [1, -1]) { k.deco(s * 31, 0, LINE - d, 0.12, 2, 0.12, 0x6d5236); board(w, `${d} M`, s * 31, 2.3, LINE - d + 0.08); }
    }
    // Durchschuss: fünf Wände, hinter jeder steht eine Puppe
    WALLS.forEach(([name, color, thick], i) => {
      const x = -18 + i * 3;
      w.box(x, 0, LINE - 20.6, 2.3, 1.85, thick, color);
      board(w, name, x, 2.3, LINE - 20.5, 1.5);
    });
    for (const [x, d] of [[12, 60], [-14, 90], [20, 170], [-18, 180], [6, 230]]) { w.box(x, 0, LINE - d, 3, 1.1, 0.6, 0xb9a678); w.crate(x + 2.4, LINE - d, 1.1); }
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = k.roll(-150, 140), x = s * k.roll(44, 60), h = k.roll(5, 9); k.prop(new THREE.ConeGeometry(h * 0.3, h, 6), 0x2f5233, x, 5 + h / 2, z); k.prop(new THREE.CylinderGeometry(0.2, 0.3, 5, 5), 0x4c3a27, x, 3, z); }
  }

  /** Schild mit Schrift, Vorderseite zum Schützen (+z). */
  function board(w, text, x, y, z, wide = 2.2) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 96;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#e8e3d5'; pen.fillRect(0, 0, 256, 96);
    pen.fillStyle = '#23282a'; pen.font = 'bold 58px Bahnschrift, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(text, 128, 52, 240);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.375), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
    mesh.position.set(x, y, z);
    w.root.add(mesh);
  }

  FPS.MAPS.range = {
    name: 'FIRING RANGE', sim: true, only: 'drill',
    info: 'A quiet valley with lanes up to 300 m and walls to shoot through.',
    half: HALF, sky: 0xa9c4d6, fog: [120, 420], sides: true,
    spawns: [[0, LINE + 2, 0], [0, -150, Math.PI]],
    packs: [[-8, LINE + 6], [8, LINE + 6]],
    build: range, targets: {}
  };

  /** Platz der Puppe i zur Zeit t: [x, z]. */
  const place = (i, t) => { const [x, d, swing = 0] = POSTS[i % POSTS.length]; return [x + Math.sin(t * 2.2 / Math.max(1, swing) + i) * swing, LINE - d]; };
  console.assert(place(0, 5)[0] === 1.5 && place(0, 5)[1] === 125 && Math.abs(place(5, 3)[0] - 8) <= 5 && WALLS.every((_, i) => POSTS.some(([x, d]) => x === -18 + i * 3 && d === 21.3)), 'range: posts');

  class Range {
    /** ctx: { net, match, player, bots(), weapons, soldier, sound, give(id) } */
    constructor(ctx) { this.ctx = ctx; this.reset(); }

    get active() { return this.ctx.match.mode === 'drill'; }
    reset() { Object.assign(this, { last: 'HIT A TARGET', time: 0, runs: new Map(), wait: 0 }); }

    /** Statt Bot-Verstand: Puppe an ihren Platz stellen. */
    stand(bot, i, dt) {
      const p = bot.player, [x, z] = place(i, this.time);
      if (bot.dead > 0) { if ((bot.dead = Math.min(bot.dead, BACK) - dt) <= 0) { bot.reset(); this.runs.delete(bot.id); } else return; }
      bot.safe = 0;
      bot.body.bleed = 0;
      p.position.set(x, 0, z);
      p.velocity.set(0, 0, 0);
      p.onGround = true;
      p.yaw = Math.PI;
    }

    /** Ein Treffer hat gerade gewirkt: hp vorher, bot.hp nachher. */
    note(bot, hp, zone, cause) {
      const { player, match } = this.ctx, gun = FPS.gun(cause);
      const run = this.runs.get(bot.id) || { hits: 0, from: this.time };
      this.runs.set(bot.id, run);
      run.hits++;
      const held = zone && gun && gun.damage && (zone === 1 || zone === 2) && hp - bot.hp < gun.damage * 0.5;
      this.last = [
        ZONES[zone] || 'BLAST', held ? 'ARMOR HELD' : '', `${Math.round(hp - bot.hp)} DAMAGE`, `${Math.round(player.position.distanceTo(bot.player.position))} M`,
        bot.hp <= 0 ? `DOWN: ${run.hits} HIT${run.hits > 1 ? 'S' : ''}, ${(this.time - run.from).toFixed(2)} S` : `${Math.round(bot.hp)} HP LEFT`
      ].filter(Boolean).join(' · ');
      match.sound.hit(zone === 1);   // hier darf man hören, dass man trifft
    }

    /** Pfeiltasten: nächste Waffe, ohne ins Menü zu gehen. */
    control(input) {
      if (!this.active) return;
      const step = input.pressed.has('ArrowRight') - input.pressed.has('ArrowLeft');
      if (!step) return;
      const all = FPS.milsim.PRIMARIES, now = all.indexOf(this.ctx.weapons.current.cfg.id);
      this.ctx.give(all[(Math.max(0, now) + step + all.length) % all.length]);
      this.ctx.sound.select();
    }

    update(dt) {
      if (!this.active) return;
      this.time += dt;
      const w = this.ctx.weapons.current;
      if ((this.wait -= dt) > 0 || !w || !w.mags || w.mags.reduce((a, b) => a + b, 0) > 0) return;
      this.wait = 1;
      this.ctx.soldier.resupply();   // die Munition geht hier nie aus
    }

    get text() { return ` · ◄ ► NEXT WEAPON\n${this.last}`; }
  }

  FPS.Range = Range;
})();
