// Spielzeug auf FRONTLINE, nur in den Spaßmodi (MODES mit fun): Menschenkanonen, Zeppelin, Fußballplatz im Niemandsland, Riesenminen und Grammophone.
// Wer etwas auslöst, schickt 'toy'; Tore, Absturz und Balllage gibt der Host mit 'toys' vor. Schaden rechnet jeder für sich, der lokale Host auch für Bots.
(() => {
  const { flat, rand, clamp } = FPS.util;
  const { TOP, CANNONS } = FPS.frontline;
  const CANNON = { wait: 5, reach: 3.4, up: 28, radius: 5, damage: 90, launchSpeed: 18, launchLift: 9, shockwaveTime: 0.4, debris: 40, soft: true };
  const MINE = { wait: 80, fuse: 4.5, radius: 17, damage: 420, launchSpeed: 26, launchLift: 30, shockwaveTime: 0.9, debris: 170, through: true };
  const ZEP = { hp: 1500, height: 31, lap: 140, bombs: 8, fall: 6, back: 75, radius: 16, damage: 320, launchSpeed: 24, launchLift: 16, shockwaveTime: 0.9, debris: 160 };
  const BALL = { r: 0.45, gravity: 13, reset: 7, lost: 45 };
  const GOAL = { x: 7, z: 20.5, wide: 4, high: 2.7, deep: 2 };   // Süden; der Norden ist gespiegelt
  const REWARD = 3;          // Punkte für ein Tor oder den Zeppelin, wo Kills zählen
  const DRAG = 0.45;         // so schnell verliert ein Fliegender Schwung (player.js)
  // Galop infernal (Offenbach, 1858): [Halbton über C, Länge]
  const TUNE = [[0, 4], [2, 1], [5, 1], [4, 1], [2, 1], [7, 2], [7, 2], [7, 1], [9, 1], [4, 1], [5, 1], [2, 2], [2, 2], [2, 1], [5, 1], [4, 1], [2, 1], [0, 1], [12, 1], [11, 1], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1]];
  const PLAY = 26, DANCE = 9;
  const UP = new THREE.Vector3(0, 1, 0);
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const round = (v) => Math.round(v * 100) / 100;
  const numbers = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);

  /** Schub, mit dem man bei Startgeschwindigkeit up genau reach Meter weit fliegt. */
  const thrust = (reach, up, gravity) => reach * DRAG / (1 - Math.exp(-DRAG * 2 * up / gravity));
  /** Lage des Zeppelins: eine Acht über dem Niemandsland. */
  const course = (t) => { const a = t / ZEP.lap * Math.PI * 2; return vec(Math.cos(a) * 80, ZEP.height + Math.sin(a * 3) * 1.5, Math.sin(a * 2) * 15); };
  /** In welchem Tor liegt der Ball? 0 = Süden (Rot), 1 = Norden, -1 = keins. */
  const goalAt = (x, y, z) => [1, -1].findIndex((s) => z * s > GOAL.z + BALL.r && z * s < GOAL.z + GOAL.deep + 1 && Math.abs(x * s - GOAL.x) < GOAL.wide && y < TOP + GOAL.high);
  {
    let x = 0, v = thrust(80, 28, 20);
    for (let t = 0; t < 2.8; t += 0.01) { x += v * 0.01; v *= Math.exp(-DRAG * 0.01); }
    console.assert(Math.abs(x - 80) < 1.5 && goalAt(7, 2, 21.5) === 0 && goalAt(-7, 2, -21.5) === 1 && goalAt(0, 2, 0) === -1 && TUNE.reduce((n, [, l]) => n + l, 0) === 32, 'frontline-fun: numbers');
  }

  class FrontlineFun {
    /** ctx: { scene, world, net, match, player, bots(), artillery, mayhem, explosions, smoke, debris, fire, sound, rig, camera, tactics } */
    constructor(ctx) {
      this.ctx = ctx;
      this.on = false;
      this.label = document.getElementById('toy');
      this.group = new THREE.Group();
      this.group.visible = false;
      ctx.scene.add(this.group);
      this.build();
      this.clear();
    }

    part(parent, geometry, color, x = 0, y = 0, z = 0, turn = [0, 0, 0]) {
      const mesh = new THREE.Mesh(geometry, color.isMaterial ? color : flat(color));
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    }

    build() {
      const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
      const C = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
      const add = (...a) => this.part(this.group, ...a);
      // Kanonen: rot-weißes Zirkusrohr auf Rädern
      this.cannons = [1, -1].flatMap((s) => CANNONS.map(([x, z]) => {
        const root = new THREE.Group();
        root.position.set(s * x, TOP, s * z);
        root.rotation.y = s > 0 ? 0 : Math.PI;
        this.group.add(root);
        for (const k of [-1, 1]) { this.part(root, C(0.75, 0.75, 0.18, 12), 0x6d5236, k * 1.05, 0.75, 0.2, [0, 0, Math.PI / 2]); this.part(root, C(0.2, 0.2, 0.26, 8), 0xffd32a, k * 1.05, 0.75, 0.2, [0, 0, Math.PI / 2]); }
        this.part(root, B(1.9, 0.3, 1.5), 0x4c3a27, 0, 0.7, 0.2);
        const tube = new THREE.Group();
        tube.position.set(0, 1.1, 0.3);
        tube.rotation.x = -Math.PI / 2 + 0.8;
        root.add(tube);
        for (let i = 0; i < 6; i++) this.part(tube, C(0.62 + (i === 5 ? 0.1 : 0), 0.62, 0.5, 12), i % 2 ? 0xf5f0e0 : 0xd63a2f, 0, 0.1 + i * 0.5, 0);
        this.part(tube, C(0.5, 0.5, 0.04, 12), 0x141414, 0, 2.87, 0);
        return { at: vec(s * x, TOP, s * z), side: s, yaw: s > 0 ? 0 : Math.PI, root, tube, wait: 0 };
      }));
      // Riesenminen: Zündkasten in der zweiten Linie, die Ladung liegt unter der MG-Stellung gegenüber
      this.mines = [1, -1].map((s) => {
        const plunger = vec(s * 12, 0, s * 62.5);
        add(B(0.6, 0.55, 0.5), 0x8a2f24, plunger.x, 0.28, plunger.z);
        const bar = add(B(0.07, 0.6, 0.07), 0x24272b, plunger.x, 0.75, plunger.z);
        bar.add(new THREE.Mesh(B(0.55, 0.08, 0.08), flat(0xffd32a)));
        bar.children[0].position.y = 0.3;
        const at = vec(s * 41, TOP, s * -26);
        for (const k of [-1, 1]) {
          add(B(0.1, 1.7, 0.1), 0x4c3a27, at.x + k * 4.2, TOP + 0.85, at.z + s * 3);
          add(B(0.9, 0.6, 0.06), 0xd63a2f, at.x + k * 4.2, TOP + 1.6, at.z + s * 3);
          add(B(0.3, 0.3, 0.08), 0xf5f0e0, at.x + k * 4.2, TOP + 1.63, at.z + s * 3);
        }
        return { side: s, plunger, bar, at, wait: 0, fuse: 0, by: null };
      });
      // Grammophone in den Unterständen
      this.players = [1, -1].map((s) => {
        const at = vec(s * -58, 0, s * 62.6);
        add(B(0.8, 0.7, 0.6), 0x6d5236, at.x, 0.35, at.z);
        add(C(0.26, 0.26, 0.05, 14), 0x141414, at.x, 0.74, at.z);
        const horn = add(new THREE.ConeGeometry(0.3, 0.6, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9a83a, flatShading: true, side: THREE.DoubleSide }), at.x + 0.1, 1.08, at.z, [0.5, 0, 2.5]);
        return { at, horn, time: 0, note: 0, next: 0, beat: 0 };
      });
      // Fußballplatz: Linien aus Kreide, Tore, Eckfahnen
      const chalk = (x, z, w, d) => add(B(w, 0.02, d), 0xe8e4d8, x, TOP + 0.01, z).castShadow = false;
      for (const s of [1, -1]) {
        chalk(s * 13, 0, 0.14, 41);
        chalk(0, s * GOAL.z, 26, 0.14);
        for (const e of [-1, 1]) { chalk(s * (GOAL.x + e * 5.9), s * 17, 0.12, 7); add(B(0.06, 1.5, 0.06), 0xf5f0e0, e * 13, TOP + 0.75, s * GOAL.z); add(B(0.5, 0.32, 0.03), s > 0 ? 0xff4757 : 0x1e90ff, e * 13 - e * 0.27, TOP + 1.32, s * GOAL.z); }
        chalk(s * GOAL.x, s * 13.5, 11.9, 0.12);
        const [gx, gz] = [s * GOAL.x, s * GOAL.z];
        for (const e of [-1, 1]) {
          add(B(0.16, GOAL.high, 0.16), 0xf5f5f5, gx + e * GOAL.wide, TOP + GOAL.high / 2, gz);
          add(B(0.1, GOAL.high * 0.8, 0.1), 0xcfcfcf, gx + e * GOAL.wide, TOP + GOAL.high * 0.4, gz + s * GOAL.deep);
        }
        add(B(GOAL.wide * 2 + 0.16, 0.16, 0.16), 0xf5f5f5, gx, TOP + GOAL.high, gz);
        const net = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
        for (let i = 0; i <= 10; i++) add(B(0.03, GOAL.high * 0.8, 0.03), net, gx - GOAL.wide + i * 0.8, TOP + GOAL.high * 0.4, gz + s * GOAL.deep);
        for (let i = 0; i < 4; i++) add(B(GOAL.wide * 2, 0.03, 0.03), net, gx, TOP + 0.3 + i * 0.6, gz + s * GOAL.deep);
      }
      this.ball = { mesh: new THREE.Group(), at: vec(0, 0, 0), v: vec(0, 0, 0), last: null, still: 0, out: 0, dead: 0 };
      const leather = new THREE.Mesh(new THREE.IcosahedronGeometry(BALL.r, 1), flat(0xf5f0e0));
      leather.castShadow = true;
      leather.userData = { toy: 'ball', roll: true };
      this.ball.mesh.add(leather);
      for (const p of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) this.part(this.ball.mesh, B(0.26, 0.26, 0.26), 0x24201c, ...p.map((v) => v * 0.34));
      this.ball.skin = leather;
      this.group.add(this.ball.mesh);
      // Zeppelin mit Glubschaugen
      const ship = this.ship = new THREE.Group();
      this.group.add(ship);
      const hull = this.hull = this.part(ship, new THREE.SphereGeometry(5, 14, 10), 0xd8cfb6);
      hull.scale.set(1, 1, 3.4);
      hull.userData = { toy: 'zep', roll: true };
      for (const z of [-9, 0, 9]) { const r = 5.06 * Math.sqrt(1 - (z / 17) ** 2); this.part(ship, C(r, r, 1, 14), 0xa8443a, 0, 0, z, [Math.PI / 2, 0, 0]); }
      for (const [w, h, x, y] of [[0.3, 5, 0, 4], [0.3, 5, 0, -4], [5, 0.3, 4, 0], [5, 0.3, -4, 0]]) this.part(ship, B(w, h, 4), 0xa8443a, x, y, 14);
      this.part(ship, B(2.2, 1.7, 7), 0x6d5236, 0, -5.7, -1);
      this.part(ship, B(2.25, 0.6, 5.6), 0xffe9a8, 0, -5.5, -1);
      for (const x of [-1, 1]) {
        this.part(ship, new THREE.IcosahedronGeometry(1.3, 1), 0xffffff, x * 1.9, 1.4, -14.6);
        this.part(ship, new THREE.IcosahedronGeometry(0.6, 1), 0x141414, x * 1.9 + 0.2, 1.2, -15.7);
      }
      this.part(ship, B(3.4, 0.5, 0.6), 0x3a2a1c, 0, -0.9, -16.4);   // Schnurrbart
      this.props = [-1, 1].map((x) => { this.part(ship, C(0.5, 0.5, 1.8, 8), 0x4a5058, x * 3.4, -4.2, 3, [Math.PI / 2, 0, 0]); return this.part(ship, B(3, 0.24, 0.1), 0x24272b, x * 3.4, -4.2, 4.1); });
      // Zielkreis der Kanone
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffd32a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
      this.ring.rotation.x = -Math.PI / 2;
      this.ring.renderOrder = 998;
      this.ring.scale.setScalar(CANNON.radius * 0.6);
      this.group.add(this.ring);
    }

    /** Gehört das Spielzeug zu dieser Map und diesem Modus? In den ernsten Kriegsmodi nicht. */
    get wanted() { return this.ctx.world.mapId === 'frontline' && this.ctx.match.fun; }

    /** Nach jedem Laden einer Map. */
    load() {
      const { world } = this.ctx;
      this.on = this.group.visible = this.wanted;
      this.clear();
      if (!this.on) return;
      const block = (x, y, z, w, h, d) => { const box = new THREE.Box3(vec(x - w / 2, y, z - d / 2), vec(x + w / 2, y + h, z + d / 2)); box.wire = true; world.colliders.push(box); };
      for (const c of this.cannons) block(c.at.x, TOP, c.at.z, 1.8, 1.5, 1.6);
      for (const s of [1, -1]) for (const e of [-1, 1]) block(s * GOAL.x + e * GOAL.wide, TOP, s * GOAL.z, 0.2, GOAL.high, 0.2);
      world.solids.push(this.ball.skin, this.hull);
    }

    /** Alles auf Anfang: neue Map oder neues Match. */
    clear() {
      for (const c of this.cannons) { c.wait = 0; c.root.rotation.y = c.yaw; }
      for (const m of this.mines) { m.wait = 20; m.fuse = 0; }   // nicht gleich zum Start
      for (const g of this.players) g.time = 0;
      this.flights = [];
      this.rockets = [];
      this.goals = [0, 0];
      this.pressed = new Map();
      this.zep = { hp: ZEP.hp, down: 0, back: 0, bomb: 1, at: vec(0, 60, 0), from: null, by: null, told: 1, sync: 0 };
      this.kickoff();
      this.ring.visible = false;
      this.show('');
    }

    kickoff() { Object.assign(this.ball, { last: null, still: 0, out: 0, dead: 0 }); this.ball.at.set(0, 3, 0); this.ball.v.set(0, 0, 0); }

    get host() { const { session } = this.ctx.net; return !!session && session.mode !== 'join'; }
    get me() { return this.ctx.net.peer && this.ctx.net.peer.id; }
    get time() { return this.ctx.match.mode ? this.ctx.match.since : performance.now() / 1000; }
    /** by: Bot (Objekt oder ID), wenn es nicht der Spieler war. */
    send(w, data = {}, by = null) { this.ctx.bots().post(by, { e: 'toy', w, ...data }); }
    tell(w, data = {}) { this.ctx.net.event({ e: 'toys', w, ...data }); }
    who(id) { return id === this.me ? 'YOU' : this.ctx.match.nameOf(id); }
    far(at) { return at.distanceTo(this.ctx.camera.position); }

    /** Punkte für etwas Großes, das kein Kill ist. Jeder schreibt nur die eigenen gut, der Host auch die der Bots. */
    award(id) {
      const { match, net, tactics, bots } = this.ctx;
      const counts = match.mode === 'mad';
      if (id && id === this.me) { if (counts) net.score += REWARD; tactics.earn(REWARD); }
      const bot = net.hosting && bots().byId(id);
      if (bot && counts) bot.score += REWARD;
    }

    // ---------- Kanonen ----------
    /** Blickrichtung → Flugrichtung und Weite. */
    aim(c, yaw, pitch) {
      const off = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw));
      const turn = c.yaw + clamp(off, -1.1, 1.1);
      const reach = clamp(76 + pitch * 90, 40, 125);
      return { turn, reach, dir: vec(-Math.sin(turn), 0, -Math.cos(turn)) };
    }

    launch(c, body, by, turn, reach) {
      const dir = vec(-Math.sin(turn), 0, -Math.cos(turn));
      const { up } = CANNON;
      body.halt();
      body.position.copy(c.at).addScaledVector(dir, 2).setY(TOP + 3);
      body.velocity.set(0, up, 0);
      body.knock.copy(dir).multiplyScalar(thrust(reach, up, FPS.CONFIG.player.gravity));
      body.onGround = false;
      body.launched = true;
      this.flights.push({ body, by, time: 0, puff: 0 });
      this.boom(c, turn);
      this.send('cannon', { p: this.cannons.indexOf(c), d: round(turn) }, by);
      if (by === 'me') { this.ctx.rig.addShake(0.8); this.ctx.rig.fovKick = Math.max(this.ctx.rig.fovKick, 18); this.ring.visible = false; }
    }

    boom(c, turn) {
      const { sound, smoke } = this.ctx;
      c.wait = CANNON.wait;
      c.root.rotation.y = turn;
      sound.place(c.at, () => sound.cannon(this.far(c.at)));
      const dir = vec(-Math.sin(turn), 1, -Math.cos(turn)).normalize();
      const from = c.at.clone().addScaledVector(dir, 3);
      for (let i = 0; i < 34; i++) smoke.spawn(from, dir.clone().multiplyScalar(rand(3, 15)).add(vec(rand(-2, 2), rand(-1, 2), rand(-2, 2))), { size: rand(0.3, 0.9), life: rand(0.5, 1.6), color: i < 9 ? 0xffb347 : 0xe8e4dc, opacity: 0.7, rise: 0.6 });
    }

    impact(at) {
      const { explosions, sound } = this.ctx;
      explosions.spawn(at, UP, CANNON);
      sound.place(at, () => sound.explosion(this.far(at) + 15));
    }

    fly(dt) {
      const { match, smoke, bots } = this.ctx;
      this.flights = this.flights.filter((f) => {
        const { body, by } = f;
        const dead = by === 'me' ? match.dead > 0 : by.dead > 0;
        f.time += dt;
        if (dead || f.time > 9) return false;
        if ((f.puff -= dt) <= 0) { f.puff = 0.04; smoke.spawn(body.position.clone().setY(body.position.y + 0.8), vec(0, 0, 0), { size: rand(0.2, 0.45), life: 1.2, color: 0xe8e4dc, opacity: 0.5, rise: 0.2 }); }
        if (f.time < 0.3 || !body.onGround) return true;
        const at = body.position.clone().setY(body.position.y + 0.4);
        this.impact(at);
        if (by === 'me') match.blast(at, CANNON, CANNON.damage, 'cannon'); else { bots().blast(by, at, CANNON, CANNON.damage, 'cannon'); by.goal = null; }
        this.send('land', { a: at.toArray().map(round) }, by);
        return false;
      });
    }

    // ---------- Riesenminen ----------
    press(m, by) {
      const { match, sound } = this.ctx;
      m.wait = MINE.wait;
      m.fuse = MINE.fuse;
      m.by = by;
      sound.siren();
      match.log(`☠ THE MINE UNDER THE ${m.side > 0 ? 'NORTH' : 'SOUTH'} TRENCH IS LIT – RUN!`);
    }

    blow(m) {
      const { explosions, smoke, debris, sound, rig, mayhem } = this.ctx;
      const at = m.at.clone();
      explosions.spawn(at, UP, MINE);
      const far = this.far(at);
      sound.place(at, () => sound.doom(far));
      rig.addShake(2.2 * Math.max(0.15, 1 - far / 110));
      for (let i = 0; i < 90; i++) {   // Erdsäule
        const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 8;
        const from = vec(at.x + Math.cos(a) * r, TOP, at.z + Math.sin(a) * r);
        const v = vec(Math.cos(a) * rand(1, 8), rand(16, 42) * (1 - r / 14), Math.sin(a) * rand(1, 8));
        if (i % 2) debris.spawn(from, v, rand(0.3, 1.1), [0x5b4c38, 0x4f4230, 0x6e5d45][i % 3], rand(2.5, 4.5));
        else smoke.spawn(from, v.multiplyScalar(0.7), { size: rand(1.6, 3.6), life: rand(2, 4.5), color: i % 4 ? 0x5a4a36 : 0x3a3026, opacity: 0.75, rise: 0.2 });
      }
      mayhem.zap(vec(at.x, TOP * 0.6, at.z), MINE, MINE.damage, 'umine', m.by);
    }

    // ---------- Grammophon ----------
    play(g) { g.time = g.time > 0 ? 0 : PLAY; g.note = g.next = g.beat = 0; }

    music(dt) {
      const { sound, net, bots } = this.ctx;
      for (const g of this.players) {
        if (!(g.time > 0)) continue;
        g.time -= dt;
        g.next -= dt;
        const loud = clamp(1 - this.far(g.at) / 48, 0, 1);
        if (g.next <= 0) {
          const [tone, length] = TUNE[g.note++ % TUNE.length];
          g.next += length * 0.13;
          const from = 523 * 2 ** (tone / 12);
          if (loud > 0.03) sound.place(g.at, () => { sound.tone({ wave: 'square', from, duration: length * 0.12, gain: 0.09 * loud }); sound.tone({ wave: 'triangle', from: from / 2, duration: length * 0.12, gain: 0.12 * loud }); });
        }
        g.horn.scale.setScalar(1 + Math.max(0, Math.sin(g.time * 12)) * 0.12);
        if ((g.beat -= dt) > 0) continue;
        g.beat = 0.52;
        const close = (at) => Math.hypot(at.x - g.at.x, at.z - g.at.z) < DANCE && Math.abs(at.y - g.at.y) < 3;
        for (const remote of net.remotes.values()) if (close(remote.group.position)) remote.spin = 0.5;   // net.js lässt die Figur hüpfen und kreiseln
        if (net.hosting) for (const bot of bots().list) if (!(bot.dead > 0) && close(bot.player.position)) bot.cooldown = Math.max(bot.cooldown, 0.6);   // wer tanzt, schießt nicht
      }
    }

    // ---------- Fußball ----------
    /** Neue Bewegung des Balls. by: wer ihn zuletzt berührt hat. */
    push(v, by) {
      const { ball } = this;
      ball.v.copy(v).clampLength(0, 34);
      ball.last = by || ball.last;
      ball.still = 0;
      this.ctx.sound.place(ball.at, () => this.ctx.sound.thump(this.far(ball.at) + 25));
      this.send('ball', { a: [...ball.at.toArray(), ...ball.v.toArray()].map(round), to: ball.last || undefined });
    }

    touch(body, id, bot) {
      const { ball } = this;
      const p = body.position;
      const away = vec(ball.at.x - p.x, 0, ball.at.z - p.z);
      if (ball.dead > 0 || away.length() > 1.05 || ball.at.y < p.y - 0.4 || ball.at.y > p.y + 2.1 || this.time - (this.pressed.get(id) ?? -9) < 0.3) return;
      this.pressed.set(id, this.time);
      const speed = Math.hypot(body.velocity.x, body.velocity.z);
      if (bot) {   // Bots dribbeln auf das Tor der anderen zu
        const s = this.ctx.match.teams && this.ctx.match.teamOf(id) === 0 ? -1 : 1;
        away.set(s * GOAL.x - ball.at.x, 0, s * (GOAL.z + 1) - ball.at.z).normalize().applyAxisAngle(UP, rand(-0.3, 0.3));
      } else away.normalize().multiplyScalar(0.6).add(vec(body.velocity.x, 0, body.velocity.z).multiplyScalar(1 / Math.max(1, speed))).normalize();
      this.push(away.multiplyScalar(5 + speed * 1.3).setY(3.4), id);
    }

    /** V neben dem Ball: Schuss in Blickrichtung. */
    strike() {
      const { player } = this.ctx;
      if (this.ball.dead > 0 || this.ball.at.distanceTo(player.position.clone().setY(player.position.y + 0.8)) > 2.6) return;
      this.push(vec(-Math.sin(player.yaw) * 20, 6 + Math.max(0, player.pitch) * 14, -Math.cos(player.yaw) * 20), this.me);
      this.pressed.set(this.me, this.time);
    }

    /** Hält etwas den Ball an dieser Stelle auf? Stufen bis 45 cm rollt er hoch. */
    walled(x, y, z) {
      const low = y - BALL.r;
      return this.ctx.world.space.near(x - BALL.r, z - BALL.r, x + BALL.r, z + BALL.r).some((b) => b.max.y > low + 0.45 && b.min.y < y + BALL.r);
    }

    roll(dt) {
      const { ball } = this;
      const { world, match, mayhem } = this.ctx;
      const { at, v, mesh } = ball;
      if (match.mode) mayhem.bodies((p) => {
        const mine = p === this.ctx.player;
        const bot = mine ? null : this.ctx.bots().list.find((b) => b.player === p);
        if (mine || bot) this.touch(p, mine ? this.me : bot.id, bot);
      });
      const steps = Math.max(1, Math.ceil(v.length() * dt / 0.25)), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of ['x', 'z']) {
          at[axis] += v[axis] * h;
          if (this.walled(at.x, at.y, at.z)) { at[axis] -= v[axis] * h; v[axis] *= -0.55; }
        }
        v.y -= BALL.gravity * h;
        at.y += v.y * h;
        const floor = world.space.ground(at.x, at.y + 0.15, at.z) + BALL.r;
        if (at.y < floor) { at.y = floor; v.y = v.y < -2 ? -v.y * 0.5 : 0; }
      }
      const rolling = v.y === 0 ? Math.exp(-0.7 * dt) : 1;
      v.x *= rolling; v.z *= rolling;
      const pace = Math.hypot(v.x, v.z);
      if (pace > 0.2) mesh.rotateOnWorldAxis(vec(v.z / pace, 0, -v.x / pace), pace * dt / BALL.r);
      mesh.position.copy(at);
      mesh.visible = !(ball.dead > 0);
      mesh.updateMatrixWorld(true);
      if (ball.dead > 0) { if ((ball.dead -= dt) <= 0) this.kickoff(); return; }
      if (!this.host || !match.mode || match.ending > 0) return;
      const inside = goalAt(at.x, at.y, at.z);
      if (inside >= 0) {   // im Tor von Rot trifft Blau und umgekehrt
        const by = ball.last && (!match.teams || match.teamOf(ball.last) === 1 - inside) ? ball.last : undefined;
        this.scored(1 - inside, by);
        this.tell('goal', { p: 1 - inside, by });
        return;
      }
      ball.still += dt;
      ball.out = Math.abs(at.x) > 15 || Math.abs(at.z) > 24 ? ball.out + dt : 0;
      if (ball.out > BALL.reset || (ball.still > BALL.lost && Math.hypot(at.x, at.z) > 6)) { this.kickoff(); this.tell('kickoff'); }
      if ((ball.sync = (ball.sync || 0) - dt) <= 0) { ball.sync = 2; if (pace > 0.3) this.tell('ball', { a: [...at.toArray(), ...v.toArray()].map(round) }); }
    }

    scored(team, by) {
      const { match, sound, net } = this.ctx;
      this.goals[team]++;
      this.ball.dead = 3;
      const [red, blue] = this.goals;
      match.log(`⚽ GOAL! ${by ? `${this.who(by)} SCORED · ` : ''}RED ${red} : ${blue} BLUE`);
      sound.streakReady();
      this.award(by);
      for (let i = 0; i < 7; i++) this.rockets.push({ time: i * 0.35, at: vec(this.ball.at.x + rand(-9, 9), TOP + rand(9, 16), this.ball.at.z + rand(-6, 6)), color: team ? 0x4db2ff : 0xff5a6a });
      // Das Team, das trifft, bekommt Munition und Leben
      if (!(match.dead > 0) && match.teams && this.me && match.teamOf(this.me) === team) { if (match.sim) match.soldier.resupply(); else match.hp = Math.max(match.hp, 100); }
    }

    fireworks(dt) {
      const { smoke, sound } = this.ctx;
      this.rockets = this.rockets.filter((r) => {
        if ((r.time -= dt) > 0) return true;
        for (let i = 0; i < 26; i++) smoke.spawn(r.at, vec(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(5, 9)), { size: rand(0.12, 0.24), life: rand(0.7, 1.3), color: i % 4 ? r.color : 0xfff0a0, opacity: 1, rise: -1.5 });
        sound.place(r.at, () => sound.thump(this.far(r.at) + 30));
        return false;
      });
    }

    // ---------- Zeppelin ----------
    /** Treffer sammeln; heruntergeholt wird er vom Host. */
    wound(damage, by) {
      const { zep } = this;
      if (zep.down > 0 || zep.back > 0 || !this.ctx.match.mode) return;
      zep.hp -= damage;
      const left = Math.ceil(Math.max(0, zep.hp) / ZEP.hp * 4);
      if (left < Math.ceil(zep.told * 4) && zep.hp > 0) { zep.told = left / 4; this.ctx.match.log(`ZEPPELIN AT ${left * 25}%`); }
      if (zep.hp > 0 || !this.host) return;
      const a = zep.at.toArray().map(round);
      this.drop(a, by);
      this.tell('down', { a, by: by || undefined });
    }

    drop(a, by) {
      const { zep } = this;
      const { match, sound } = this.ctx;
      Object.assign(zep, { down: ZEP.fall, from: vec(...a), by });
      this.solid(false);
      match.log(`${by ? this.who(by) : 'A BLAST'} SHOT DOWN THE ZEPPELIN!`);
      sound.siren();
      this.award(by);
    }

    solid(on) {
      const { solids } = this.ctx.world;
      const i = solids.indexOf(this.hull);
      if (on && i < 0) solids.push(this.hull);
      if (!on && i >= 0) solids.splice(i, 1);
    }

    sail(dt) {
      const { zep, ship } = this;
      const { smoke, match, artillery, explosions, sound, rig, mayhem, fire } = this.ctx;
      const { time } = this;
      for (const p of this.props) p.rotation.z += dt * 14;
      if (zep.back > 0) {
        ship.visible = false;
        if ((zep.back -= dt) <= 0) { Object.assign(zep, { hp: ZEP.hp, told: 1, bomb: Math.floor(time / ZEP.bombs) + 1 }); this.solid(true); }
        return;
      }
      ship.visible = true;
      if (zep.down > 0) {
        zep.down -= dt;
        const k = 1 - Math.max(0, zep.down) / ZEP.fall;
        ship.position.copy(zep.from).setY(THREE.MathUtils.lerp(zep.from.y, TOP + 3, k * k));
        ship.rotation.x = -0.5 * k;
        ship.rotation.z += dt * 0.12;
        for (let i = 0; i < 3; i++) smoke.spawn(ship.position.clone().add(vec(rand(-4, 4), rand(-2, 5), rand(-4, 4))), vec(rand(-1, 1), rand(2, 6), rand(-1, 1)), { size: rand(0.8, 2.2), life: rand(0.6, 1.8), color: [0xffb52e, 0xff7a1a, 0x2b2826][i], opacity: 0.8, rise: 2 });
        if (zep.down > 0) return;
        const at = ship.position.clone().setY(TOP + 0.5);
        explosions.spawn(at, UP, ZEP);
        const far = this.far(at);
        sound.place(at, () => { sound.explosion(far); sound.doom(far + 60); });
        rig.addShake(1.8 * Math.max(0, 1 - far / 90));
        mayhem.zap(at, ZEP, ZEP.damage, 'zep', zep.by);
        for (let i = 0; i < 6; i++) fire.add(vec(at.x + rand(-7, 7), TOP, at.z + rand(-7, 7)), zep.by || 'wild', 14);
        zep.back = ZEP.back;
        return;
      }
      zep.at.copy(course(time));
      const ahead = course(time + 1);
      ship.position.copy(zep.at);
      ship.rotation.set(Math.sin(time * 0.7) * 0.03, Math.atan2(zep.at.x - ahead.x, zep.at.z - ahead.z), Math.sin(time * 0.5) * 0.04);
      ship.updateMatrixWorld(true);
      if (!match.mode || match.ending > 0) return;
      // Bomben nach der Match-Uhr: jeder rechnet dieselben Stellen aus
      const n = Math.floor(time / ZEP.bombs);
      if (n < zep.bomb) return;
      zep.bomb = n + 1;
      const under = course(n * ZEP.bombs);
      const spot = artillery.surface(under.x + Math.sin(n * 12.9) * 5, under.z + Math.sin(n * 78.2) * 5);
      if (time > ZEP.bombs) artillery.drop(spot, 2.1, 'wild');
    }

    // ---------- Anschluss an das Spiel ----------
    /** Kugel des Spielers oder eines Bots trifft Ball oder Hülle. */
    shot(kind, by, dir, damage) {
      if (kind === 'ball') { if (this.ball.dead <= 0) this.push(this.ball.v.clone().addScaledVector(dir, 8).add(vec(0, 2.5, 0)), by); return; }
      this.wound(damage, by);
      this.send('zep', { d: Math.round(damage) }, by);
    }

    /** Irgendwo knallt es: Ball fliegt, Zeppelin leidet. */
    near(point, radius) {
      if (!this.on) return;
      const { ball } = this;
      const off = ball.at.clone().sub(point);
      if (off.length() < radius + 1.5) ball.v.addScaledVector(off.setY(0).normalize(), 13).setY(9);
      if (this.host && this.ship.visible && !(this.zep.down > 0) && point.distanceTo(this.ship.position) < radius + 7) this.wound(500, null);
    }

    receive(id, msg) {   // trust boundary: Daten kommen von Mitspielern
      if (!this.on) return;
      if (msg.w === 'cannon' && this.cannons[msg.p] && Number.isFinite(msg.d)) this.boom(this.cannons[msg.p], msg.d);
      if (msg.w === 'land' && numbers(msg.a, 3)) this.impact(vec(...msg.a));
      if (msg.w === 'mine' && this.mines[msg.p] && this.mines[msg.p].wait < 3) this.press(this.mines[msg.p], id);
      if (msg.w === 'tune' && this.players[msg.p]) this.play(this.players[msg.p]);
      if (msg.w === 'zep' && Number.isFinite(msg.d)) this.wound(clamp(msg.d, 0, 500), id);
      if (msg.w === 'ball' && numbers(msg.a, 6)) this.place(msg.a, typeof msg.to === 'string' ? msg.to : id);
    }

    /** Nur vom Host. */
    order(msg) {
      if (!this.on) return;
      const by = typeof msg.by === 'string' ? msg.by : null;
      if (msg.w === 'goal' && (msg.p === 0 || msg.p === 1)) this.scored(msg.p, by);
      if (msg.w === 'kickoff') this.kickoff();
      if (msg.w === 'down' && numbers(msg.a, 3)) this.drop(msg.a, by);
      if (msg.w === 'ball' && numbers(msg.a, 6)) this.place(msg.a, this.ball.last);
    }

    place(a, by) {
      const { ball } = this;
      const most = FPS.CONFIG.arena.half;
      ball.at.set(clamp(a[0], -most, most), clamp(a[1], 0, 60), clamp(a[2], -most, most));
      ball.v.set(a[3], a[4], a[5]).clampLength(0, 34);
      ball.last = by;
      ball.still = 0;
    }

    /** Was steht hier? { kind, thing } oder null. */
    around(p) {
      const by = (list, at, reach) => list.find((t) => Math.hypot(p.x - at(t).x, p.z - at(t).z) < reach && Math.abs(p.y - at(t).y) < 1.6);
      const cannon = by(this.cannons, (c) => c.at, CANNON.reach);
      if (cannon) return { kind: 'cannon', thing: cannon };
      const mine = by(this.mines, (m) => m.plunger, 1.9);
      if (mine) return { kind: 'mine', thing: mine };
      const tune = by(this.players, (g) => g.at, 2);
      return tune ? { kind: 'tune', thing: tune } : null;
    }

    control(input) {
      if (!this.on || !this.ctx.match.mode) return;
      const { player } = this.ctx;
      if (input.pressed.has('KeyV')) this.strike();
      const found = this.around(player.position);
      if (!found || !input.pressed.has('KeyF')) return;
      input.pressed.delete('KeyF');
      const { kind, thing } = found;
      if (kind === 'tune') { this.play(thing); this.send('tune', { p: this.players.indexOf(thing) }); return; }
      if (thing.wait > 0) return this.ctx.sound.empty();
      if (kind === 'mine') { this.press(thing, this.me); this.send('mine', { p: this.mines.indexOf(thing) }); return; }
      const { turn, reach } = this.aim(thing, player.yaw, player.pitch);
      this.launch(thing, player, 'me', turn, reach);
    }

    /** Hinweis zum Matchbeginn. */
    hello() { if (this.on) this.ctx.match.log(`TOYS ON THE MAP (${FPS.keys.name('KeyM')}): ✪ HUMAN CANNON · ☠ MINE · ♫ GRAMOPHONE · ⚽ GOAL${this.ctx.match.mode === 'mad' ? ` = +${REWARD}` : ''} · SHOOT THE ZEPPELIN`); }

    /** Manchmal hat ein Bot Lust auf eines der Spielzeuge. */
    goal(bot) {
      if (!this.on || Math.random() > 0.22) return null;
      const { match, bots } = this.ctx;
      const { nav, list } = bots();
      const south = match.teams && match.teamOf(bot.id) === 1 ? -1 : 1;
      if (list.some((b) => b !== bot && b.goal && b.goal.toy)) return null;   // einer nach dem anderen
      const dice = Math.random();
      if (dice < 0.4) { const { at } = this.ball; return this.ball.dead > 0 ? null : { at: nav.near(at.x, at.y, at.z), toy: 'ball', hurry: 14 }; }
      const m = this.mines.find((k) => k.side === south);
      if (dice < 0.6 && m.wait <= 0 && this.crowd(m, bot)) return { at: nav.near(m.plunger.x, 0, m.plunger.z), toy: 'mine', wait: 1 };
      const c = this.cannons.filter((k) => k.side === south)[dice < 0.8 ? 0 : 1];
      return { at: nav.near(c.at.x, TOP, c.at.z + south * 2), toy: 'cannon', wait: 2 };
    }

    /** Stehen Gegner auf der Mine und keine eigenen Leute? */
    crowd(m, bot) {
      const { bots } = this.ctx;
      const near = (at) => Math.hypot(at.x - m.at.x, at.z - m.at.z) < MINE.radius;
      return bots().enemies(bot).some((e) => near(e.at)) && !bots().list.some((b) => !(b.dead > 0) && bots().friends(b.id, bot.id) && near(b.player.position));
    }

    /** Bots, die an ihrem Spielzeug angekommen sind. */
    crew() {
      const { net, bots } = this.ctx;
      if (!net.hosting) return;
      for (const bot of bots().list) {
        if (bot.dead > 0 || bot.ride || !bot.goal || !bot.goal.toy || bot.goal.toy === 'ball') continue;
        const found = this.around(bot.player.position);
        if (!found || found.kind !== bot.goal.toy || found.thing.wait > 0) continue;
        if (found.kind === 'mine') { this.press(found.thing, bot.id); this.send('mine', { p: this.mines.indexOf(found.thing) }, bot); } else this.launch(found.thing, bot.player, bot, found.thing.yaw + rand(-0.3, 0.3), rand(58, 92));
        bot.goal = null;
      }
    }

    update(dt) {
      if (!this.on) return;
      const { player, match, world } = this.ctx;
      for (const c of this.cannons) c.wait -= dt;
      for (const m of this.mines) {
        m.wait -= dt;
        m.bar.position.y = FPS.util.damp(m.bar.position.y, m.wait > 0 ? 0.5 : 0.75, 9, dt);
        if (!(m.fuse > 0)) continue;
        const shake = 1 - m.fuse / MINE.fuse;
        if (Math.hypot(player.position.x - m.at.x, player.position.z - m.at.z) < 40) this.ctx.rig.trauma = Math.max(this.ctx.rig.trauma, shake * 0.45);
        if (Math.random() < 0.6) this.ctx.smoke.spawn(vec(m.at.x + rand(-9, 9), TOP + 0.1, m.at.z + rand(-9, 9)), vec(0, rand(1, 4), 0), { size: rand(0.3, 0.8), life: 1, color: 0x8a7a60, opacity: 0.6, rise: 0.4 });
        if ((m.fuse -= dt) <= 0) this.blow(m);
      }
      this.crew();
      this.fly(dt);
      this.music(dt);
      this.roll(dt);
      this.sail(dt);
      this.fireworks(dt);

      const found = match.mode && !(match.dead > 0) && this.around(player.position);
      this.ring.visible = !!found && found.kind === 'cannon' && found.thing.wait <= 0;
      if (this.ring.visible) {
        const c = found.thing;
        const { turn, reach, dir } = this.aim(c, player.yaw, player.pitch);
        c.root.rotation.y = turn;
        const at = c.at.clone().addScaledVector(dir, reach + 2);
        this.ring.position.set(at.x, world.space.ground(at.x, 20, at.z) + 0.15, at.z);
        this.show(`${FPS.keys.name('KeyF')} HUMAN CANNON · LOOK UP / DOWN: ${Math.round(reach)} m`);
      } else if (!found) this.show('');
      else if (found.kind === 'tune') this.show(`${FPS.keys.name('KeyF')} ${found.thing.time > 0 ? 'STOP' : 'PLAY'} THE GRAMOPHONE`);
      else if (found.thing.wait > 0) this.show(`${found.kind === 'mine' ? 'MINE' : 'CANNON'} READY IN ${Math.ceil(found.thing.wait)}s`);
      else this.show(`${FPS.keys.name('KeyF')} BLOW THE MINE UNDER THE ENEMY TRENCH`);
    }

    show(text) {
      if (text === this.shown) return;
      this.shown = text;
      this.label.textContent = text;
      this.label.classList.toggle('hidden', !text);
    }

    /** Zeichen auf der Karte (tacmap.js). */
    mark(pen, place, k) {
      if (!this.on) return;
      const text = (sign, x, z, color, size = 13) => { const [px, py] = place(x, z); pen.font = `bold ${size * k}px Bahnschrift, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = color; pen.fillText(sign, px, py); };
      for (const c of this.cannons) text('✪', c.at.x, c.at.z, c.wait > 0 ? '#8a8478' : '#ffb347');
      for (const m of this.mines) text('☠', m.at.x, m.at.z, m.fuse > 0 ? '#ff4757' : m.wait > 0 ? '#8a8478' : '#ffd32a', m.fuse > 0 ? 22 : 13);
      for (const g of this.players) text('♫', g.at.x, g.at.z, '#d9a83a');
      if (!(this.ball.dead > 0)) text('⚽', this.ball.at.x, this.ball.at.z, '#fff');
      if (this.ship.visible) text('⬮', this.ship.position.x, this.ship.position.z, '#ff7a6a', 20);
    }
  }

  FPS.FrontlineFun = FrontlineFun;
})();
