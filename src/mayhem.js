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
    { id: 'heads', name: 'INFLATED EGOS', time: 24 }
  ];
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
      if (id === 'flood') {
        const size = FPS.CONFIG.arena.half * 2;
        this.water = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a6a70, transparent: true, opacity: 0.8, roughness: 0.25, metalness: 0.2 }));
        this.water.position.y = -20;
        ctx.scene.add(this.water);
      }
    }

    /** Zufallspunkt auf der Map, jeder zweite in der Nähe eines Spielers; share = Anteil der halben Seitenlänge. */
    spot(share) {
      const h = FPS.CONFIG.arena.half * share;
      if (this.random() < 0.5) {
        const { net, player, match } = this.ctx;
        const ids = [net.peer.id, ...net.remotes.keys()].sort();   // überall dieselbe Reihenfolge
        const id = ids[Math.floor(this.random() * ids.length)];
        const at = id === net.peer.id ? (match.dead > 0 ? match.deathAt : player.position) : net.remotes.get(id).group.position;
        const dx = (this.random() - 0.5) * 40, dz = (this.random() - 0.5) * 40, half = FPS.CONFIG.arena.half - 2;
        if (at.y > -50) return this.ctx.artillery.surface(clamp(at.x + dx, -half, half), clamp(at.z + dz, -half, half));
      }
      return this.ctx.artillery.surface((this.random() * 2 - 1) * h, (this.random() * 2 - 1) * h);
    }

    /** Schaden aus heiterem Himmel: jeder prüft sich selbst, der lokale Host dazu die Bots. */
    zap(point, cfg, damage, cause) {
      const { net, match, player, world } = this.ctx;
      const each = (at, hurt, body) => {
        const to = at.clone().setY(at.y + 1).sub(point);
        const d = to.length();
        if (d > cfg.radius || (d > 1 && world.space.blocked(point, to.clone().add(point)))) return;
        const f = 1 - 0.6 * d / cfg.radius;
        to.setY(0).normalize();
        match.knock(match.soften([to.x * cfg.launchSpeed * f, cfg.launchLift * f, to.z * cfg.launchSpeed * f]), body);
        hurt(damage * f);
      };
      if (!(match.dead > 0)) each(player.position, (d) => match.hurt(null, d, cause), player);
      if (net.session && net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0)) each(bot.player.position, (d) => this.ctx.bots().hurt(bot, null, d, cause), bot.player);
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
      if (!match.fun || match.ending > 0) { if (this.id) this.stop(); return; }
      // Keiner hat Zeit für Verbände: wer kurz nicht getroffen wird, heilt von selbst
      const { soldier } = match;
      soldier.stamina = 1;
      this.calm = match.hp < this.hp - 0.01 && soldier.body.bleed <= 0 ? 0 : this.calm + dt;
      if (this.calm > HEAL_AFTER && !(match.dead > 0)) { soldier.body.bleed = 0; if (match.hp < 100) match.hp = Math.min(100, match.hp + HEAL * dt); }
      this.hp = match.hp;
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
      else if (this.id === 'nuke') this.countdown(t);
      else if (this.id === 'flood') {
        this.water.position.y = map().flood - 2.4 * (1 - segment(t, 0, 7)) - 2.4 * segment(t, 22, 26);
        if ((this.wet = (this.wet || 0) - dt) <= 0) {
          this.wet = 0.5;
          const level = this.water.position.y;
          if (!(match.dead > 0) && player.position.y + player.eye * 0.75 < level) match.hurt(null, 6, 'water');
          if (net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && bot.player.position.y + bot.player.eye * 0.75 < level) this.ctx.bots().hurt(bot, null, 6, 'water');
        }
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
