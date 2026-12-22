// REALISTIC: LAST STAND – der Spieler (Blau) hält mit ein paar Kameraden eine Stellung gegen acht Wellen (Rot).
// Nur im Einzelspiel gegen Bots. Wer angreift, bleibt nach dem Tod liegen, bis die Welle ihn wieder hereinholt.
(() => {
  const { flat, clamp, rand } = FPS.util;
  const CFG = FPS.CONFIG.milsim.stand;
  const GONE = 1e6;   // Sekunden „tot“, bis diese Datei den Bot zurückholt
  const RED = 0;
  const RIFLES = ['kar', 'ak', 'smg', 'ar15', 'pump'];
  // dirs: aus wie vielen Richtungen · guns: Waffen der Angreifer · shells/smoke: Vorbereitung · armor: Panzerung der Hälfte
  const WAVES = [
    { name: 'PROBING ATTACK', dirs: 1, guns: ['kar', 'smg', 'ar15'] },
    { name: 'RIFLE ASSAULT', dirs: 1, guns: RIFLES },
    { name: 'SMOKE ASSAULT', dirs: 2, guns: ['smg', 'ak', 'p90', 'pump'], smoke: true },
    { name: 'ARTILLERY PREPARATION', dirs: 2, guns: ['ak', 'scar', 'lmg', 'famas'], shells: 12 },
    { name: 'SHOTGUN RUSH', dirs: 3, guns: ['pump', 'aa12', 'smg'] },
    { name: 'MARKSMEN AND MACHINE GUNS', dirs: 2, guns: ['dmr', 'sniper', 'mg42', 'ak'] },
    { name: 'SURROUNDED', dirs: 4, guns: ['ak', 'scar', 'lmg', 'val'], smoke: true },
    { name: 'FINAL ASSAULT', dirs: 4, guns: ['mg42', 'aa12', 'scar', 'ak'], shells: 16, armor: true }
  ];
  // NIGHT OF THE DEAD (undead.js): kinds statt guns, mehr Gegner, kürzere Wege
  const NIGHTS = [
    { name: 'SOMETHING IS OUT THERE', dirs: 1, kinds: ['walker'] },
    { name: 'THE HORDE', dirs: 3, kinds: ['walker'] },
    { name: 'RUNNERS', dirs: 2, kinds: ['walker', 'runner'] },
    { name: 'DO NOT LET THEM CLOSE', dirs: 3, kinds: ['walker', 'walker', 'bloater'] },
    { name: 'THE BIG ONES', dirs: 2, kinds: ['walker', 'walker', 'walker', 'brute'] },
    { name: 'THEY SMELL YOU', dirs: 4, kinds: ['runner'] },
    { name: 'CHAIN REACTION', dirs: 4, kinds: ['bloater', 'walker', 'bloater', 'runner'] },
    { name: 'BRUTE FORCE', dirs: 3, kinds: ['brute', 'runner', 'walker'] },
    { name: 'THE DEAD OF THE NIGHT', dirs: 4, kinds: ['walker', 'runner', 'runner', 'bloater', 'brute'] },
    { name: 'THE LAST HOUR BEFORE DAWN', dirs: 4, kinds: ['runner', 'walker', 'brute', 'bloater'] }
  ];
  const HORDE = 1.7;   // so viel mehr Untote als Soldaten je Welle
  const GIFTS = ['flamer', 'minigun', 'tesla', 'blunder', 'mgl', 'firework'];   // Waffen aus MAYHEM, jede für eine Welle
  /** Stärke der Welle n (ab 1), wenn foes Angreifer gleichzeitig auf dem Feld sein können. */
  const size = (n, foes) => Math.round((3 + 2 * n) * (0.6 + foes / 14));
  /** Kameraden des Spielers bei so vielen Bots. */
  const mates = (bots) => Math.min(CFG.mates, Math.floor(bots / 3));
  console.assert(NIGHTS.every((w) => w.kinds.every((k) => Object.hasOwn(FPS.Undead.KINDS, k))) && GIFTS.every((g) => FPS.milsim.CRAZY.includes(g)), 'laststand: nights');
  console.assert(WAVES.every((w, i) => w.guns.every((g) => Object.hasOwn(FPS.milsim.GUNS, g)) && size(i + 2, 7) > size(i + 1, 7)) && size(1, 1) > 0 && mates(1) === 0 && mates(25) === CFG.mates, 'laststand: waves');

  class LastStand {
    /** ctx: { scene, world, net, match, player, bots(), artillery, projectiles, sound } */
    constructor(ctx) {
      this.ctx = ctx;
      this.flag = this.banner();
      this.reset();
    }

    get active() { return this.ctx.match.holds; }
    get plan() { return this.ctx.match.undead.active ? NIGHTS : WAVES; }
    get waves() { return this.plan.length; }

    banner() {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 7, 6), flat(0x5c4630));
      pole.position.y = 3.5;
      this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1, 5, 1).translate(0.98, 0, 0), flat(0x3f6ea8, { side: THREE.DoubleSide }));
      g.add(pole, this.cloth);
      g.traverse((o) => { o.castShadow = true; });
      g.visible = false;
      this.ctx.scene.add(g);
      return g;
    }

    reset() {
      Object.assign(this, { wave: 0, queue: 0, pause: CFG.first, lives: CFG.lives, lost: 0, angles: [], shells: 0, shellWait: 0, warned: false, killed: 0, report: '' });
      this.flag.visible = false;
    }

    /** Vor dem ersten Einstieg: Stellung einrichten. */
    start() {
      this.reset();
      this.home = FPS.standAt(this.ctx.world);
      this.flag.position.copy(this.home);
      this.flag.visible = true;
      this.ctx.gift(null);
      if (this.plan === NIGHTS) this.ctx.match.log('AIM FOR THE HEAD · DO NOT LET THE FAT ONES COME CLOSE', true);
      this.ctx.match.log(`HOLD THE POSITION · ${this.waves} WAVES · ${CFG.lives} REINFORCEMENTS`, true);
    }

    /** IDs der Angreifer (Rot). */
    pickRed() {
      const { list } = this.ctx.bots();
      return list.slice(mates(list.length)).map((b) => b.id);
    }

    get foes() { return this.ctx.bots().list.filter((b) => this.ctx.match.teamOf(b.id) === RED); }
    get friends() { return this.ctx.bots().list.filter((b) => this.ctx.match.teamOf(b.id) !== RED); }
    /** So viele Gegner sind von der Welle noch übrig. */
    get left() { return this.queue + this.foes.filter((b) => !(b.dead > 0)).length; }

    // ---------- Einstieg ----------
    /** Freier Punkt am Rand der Stellung: [x, z, Blick nach außen, y]. */
    seat() {
      const { world, player } = this.ctx;
      for (let i = 0; i < 30; i++) {
        const a = rand(0, Math.PI * 2), r = rand(2, CFG.radius * 0.7);
        const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r, y = world.space.ground(x, this.home.y + 1.6, z);
        if (player.fits(x, y + 0.05, z)) return [x, z, Math.atan2(-Math.cos(a), -Math.sin(a)), y];
      }
      return [this.home.x + 1.5, this.home.z, 0, this.home.y];
    }

    /** Waffe eines Bots vor dem Einstieg. */
    arm(bot) {
      if (this.ctx.match.teamOf(bot.id) !== RED) return;
      const { guns, kinds } = this.plan[Math.max(0, this.wave - 1)];
      if (kinds) { bot.kind = kinds[Math.floor(Math.random() * kinds.length)]; return; }
      bot.weapon = guns[Math.floor(Math.random() * guns.length)];
    }

    /** Einstiegspunkt eines Bots: Verteidiger in der Stellung, Angreifer weit draußen und außer Sicht. */
    place(bot, nav) {
      const { match, bots } = this.ctx;
      const { home } = this;
      if (match.teamOf(bot.id) !== RED) {
        const [x, z, yaw, y] = this.seat();
        bot.player.yaw = yaw;
        return nav.at(nav.near(x, y, z));
      }
      if (this.wave && this.plan[this.wave - 1].armor && Math.random() < 0.5) { bot.body.plate = bot.body.helmet = CFG.plate; }
      const guards = bots().enemies(bot);
      const angle = this.angles[Math.floor(Math.random() * this.angles.length)] || 0;
      const reach = Math.min(this.plan === NIGHTS ? CFG.near : CFG.far, FPS.CONFIG.arena.half * 0.9);
      let best = null, least = Infinity;
      for (let i = 0; i < 60; i++) {
        const at = nav.at(nav.random());
        const d = Math.hypot(at.x - home.x, at.z - home.z);
        const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(at.z - home.z, at.x - home.x) - angle), Math.cos(Math.atan2(at.z - home.z, at.x - home.x) - angle)));
        const seen = guards.some((g) => !nav.blocked({ x: g.at.x, y: g.at.y + g.eye, z: g.at.z }, { x: at.x, y: at.y + 1.5, z: at.z }));
        const cost = Math.abs(d - reach) / 10 + turn * 4 + (d < CFG.near * (this.plan === NIGHTS ? 0.65 : 1) ? 50 : 0) + (seen ? 6 : 0);
        if (cost < least) { least = cost; best = at; }
      }
      bot.player.yaw = Math.atan2(best.x - home.x, best.z - home.z);
      return best;
    }

    /** Auftrag eines Bots: Angreifer stürmen die Stellung, Verteidiger halten den Ring. */
    goal(bot) {
      if (!this.active) return null;
      const { nav } = this.ctx.bots();
      const red = this.ctx.match.teamOf(bot.id) === RED;
      const a = rand(0, Math.PI * 2), r = red ? rand(0, CFG.radius * 0.8) : rand(CFG.radius * 0.5, CFG.radius * 1.15);
      const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r;
      const at = nav.near(x, this.ctx.world.space.ground(x, this.home.y + 1.6, z), z);
      return red ? { at, wait: rand(3, 7) } : { at, face: Math.atan2(-Math.cos(a), -Math.sin(a)), wait: rand(8, 16) };
    }

    /** Der Spieler will wieder einsteigen. true = keine Verstärkung mehr, das Match ist vorbei. */
    spent() {
      if (!this.active) return false;
      if (this.lives-- > 0) return false;
      this.lives = 0;
      this.over(false);
      return true;
    }

    over(won) {
      this.ctx.gift(null);
      const reached = won ? this.waves + 1 : this.wave, key = this.plan === NIGHTS ? 'kickback.dead' : 'kickback.stand';
      let best = 0;
      try { best = Number(localStorage.getItem(key)) || 0; localStorage.setItem(key, Math.max(best, reached)); } catch { /* Speicher gesperrt */ }
      const text = (n) => (n > this.waves ? 'ALL WAVES' : `WAVE ${n}`);
      this.report = `${won ? 'THE POSITION HELD' : this.lost >= 1 ? 'THE POSITION WAS OVERRUN' : 'NO REINFORCEMENTS LEFT'} · REACHED ${text(reached)} · ${this.killed} ${this.plan === NIGHTS ? 'UNDEAD' : 'ATTACKERS'} DOWN${best ? ` · BEST BEFORE: ${text(best)}` : ''}`;
      this.ctx.match.finish(won ? 'BLUE TEAM' : 'RED TEAM');
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      if (!this.active) { this.flag.visible = false; return; }
      const { match } = this.ctx;
      if (match.ending > 0) return;
      const { foes } = this;
      this.cloth.position.y = 6.3 - 4.6 * this.lost;
      this.cloth.rotation.y = Math.sin(match.since * 1.7) * 0.25;
      this.barrage(dt);
      if (this.pause > 0) {
        for (const b of foes) if (!(b.dead > 0)) this.bench(b);
        const before = Math.ceil(this.pause);
        this.pause -= dt;
        if (this.pause <= 0) return this.begin();
        if (Math.ceil(this.pause) !== before && before === 6) match.announce('GET READY');
        return;
      }
      // Reihen auffüllen, solange die Welle Nachschub hat
      const calm = GONE - (this.plan === NIGHTS ? 1 : CFG.refill);
      for (const b of foes) if (this.queue > 0 && b.dead > 0 && b.dead < calm) { this.queue--; this.ctx.bots().spawn(b); }
      for (const b of this.friends) if (b.dead > 0 && b.dead < GONE - CFG.back) this.ctx.bots().spawn(b);   // Kameraden kommen nach einer Weile von selbst zurück
      this.siege(dt, foes);
      if (match.mode && !(match.ending > 0) && this.left === 0) this.cleared();
    }

    /** Bot vom Feld nehmen, bis er gebraucht wird. */
    bench(bot) {
      bot.dead = GONE - CFG.refill;
      this.ctx.bots().state(bot);
    }

    begin() {
      const { match, sound, projectiles, world } = this.ctx;
      this.pause = 0;
      this.wave++;
      const w = this.plan[this.wave - 1];
      const first = rand(0, Math.PI * 2);
      this.angles = Array.from({ length: w.dirs }, (_, i) => first + i * Math.PI * 2 / w.dirs);
      this.queue = Math.round(size(this.wave, this.foes.length) * (w.kinds ? HORDE : 1));
      for (const b of this.foes) this.bench(b);
      for (const b of this.foes) b.dead -= 1;   // darf sofort herein
      match.announce(`WAVE ${this.wave}`);
      match.log(`${w.name} · ${this.queue} ${w.kinds ? 'UNDEAD' : 'ATTACKERS'} · FROM ${this.angles.map((a) => match.missions.where(this.edge(a)).split(' ').pop()).join(', ')}`, true);
      sound.siren();
      if (w.smoke) for (const a of this.angles) for (const side of [-0.35, 0.35]) {
        const x = this.home.x + Math.cos(a + side) * 24, z = this.home.z + Math.sin(a + side) * 24;
        projectiles.cloud(new THREE.Vector3(x, world.space.ground(x, 30, z), z));
      }
    }

    edge(a) { return this.home.clone().add(new THREE.Vector3(Math.cos(a) * 60, 0, Math.sin(a) * 60)); }

    /** Vorbereitungsfeuer: beginnt in der Pause vor der Welle. */
    barrage(dt) {
      const next = this.plan[this.wave];
      if (this.pause > 0 && this.pause < 13 && next && next.shells && !this.warned) {
        this.warned = true;
        this.shells = next.shells;
        this.shellWait = 3;
        this.ctx.match.announce('INCOMING – TAKE COVER');
        this.ctx.sound.siren();
      }
      if (this.shells <= 0 || (this.shellWait -= dt) > 0) return;
      this.shells--;
      this.shellWait = 0.6;
      const a = rand(0, Math.PI * 2), r = rand(5, 22);
      const { artillery } = this.ctx;
      artillery.drop(artillery.surface(this.home.x + Math.cos(a) * r, this.home.z + Math.sin(a) * r), 1.6, 'wild');
    }

    /** Stehen Angreifer in der Stellung und kein Verteidiger mehr, geht sie verloren. */
    siege(dt, foes) {
      const { match, player } = this.ctx;
      const inside = (p) => Math.hypot(p.x - this.home.x, p.z - this.home.z) < CFG.radius && Math.abs(p.y - this.home.y) < 6;
      const reds = foes.some((b) => !(b.dead > 0) && inside(b.player.position));
      const held = (!(match.dead > 0) && inside(player.position)) || this.friends.some((b) => !(b.dead > 0) && inside(b.player.position));
      const before = this.lost;
      this.lost = clamp(this.lost + (reds && !held ? dt / CFG.fall : held && !reds ? -dt / CFG.fall : 0), 0, 1);
      if (!before && this.lost) match.announce('POSITION OVERRUN');
      if (this.lost >= 1) this.over(false);
    }

    cleared() {
      const { match, sound } = this.ctx;
      if (this.wave >= this.waves) return this.over(true);
      this.pause = CFG.pause;
      this.warned = false;
      this.lost = 0;
      if (this.wave % 2 === 0) this.lives++;
      for (const b of this.friends) {
        if (b.dead > 0) this.ctx.bots().spawn(b);
        else { b.body.reset(100); b.hp = 100; b.frags = 2; }
      }
      match.announce(`WAVE ${this.wave} REPELLED`);
      match.log(`${CFG.pause} SECONDS TO THE NEXT WAVE · AMMO AND ARMOR DELIVERED${this.wave % 2 === 0 ? ' · +1 REINFORCEMENT' : ''}`, true);
      sound.streakReady();
      if (this.plan === NIGHTS) {   // jede zweite Pause ein Geschenk, das nach der nächsten Welle wieder weg ist
        this.ctx.gift(this.wave % 2 === 0 ? GIFTS[Math.floor(Math.random() * GIFTS.length)] : null);
      }
      if (!(match.dead > 0)) match.soldier.airdrop(CFG.points);
    }

    /** Ein Angreifer ist gefallen. */
    death(id) { if (this.active && this.ctx.match.teamOf(id) === RED) this.killed++; }

    // ---------- Anzeige ----------
    get text() {
      const state = this.pause > 0 ? `NEXT ${Math.ceil(this.pause)}s` : `${this.left} LEFT`;
      return `\nWAVE ${this.wave}/${this.waves} · ${state} · RESERVES ${this.lives}${this.lost > 0 ? ` · POSITION LOST ${Math.round(this.lost * 100)}%` : ''}`;
    }

    get lines() {
      if (!this.active || !this.home) return '';
      const { missions } = this.ctx.match;
      const up = this.friends;
      let out = `\nPOSITION   ${missions.where(this.home)}\nMATES      ${up.filter((b) => !(b.dead > 0)).length} / ${up.length}`;
      // Die letzten zwei verraten sich, sonst sucht man sie ewig
      if (this.pause <= 0 && this.left <= 2) for (const b of this.foes) if (!(b.dead > 0)) out += `\nLAST ENEMY ${missions.where(b.player.position)}`;
      return out;
    }
  }

  /** Mitte der Stellung auf der geladenen Map. */
  FPS.standAt = (world) => {
    const map = FPS.MAPS[world.map];
    const [x, z, y] = map.stand || map.zone;
    return new THREE.Vector3(x, world.terrain ? world.space.floor(x, z) : world.space.ground(x, y + 1.6, z), z);
  };

  /** Befestigung, die nur für diesen Modus gebaut wird: Sandsackring mit vier Lücken, zwei MGs, Panzersperren und Draht davor. */
  FPS.fortify = (w) => {
    const home = FPS.standAt(w);
    const ground = (x, z) => (w.terrain ? w.space.floor(x, z) : w.space.ground(x, home.y + 1.6, z));
    const k = FPS.warkit.kit(w, 77, ground);
    const free = (x, z, r) => {
      const y = ground(x, z);
      return Math.abs(y - home.y) < 1.7 && !w.colliders.some((b) => b.max.y > y + 0.5 && b.min.y < y + 1.8 && b.max.x > x - r && b.min.x < x + r && b.max.z > z - r && b.min.z < z + r);
    };
    const R = CFG.radius, spots = [];
    for (let i = 0; i < 28; i++) {
      if (i % 7 === 3) continue;   // Lücken zum Hinein- und Hinauskommen
      const a = (i + 0.5) / 28 * Math.PI * 2, x = home.x + Math.cos(a) * R, z = home.z + Math.sin(a) * R;
      if (free(x, z, 0.75)) spots.push([x, z, a]);
    }
    for (const [x, z, a] of spots) {
      const flatWay = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
      k.bags(x, z, flatWay ? 0.75 : 1.7, flatWay ? 1.7 : 0.75, 1.12);
      w.posts.push([x - Math.cos(a) * 1.1, z - Math.sin(a) * 1.1, ground(x - Math.cos(a) * 1.1, z - Math.sin(a) * 1.1), Math.atan2(-Math.cos(a), -Math.sin(a)), 1]);
    }
    for (const s of [1, -1]) {
      const x = home.x + 1.6 * s, z = home.z - (R - 2.4) * s;
      if (free(x, z, 0.6)) w.mgs.push([x, ground(x, z), z, s > 0 ? 0 : Math.PI]);
    }
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + 0.2, x = home.x + Math.cos(a) * (R + 8), z = home.z + Math.sin(a) * (R + 8);
      if (free(x, z, 1.2)) k.hedgehog(x, z);
    }
  };

  FPS.LastStand = LastStand;
})();
