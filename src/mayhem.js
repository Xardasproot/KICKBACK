// REALISTIC: MAYHEM – die Kriegssimulation ohne Vernunft: alle Waffen, schnelle Beine und alle halbe Minute ein Kriegsereignis.
// Der Host würfelt Ereignis und Startzahl (party.js), danach spielt es bei allen gleich ab. Schaden rechnet jeder für sich, der lokale Host auch für Bots.
(() => {
  const { rand, clamp, flat, segment } = FPS.util;
  const map = () => FPS.MAPS[FPS.mayhemMap];
  // id kann auch eine Regel aus party.js sein (moon, giant, tiny, speed, vamp, bounce, heads, boom)
  const EVENTS = [
    { id: 'storm', name: 'CREEPING BARRAGE – FIND COVER', time: 26 },
    { id: 'cows', name: 'IT IS RAINING COWS', time: 24 },
    { id: 'nuke', name: 'NUCLEAR ALERT – GET UNDER A ROOF', time: 17 },
    { id: 'flood', name: 'THE TRENCHES ARE FLOODING', time: 26, when: () => map() && map().flood !== undefined },
    { id: 'birds', name: 'CHICKEN INVASION', time: 26 },
    { id: 'jet', name: 'JETPACKS – HOLD SPACE', time: 30 },
    { id: 'roulette', name: 'WEAPON ROULETTE', time: 32 },
    { id: 'ammo', name: 'EXPLOSIVE BULLETS', time: 28 },
    { id: 'disco', name: 'CEASEFIRE! EVERYBODY DANCE', time: 11 },
    { id: 'moon', name: 'WAR ON THE MOON', time: 28 },
    { id: 'boom', name: 'EVERY BODY IS A BOMB', time: 28 },
    { id: 'giant', name: 'GIANTS', time: 24 },
    { id: 'tiny', name: 'TOY SOLDIERS', time: 24 },
    { id: 'speed', name: 'COFFEE RATION', time: 24 },
    { id: 'vamp', name: 'KILLS HEAL YOU', time: 28 },
    { id: 'bounce', name: 'RUBBER BULLETS', time: 24 },
    { id: 'heads', name: 'INFLATED EGOS', time: 24 },
    { id: 'train', name: 'GHOST TRAIN – GET OFF THE TRACKS', time: 28, when: () => !(map() && map().moving) },
    { id: 'twister', name: 'COW TORNADO', time: 28 },
    { id: 'ufo', name: 'ALIENS ARE TAKING SAMPLES', time: 27 },
    { id: 'ice', name: 'BLACK ICE – GOOD LUCK STOPPING', time: 28 },
    { id: 'swap', name: 'MUSICAL CHAIRS – EVERYONE SWAPS PLACES', time: 31 },
    { id: 'quake', name: 'EARTHQUAKE – HOLD ON TO SOMETHING', time: 24 },
    { id: 'insta', name: 'MADE OF GLASS – EVERY HIT KILLS', time: 24 },
    { id: 'para', name: 'AIRBORNE – JUMP, JUMP, JUMP', time: 28, when: () => !(map() && map().roof) },
    { id: 'magnet', name: 'MAGNETIC PERSONALITIES', time: 24 },
    { id: 'drunk', name: 'MEDICINAL VODKA – AIM FOR THE ONE IN THE MIDDLE', time: 24 }
  ];
  const CHUTE = { gap: 9, height: 42, fall: -6.5 };   // AIRBORNE: Absprung alle gap Sekunden
  const MAGNET = { reach: 40, core: 1.6, pull: 16 };
  const COW = { radius: 6, launchSpeed: 22, launchLift: 14, shockwaveTime: 0.45, debris: 50 };
  const NUKE_AT = 12;         // Sekunden vom Alarm bis zum Einschlag
  const HEAL_AFTER = 4;       // so lange ohne Treffer, dann heilt man von selbst
  const HEAL = 14;            // HP pro Sekunde

  /** Zufallsfolge aus einer Startzahl: bei allen Spielern dieselbe. */
  const dice = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  {
    const a = dice(7), b = dice(7), c = dice(8);
    const first = a();
    console.assert(first === b() && first !== c() && first >= 0 && first < 1, 'mayhem: dice');
  }

  function cowMesh() {
    const cow = new THREE.Group();
    const add = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color)); m.position.set(x, y, z); m.castShadow = true; cow.add(m); };
    add(0.9, 0.95, 1.9, 0xf4f0e6, 0, 0, 0);
    add(0.92, 0.5, 0.5, 0x2a2622, 0.02, 0.2, 0.4);
    add(0.5, 0.3, 0.6, 0x2a2622, -0.22, 0.34, -0.5);
    add(0.55, 0.55, 0.6, 0xf4f0e6, 0, 0.45, -1.2);
    add(0.5, 0.26, 0.2, 0xe8a0a0, 0, 0.32, -1.55);
    add(0.75, 0.1, 0.1, 0xd9d2c0, 0, 0.78, -1.15);
    add(0.4, 0.2, 0.4, 0xe8a0a0, 0, -0.55, 0.5);
    for (const x of [-0.3, 0.3]) for (const z of [-0.7, 0.7]) add(0.2, 0.7, 0.2, 0x2a2622, x, -0.75, z);
    return cow;
  }

  const SWAP = 6;             // Sekunden zwischen zwei Platzwechseln
  /** Schlittern: slip ist die Bewegung, die man wirklich hat. Sie folgt dem Willen (want) nur träge, Stöße (push) kommen obendrauf. */
  const slide = (slip, want, push, dt) => slip + push + (want * 1.15 - slip) * Math.min(1, dt * 0.9);
  console.assert(slide(10, 0, 0, 0.1) > 9 && slide(0, 10, 0, 0.1) < 1.1 && slide(0, 0, 5, 0) === 5, 'mayhem: slide');

  const CANOPY = new THREE.MeshStandardMaterial({ color: 0x8f9a68, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const GHOST = new THREE.MeshBasicMaterial({ color: 0x8ff0d0, transparent: true, opacity: 0.35, depthWrite: false });
  const WIND = new THREE.MeshBasicMaterial({ color: 0x5a5446, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  const TRAIN = { gap: 7, wagon: 8.6, count: 6, wide: 1.9 };   // alle gap Sekunden eine Durchfahrt
  const TWISTER = { reach: 24, core: 5, top: 24 };
  const UFO = { gap: 5.2, lift: 3.4, radius: 4.5, height: 26 };

  /** Lok oder Waggon, Fahrtrichtung -z, Schienenhöhe 0. */
  function wagonMesh(loco) {
    const g = new THREE.Group();
    const add = (geometry, material, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); };
    const box = (w, h, d, color, x, y, z) => add(new THREE.BoxGeometry(w, h, d), flat(color), x, y, z);
    box(2.8, 0.4, 7.8, 0x1c2024, 0, 0.8, 0);
    for (const x of [-1.2, 1.2]) for (let k = -1; k <= 1; k++) add(new THREE.CylinderGeometry(0.6, 0.6, 0.25, 10), flat(0x3a1f1f), x, 0.6, k * 2.4, 0, Math.PI / 2);
    if (loco) {
      add(new THREE.CylinderGeometry(1.15, 1.15, 5.2, 10), flat(0x23282e), 0, 2.2, -1.1, Math.PI / 2);
      box(2.8, 2.8, 2.4, 0x5a1f1f, 0, 2.4, 2.6);
      box(3.2, 0.3, 3, 0x1c2024, 0, 3.95, 2.6);
      add(new THREE.CylinderGeometry(0.5, 0.3, 1.5, 8), flat(0x1c2024), 0, 3.9, -2.8);
      add(new THREE.ConeGeometry(1.5, 1.4, 4), flat(0x5a1f1f), 0, 0.7, -4.2, -Math.PI / 2);
      add(new THREE.IcosahedronGeometry(0.42, 1), GHOST, 0, 2.5, -3.8);
    } else {
      box(2.8, 2.5, 7.4, 0x3b4a48, 0, 2.25, 0);
      for (let k = -1; k <= 1; k++) add(new THREE.BoxGeometry(2.9, 0.9, 1.3), GHOST, 0, 2.5, k * 2.3);
    }
    add(new THREE.BoxGeometry(3.6, 4.4, 8.6), GHOST, 0, 2.2, 0);   // Geisterschein
    return g;
  }
  /** Lage im Zug: along = Meter hinter der Spitze, across = Meter neben dem Gleis. */
  const onTrack = (x, z, head, angle) => {
    const dx = x - head.x, dz = z - head.z;
    return { along: Math.sin(angle) * dx + Math.cos(angle) * dz, across: Math.cos(angle) * dx - Math.sin(angle) * dz };
  };
  {
    const p = onTrack(0, 9, { x: 0, z: 4 }, 0), q = onTrack(5, 1, { x: 2, z: 1 }, Math.PI / 2);
    console.assert(p.along === 5 && Math.abs(p.across) < 1e-9 && Math.abs(q.along - 3) < 1e-9 && Math.abs(q.across) < 1e-9, 'mayhem: track');
  }

  class Mayhem {
    /** ctx: { scene, world, net, match, player, bots(), artillery, projectiles, fire, smoke, explosions, sound, hud, rig, camera, weapons, give(id) } */
    constructor(ctx) {
      this.ctx = ctx;
      this.cows = [];
      this.atoms = [];
      this.clear();
    }

    /** Alles Laufende weg: Matchstart, Mapwechsel. */
    clear() {
      this.stop();
      for (const a of this.atoms) a.group.removeFromParent();
      this.atoms = [];
      this.hp = 100;
      this.calm = 0;
      this.fuel = 1;
    }

    /** Das laufende Ereignis endet. */
    stop() {
      for (const cow of this.cows) this.drop(cow);
      this.cows = [];
      for (const g of this.props || []) this.drop({ mesh: g });
      this.props = [];
      if (this.water) { this.water.removeFromParent(); this.water.geometry.dispose(); this.water = null; }
      if (this.ctx.hud) this.ctx.hud.root.classList.remove('disco');
      this.id = null;
      this.t = this.done = 0;
      this.next = 0;
    }

    drop(cow) {
      cow.mesh.removeFromParent();
      cow.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }

    /** Von party.js: neues Ereignis. t = schon vergangene Sekunden (Nachzügler). */
    begin(id, seed, t = 0) {
      this.stop();
      const { ctx } = this;
      this.id = id;
      this.t = t;
      this.random = dice(seed);
      this.turn = this.random() * Math.PI * 2;
      if (id === 'nuke') ctx.sound.siren();
      if (id === 'disco') ctx.hud.root.classList.add('disco');
      const prop = (g) => { ctx.scene.add(g); this.props.push(g); return g; };
      if (id === 'para') for (let i = 0; i < 13; i++) {   // shortcut: Schirme nur für 12 Mitspieler, mehr sieht man selten zugleich
        const chute = prop(new THREE.Group());
        const cap = new THREE.Mesh(new THREE.SphereGeometry(2.4, 9, 4, 0, Math.PI * 2, 0, 1.25), CANOPY);
        chute.add(cap);
        for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 3.6, 0.03), flat(0x2b2b2b)); m.position.set(x * 0.95, -1, z * 0.95); m.rotation.set(z * 0.42, 0, -x * 0.42); chute.add(m); }
        chute.visible = false;
      }
      if (id === 'train') {
        this.runs = Array.from({ length: 4 }, () => [this.random() * Math.PI * 2, (this.random() - 0.5) * FPS.CONFIG.arena.half * 0.7]);
        for (let i = 0; i < TRAIN.count; i++) prop(wagonMesh(!i)).visible = false;
        this.run = -1;
      }
      if (id === 'twister') {
        const g = prop(new THREE.Group());
        for (let i = 0; i < 9; i++) {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6 + i * i * 0.16, 1.2 + i * i * 0.13, 3.2, 9, 1, true), WIND);
          m.position.y = i * 3 + 1.2;
          g.add(m);
        }
        for (let i = 0; i < 4; i++) g.add(cowMesh());
      }
      if (id === 'ufo') {
        const g = prop(new THREE.Group());
        const add = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; g.add(m); return m; };
        add(new THREE.CylinderGeometry(2.4, 6.5, 1.1, 14), flat(0x9aa4ae), 0.5);
        add(new THREE.CylinderGeometry(6.5, 3, 1, 14), flat(0x5d6670), -0.5);
        add(new THREE.SphereGeometry(2.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), GHOST, 1);
        for (let i = 0; i < 8; i++) add(new THREE.IcosahedronGeometry(0.35, 0), GHOST, -0.3).position.set(Math.sin(i * 0.785) * 5.4, -0.3, Math.cos(i * 0.785) * 5.4);
        this.beam = add(new THREE.CylinderGeometry(1.4, UFO.radius, UFO.height, 12, 1, true), GHOST, -UFO.height / 2 - 0.8);
        this.from = this.goal = null;
      }
      if (id === 'flood') {
        const size = FPS.CONFIG.arena.half * 2;
        this.water = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a6a70, transparent: true, opacity: 0.8, roughness: 0.25, metalness: 0.2 }));
        this.water.position.y = -20;
        ctx.scene.add(this.water);
      }
    }

    /** Zufallspunkt auf der Map, jeder zweite in der Nähe eines Spielers; share = Anteil der halben Seitenlänge. */
    spot(share, spread = 40, chance = 0.5) {
      const h = FPS.CONFIG.arena.half * share;
      if (this.random() < chance) {
        const { net, player, match } = this.ctx;
        const ids = [net.peer.id, ...net.remotes.keys()].sort();   // überall dieselbe Reihenfolge
        const id = ids[Math.floor(this.random() * ids.length)];
        const at = id === net.peer.id ? (match.dead > 0 ? match.deathAt : player.position) : net.remotes.get(id).group.position;
        const dx = (this.random() - 0.5) * spread, dz = (this.random() - 0.5) * spread, half = FPS.CONFIG.arena.half - 2;
        if (at.y > -50) return this.ctx.artillery.surface(clamp(at.x + dx, -half, half), clamp(at.z + dz, -half, half));
      }
      return this.ctx.artillery.surface((this.random() * 2 - 1) * h, (this.random() * 2 - 1) * h);
    }

    /** Schaden aus heiterem Himmel: jeder prüft sich selbst, der lokale Host dazu die Bots. */
    zap(point, cfg, damage, cause, by = null) {
      const { net, match, player, world } = this.ctx;
      const from = (id) => (by && by !== id && !(match.teams && match.teamOf(by) === match.teamOf(id)) ? by : null);   // eigene Leute zählen nicht
      const each = (at, hurt, body) => {
        const to = at.clone().setY(at.y + 1).sub(point);
        const d = to.length();
        if (d > cfg.radius || (d > 1 && !cfg.through && world.space.blocked(point, to.clone().add(point)))) return;
        const f = 1 - 0.6 * d / cfg.radius;
        to.setY(0).normalize();
        match.knock(match.soften([to.x * cfg.launchSpeed * f, cfg.launchLift * f, to.z * cfg.launchSpeed * f]), body);
        hurt(damage * f);
      };
      if (!(match.dead > 0)) each(player.position, (d) => match.hurt(from(net.peer.id), d, cause), player);
      if (net.session && net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0)) each(bot.player.position, (d) => this.ctx.bots().hurt(bot, from(bot.id), d, cause), bot.player);
    }

    /** Alle, für die dieser Rechner zuständig ist: act(Player-Objekt, Schaden(d, Ursache)). */
    bodies(act) {
      const { net, match, player } = this.ctx;
      if (!(match.dead > 0)) act(player, (d, cause) => match.hurt(null, d, cause));
      if (net.session && net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && !bot.ride) act(bot.player, (d, cause) => this.ctx.bots().hurt(bot, null, d, cause));
    }

    /** Absprung: alle unter freiem Himmel hängen plötzlich hoch über der Map. Den Schirm sieht man, solange jemand sinkt. */
    para(t, every) {
      const { sound, net, hud, player, match } = this.ctx;
      if (t < 22) every(CHUTE.gap, () => {
        sound.noise({ duration: 1.2, gain: 0.35, from: 240, to: 1500, attack: 0.3 });
        this.bodies((p) => { if (this.roofed(p.position) || p.position.y > 25) return; p.position.y += CHUTE.height; p.velocity.y = 0; p.wall = null; p.onGround = false; });
        if (!(match.dead > 0)) hud.flash(0.5, 0.3);
      });
      this.bodies((p) => { if (!p.onGround && p.velocity.y < CHUTE.fall && this.high(p.position) > 1.5) { p.velocity.y = CHUTE.fall; p.launched = true; } });
      const seen = [...net.remotes.values()].map((r) => r.group.position);
      this.props.forEach((mesh, i) => {
        const at = i ? seen[i - 1] : player.position;
        mesh.visible = !!at && at.y > -50 && this.high(at) > 3;
        if (mesh.visible) mesh.position.set(at.x, at.y + 4.6, at.z);
      });
    }

    /** Meter über dem Boden. */
    high(at) { return at.y - this.ctx.world.space.ground(at.x, at.y + 0.2, at.z); }

    /** Jeder wird zum Nächsten gezogen, je näher, desto stärker. */
    magnet(dt) {
      const { net, player, match } = this.ctx;
      const all = [...net.remotes.values()].map((r) => r.group.position).filter((at) => at.y > -50);
      if (!(match.dead > 0)) all.push(player.position);
      this.bodies((p) => {
        let best = null, least = MAGNET.reach;
        for (const at of all) { const d = Math.hypot(at.x - p.position.x, at.z - p.position.z); if (d > 0.3 && d < least && Math.abs(at.y - p.position.y) < 6) { least = d; best = at; } }
        if (!best || least < MAGNET.core) return;
        const f = MAGNET.pull * (1 - least / MAGNET.reach) * dt / least;
        p.knock.x += (best.x - p.position.x) * f;
        p.knock.z += (best.z - p.position.z) * f;
      });
    }

    /** Boden für alles, was über die Map fährt: Gelände oder die unterste Ebene, keine Dächer. */
    level(x, z) {
      const { space, terrain } = this.ctx.world;
      const { deck = 2.4 } = map() || {}, y = terrain ? space.floor(x, z) : space.ground(x, deck, z);
      return y < -5 ? deck : y;   // über dem Meer schwebt es auf Deckshöhe
    }

    train(t, dt) {
      const { sound, camera, match, rig } = this.ctx;
      const run = Math.floor(t / TRAIN.gap), length = TRAIN.wagon * TRAIN.count;
      const reach = FPS.CONFIG.arena.half * 1.45 + length / 2, [angle, side] = this.runs[Math.min(run, 3)];
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const at = (s) => ({ x: cos * side - sin * s, z: -sin * side - cos * s });   // Fahrt entlang (-sin, -cos)
      const s = -reach + (t % TRAIN.gap) / TRAIN.gap * 2 * reach;
      const head = at(s + TRAIN.wagon / 2);
      if (run !== this.run) { this.run = run; sound.trainHorn(); }
      this.props.forEach((g, i) => {
        const { x, z } = at(s - i * TRAIN.wagon), y = this.level(x, z);
        g.position.set(x, !g.visible ? y : g.position.y + (y - g.position.y) * Math.min(1, dt * 7), z);
        g.rotation.y = angle;
        g.visible = true;
      });
      const near = this.props[0].position.distanceTo(camera.position);
      if (near < 45) rig.addShake(dt * 3 * (1 - near / 45));
      if ((this.hiss = (this.hiss || 0) - dt) <= 0) { this.hiss = 0.16; sound.trainRoll(near); }
      const cars = this.props;   // ein Treffer kann das Match beenden, stop() leert dann this.props
      this.bodies((p, hurt) => {
        const { along, across } = onTrack(p.position.x, p.position.z, head, angle);
        if (along < -0.5 || along > length || Math.abs(across) > TRAIN.wide || Math.abs(p.position.y - cars[Math.min(TRAIN.count - 1, Math.max(0, Math.floor(along / TRAIN.wagon)))].position.y) > 4) return;
        match.knock([-sin * 34 + cos * Math.sign(across || 1) * 8, 13, -cos * 34 - sin * Math.sign(across || 1) * 8], p);
        hurt(300, 'train');
      });
    }

    twister(t, dt) {
      const h = FPS.CONFIG.arena.half * 0.62, { sound, camera } = this.ctx;
      const x = Math.sin(t * 0.23 + this.turn) * h, z = Math.sin(t * 0.17 + this.turn * 2) * h, y = this.level(x, z);
      const g = this.props[0];
      g.position.set(x, y, z);
      g.scale.setScalar(Math.max(0.01, segment(t, 0, 2) * (1 - segment(t, 26, 28))));
      g.children.forEach((m, i) => {
        if (i < 9) { m.rotation.y -= dt * (9 - i * 0.6); m.position.x = Math.sin(t * 2 + i * 0.5) * i * 0.16; m.position.z = Math.cos(t * 1.7 + i * 0.5) * i * 0.16; return; }
        const a = t * 2.4 + i * 1.57, r = 5 + (i - 9) * 1.5;
        m.position.set(Math.cos(a) * r, 7 + (i - 9) * 4 + Math.sin(t * 2 + i) * 1.5, -Math.sin(a) * r);
        m.rotation.set(t * 2 + i, a, t);
      });
      const near = g.position.distanceTo(camera.position);
      if ((this.hiss = (this.hiss || 0) - dt) <= 0) { this.hiss = 0.35; sound.howl(near); }
      if (g.scale.x < 0.9) return;
      this.bodies((p, hurt) => {
        const dx = x - p.position.x, dz = z - p.position.z, d = Math.hypot(dx, dz) || 0.01, up = p.position.y - y;
        if (d > TWISTER.reach || up > TWISTER.top + 6) return;
        const pull = 46 * (1 - d / TWISTER.reach) * dt, spin = pull * 0.9;
        if (up > TWISTER.top) { p.knock.x -= dx / d * 26; p.knock.z -= dz / d * 26; return; }   // oben wird man ausgespuckt
        if (d > TWISTER.core) {
          p.knock.x += dx / d * pull + dz / d * spin;
          p.knock.z += dz / d * pull - dx / d * spin;
          return;
        }
        p.knock.set(dx * 3 + dz * 2.5, 0, dz * 3 - dx * 2.5);   // im Rüssel: im Kreis nach oben
        p.velocity.y = Math.max(p.velocity.y, 13);
        p.onGround = false;
        p.launched = true;
        p.airTime = 0;
        if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) hurt(3, 'twister');
      });
    }

    /** Eis: der Unterschied zwischen Rutschen und Laufen steckt in knock, das der Spieler ohnehin abarbeitet. */
    ice(dt) {
      this.bodies((p) => {
        const old = p.icy || { x: 0, z: 0, kx: 0, kz: 0 }, keep = Math.exp(-6 * dt);
        const push = (now, was) => { const d = now - was * keep; return Math.abs(d) > 2.5 ? d : 0; };   // echte Stöße, nicht das normale Abklingen
        const x = slide(old.x, p.velocity.x, push(p.knock.x, old.kx), dt), z = slide(old.z, p.velocity.z, push(p.knock.z, old.kz), dt);
        p.icy = { x, z, kx: x - p.velocity.x, kz: z - p.velocity.z };
        if (!p.onGround) return;
        p.knock.x = p.icy.kx;
        p.knock.z = p.icy.kz;
      });
    }

    /** Alle rücken einen Platz weiter. Die Reihenfolge ist überall gleich, jeder versetzt nur sich selbst (der lokale Host dazu die Bots). */
    swap() {
      const { net, match, player, hud, sound } = this.ctx;
      const mine = net.peer.id, bots = net.session.local ? this.ctx.bots().list : [];
      const seat = (id) => { const b = bots.find((e) => e.id === id); return id === mine ? player : b ? b.player : null; };
      const free = (id) => (id === mine ? !(match.dead > 0) && !match.vehicles.mine : !match.vehicles.seatOf(id));
      const ids = [mine, ...net.remotes.keys()].sort().filter((id) => free(id) && (id === mine || net.remotes.get(id).group.position.y > -50) && !(bots.find((e) => e.id === id) || {}).dead);
      if (ids.length < 2) return;
      const from = ids.map((id) => (seat(id) ? seat(id).position : net.remotes.get(id).group.position).clone());
      ids.forEach((id, i) => {
        const p = seat(id);
        if (!p) return;
        p.position.copy(from[(i + 1) % ids.length]);
        p.velocity.set(0, 0, 0);
        p.knock.set(0, 0, 0);
        p.wall = null;
      });
      if (ids.includes(mine)) { hud.flash(0.6, 0.35); sound.abduct(0); }
    }

    ufo(t, dt) {
      const { sound, camera } = this.ctx;
      const g = this.props[0], phase = t % UFO.gap;
      if (!this.goal || this.next <= t) {
        this.next += UFO.gap;
        this.from = g.position.clone();
        this.goal = this.spot(0.6, 4, 0.9);
        this.goal.y += UFO.height;
        if (t < 1) this.from.copy(this.goal).setY(this.goal.y + 60);
        this.hum = false;
      }
      const f = segment(phase, 0, UFO.gap - UFO.lift);
      g.position.lerpVectors(this.from, this.goal, f * f * (3 - 2 * f));
      if (t > 25) g.position.y += (t - 25) ** 2 * 40;
      g.rotation.y += dt * 2.5;
      const on = f >= 1 && t < 25;
      this.beam.visible = on;
      if (!on) return;
      if (!this.hum) { this.hum = true; sound.abduct(this.goal.distanceTo(camera.position)); }
      this.bodies((p) => {
        const dx = this.goal.x - p.position.x, dz = this.goal.z - p.position.z, d = Math.hypot(dx, dz);
        if (d > UFO.radius || p.position.y > this.goal.y - 2) return;
        p.velocity.set(dx * 1.5, 8.5, dz * 1.5);
        p.onGround = false;
        p.airTime = 0;
      });
    }

    /** Atompilz: Blitz, Feuerball, Säule und Hut. */
    atom(at, size) {
      const { scene, sound, rig, hud, camera } = this.ctx;
      const group = new THREE.Group();
      group.position.copy(at);
      const ball = (color, r, opacity, glow) => {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshStandardMaterial({ color, emissive: glow, flatShading: true, transparent: true, opacity }));
        group.add(m);
        return m;
      };
      const core = ball(0xfff0a0, 1, 1, 0xffb52e);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1, 9), new THREE.MeshStandardMaterial({ color: 0x8a7a68, flatShading: true, transparent: true, emissive: 0x5a2a10 }));
      group.add(stem);
      const cap = Array.from({ length: 9 }, (_, i) => ball(i % 2 ? 0xa08a74 : 0xc4a184, i ? 0.55 : 0.9, 1, 0x6a3010));
      scene.add(group);
      this.atoms.push({ group, core, stem, cap, size: size * 12, age: 0 });
      const far = at.distanceTo(camera.position);
      sound.explosion(far * 0.3);
      sound.doom(far);
      rig.addShake(2.2 * Math.max(0.15, 1 - far / 260));
      hud.flash(clamp(1.1 - far / 320, 0.25, 0.95), 1.2);
    }

    updateAtoms(dt) {
      for (const a of [...this.atoms]) {
        a.age += dt;
        const grow = 1 - Math.exp(-a.age * 1.1), fade = 1 - segment(a.age, 7, 11), s = a.size;
        a.core.scale.setScalar(s * (0.35 + grow * 0.7) * (1 - segment(a.age, 0.6, 2.4)) + 0.001);
        const top = s * 2.6 * grow;
        a.stem.scale.set(s * 0.5 * grow, top + 0.01, s * 0.5 * grow);
        a.stem.position.y = top / 2;
        a.cap.forEach((m, i) => {
          const angle = i * Math.PI / 4 + a.age * 0.15;
          m.position.set(i ? Math.cos(angle) * s * 0.75 * grow : 0, top + (i ? 0 : s * 0.3), i ? Math.sin(angle) * s * 0.75 * grow : 0);
          m.scale.setScalar(s * grow + 0.001);
          m.material.opacity = fade;
          m.material.emissiveIntensity = 1 - segment(a.age, 0.5, 5);
        });
        a.stem.material.opacity = fade;
        if (a.age < 11) continue;
        a.group.removeFromParent();
        a.group.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
        this.atoms.splice(this.atoms.indexOf(a), 1);
      }
    }

    /** Unter Wasser bremst die Flut. */
    get drag() { return this.water && this.ctx.player.position.y + 0.5 < this.water.position.y ? 0.6 : 1; }

    /** Steht über diesem Punkt ein Dach? */
    roofed(at) {
      const eye = new THREE.Vector3(at.x, at.y + 1.5, at.z);
      return this.ctx.world.space.blocked(eye, eye.clone().setY(eye.y + 30));
    }

    /** Raketenrucksack (vor der Bewegung). */
    control(dt, input) {
      if (this.id !== 'jet') return;
      const { player, smoke, sound } = this.ctx;
      const on = input.down('Space') && this.fuel > 0 && !player.prone;
      this.fuel = clamp(this.fuel + dt * (on ? -0.28 : player.onGround ? 0.8 : 0.12), 0, 1);
      if (!on) return;
      player.velocity.y = Math.min(8.5, player.velocity.y + 30 * dt);
      player.onGround = false;
      player.airTime = 0;
      const p = player.position;
      smoke.spawn(new THREE.Vector3(p.x, p.y + 0.6, p.z), new THREE.Vector3(rand(-1, 1), -7, rand(-1, 1)), { size: rand(0.2, 0.45), life: 0.4, color: Math.random() < 0.6 ? 0xffb347 : 0xc9c9c4, opacity: 0.7, rise: 0 });
      if ((this.hiss = (this.hiss || 0) - dt) <= 0) { this.hiss = 0.09; sound.flame(0); }
    }

    update(dt) {
      this.updateAtoms(dt);
      const { match, player, net, sound, weapons } = this.ctx;
      if (!match.fun || match.ending > 0) { if (this.id) this.stop(); player.frost = 0; this.ctx.hud.root.classList.remove('frozen'); return; }
      // Keiner hat Zeit für Verbände: wer kurz nicht getroffen wird, heilt von selbst
      const { soldier } = match;
      soldier.stamina = 1;
      this.calm = match.hp < this.hp - 0.01 && soldier.body.bleed <= 0 ? 0 : this.calm + dt;
      if (this.calm > HEAL_AFTER && !(match.dead > 0)) { soldier.body.bleed = 0; if (match.hp < 100) match.hp = Math.min(100, match.hp + HEAL * dt); }
      this.hp = match.hp;
      this.thaw(dt);
      if (!this.id) return;
      this.t += dt;
      const { t } = this;
      const every = (gap, act) => { while (this.next <= t) { this.next += gap; act(); } };
      if (this.id === 'storm') {   // Feuerwalze: eine Linie Einschläge wandert über die Map
        every(0.24, () => {
          const h = FPS.CONFIG.arena.half * 0.85;
          const along = (this.next / 24 * 2 - 1) * h, across = (this.random() * 2 - 1) * h, deep = along + (this.random() - 0.5) * 22;
          const sin = Math.sin(this.turn), cos = Math.cos(this.turn);
          const x = cos * across - sin * deep, z = sin * across + cos * deep;
          if (Math.abs(x) < h && Math.abs(z) < h && this.next < 24) this.ctx.artillery.drop(this.ctx.artillery.surface(x, z), 1.6, 'wild');
        });
      } else if (this.id === 'cows') this.rain(dt, every);
      else if (this.id === 'train') this.train(t, dt);
      else if (this.id === 'twister') this.twister(t, dt);
      else if (this.id === 'ufo') this.ufo(t, dt);
      else if (this.id === 'nuke') this.countdown(t);
      else if (this.id === 'flood') {
        this.water.position.y = map().flood - 2.4 * (1 - segment(t, 0, 7)) - 2.4 * segment(t, 22, 26);
        if ((this.wet = (this.wet || 0) - dt) <= 0) {
          this.wet = 0.5;
          const level = this.water.position.y;
          if (!(match.dead > 0) && player.position.y + player.eye * 0.75 < level) match.hurt(null, 6, 'water');
          if (net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && bot.player.position.y + bot.player.eye * 0.75 < level) this.ctx.bots().hurt(bot, null, 6, 'water');
        }
      } else if (this.id === 'ice') this.ice(dt);
      else if (this.id === 'para') this.para(t, every);
      else if (this.id === 'magnet') this.magnet(dt);
      else if (this.id === 'drunk') {   // die Welt schwankt, die Beine auch
        if (!(match.dead > 0)) {
          player.yaw += Math.sin(t * 1.3) * 0.26 * dt;
          player.pitch = clamp(player.pitch + Math.sin(t * 1.9 + 1) * 0.13 * dt, -1.5, 1.5);
        }
        this.bodies((p) => { const a = t * 0.9 + p.position.x * 0.05; if (p.onGround) { p.knock.x += Math.sin(a) * 9 * dt; p.knock.z += Math.cos(a * 1.4) * 9 * dt; } });
      }
      else if (this.id === 'swap') { if (t < 26) every(SWAP, () => { if (this.next > SWAP) this.swap(); }); }   // nicht gleich beim Alarm
      else if (this.id === 'quake') {
        this.ctx.rig.addShake(dt * 2.2);
        every(3, () => {
          if (this.next <= 3) return;
          sound.doom(30);
          this.bodies((p) => { if (p.onGround) match.knock([rand(-7, 7), rand(7, 10), rand(-7, 7)], p); });
        });
      } else if (this.id === 'birds') {
        if (t < 20) every(0.65, () => { const at = this.spot(0.6); this.ctx.projectiles.fire('chicken', at.setY(at.y + 14), new THREE.Vector3(0, -2, 0), 'wild'); });
      } else if (this.id === 'roulette') {
        every(6.5, () => {
          const all = [...FPS.milsim.PRIMARIES, ...FPS.milsim.CRAZY];
          const pick = () => all[Math.floor(Math.random() * all.length)];
          if (!(match.dead > 0)) { this.ctx.give(pick()); match.announce(weapons.current.cfg.name); }
          if (net.session.local) for (const bot of this.ctx.bots().list) this.ctx.bots().arm(bot, FPS.BotTactics.FUN[Math.floor(Math.random() * FPS.BotTactics.FUN.length)]);
        });
      } else if (this.id === 'disco') {
        every(0.48, () => { sound.beat(Math.round(this.next / 0.48)); if (Math.round(this.next / 0.48) % 2) for (const remote of net.remotes.values()) remote.spin = 1; });
      }
    }

    /** Eisstrahler: jeder Treffer friert fester, danach taut man in gut zwei Sekunden auf. */
    chill(p) { p.frost = Math.min(1, (p.frost || 0) + 0.14); }
    thaw(dt) {
      const { player, match, hud } = this.ctx;
      for (const p of [player, ...this.ctx.bots().list.map((bot) => bot.player)]) if (p.frost > 0) p.frost = p.position.y < -50 ? 0 : Math.max(0, p.frost - dt * 0.42);
      hud.root.classList.toggle('frozen', player.frost > 0.15 && !(match.dead > 0));
    }
    /** Tempo-Faktor eines Eingefrorenen. */
    pace(p) { return 1 - (p.frost || 0) * 0.92; }

    rain(dt, every) {
      const { scene, sound, camera, explosions } = this.ctx;
      if (this.t < 21) every(0.3, () => {
        const mesh = cowMesh();
        const to = this.spot(0.62);
        mesh.position.copy(to).setY(to.y + 65);
        scene.add(mesh);
        this.cows.push({ mesh, to, v: 0, spin: [this.random() * 4 - 2, this.random() * 4 - 2] });
        if (this.cows.length % 3 === 1) sound.moo(mesh.position.distanceTo(camera.position) * 0.7);
      });
      for (const cow of [...this.cows]) {
        cow.v += 13 * dt;
        cow.mesh.position.y -= cow.v * dt;
        cow.mesh.rotation.x += cow.spin[0] * dt;
        cow.mesh.rotation.z += cow.spin[1] * dt;
        if (cow.mesh.position.y > cow.to.y + 0.6) continue;
        const at = cow.to.clone().setY(cow.to.y + 0.6);
        this.cows.splice(this.cows.indexOf(cow), 1);
        this.drop(cow);
        explosions.spawn(cow.to, new THREE.Vector3(0, 1, 0), COW);
        sound.explosion(at.distanceTo(camera.position) + 15);
        this.zap(at, COW, 120, 'cow');
      }
    }

    countdown(t) {
      const { match, player, net, sound } = this.ctx;
      const left = Math.ceil(NUKE_AT - t);
      if (t < NUKE_AT) {
        if (left !== this.done && (left === 10 || left <= 5)) match.announce(String(left));
        if (left !== this.done && left % 4 === 0) sound.siren();
        this.done = left;
        return;
      }
      if (this.done === -1) return;
      this.done = -1;
      this.atom(this.spot(0.35), 2.2);
      // 899: ab 900 würde es auch Panzerbesatzungen töten
      if (!(match.dead > 0) && !this.roofed(player.position)) match.hurt(null, 899, 'nuke');
      if (net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && !this.roofed(bot.player.position)) this.ctx.bots().hurt(bot, null, 899, 'nuke');
    }

    /** Zusatz in der Statuszeile. */
    get text() { return this.id === 'jet' ? ` · FUEL ${Math.round(this.fuel * 100)}%` : ''; }
  }

  Mayhem.EVENTS = EVENTS;
  FPS.Mayhem = Mayhem;
})();
