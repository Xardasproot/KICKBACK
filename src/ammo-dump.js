// Munitionslager im Berg (COLD SUMMIT): je Seite eines. Mit F zündet man das gegnerische an, Explosionen daneben zünden jedes.
// Geht es hoch, haben die Geschütze dieser Seite eine Weile keine Granaten. Der Host meldet Zündungen durch Explosionen.
(() => {
  const { flat, rand } = FPS.util;
  const REACH = 2.8, FUSE = 9, COOK = 0.8, EMPTY = 90, BACK = 150;
  const BANG = { radius: 13, damage: 260, launchSpeed: 14, launchLift: 9, shockwaveTime: 0.7, debris: 120 };
  const SIDE = ['RED', 'BLUE'];
  const UP = new THREE.Vector3(0, 1, 0);

  /** Kisten und stehende Granaten, Mitte bei x, z. s: 1 Süden (Rot), -1 Norden (Blau). */
  function stack(w, x, z, s) {
    const group = new THREE.Group();
    const add = (geometry, color, px, py, pz) => { const m = new THREE.Mesh(geometry, flat(color)); m.position.set(px, py, pz); m.castShadow = true; group.add(m); };
    for (const [px, py, pz] of [[-0.8, 0.3, 0.3], [-0.8, 0.9, 0.3], [-0.8, 0.3, -0.45], [0.05, 0.3, -0.45]]) { add(new THREE.BoxGeometry(0.8, 0.56, 0.7), 0x5f6b43, px, py, pz); add(new THREE.BoxGeometry(0.82, 0.08, 0.72), 0xd9a520, px, py + 0.1, pz); }
    for (let i = 0; i < 9; i++) { const px = 0.05 + (i % 5) * 0.25, pz = 0.1 + Math.floor(i / 5) * 0.27; add(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 8), 0xb08d3c, px, 0.31, pz); add(new THREE.ConeGeometry(0.1, 0.26, 8), 0x7d2a22, px, 0.75, pz); }
    group.position.set(x, 0, z);
    group.rotation.y = s > 0 ? 0 : Math.PI;
    FPS.util.compact(group);
    w.root.add(group);
    w.dumps.push({ at: new THREE.Vector3(x, 0.6, z), side: s, group, fuse: 0, gone: 0, by: null });
  }

  class AmmoDumps {
    /** ctx wie Mountain, dazu artillery(), explosions, mayhem */
    constructor(ctx) { this.ctx = ctx; }

    get list() { return this.ctx.world.dumps; }

    load() { for (const d of this.list) { d.fuse = d.gone = 0; d.by = null; d.group.visible = true; } }

    owner(d) { return d.side > 0 ? 0 : 1; }
    /** Darf id dieses Lager anzünden? Das eigene nicht. */
    foe(d, id) { const { match } = this.ctx; return !match.teams || match.teamOf(id) !== this.owner(d); }
    ready(d) { return !(d.fuse > 0) && !(d.gone > 0); }
    near(p) { return this.list.find((d) => Math.hypot(p.x - d.at.x, p.z - d.at.z) < REACH && Math.abs(p.y - d.at.y) < 1.8); }

    get hint() {
      const d = this.near(this.ctx.player.position);
      if (!d) return '';
      if (d.fuse > 0) return 'IT IS BURNING – RUN!';
      if (d.gone > 0) return `NEW SHELLS ARRIVE IN ${Math.ceil(d.gone)}s`;
      return this.foe(d, this.ctx.net.peer.id) ? `${FPS.keys.name('KeyF')} SET FIRE TO THE ENEMY SHELLS` : 'YOUR SHELLS – GUARD THEM';
    }

    control(input) {
      const d = input.pressed.has('KeyF') && this.near(this.ctx.player.position);
      if (!d || !this.ready(d) || !this.foe(d, this.ctx.net.peer.id)) return false;
      input.pressed.delete('KeyF');
      this.start(d, this.ctx.net.peer.id, 0);
      return true;
    }

    /** Hier gezündet: auch den anderen sagen. quick: 1 = eine Explosion hat es erwischt. */
    start(d, by, quick) {
      this.light(d, by, quick);
      this.ctx.net.event({ e: 'dump', n: this.list.indexOf(d), q: quick });
    }

    light(d, by, quick) {
      if (!this.ready(d)) return;
      const { sound, match, camera } = this.ctx;
      d.fuse = quick ? COOK : FUSE;
      d.by = by;
      if (!quick) match.announce(`${SIDE[this.owner(d)]} SHELL STORE IS BURNING`);
      if (d.at.distanceTo(camera.position) < 80) sound.siren();
    }

    /** Aus dem Netz: prüfen. */
    receive(id, msg) {
      const d = Number.isInteger(msg.n) && this.list[msg.n];
      if (d && (msg.q === 0 || msg.q === 1)) this.light(d, id, msg.q);
    }

    blast(at, radius) {
      const { net, match } = this.ctx;
      if (radius < 3 || !match.mode || (net.session && net.session.mode !== 'host')) return;
      for (const d of this.list) if (this.ready(d) && d.at.distanceTo(at) < Math.min(5, radius * 0.6)) this.start(d, null, 1);
    }

    blow(d) {
      const { explosions, mayhem, sound, camera, rig, match, artillery } = this.ctx;
      const at = d.at.clone(), far = at.distanceTo(camera.position);
      d.gone = BACK;
      d.group.visible = false;
      explosions.spawn(at, UP, BANG);
      sound.place(at, () => sound.explosion(far));
      rig.addShake(1.4 * Math.max(0, 1 - far / 90));
      mayhem.zap(at.setY(1.8), BANG, BANG.damage, 'dump', d.by);   // über den Kisten, sonst wären sie Deckung
      for (const gun of artillery().guns) if (gun.at[2] * d.side > 0) { gun.ammo = 0; gun.refill = EMPTY; }
      if (match.mode) match.announce(`${SIDE[this.owner(d)]} SHELL STORE DESTROYED – THEIR ARTILLERY IS SILENT`);
    }

    /** Ziel für einen Bot, der in der Nähe ist: das gegnerische Lager. */
    goal(bot) {
      const { match, bots } = this.ctx, p = bot.player.position;
      if (!match.teams || match.holds || Math.random() > 0.18) return null;
      const d = this.list.find((k) => this.ready(k) && this.foe(k, bot.id) && Math.hypot(p.x - k.at.x, p.z - k.at.z) < 120 && p.y < 12 && !bots().list.some((b) => b.goal && b.goal.dump === k));
      return d ? { at: bots().nav.near(d.at.x, 0, d.at.z - 1.6 * d.side), dump: d, wait: 2 } : null;
    }

    update(dt, playing) {
      const { smoke, net, bots } = this.ctx;
      for (const d of this.list) {
        if (d.gone > 0 && (d.gone -= dt) <= 0) d.group.visible = true;
        if (!(d.fuse > 0)) continue;
        if (Math.random() < 0.7) smoke.spawn(d.at.clone().add(new THREE.Vector3(rand(-0.9, 0.9), rand(0, 0.7), rand(-0.5, 0.5))), new THREE.Vector3(rand(-0.3, 0.3), rand(1, 2.6), rand(-0.3, 0.3)), { size: rand(0.15, 0.5), life: rand(0.4, 1), color: Math.random() < 0.6 ? 0xff8a2a : 0x3a3632, opacity: 0.8, rise: 1 });
        if ((d.fuse -= dt) <= 0) this.blow(d);
      }
      if (!playing || !this.list.length || !net.session || !net.session.local) return;
      for (const bot of bots().list) {
        const d = !(bot.dead > 0) && bot.goal && bot.goal.dump;
        if (!d) continue;
        if (!this.ready(d)) bot.goal = null;
        else if (this.near(bot.player.position) === d) { this.start(d, bot.id, 0); bot.goal = null; }
      }
    }
  }
  console.assert(FUSE * 4 > BANG.radius && BACK > EMPTY, 'ammo dump: time to run away, and guns return before the next raid');

  FPS.ammoStack = stack;
  FPS.AmmoDumps = AmmoDumps;
})();
