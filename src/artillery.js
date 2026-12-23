// Geschütze der Map (world.guns): F übernimmt eins, das Ziel wählt man von oben, die Granate schlägt Sekunden später ein.
// Den Schaden macht nur der Schütze (oder sein Bot), die anderen sehen und hören den Einschlag.
(() => {
  const { flat, rand, clamp } = FPS.util;
  const { box } = FPS.viewmodelKit;
  const CFG = FPS.CONFIG.artillery;
  // Art des Geschützes: 5. Wert in world.guns ('mortar'), sonst Feldgeschütz
  const KINDS = { gun: CFG, mortar: { ...CFG, ...FPS.CONFIG.mortar }, siege: { ...CFG, ...FPS.CONFIG.siege } };
  const GREEN = 0x55613f;
  const STEEL = 0x3a404b;
  const SEAT = 1.9;          // so weit hinter dem Geschütz steht der Schütze
  const UP = new THREE.Vector3(0, 1, 0);
  const VIEW = 78;           // Höhe der Zielkamera

  const SWOOP = 0.55;        // Sekunden für die Kamerafahrt zwischen Schütze und Zielansicht
  const APEX = 62;           // Scheitelhöhe der Flugbahn

  /** Mörser: Bodenplatte, Zweibein, kurzes steiles Rohr. */
  function buildMortar() {
    const root = new THREE.Group();
    const top = new THREE.Group();   // dreht sich zum Ziel
    root.add(top);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 10), flat(STEEL));
    plate.position.set(0, 0.05, 0.3);
    root.add(plate);
    const barrel = new THREE.Group();
    barrel.position.set(0, 0.14, 0.3);
    barrel.rotation.x = 1.1;
    top.add(barrel);
    const tube = new THREE.Group();
    barrel.add(tube);
    for (const [r, h, z, color] of [[0.085, 1.5, -0.75, GREEN], [0.1, 0.1, -1.45, STEEL], [0.11, 0.16, -0.08, STEEL]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), flat(color));
      m.rotation.x = -Math.PI / 2;
      m.position.z = z;
      tube.add(m);
    }
    const muzzle = new THREE.Object3D();
    muzzle.position.z = -1.6;
    tube.add(muzzle);
    for (const k of [-1, 1]) box(top, STEEL, 0.05, 1.05, 0.05, k * 0.25, 0.48, -0.32, 0.12, 0, k * 0.32);
    for (let i = 0; i < 4; i++) {   // bereitgelegte Granaten
      const shell = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 7), flat(0x6b5a2c));
      shell.position.set(0.85 + (i % 2) * 0.2, 0.21, 0.1 + Math.floor(i / 2) * 0.22);
      root.add(shell);
    }
    root.traverse((o) => { o.castShadow = o.isMesh; });
    FPS.util.compact(root);
    return { root, top, barrel, tube, muzzle };
  }

  function build() {
    const root = new THREE.Group();
    const top = new THREE.Group();   // Oberlafette: dreht sich zum Ziel, Räder und Holme bleiben stehen
    root.add(top);
    const cyl = (r0, r1, h, color, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10), flat(color));
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      root.add(m);
      return m;
    };
    for (const k of [-1, 1]) {
      cyl(0.62, 0.62, 0.16, 0x6d5236, k * 0.95, 0.62, 0, 0, Math.PI / 2);
      cyl(0.16, 0.16, 0.24, STEEL, k * 0.95, 0.62, 0, 0, Math.PI / 2);
      box(root, GREEN, 0.14, 0.14, 2.6, k * 0.42, 0.34, 1.35, 0.16, k * 0.16, 0);     // Holme
      box(top, GREEN, 0.72, 0.95, 0.06, k * 0.52, 1.15, -0.42, -0.12, 0, 0);          // Schild
    }
    box(root, STEEL, 1.9, 0.14, 0.14, 0, 0.62, 0);
    box(top, GREEN, 0.46, 0.4, 1, 0, 1.02, 0.1);
    const barrel = new THREE.Group();                 // Rohr, läuft beim Schuss zurück
    barrel.position.set(0, 1.18, 0.1);
    barrel.rotation.x = 0.62;
    top.add(barrel);
    const tube = new THREE.Group();
    barrel.add(tube);
    for (const [r0, r1, h, z, color] of [[0.11, 0.15, 2.7, -1.5, STEEL], [0.16, 0.16, 0.3, -2.75, 0x24272b], [0.19, 0.19, 0.6, 0.05, GREEN]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 9), flat(color));
      m.rotation.x = -Math.PI / 2;
      m.position.z = z;
      tube.add(m);
    }
    const muzzle = new THREE.Object3D();
    muzzle.position.z = -3;
    tube.add(muzzle);
    root.traverse((o) => { o.castShadow = o.isMesh; });
    FPS.util.compact(root);
    return { root, top, barrel, tube, muzzle };
  }

  /** Eisenbahngeschütz: nur der drehbare Oberbau, der Wagen darunter gehört zur Map (summit.js). */
  function buildSiege() {
    const root = new THREE.Group(), top = new THREE.Group(), barrel = new THREE.Group(), tube = new THREE.Group();
    root.add(top);
    const cyl = (parent, r0, r1, h, z, color, x = 0, y = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 14), flat(color)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); parent.add(m); };
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.3, 18), flat(STEEL));
    plate.position.y = 0.3;
    root.add(plate);
    for (const k of [-1, 1]) {
      box(top, GREEN, 0.22, 2.1, 2.6, k * 0.85, 1.4, 0.1);                 // Lafettenwände
      box(top, STEEL, 0.28, 0.5, 0.5, k * 0.88, 2.2, 0);
      box(top, 0xd9a520, 0.24, 0.1, 2.62, k * 0.85, 0.42, 0.1);
      box(top, 0x24272b, 0.5, 0.06, 1.6, k * 1.25, 0.95, 0.6);             // Trittbretter
    }
    box(top, GREEN, 1.6, 0.3, 1, 0, 0.6, -0.6);
    barrel.position.set(0, 2.2, 0);
    barrel.rotation.x = 1;
    top.add(barrel);
    barrel.add(tube);
    cyl(tube, 0.3, 0.42, 6.4, -4.1, STEEL);
    cyl(tube, 0.5, 0.56, 2.4, -0.4, GREEN);
    cyl(tube, 0.62, 0.62, 0.5, 0.95, 0x24272b);                            // Verschluss
    cyl(tube, 0.42, 0.42, 0.5, -7.1, 0x24272b);
    for (const z of [-2, -3.4]) cyl(tube, 0.45, 0.45, 0.14, z, 0x24272b);
    for (const k of [-1, 1]) cyl(barrel, 0.11, 0.11, 2.6, -1, 0x24272b, k * 0.42, 0.52);   // Rohrbremse
    const muzzle = new THREE.Object3D();
    muzzle.position.z = -7.5;
    tube.add(muzzle);
    root.traverse((o) => { o.castShadow = o.isMesh; });
    FPS.util.compact(root);
    return { root, top, barrel, tube, muzzle };
  }
  // Granatsorten, Wechsel mit X. Nummer = Kennung im Netz. Nur Sprenggranaten machen Schaden.
  const LOADS = [['HE', 'HIGH EXPLOSIVE'], ['SMOKE', 'SMOKE SCREEN'], ['STAR', 'STAR SHELL']];

  const BUILD = { gun: build, mortar: buildMortar, siege: buildSiege };

  class Artillery {
    /** ctx: { scene, world, player, net, match, bots(), explosions, smoke, sound, hud, rig, weapons, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.guns = [];
      this.sort = 0;        // gewählte Granatsorte (LOADS)
      this.shells = [];
      this.active = null;
      this.aim = new THREE.Vector3();
      this.ray = new THREE.Raycaster();
      this.label = document.getElementById('arty');
      this.sight = document.getElementById('arty-sight');   // Optik der Zielansicht: Fadenkreuz, Ladebalken, Granaten
      this.loadBar = this.sight.querySelector('b');
      this.rounds = this.sight.querySelector('i');
      this.view = 0;             // 0 = Kamera des Schützen, 1 = Zielansicht
      this.shown3d = new THREE.Vector3();   // geglättetes Ziel, dem Kamera und Kreis folgen
      this.jolt = 0;             // Wackeln beim Abschuss und bei Einschlägen
      this.last = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 55 };
      // Zielkreis am Boden und ein Vorrat fallender Granaten
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
      this.ring.rotation.x = -Math.PI / 2;
      this.ring.renderOrder = 998;
      this.ring.visible = false;
      ctx.scene.add(this.ring);
      // Innerer Kreis: hier ist ein Treffer tödlich. Dazu Markierungen, die sich bis zum Einschlag zusammenziehen.
      this.core = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), this.ring.material);
      this.core.scale.setScalar(0.45);
      this.core.renderOrder = 998;
      this.ring.add(this.core);
      this.marks = Array.from({ length: 4 }, () => {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 4, 1), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, side: THREE.DoubleSide, depthTest: false }));
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 998;
        m.visible = false;
        ctx.scene.add(m);
        return m;
      });
      this.models = Array.from({ length: 6 }, () => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 7), flat(0x24272b));
        m.visible = false;
        ctx.scene.add(m);
        return m;
      });
    }

    /** Geschütze der gerade geladenen Map aufstellen. */
    load() {
      this.leave();
      for (const gun of this.guns) {
        gun.root.removeFromParent();
        gun.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      const { world, scene } = this.ctx;
      this.guns = world.guns.map(([x, y, z, yaw, kind = 'gun']) => {
        const cfg = KINDS[kind];
        const gun = { ...BUILD[kind](), cfg, kind, at: [x, y, z, yaw], cooldown: 0, ammo: cfg.shells, refill: 0, swing: 0, lift: null, seat: new THREE.Vector3(x + Math.sin(yaw) * SEAT, y, z + Math.cos(yaw) * SEAT) };
        gun.root.position.set(x, y, z);
        gun.root.rotation.y = yaw;
        scene.add(gun.root);
        gun.root.updateMatrixWorld(true);
        const block = new THREE.Box3(new THREE.Vector3(x - 1.05, y, z - 0.75), new THREE.Vector3(x + 1.05, y + (kind === 'mortar' ? 0.9 : 1.5), z + 0.75));
        if (kind === 'siege') block.expandByVector(new THREE.Vector3(0.2, 0.3, 0.5));
        else block.wire = true;   // niedrig genug, um darüber zu schießen
        world.colliders.push(block);
        return gun;
      });
    }

    /** Neues Match: alle Geschütze geladen, keine Granaten mehr in der Luft. */
    reset() {
      this.leave();
      this.shells = [];
      for (const gun of this.guns) Object.assign(gun, { cooldown: 0, ammo: gun.cfg.shells, refill: 0 });
    }

    /** Ist das Ziel weder zu nah noch zu weit? */
    reaches(gun, at) {
      const d = Math.hypot(at.x - gun.at[0], at.z - gun.at[2]);
      return d >= gun.cfg.minRange && d <= gun.cfg.maxRange;
    }

    /** Rohr auf ein Ziel richten: nah = steil. */
    point(gun, at) {
      const [x, , z, yaw] = gun.at;
      const dx = at.x - x, dz = at.z - z;
      const turn = Math.atan2(-dx, -dz) - yaw;
      gun.swing = Math.atan2(Math.sin(turn), Math.cos(turn));
      gun.lift = gun.kind === 'siege' ? clamp(1.3 - Math.hypot(dx, dz) / 800, 0.95, 1.25) : gun.cfg === CFG ? clamp(1.05 - Math.hypot(dx, dz) / 420, 0.35, 1) : clamp(1.4 - Math.hypot(dx, dz) / 260, 0.95, 1.35);
    }

    near() {
      const p = this.ctx.player.position;
      return this.guns.find((g) => Math.hypot(p.x - g.at[0], p.z - g.at[2]) < CFG.reach && Math.abs(p.y - g.at[1]) < 1.2);
    }

    /** Zu Fuß: F übernimmt das Geschütz. Liefert true, wenn eins da war. */
    control(input) {
      const gun = input.pressed.has('KeyF') && this.near();
      if (!gun) return;
      const { player, weapons, hud, sound } = this.ctx;
      input.pressed.delete('KeyF');
      weapons.cancelCharge();
      weapons.ads = 0;
      player.halt();
      this.active = gun;
      this.sort = 0;
      const [x, , z, yaw] = gun.at;
      const reach = Math.min(110, gun.cfg.maxRange * 0.7);
      this.aim.set(x - Math.sin(yaw) * reach, 0, z - Math.cos(yaw) * reach);
      this.aim.y = this.surface(this.aim.x, this.aim.z).y;
      this.shown3d.copy(this.aim);
      this.sight.classList.remove('hidden');
      for (const cloud of this.ctx.world.clouds) cloud.visible = false;   // sonst hängen sie vor dem Ziel
      hud.root.classList.add('mounted', 'spotting');
      sound.heavyUnlock();
    }

    leave() {
      if (!this.active) return;
      this.active = null;
      this.ring.visible = false;
      this.sight.classList.add('hidden');
      for (const cloud of this.ctx.world.clouds) cloud.visible = true;
      this.ctx.hud.root.classList.remove('mounted', 'spotting');
      this.ctx.sound.heavyUnlock();
    }

    /** Hinweis fürs Visier, ob der Beobachtungsposten besetzt ist. */
    spotting() {
      const { spotter } = FPS.MAPS[this.ctx.world.mapId];
      return !spotter || !this.ctx.match.teams ? '' : this.spotted(this.ctx.net.peer.id) ? 'SPOTTER: PRECISE · ' : `NO SPOTTER · `;
    }

    /** Boden oder Dach an dieser Stelle, von oben gesehen. */
    surface(x, z) {
      this.ray.set(new THREE.Vector3(x, FPS.MAPS[this.ctx.world.mapId].roof ?? 90, z), new THREE.Vector3(0, -1, 0));
      const hit = this.ray.intersectObjects(this.ctx.world.solids, false).find((h) => !h.object.userData.toy);   // nicht den Zeppelin
      return hit ? hit.point : new THREE.Vector3(x, 0, z);
    }

    /** Ein Frame am Geschütz: Ziel verschieben, feuern. Liefert false, wenn man keins bedient. */
    frame(dt, input, camera) {
      const gun = this.active;
      if (!gun) return false;
      const { player, sound } = this.ctx;
      if (input.pressed.has('KeyF') || Math.hypot(player.knock.x, player.knock.z) > 4) {
        input.pressed.delete('KeyF');
        this.leave();
        return false;
      }
      player.velocity.set(0, 0, 0);
      const [x, , z, yaw] = gun.at;
      const speed = (input.aim ? 0.05 : 0.13) * (FPS.CONFIG.player.sensitivity / 0.0022);
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      this.aim.x += (cos * input.dx + sin * input.dy) * speed;
      this.aim.z += (-sin * input.dx + cos * input.dy) * speed;
      const half = FPS.CONFIG.arena.half - 4;
      this.aim.x = clamp(this.aim.x, -half, half);
      this.aim.z = clamp(this.aim.z, -half, half);
      // Mindestentfernung: nicht auf die eigenen Füße
      const away = new THREE.Vector3(this.aim.x - x, 0, this.aim.z - z);
      const inRange = this.reaches(gun, this.aim);
      const { cfg } = gun;
      this.point(gun, this.aim);
      this.aim.y = this.surface(this.aim.x, this.aim.z).y;
      if (input.pressed.has('KeyX') && gun.kind !== 'siege') { this.sort = (this.sort + 1) % LOADS.length; sound.selector(); }
      if (input.firePressed) {
        if (gun.cooldown > 0 || !inRange || gun.ammo < 1) sound.empty();
        else this.fire(gun, this.aim, null, this.sort);
      }
      this.ring.visible = true;
      const loaded = gun.cooldown <= 0 && gun.ammo > 0;
      this.time = (this.time || 0) + dt;
      const eye = this.shown3d;
      const lag = 1 - Math.exp(-14 * dt);
      eye.lerp(this.aim, lag);
      this.ring.position.copy(this.aim).setY(this.aim.y + 0.15);
      this.ring.scale.setScalar(cfg.radius * (1 + (loaded && inRange ? Math.sin(this.time * 6) * 0.02 : 0)));
      this.ring.material.color.set(!inRange ? 0x888888 : loaded ? 0xff3b3b : 0xffa62b);
      this.zoom = FPS.util.damp(this.zoom ?? 1, input.aim ? 0.55 : 1, 9, dt);
      this.view = Math.min(1, this.view + dt / SWOOP);
      const shake = this.jolt * this.jolt;
      const target = this.last;
      target.position.set(eye.x + sin * 26 * this.zoom + FPS.util.noise(this.time * 31) * shake * 2.2, eye.y + VIEW * this.zoom, eye.z + cos * 26 * this.zoom + FPS.util.noise(this.time * 27 + 9) * shake * 2.2);
      camera.position.copy(target.position);
      camera.lookAt(eye);
      camera.rotateZ(FPS.util.noise(this.time * 23 + 4) * shake * 0.05 - clamp((this.aim.x - eye.x) * cos - (this.aim.z - eye.z) * sin, -12, 12) * 0.004);   // legt sich in die Bewegung
      target.quaternion.copy(camera.quaternion);
      target.fov = camera.fov = 55;
      this.blend(camera, FPS.util.smooth(this.view));
      const wait = gun.cooldown > 0 ? 1 - gun.cooldown / cfg.reload : 1;
      this.loadBar.style.width = `${(gun.ammo > 0 ? wait : Math.max(0, 1 - gun.refill / cfg.refill)) * 100}%`;
      this.sight.classList.toggle('ready', loaded && inRange);
      const rounds = '▮'.repeat(gun.ammo) + '▯'.repeat(cfg.shells - gun.ammo);
      if (this.rounds.textContent !== rounds) this.rounds.textContent = rounds;
      const range = away.length();
      this.text = `${cfg.name} · ${!inRange ? (range < cfg.minRange ? 'TOO CLOSE' : 'TOO FAR') : gun.ammo < 1 ? `NO SHELLS ${Math.ceil(gun.refill)}s` : gun.cooldown > 0 ? 'LOADING' : 'READY · LMB FIRE'} · ${Math.round(range)} m · ${this.spotting()}${gun.kind === 'siege' ? '' : `${FPS.keys.name('KeyX')} SHELL: ${LOADS[this.sort][0]} · `}RMB ZOOM · ${FPS.keys.name('KeyF')} LEAVE`;
      return true;
    }

    /** Kamera zwischen Schütze (0) und Zielansicht (1) überblenden. */
    blend(camera, share) {
      const { player } = this.ctx;
      const from = new THREE.Vector3(player.position.x, player.position.y + player.eye, player.position.z);
      const look = new THREE.Quaternion().setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ'));
      camera.position.lerpVectors(from, this.last.position, share);
      camera.position.y += Math.sin(share * Math.PI) * 14;   // im Bogen nach oben, nicht durch Wände und Hügel
      camera.quaternion.slerpQuaternions(look, this.last.quaternion, share);
      camera.fov = FPS.util.lerp(FPS.CONFIG.camera.fov, this.last.fov, share);
      camera.updateProjectionMatrix();
    }

    /** Nach dem Verlassen schwebt die Kamera zurück zum Schützen. Läuft nach rig.apply. */
    settle(dt, camera) {
      if (this.view <= 0) return;
      this.view = Math.max(0, this.view - dt / (SWOOP * 0.7));
      if (this.view > 0) this.blend(camera, FPS.util.smooth(this.view));
    }

    /** Steht jemand aus dem Team von id auf dem Beobachtungsposten der Map? */
    spotted(id) {
      const { world, match, net, player } = this.ctx, { spotter } = FPS.MAPS[world.mapId];
      if (!spotter || !match.teams) return false;
      const there = (p) => Math.hypot(p.x - spotter.x, p.z - spotter.z) < spotter.r && Math.abs(p.y - spotter.y) < 7;
      const team = match.teamOf(id);
      if (match.teamOf(net.peer.id) === team && !(match.dead > 0) && there(player.position)) return true;
      return [...net.remotes].some(([other, remote]) => match.teamOf(other) === team && there(remote.group.position));
    }

    /** Granate abfeuern. bot = Schütze, wenn es nicht der Spieler ist. sort: siehe LOADS. */
    fire(gun, target, bot = null, sort = 0) {
      const { net } = this.ctx;
      const { cfg } = gun;
      this.spend(gun);
      this.point(gun, target);
      const off = (this.spotted(bot ? bot.id : net.peer.id) ? 0.35 : 1) * (cfg.spread + cfg.scatter * Math.hypot(target.x - gun.at[0], target.z - gun.at[2]));   // weit weg = ungenau
      const at = this.surface(target.x + rand(-off, off), target.z + rand(-off, off));
      const a = at.toArray().map((v) => Math.round(v * 10) / 10);
      this.drop(at, cfg.flight, bot || 'me', gun, sort);
      this.ctx.bots().post(bot, { e: 'shell', a, d: cfg.flight, n: this.guns.indexOf(gun), k: sort || undefined });
      this.recoil(gun);
    }

    /** Ein Schuss weniger, neu laden: gilt für alle, denn das Geschütz steht nur einmal da. */
    spend(gun) {
      gun.cooldown = gun.cfg.reload;
      if (gun.ammo === gun.cfg.shells) gun.refill = gun.cfg.refill;
      gun.ammo = Math.max(0, gun.ammo - 1);
    }

    /** Knall, Rücklauf und Pulverqualm am Geschütz. */
    recoil(gun) {
      const { sound, smoke, camera } = this.ctx;
      if (gun === this.active) this.jolt = 1;
      gun.tube.position.z = { siege: 1.5, gun: 0.7, mortar: 0.25 }[gun.kind];
      if (gun.kind === 'siege') { this.ctx.match.announce('RAILWAY GUN FIRED – TAKE COVER'); sound.siren(); }
      gun.root.updateMatrixWorld(true);
      const muzzle = gun.muzzle.getWorldPosition(new THREE.Vector3());
      sound.explosion(muzzle.distanceTo(camera.position) + 25);
      const out = new THREE.Vector3(0, 0, -1).transformDirection(gun.muzzle.matrixWorld);
      for (let i = 0; i < 26; i++) smoke.spawn(muzzle, out.clone().multiplyScalar(rand(2, 11)).add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1))), { size: rand(0.3, 0.8), life: rand(0.4, 1.4), color: i < 8 ? 0xffb347 : 0x9a9a94, opacity: 0.6, rise: 0.6 });
    }

    /** Granate eines Mitspielers (Daten aus dem Netz: prüfen). */
    receive(msg) {
      if (!Array.isArray(msg.a) || msg.a.length !== 3 || !msg.a.every(Number.isFinite) || !Number.isFinite(msg.d)) return;
      const gun = this.guns[msg.n];   // ohne gültige Nummer: Sperrfeuer von außerhalb
      const at = new THREE.Vector3(...msg.a);
      this.drop(at, clamp(msg.d, 0.5, 10), null, gun, LOADS[msg.k] ? msg.k : 0);
      if (gun) { this.spend(gun); this.point(gun, at); this.recoil(gun); }
    }

    /** by: 'me', ein Bot oder null (nur ansehen). gun: Geschütz, aus dem sie kommt (sonst fällt sie senkrecht). */
    drop(at, time, by, gun = null, sort = 0) {
      if (this.shells.length > 60) return;
      this.shells.push({ at, time, by, total: time, from: gun && new THREE.Vector3(gun.at[0], gun.at[1] + 1.5, gun.at[2]), cfg: gun ? gun.cfg : CFG, whistle: false, sort });
    }

    burst({ at, by, cfg, sort }) {
      const { explosions, sound, camera, rig, match } = this.ctx;
      if (sort) return this.onSpecial(at, LOADS[sort][0]);
      const point = at.clone().setY(at.y + 0.7);
      explosions.spawn(at, new THREE.Vector3(0, 1, 0), cfg);
      if (this.active) this.jolt = Math.max(this.jolt, 0.8 * Math.max(0, 1 - at.distanceTo(this.shown3d) / 60));
      if (this.onBurst) this.onBurst(at, by, cfg);
      const distance = at.distanceTo(camera.position);
      sound.place(at, () => sound.explosion(distance));
      rig.addShake(1.3 * Math.max(0, 1 - distance / 45));
      // Wer hinter einer Wand oder im Nachbargraben steht, ist sicher
      if (by === 'me') match.blast(point, cfg, cfg.damage, 'arty', (body) => this.covered(point, body));
      else if (by === 'wild') match.mayhem.zap(point, cfg, cfg.damage, 'arty');   // MAYHEM: gehört niemandem
      else if (by) this.ctx.bots().blast(by, point, cfg, cfg.damage, 'arty', true);
    }

    covered(from, to) {
      const dir = to.clone().sub(from);
      const far = dir.length();
      this.ray.set(from, dir.normalize());
      const hit = this.ray.intersectObjects(this.ctx.world.solids, false)[0];
      return !!hit && hit.distance < far - 0.3;
    }

    update(dt) {
      if (this.ctx.match.dead > 0) { this.leave(); this.view = 0; }
      for (const gun of this.guns) {
        gun.cooldown -= dt;
        if (gun.ammo < gun.cfg.shells && (gun.refill -= dt) <= 0) { gun.ammo++; gun.refill = gun.cfg.refill; }
        gun.tube.position.z = FPS.util.damp(gun.tube.position.z, 0, gun.kind === 'siege' ? 1.4 : 4, dt);
        gun.top.rotation.y = FPS.util.damp(gun.top.rotation.y, gun.swing, 5, dt);
        if (gun.lift) gun.barrel.rotation.x = FPS.util.damp(gun.barrel.rotation.x, gun.lift, 5, dt);
      }
      this.jolt = Math.max(0, this.jolt - dt * 1.8);
      for (const model of this.models) model.visible = false;
      for (const mark of this.marks) mark.visible = false;
      const here = this.ctx.camera.position;
      this.danger = false;
      let shown = 0, marked = 0;
      for (const shell of [...this.shells]) {
        shell.time -= dt;
        if (!this.active && !shell.sort && shell.time < 1.9 && shell.by !== 'me' && shell.at.distanceTo(here) < shell.cfg.radius + 7) this.danger = true;
        if (!shell.whistle && shell.time < 1.9) {
          shell.whistle = true;
          this.ctx.sound.meteorWhistle(shell.at.distanceTo(this.ctx.camera.position));
        }
        if (shell.time <= 0) {
          this.shells.splice(this.shells.indexOf(shell), 1);
          this.burst(shell);
          continue;
        }
        if (this.active && shell.by === 'me' && marked < this.marks.length) {   // zieht sich zusammen, bis es einschlägt
          const mark = this.marks[marked++];
          const left = shell.time / shell.total;
          mark.visible = true;
          mark.position.copy(shell.at).setY(shell.at.y + 0.2);
          mark.scale.setScalar(1.5 + left * 9);
          mark.rotation.z = left * 4;
          mark.material.opacity = 1 - left * 0.6;
        }
        if ((shell.from || shell.time < 1.2) && shown < this.models.length) {
          const model = this.models[shown++];
          const old = model.position.clone();
          model.visible = true;
          if (shell.from) {   // im Bogen vom Geschütz zum Ziel
            const t = 1 - shell.time / shell.total;
            model.position.lerpVectors(shell.from, shell.at, t).y += Math.sin(t * Math.PI) * APEX;
          } else model.position.copy(shell.at).setY(shell.at.y + shell.time * 85);
          const way = model.position.clone().sub(old);
          if (!shell.from || way.lengthSq() > 200) way.set(0, -1, 0);
          if (way.lengthSq() > 1e-6) model.quaternion.setFromUnitVectors(UP, way.normalize());
          if (shell.time < 1.4 && Math.random() < dt * 40) this.ctx.smoke.spawn(model.position.clone(), new THREE.Vector3(), { size: 0.35, life: 0.6, color: 0xb9b9b4, opacity: 0.4 });
        }
      }
      this.show();
    }

    show() {
      const near = !this.active && this.near();
      const text = this.active ? this.text || '' : this.danger ? 'INCOMING – GET DOWN!' : near ? `${FPS.keys.name('KeyF')} USE ${near.cfg.name}` : '';
      this.label.classList.toggle('danger', !this.active && this.danger);
      if (text === this.shown) return;
      this.shown = text;
      this.label.textContent = text;
      this.label.classList.toggle('hidden', !text);
    }
  }

  FPS.Artillery = Artillery;
})();
