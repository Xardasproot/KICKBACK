// Taktik für die ernsten Modi: Gegner markieren (Q), Aufklärer, Sperrfeuer und Bombenteppich (3/4/5), dazu die Granaten.
(() => {
  const { rand, clamp, flat } = FPS.util;
  const CFG = FPS.CONFIG.support;
  const keyName = (kind) => (kind.key.startsWith('Digit') ? kind.key.slice(5) : FPS.keys.name(kind.key));
  const round = (v) => Math.round(v * 10) / 10;
  const CALLS = [
    { id: 'recon', key: 'Digit3', name: 'RECON', cost: CFG.recon },
    { id: 'barrage', key: 'Digit4', name: 'BARRAGE', cost: CFG.barrage, radius: 15 },
    { id: 'strike', key: 'Digit5', name: 'AIRSTRIKE', cost: CFG.strike, radius: 9, line: 64 },
    { id: 'gunrun', key: 'KeyJ', name: 'GUN RUN', cost: CFG.gunrun, radius: FPS.CONFIG.gunrun.width / 2, line: FPS.CONFIG.gunrun.length },
    // Killstreaks des Movement Shooters: selbst bedient statt gerufen; low: geht auch unter der Erde
    { id: 'mg', key: 'KeyI', name: 'HEAVY MG', cost: CFG.mg, own: true, low: true },
    { id: 'missile', key: 'KeyU', name: 'MISSILE', cost: CFG.missile, own: true },
    { id: 'gunship', key: 'KeyP', name: 'GUNSHIP', cost: CFG.gunship, own: true },
    // nur MAYHEM
    { id: 'piano', key: 'Digit8', name: 'PIANO', cost: 1, radius: 6, fun: true },
    { id: 'napalm', key: 'Digit9', name: 'NAPALM', cost: 3, radius: 7, line: 70, fun: true },
    { id: 'fatman', key: 'Digit0', name: 'FAT MAN', cost: 7, radius: 46, fun: true }
  ];

  class Tactics {
    /** ctx: { scene, world, net, match, player, bots(), vehicles, artillery, projectiles, gunrun, streak, air, sound, hud, camera, eye, aim, aimPoint } – streak: { ready(), spend() } des Movement Shooters */
    constructor(ctx) {
      this.ctx = ctx;
      this.spots = new Map();     // Spieler-ID → Sekunden, die er noch markiert ist
      this.uav = 0;               // Restzeit des eigenen Aufklärers
      this.points = 0;
      this.placing = null;        // gewählter Schlag, dessen Ziel man gerade sucht
      this.frags = this.smokes = 0;
      this.cooldown = this.spotCooldown = this.boing = 0;
      const material = new THREE.MeshBasicMaterial({ color: 0xff5a3d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false });
      this.ring = new THREE.Group();
      const circle = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40).rotateX(-Math.PI / 2), material);
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3d, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthTest: false }));
      this.ring.add(circle, lane);
      this.ring.renderOrder = 998;
      this.ring.visible = false;
      ctx.scene.add(this.ring);
      this.planes = [];
      this.markGeometry = new THREE.ConeGeometry(0.22, 0.34, 3).rotateX(Math.PI);
      this.markMaterial = new THREE.MeshBasicMaterial({ color: 0xff3b2f, depthTest: false, transparent: true, opacity: 0.95 });
    }

    reset() {
      this.spots.clear();
      this.uav = 0;
      this.points = this.ctx.match.sim ? FPS.milsim.role.points : 0;
      this.placing = null;
      this.ring.visible = false;
      for (const p of this.planes) p.root.removeFromParent();
      this.planes = [];
      this.ctx.gunrun.clear();
      this.refill();
    }

    /** Neues Leben: Granaten auffüllen. */
    refill() {
      this.frags = CFG.frags + (this.ctx.match.sim ? FPS.milsim.role.frags : 0);
      this.smokes = CFG.smokes;
      if (this.ctx.match.equipment) this.ctx.match.equipment.refill();
    }

    /** Rufe, die es in diesem Modus gibt. */
    get calls() {
      const { match, world } = this.ctx;
      const low = (FPS.MAPS[world.mapId].roof ?? 90) < 20;   // U-Bahn und Zug: keine Sicht von oben
      return match.steps ? [] : CALLS.filter((c) => (!c.fun || match.fun) && !(c.own && !c.low && low));
    }

    can(id) { const kind = this.calls.find((c) => c.id === id); return !!kind && this.points >= this.price(kind); }
    pay(id) { this.points -= this.price(CALLS.find((c) => c.id === id)); }

    /** Der OFFICER der Kriegssimulation zahlt einen Punkt weniger. */
    price(kind) { return Math.max(1, kind.cost - (this.ctx.match.sim ? FPS.milsim.role.cost : 0)); }

    /** Kills mit Rakete, Gunship und eigenem MG zahlen nicht auf den nächsten Ruf ein. */
    earn(n) { if (!this.ctx.match.steps && !this.ctx.air.busy()) this.points = Math.min(CFG.max, this.points + n); }

    /** Kennt mein Team gerade den Ort dieses Gegners? */
    known(id) { return this.spots.has(id); }

    friend(id) {
      const { match, net } = this.ctx;
      return match.teams && net.peer && match.teamOf(id) === match.teamOf(net.peer.id);
    }

    // ---------- Markieren ----------
    /** Gegner nahe der Bildmitte markieren, wenn man ihn wirklich sieht. */
    spot() {
      const { net, match, world, eye, aim, sound, hud, vehicles } = this.ctx;
      const from = eye(), dir = aim();
      let best = null, least = 0.07;
      for (const [id, remote] of net.remotes) {
        if (remote.target.y < -50 || this.friend(id)) continue;
        const at = remote.group.position.clone().setY(remote.group.position.y + 1.3);
        const angle = dir.angleTo(at.clone().sub(from));
        const seat = vehicles.seatOf(id);
        if (angle > (seat ? least * 1.8 : least) || (!seat && world.space.blocked(from, at))) continue;
        least = angle;
        best = id;
      }
      if (!best) return sound.empty();
      net.event({ e: 'spot', to: best });
      sound.spotted();
      if (match.sim) return match.soldier.contact(net.remotes.get(best).group.position, 'YOU');
      this.mark(best);
      hud.registerHit({ points: 10, killed: false, head: false, kills: 0, label: ' ENEMY SPOTTED' });
    }

    mark(id, time = CFG.spotTime) {
      this.spots.set(id, Math.max(time, this.spots.get(id) || 0));
    }

    receive(id, msg) {
      const { match, net } = this.ctx;
      if (msg.e === 'spot' && this.friend(id) && net.remotes.has(msg.to) && !this.friend(msg.to)) {
        if (match.sim) match.soldier.contact(net.remotes.get(msg.to).group.position, match.nameOf(id)); else this.mark(msg.to);
      }
      if (msg.e === 'uav' && this.friend(id)) { this.uav = CFG.reconTime; match.log(`${match.nameOf(id)} called RECON`); }
      if (msg.e === 'air' && (msg.n === 0 || msg.n === 1)) {
        const name = msg.n ? 'GUNSHIP' : 'MISSILE';
        if (this.friend(id)) return match.log(`${match.nameOf(id)} called a ${name}`);
        match.announce(`ENEMY ${name} – GET UNDER A ROOF`);
        this.ctx.sound.siren();
      }
      if (msg.e === 'plane' && Array.isArray(msg.a) && msg.a.length === 4 && msg.a.every(Number.isFinite)) this.plane(msg.a[0], msg.a[1], Math.atan2(msg.a[2], msg.a[3]));
    }

    // ---------- Unterstützung ----------
    call(kind, at, yaw) {
      const { net, match, artillery, sound, world } = this.ctx;
      if (match.real) this.points -= this.price(kind); else this.ctx.streak.spend();
      sound.streakReady();
      if (kind.id === 'gunrun') { match.announce('A-10 INBOUND'); return this.ctx.gunrun.call(at, yaw); }
      if (kind.id === 'recon') {
        this.uav = CFG.reconTime;
        net.event({ e: 'uav' });
        match.announce('RECON ONLINE');
        return;
      }
      const drop = (x, z, time) => {
        const h = FPS.CONFIG.arena.half;
        const p = artillery.surface(clamp(x, -h, h), clamp(z, -h, h));
        artillery.drop(p, time, 'me');
        net.event({ e: 'shell', a: p.toArray().map(round), d: round(time) });
      };
      if (kind.fun) {   // fällt als Geschoss vom Himmel, so sehen es alle
        const { projectiles } = this.ctx;
        const fall = (x, z, up) => { const p = artillery.surface(clamp(x, -FPS.CONFIG.arena.half, FPS.CONFIG.arena.half), clamp(z, -FPS.CONFIG.arena.half, FPS.CONFIG.arena.half)); projectiles.fire(kind.id, p.setY(p.y + up), new THREE.Vector3(0, kind.id === 'fatman' ? -7 : -4, 0), 'me'); };
        match.announce({ piano: 'HEADS UP', napalm: 'NAPALM INBOUND', fatman: 'FAT MAN IS COMING' }[kind.id]);
        if (kind.id !== 'napalm') { if (kind.id === 'fatman') sound.siren(); fall(at.x, at.z, kind.id === 'piano' ? 55 : 80); return; }
        this.plane(at.x, at.z, yaw);
        net.event({ e: 'plane', a: [at.x, at.z, Math.sin(yaw), Math.cos(yaw)].map((v) => Math.round(v * 100) / 100) });
        for (let i = 0; i < 9; i++) fall(at.x - Math.sin(yaw) * (i - 4) * 8, at.z - Math.cos(yaw) * (i - 4) * 8, 62 + i * 5);
        return;
      }
      if (kind.id === 'barrage') {
        match.announce('BARRAGE INBOUND');
        for (let i = 0; i < CFG.shells; i++) {
          const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * kind.radius;
          drop(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, 3 + i * 0.55 + rand(0, 0.3));
        }
        return;
      }
      match.announce('AIRSTRIKE INBOUND');
      const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
      this.plane(at.x, at.z, yaw);
      net.event({ e: 'plane', a: [at.x, at.z, Math.sin(yaw), Math.cos(yaw)].map((v) => Math.round(v * 100) / 100) });
      for (let i = 0; i < 8; i++) drop(at.x + dx * (i - 3.5) * 8, at.z + dz * (i - 3.5) * 8, 3.4 + i * 0.16);
    }

    /** Bomber, der in Blickrichtung über das Ziel fliegt (nur Optik). */
    plane(x, z, yaw) {
      const root = new THREE.Group();
      const add = (w, h, d, color, px, py, pz, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color)); m.position.set(px, py, pz); m.rotation.y = ry; m.castShadow = true; root.add(m); };
      add(1.6, 1.6, 13, 0x5b6472, 0, 0, 0);
      add(1.1, 1.1, 2.4, 0x3a404b, 0, 0.1, -7.2);
      for (const k of [-1, 1]) { add(9, 0.25, 2.6, 0x4b5462, k * 5, 0.2, 0.8, k * -0.28); add(3.4, 0.2, 1.4, 0x4b5462, k * 2, 0.2, 5.8, k * -0.25); add(1, 1, 3, 0x3a404b, k * 4, -0.6, 0.2); }
      add(0.2, 2.6, 2, 0x4b5462, 0, 1.6, 5.8);
      root.rotation.y = yaw;
      this.ctx.scene.add(root);
      this.planes.push({ root, x, z, yaw, t: 0, heard: false });
      if (this.planes.length > 4) this.planes.shift().root.removeFromParent();
    }

    // ---------- Jeden Frame ----------
    /** Tasten zu Fuß. Liefert nichts, schluckt beim Zielsuchen die Maustasten. */
    control(dt, input) {
      const { match, projectiles, player, eye, aim, sound } = this.ctx;
      this.cooldown -= dt;
      this.spotCooldown -= dt;
      this.boing -= dt;
      const throwIt = (kind) => {
        this.cooldown = 0.7;
        sound.throwing();
        projectiles.throw(kind, eye(), aim(), 'me', player.velocity);
      };
      if (!match.real) {
        if (input.pressed.has('KeyH') && this.boing <= 0) { this.boing = CFG.boing; throwIt('boing'); }
        const run = CALLS.find((c) => c.id === 'gunrun');
        if (input.pressed.has(run.key)) { if (this.placing) this.placing = null; else if (this.ctx.streak.ready()) this.placing = run; else sound.empty(); }
        return this.place(input);
      }
      if (input.pressed.has('KeyQ') && this.spotCooldown <= 0) { this.spotCooldown = 0.4; this.spot(); }
      if ((input.pressed.has('KeyG') || input.pressed.has('KeyH')) && this.cooldown <= 0) { if (this.frags > 0) { this.frags--; throwIt('frag'); } else sound.empty(); }
      if (input.pressed.has('KeyX') && this.cooldown <= 0) { if (this.smokes > 0) { this.smokes--; throwIt('smoke'); } else sound.empty(); }
      for (const kind of this.calls) {
        if (!input.pressed.has(kind.key) || kind.id === 'mg') continue;   // das MG stellt turret.js auf
        if (this.placing === kind) this.placing = null;
        else if (this.points < this.price(kind)) sound.empty();
        else if (kind.own) {
          this.placing = null;
          this.pay(kind.id);
          this.ctx.net.event({ e: 'air', n: kind.id === 'gunship' ? 1 : 0 });
          return this.ctx.air.launch(kind.id);
        }
        else if (kind.radius) this.placing = kind;
        else this.call(kind);
      }
      this.place(input);
    }

    /** Ziel des gewählten Schlags suchen: Linksklick bestätigt, Rechtsklick bricht ab. */
    place(input) {
      const { player } = this.ctx;
      if (!this.placing) { this.ring.visible = false; return; }
      const kind = this.placing;
      const at = this.ctx.aimPoint();
      const ok = at.distanceTo(player.position) < 260;
      this.ring.visible = true;
      this.ring.position.copy(at).setY(at.y + 0.4);
      this.ring.children[0].scale.setScalar(kind.radius);
      this.ring.children[1].visible = !!kind.line;
      this.ring.children[1].scale.set(kind.radius * 2, 1, kind.line || 1);
      this.ring.rotation.y = player.yaw;
      if (input.firePressed && ok) { this.placing = null; this.call(kind, at, player.yaw); }
      if (input.aim) this.placing = null;
      input.fire = input.firePressed = input.aim = false;
    }

    /** Text für die Anzeige links oben. */
    get text() {
      const { match } = this.ctx;
      const name = FPS.keys.name;
      const line = (kind) => `${kind.name.padEnd(10)} ${this.placing === kind ? 'LMB CONFIRM' : this.points >= this.price(kind) ? `READY – ${keyName(kind)}` : `${this.points} / ${kind.cost}`}`;
      return `${this.calls.map((kind) => `${line(kind)}\n`).join('')}GRENADE    ${this.frags} – ${name('KeyG')}\nSMOKE      ${this.smokes} – ${name('KeyX')}${this.uav > 0 ? `\nRECON ON   ${Math.ceil(this.uav)}s` : ''}${match.sim ? match.convoy.lines + match.stand.lines + match.charge.lines + match.equipment.lines + match.squad.line + match.missions.lines + (match.night.active ? `\nGOGGLES    ${match.night.goggles ? 'ON' : 'OFF'} – ${name('KeyL')}` : '') : ''}`;
    }

    update(dt) {
      this.ctx.gunrun.update(dt);
      if (this.ctx.match.dead > 0) { this.placing = null; this.ring.visible = false; }
      this.uav = Math.max(0, this.uav - dt);
      for (const [id, time] of this.spots) {
        const remote = this.ctx.net.remotes.get(id);
        if (time <= dt || !remote || remote.target.y < -50) this.spots.delete(id);
        else this.spots.set(id, time - dt);
      }
      // Rotes Dreieck über markierten Gegnern
      for (const [id, remote] of this.ctx.net.remotes) {
        const on = this.spots.has(id);
        if (on && !remote.spot) {
          remote.spot = new THREE.Mesh(this.markGeometry, this.markMaterial);
          remote.spot.position.y = 2.5;
          remote.spot.renderOrder = 997;
          remote.spot.userData.ghost = true;
          remote.group.add(remote.spot);
        }
        if (remote.spot) {
          remote.spot.visible = on;
          if (on) { remote.spot.rotation.y += dt * 2; remote.spot.scale.setScalar(clamp(remote.group.position.distanceTo(this.ctx.camera.position) / 22, 1, 5)); }
        }
      }
      for (const p of [...this.planes]) {
        p.t += dt;
        const s = (p.t - 3.6) * 70;   // über dem Ziel, wenn die Bomben fallen
        const ground = this.ctx.world.space.floor(p.x, p.z);
        p.root.position.set(p.x - Math.sin(p.yaw) * s, ground + 48, p.z - Math.cos(p.yaw) * s);
        if (!p.heard && p.t > 1.4) { p.heard = true; this.ctx.sound.flyby(p.root.position.distanceTo(this.ctx.camera.position)); }
        if (p.t > 9) { p.root.removeFromParent(); this.planes.splice(this.planes.indexOf(p), 1); }
      }
    }
  }

  FPS.Tactics = Tactics;
})();
