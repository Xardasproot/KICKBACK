// Fahrzeuge: Panzer (Kanone, zweiter Platz am MG) und Jeep (Fahrer, zweiter Platz am MG).
// Der Fahrer rechnet die Fahrt und schickt die Lage, der Host führt die Lebenspunkte aller Fahrzeuge.
(() => {
  const { flat, rand, clamp, damp } = FPS.util;
  const CFG = FPS.CONFIG.vehicles;
  const SEND = 1 / 15;
  const ENTER = 3.2;         // Abstand zur Hülle, in dem man einsteigen kann
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const round = (v) => Math.round(v * 100) / 100;
  const TEAM = [0x8a3b34, 0x34548a, 0x7d8058];
  const WINTER = 0xd5dce0;   // Rumpf auf Schneemaps; Teamfarbe tragen dann nur noch einzelne Teile

  // ---------- Modelle ----------
  const piece = (parent, geometry, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, flat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const C = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);

  /** Flecken der Wintertarnung: [Breite, Höhe, Tiefe, x, y, z], ragen knapp aus dem Rumpf. */
  const blots = (parent, hull, list) => { if (hull === WINTER) list.forEach(([w, h, d, x, y, z], i) => piece(parent, B(w, h, d), i % 2 ? 0x8f9a96 : 0x6d7770, x, y, z)); };

  /** MG auf Drehring; liefert Gier- und Nickgelenk. */
  function gunMount(parent, x, y, z) {
    const yaw = new THREE.Group();
    yaw.position.set(x, y, z);
    parent.add(yaw);
    piece(yaw, C(0.42, 0.42, 0.08, 10), 0x2b2f36, 0, 0, 0);
    const pitch = new THREE.Group();
    pitch.position.set(0, 0.42, -0.25);
    yaw.add(pitch);
    piece(yaw, B(0.08, 0.4, 0.08), 0x2b2f36, 0, 0.2, -0.25);
    piece(pitch, B(0.13, 0.16, 0.7), 0x2b2f36, 0, 0, -0.1);
    piece(pitch, C(0.035, 0.035, 0.8, 7), 0x1b1e24, 0, 0.02, -0.8, Math.PI / 2);
    piece(pitch, B(0.2, 0.18, 0.26), 0x55613f, -0.2, -0.02, -0.05);
    for (const k of [-1, 1]) piece(pitch, B(0.42, 0.44, 0.04), 0x4a5240, k * 0.29, 0.06, -0.4, 0, k * -0.25);
    const muzzle = new THREE.Object3D();
    muzzle.position.z = -1.25;
    pitch.add(muzzle);
    return { yaw, pitch, muzzle };
  }

  function buildTank(color, hull) {
    const root = new THREE.Group();
    const wheels = [];
    for (const k of [-1, 1]) {
      piece(root, B(0.62, 0.72, 5.5), 0x24272b, k * 1.42, 0.62, 0);
      piece(root, B(0.62, 0.5, 6.1), 0x2b2f34, k * 1.42, 0.66, 0);
      piece(root, B(0.74, 0.1, 6.2), hull, k * 1.42, 1.08, 0);
      for (let i = 0; i < 6; i++) wheels.push(piece(root, C(0.36, 0.36, 0.66, 8), 0x3a404b, k * 1.43, 0.42, -2.2 + i * 0.88, 0, 0, Math.PI / 2));
    }
    piece(root, B(2.25, 0.72, 5.4), hull, 0, 0.98, 0);
    piece(root, B(2.25, 0.5, 1.1), hull, 0, 1.02, -2.85, 0.6);
    piece(root, B(2, 0.18, 1.5), 0x2b2f34, 0, 1.42, 2);
    for (const k of [-1, 1]) piece(root, C(0.09, 0.09, 0.5, 6), 0x2b2f34, k * 0.85, 1.35, 2.75, Math.PI / 2);
    const turret = new THREE.Group();
    turret.position.set(0, 1.36, -0.15);
    root.add(turret);
    piece(turret, B(2, 0.66, 2.3), hull, 0, 0.36, 0.1);
    piece(turret, B(1.5, 0.52, 0.7), hull, 0, 0.34, -1.25, 0.18);
    if (hull !== color) piece(turret, B(2.04, 0.16, 2.34), color, 0, 0.52, 0.1);   // Teamstreifen um den Turm
    blots(root, hull, [[2.29, 0.4, 0.9, 0, 1, -1.1], [2.29, 0.5, 0.7, 0, 0.92, 1.1], [0.8, 0.02, 0.9, 0.5, 1.345, -1.9], [0.78, 0.12, 0.8, 1.42, 1.08, -0.7], [0.78, 0.12, 1.1, -1.42, 1.08, 1.5]]);
    blots(turret, hull, [[0.9, 0.02, 0.8, -0.4, 0.695, -0.3], [0.6, 0.02, 0.6, 0.55, 0.695, 1]]);
    piece(turret, B(1.5, 0.4, 0.8), 0x4a5240, 0, 0.42, 1.55);
    for (const k of [-1, 1]) piece(turret, B(0.14, 0.44, 1.7), 0x4a5240, k * 1.07, 0.36, 0.2);
    piece(turret, C(0.012, 0.012, 1.7, 4), 0x15181f, -0.8, 1.4, 1.1);
    const barrel = new THREE.Group();
    barrel.position.set(0, 0.36, -1.35);
    turret.add(barrel);
    const tube = new THREE.Group();
    barrel.add(tube);
    piece(tube, C(0.1, 0.13, 3.4, 9), 0x3a404b, 0, 0, -1.6, -Math.PI / 2);
    piece(tube, C(0.17, 0.17, 0.42, 9), 0x24272b, 0, 0, -3.25, -Math.PI / 2);
    piece(tube, C(0.2, 0.2, 0.5, 9), color, 0, 0, -0.2, -Math.PI / 2);
    const muzzle = new THREE.Object3D();
    muzzle.position.z = -3.6;
    tube.add(muzzle);
    const gun = gunMount(turret, 0.45, 0.72, 0.45);
    return { root, wheels, turret, barrel, tube, muzzle, gun };
  }

  function buildJeep(color, hull) {
    const root = new THREE.Group();
    const wheels = [];
    for (const k of [-1, 1]) for (const z of [-1.35, 1.3]) wheels.push(piece(root, C(0.44, 0.44, 0.32, 9), 0x1b1e24, k * 0.88, 0.44, z, 0, 0, Math.PI / 2));
    piece(root, B(1.7, 0.36, 3.9), hull, 0, 0.72, 0);
    piece(root, B(1.6, 0.34, 1.25), hull, 0, 1.04, -1.3);
    if (hull !== color) piece(root, B(0.5, 0.02, 1.27), color, 0, 1.215, -1.3);    // Teamstreifen auf der Haube
    blots(root, hull, [[1.73, 0.28, 0.6, 0, 0.72, -0.4], [1.73, 0.3, 0.5, 0, 0.72, 1.5], [0.45, 0.02, 0.5, 0.52, 1.215, -1.05], [0.35, 0.02, 0.45, -0.55, 1.215, -1.55]]);
    piece(root, B(1.3, 0.26, 0.06), 0x24272b, 0, 1, -1.95);
    for (const k of [-1, 1]) {
      piece(root, C(0.12, 0.12, 0.06, 8), 0xffe9a8, k * 0.62, 1.04, -1.95, Math.PI / 2);
      piece(root, B(0.08, 0.4, 2.2), color, k * 0.83, 1.05, 0.55);
      piece(root, B(0.4, 0.08, 1), hull, k * 0.88, 0.98, -1.35);
    }
    piece(root, B(1.6, 0.5, 0.05), 0x24272b, 0, 1.42, -0.62, -0.25);
    piece(root, B(1.4, 0.36, 0.03), 0x8be9ff, 0, 1.44, -0.635, -0.25);
    piece(root, B(0.5, 0.14, 0.5), 0x2b2f34, -0.4, 0.98, 0.1);
    piece(root, B(0.5, 0.5, 0.12), 0x2b2f34, -0.4, 1.2, 0.36);
    piece(root, C(0.2, 0.2, 0.04, 8), 0x15181f, -0.4, 1.32, -0.38, 1.1);
    piece(root, C(0.34, 0.34, 0.2, 9), 0x1b1e24, 0, 1.1, 2.05, Math.PI / 2);
    piece(root, C(0.06, 0.06, 1, 6), 0x2b2f36, 0, 1.3, 1.1);
    const gun = gunMount(root, 0, 1.75, 1.1);
    return { root, wheels, gun };
  }

  function buildSled(color) {
    const root = new THREE.Group();
    piece(root, B(0.5, 0.3, 2), 0x1b1e24, 0, 0.17, 0.45);                       // Kette
    for (const z of [-0.45, 0.45, 1.35]) piece(root, C(0.15, 0.15, 0.54, 8), 0x3a404b, 0, 0.17, z, 0, 0, Math.PI / 2);
    for (const k of [-1, 1]) {
      piece(root, B(0.18, 0.05, 1.15), 0x24272b, k * 0.48, 0.05, -1.05);        // Kufen
      piece(root, B(0.18, 0.05, 0.3), 0x24272b, k * 0.48, 0.13, -1.7, 0.6);
      piece(root, B(0.06, 0.42, 0.06), 0x3a404b, k * 0.42, 0.25, -1, 0, 0, k * 0.35);
      piece(root, B(0.24, 0.08, 1.5), 0x24272b, k * 0.42, 0.36, 0.3);           // Trittbretter
      piece(root, C(0.09, 0.09, 0.05, 8), 0xffe9a8, k * 0.2, 0.72, -1.38, Math.PI / 2);
      piece(root, B(0.3, 0.05, 0.05), 0x15181f, k * 0.26, 1.02, -0.42, 0, 0, k * 0.15);
    }
    piece(root, B(0.74, 0.34, 1.1), 0xe6edf2, 0, 0.55, -0.85);                  // Haube, weiß getarnt
    piece(root, B(0.6, 0.2, 0.6), color, 0, 0.76, -0.85, 0.22);
    piece(root, B(0.62, 0.34, 0.04), 0x8be9ff, 0, 1, -0.72, -0.5);
    piece(root, B(0.05, 0.36, 0.05), 0x24272b, 0, 0.88, -0.46, 0.35);
    piece(root, B(0.42, 0.22, 1.3), 0x2b2f34, 0, 0.6, 0.45);                    // Sitzbank
    piece(root, B(0.6, 0.12, 0.5), color, 0, 0.58, 1.3);
    piece(root, C(0.05, 0.05, 0.5, 6), 0x2b2f36, 0, 0.85, 1.25);
    const gun = gunMount(root, 0, 1.08, 1.25);
    gun.yaw.scale.setScalar(0.72);
    return { root, wheels: [], gun };
  }

  function buildHeli(color, hull) {
    const root = new THREE.Group();
    piece(root, B(1.7, 1.5, 3.4), hull, 0, 1.5, -0.3);
    if (hull !== color) piece(root, B(1.73, 0.26, 3.42), color, 0, 1.78, -0.3);    // Teamstreifen
    blots(root, hull, [[1.74, 0.5, 0.9, 0, 1.2, -1], [1.74, 0.4, 0.8, 0, 1.4, 0.8], [0.53, 0.58, 0.8, 0, 1.9, 2.6]]);
    piece(root, B(1.4, 0.9, 1.1), 0x8be9ff, 0, 1.5, -2.3, 0.35);
    piece(root, B(1.45, 0.4, 1.3), hull, 0, 0.95, -2.3);
    piece(root, B(1.1, 0.5, 2), 0x2b2f34, 0, 2.45, -0.1);
    piece(root, B(0.5, 0.55, 4.2), hull, 0, 1.9, 3.4, 0.05);
    piece(root, B(0.12, 1.5, 0.9), color, 0, 2.5, 5.3, -0.3);
    piece(root, B(1.9, 0.1, 0.6), color, 0, 1.95, 4.8);
    for (const k of [-1, 1]) {
      piece(root, B(0.1, 0.1, 3.8), 0x24272b, k * 0.95, 0.06, -0.3);
      for (const z of [-1.3, 0.8]) piece(root, B(0.08, 0.8, 0.08), 0x24272b, k * 0.85, 0.42, z, 0, 0, k * 0.25);
      piece(root, B(1, 0.12, 0.6), color, k * 1.3, 1.35, -0.1);
      piece(root, C(0.24, 0.24, 1.3, 8), 0x3a404b, k * 1.7, 1.2, -0.2, Math.PI / 2);
      piece(root, C(0.2, 0.2, 0.06, 8), 0xff7a3d, k * 1.7, 1.2, -0.87, Math.PI / 2);
    }
    piece(root, C(0.09, 0.12, 0.5, 7), 0x2b2f34, 0, 2.9, -0.1);
    const rotor = new THREE.Group();
    rotor.position.set(0, 3.15, -0.1);
    root.add(rotor);
    piece(rotor, B(0.28, 0.05, 9), 0x1b1e24, 0, 0, 0);
    piece(rotor, B(9, 0.05, 0.28), 0x1b1e24, 0, 0.02, 0);
    const tail = new THREE.Group();
    tail.position.set(0.2, 2.7, 5.4);
    root.add(tail);
    piece(tail, B(0.04, 1.7, 0.16), 0x1b1e24, 0, 0, 0);
    piece(tail, B(0.04, 0.16, 1.7), 0x1b1e24, 0.02, 0, 0);
    const gun = gunMount(root, 0, 0.5, -1.7);
    return { root, wheels: [], rotor, tail, gun };
  }
  const BUILD = { tank: buildTank, jeep: buildJeep, heli: buildHeli, sled: buildSled };
  /** Plätze, auf denen man unsichtbar und geschützt sitzt: [Fahrer, Schütze]. */
  const CLOSED = { tank: [true, false], jeep: [false, false], heli: [true, true], sled: [false, false] };
  /** Offene Fahrersitze: Füße des Fahrers, vom Modell aus gesehen. */
  const SADDLE = { jeep: [-0.4, 0.3, 0.1], sled: [0, 0.05, 0.35] };

  class Vehicle {
    constructor(n, [kind, x, z, yaw, team], snow) {
      Object.assign(this, { n, kind, cfg: CFG[kind], team, home: [x, z, yaw] });
      Object.assign(this, BUILD[kind](TEAM[team], snow ? WINTER : TEAM[team]));
      this.vel = new THREE.Vector3();   // nur der Helikopter: Geschwindigkeit in alle Richtungen
      FPS.util.compact(this.root, this.wheels);
      this.hull = [];
      this.root.traverse((o) => { if (o.isMesh) { o.userData.vehicle = this; this.hull.push(o); } });
      this.position = new THREE.Vector3();
      this.seats = [null, null];   // Spieler-IDs: Fahrer, MG-Schütze
      this.reset();
    }

    reset() {
      const [x, z, yaw] = this.home;
      this.position.set(x, 0, z);
      this.yaw = this.aimYaw = this.gunYaw = yaw;
      this.pitch = this.roll = this.aimPitch = this.gunPitch = this.speed = this.lift = 0;
      this.hp = this.cfg.hp;
      this.dead = 0;                 // > 0: zerstört, Sekunden bis zum Ersatz
      this.cooldown = this.mgCooldown = this.recoil = this.idle = 0;
      this.vel.set(0, 0, 0);
      this.air = false;
      this.rockets = this.cfg.rockets || 0;
      this.shot = null;              // Lage laut Fahrer am anderen Ende
      this.hurtBy = null;
      this.settled = false;
      this.root.visible = true;
      this.seats[0] = this.seats[1] = null;
    }

    get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  }

  class Vehicles {
    /** ctx: { scene, world, net, match, player, bots(), projectiles, explosions, tracers, smoke, debris, sound, hud, rig, camera, weapons, shootMg } */
    constructor(ctx) {
      this.ctx = ctx;
      this.list = [];
      this.mine = null;      // { v, seat }
      this.sender = 0;
      this.sync = 0;
      this.zoom = 0;
      this.ray = new THREE.Raycaster();
      this.label = document.getElementById('vehicle');
      this.text = this.label.querySelector('span');
      this.bar = this.label.querySelector('b');
      this.mark = document.getElementById('gunmark');
    }

    get host() {
      const { session } = this.ctx.net;
      return !session || session.mode === 'host';
    }

    get me() {
      return this.ctx.net.peer ? this.ctx.net.peer.id : 'solo';
    }

    /** Fahrzeuge der gerade geladenen Map aufstellen. */
    load() {
      this.leave();
      const { world } = this.ctx;
      for (const v of this.list) v.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.list = [];
      for (const spec of world.vehicles) this.add(spec);
    }

    add(spec) {
      const { world } = this.ctx;
      const v = new Vehicle(this.list.length, spec, (FPS.MAPS[this.ctx.world.mapId] || {}).step === 'snow');
      this.list.push(v);
      world.root.add(v.root);
      world.solids.push(...v.hull);
      this.settle(v, 1);
    }

    reset() {
      this.leave();
      for (const v of this.list) { v.reset(); this.settle(v, 1); }
    }

    clear() {
      this.leave();
      this.list = [];
    }

    seatOf(id) {
      for (const v of this.list) for (let s = 0; s < 2; s++) if (v.seats[s] === id) return { v, seat: s };
      return null;
    }

    /** Sitzt jemand unsichtbar und unverwundbar hinter Panzerstahl? */
    armored(id) {
      const s = this.seatOf(id);
      return !!s && CLOSED[s.v.kind][s.seat];
    }

    /** Team der Besatzung (null = leer). */
    crewTeam(v) {
      const id = v.seats[0] ?? v.seats[1];
      return id === null ? null : this.ctx.match.teamOf(id);
    }

    hostile(v, id) {
      const crew = v.seats[0] ?? v.seats[1];
      if (crew === null || crew === id) return false;
      return !this.ctx.match.teams || this.ctx.match.teamOf(crew) !== this.ctx.match.teamOf(id);
    }

    // ---------- Ein- und Aussteigen ----------
    /** Abstand eines Punkts zur Hülle (0 = berührt). */
    gapTo(v, p) {
      const dx = p.x - v.position.x, dz = p.z - v.position.z;
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      const lx = Math.abs(dx * c - dz * s) - v.cfg.width / 2, lz = Math.abs(dx * s + dz * c) - v.cfg.length / 2;
      return Math.hypot(Math.max(0, lx), Math.max(0, lz));
    }

    near(p, id) {
      let best = null, least = ENTER;
      for (const v of this.list) {
        if (v.dead > 0 || Math.abs(p.y - v.position.y) > 2.5 || this.hostile(v, id) || (v.seats[0] !== null && v.seats[1] !== null)) continue;
        const d = this.gapTo(v, p);
        if (d < least) { least = d; best = v; }
      }
      return best;
    }

    /** Zu Fuß: E steigt ein. */
    control(input) {
      if (!input.pressed.has('KeyE') || !this.list.length || this.ctx.match.unarmed) return;
      const v = this.near(this.ctx.player.position, this.me);
      if (!v) return;
      input.pressed.delete('KeyE');
      this.enter(v, v.seats[0] === null ? 0 : 1);
    }

    enter(v, seat) {
      const { weapons, player, hud, sound, net, rig } = this.ctx;
      weapons.cancelCharge();
      weapons.ads = 0;
      player.halt();
      v.seats[seat] = this.me;
      this.mine = { v, seat };
      player.yaw = seat ? v.gunYaw : v.yaw;
      player.pitch = 0;
      rig.trauma = 0;
      hud.root.classList.add('mounted');
      sound.heavyUnlock();
      net.event({ e: 'seat', n: v.n, d: seat, p: 1 });
    }

    /** Aussteigen: neben das Fahrzeug, wo Platz ist. */
    leave(quiet = false) {
      if (!this.mine) return;
      const { v, seat } = this.mine;
      const { player, hud, net, sound } = this.ctx;
      this.mine = null;
      if (v.seats[seat] === this.me) v.seats[seat] = null;
      hud.root.classList.remove('mounted');
      this.mark.classList.add('hidden');
      this.ctx.camera.near = 0.08;
      player.seatEye = null;
      net.event({ e: 'seat', n: v.n, d: seat, p: 0 });
      if (seat === 0) this.share(v);
      if (quiet) return;
      this.exitSpot(v, player);
      player.velocity.set(0, 0, 0);
      sound.heavyUnlock();
    }

    exitSpot(v, body) {
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      if (this.airborne(v)) return body.position.set(v.position.x + c * 3.4, v.position.y, v.position.z - s * 3.4);   // Absprung
      const w = v.cfg.width / 2 + 0.7, l = v.cfg.length / 2 + 0.7;
      for (const [x, z] of [[-w, 0], [w, 0], [0, l], [0, -l], [-w, l], [w, l]]) {
        const px = v.position.x + x * c + z * s, pz = v.position.z - x * s + z * c;
        const y = this.floor(px, pz);
        if (Math.abs(y - v.position.y) < 1.6 && body.fits(px, y + 0.02, pz)) return body.position.set(px, y, pz);
      }
      return body.position.copy(v.position).setY(v.position.y + v.cfg.height);
    }

    swap() {
      const { v, seat } = this.mine;
      if (v.seats[1 - seat] !== null) return this.ctx.sound.empty();
      v.seats[seat] = null;
      this.ctx.net.event({ e: 'seat', n: v.n, d: seat, p: 0 });
      if (seat === 0) this.share(v);
      this.enter(v, 1 - seat);
    }

    // ---------- Netz ----------
    /** by: Bot am Steuer (nur beim Host), sonst der Spieler selbst. */
    share(v, by = null) {
      this.ctx.bots().post(by, { e: 'veh', n: v.n, a: [v.position.x, v.position.y, v.position.z, v.yaw, v.aimYaw, v.aimPitch, v.speed].map(round) });
    }

    shareGun(v, by = null) {
      this.ctx.bots().post(by, { e: 'gun', n: v.n, a: [round(v.gunYaw), round(v.gunPitch)] });
    }

    /** Nachrichten der Mitspieler (aus dem Netz: prüfen). */
    receive(id, msg) {
      const v = this.list[msg.n];
      if (!Number.isInteger(msg.n) || !v) return;
      const numbers = (n) => Array.isArray(msg.a) && msg.a.length === n && msg.a.every(Number.isFinite);
      if (msg.e === 'seat' && (msg.d === 0 || msg.d === 1)) {
        if (msg.p !== 1) { if (v.seats[msg.d] === id) v.seats[msg.d] = null; return; }
        const now = v.seats[msg.d];
        const bot = now !== null && !FPS.isBot(id) && this.ctx.bots().byId(now);
        if (bot) this.ctx.bots().leaveVehicle(bot);   // echte Spieler gehen vor
        else if (now === this.me && this.mine) {   // beide gleichzeitig eingestiegen: die kleinere ID bleibt sitzen
          if (id > this.me || FPS.isBot(id)) return;
          this.leave();
        } else if (now !== null && now !== id && this.ctx.net.remotes.has(now)) return;
        v.seats[msg.d] = id;
      }
      if (msg.e === 'veh' && numbers(7)) {
        // Lage nur vom Fahrer; steht das Fahrzeug leer, vom letzten Fahrer oder vom Host
        if (v.seats[0] !== null && v.seats[0] !== id) return;
        const [x, y, z, yaw, aimYaw, aimPitch, speed] = msg.a;
        const at = new THREE.Vector3(x, y, z);
        v.shot = { at, yaw, aimYaw, aimPitch };
        v.speed = speed;
        if (v.position.distanceTo(at) > 12) { v.position.copy(at); v.yaw = yaw; }
      }
      if (msg.e === 'gun' && numbers(2) && v.seats[1] === id) [v.gunYaw, v.gunPitch] = msg.a;
      if (msg.e === 'vhit' && this.host && Number.isFinite(msg.d) && msg.d > 0) this.damage(v, Math.min(msg.d, 700), id, msg.w);
      if (msg.e === 'vh' && Number.isFinite(msg.d)) {   // nur vom Host (net.js)
        if (msg.d <= 0) this.destroy(v, msg.by, msg.w);
        else if (v.dead > 0) { v.reset(); this.settle(v, 1); } else v.hp = Math.min(v.cfg.hp, msg.d);
      }
    }

    // ---------- Schaden ----------
    /** Schaden melden: der Host rechnet, Gäste schicken ihn hin. by = Spieler-ID. */
    hit(v, amount, by, cause) {
      if (v.dead > 0 || amount <= 0) return;
      if (by !== this.me && by && !this.host) return;
      if (by && v.seats.includes(by)) return;
      const crew = this.crewTeam(v);
      if (by && crew !== null && this.ctx.match.teams && this.ctx.match.teamOf(by) === crew) return;
      if (by === this.me) {
        this.ctx.hud.registerHit({ points: Math.round(Math.min(amount, v.hp) / 5), killed: false, head: false, kills: 0, label: ` ${v.cfg.name}` });
        this.ctx.sound.clang();
      }
      if (this.host) this.damage(v, amount, by, cause);
      else this.ctx.net.event({ e: 'vhit', n: v.n, d: round(amount), w: cause });
    }

    damage(v, amount, by, cause) {
      if (v.dead > 0) return;
      v.hp -= amount;
      v.hurtBy = { id: by, time: 6 };
      this.ctx.net.event({ e: 'vh', n: v.n, d: Math.max(0, Math.round(v.hp)), by: by || undefined, w: cause });
      if (v.hp <= 0) this.destroy(v, by, cause);
    }

    /** Druckwelle eines Geschosses; direct = Fahrzeug, das getroffen wurde. */
    blast(point, cfg, damage, cause, by, direct = null) {
      const full = cfg.vehicle ?? damage * 0.5;
      for (const v of this.list) {
        if (v.dead > 0) continue;
        const d = v === direct ? 0 : this.gapTo(v, point) + Math.max(0, Math.abs(point.y - v.position.y - 1) - 1.5);
        if (d > cfg.radius * 0.8) continue;
        // Treffer ins Heck eines Panzers wiegt schwerer
        const back = v === direct && v.forward.dot(v.position.clone().sub(point).setY(0).normalize()) > 0.6 ? 1.5 : 1;
        this.hit(v, full * back * (v === direct ? 1 : 0.6 * (1 - d / (cfg.radius * 0.8))), by, cause);
      }
    }

    destroy(v, by, cause) {
      if (v.dead > 0) return;
      const { explosions, sound, camera, match, bots, smoke, rig, debris } = this.ctx;
      const crew = [...v.seats];
      const killer = typeof by === 'string' && !crew.includes(by) ? by : null;   // selbst abgestürzt: niemand bekommt den Kill
      v.hp = 0;
      v.dead = v.cfg.respawn;
      const at = v.position.clone().setY(v.position.y + 1.2);
      explosions.spawn(at, new THREE.Vector3(0, 1, 0), { radius: 7, shockwaveTime: 0.7, debris: 130 });
      for (let i = 0; i < 18; i++) debris.spawn(at, new THREE.Vector3(rand(-9, 9), rand(6, 18), rand(-9, 9)), rand(0.2, 0.55), i % 2 ? 0x33363a : TEAM[v.team], rand(2, 3.5));
      for (let i = 0; i < 14; i++) smoke.spawn(at, new THREE.Vector3(rand(-2, 2), rand(2, 7), rand(-2, 2)), { size: rand(0.9, 2), life: rand(2, 4), color: 0x2b2b2b, opacity: 0.75, rise: 1.5 });
      const d = at.distanceTo(camera.position);
      sound.place(at, () => sound.explosion(d));
      rig.addShake(1.5 * Math.max(0, 1 - d / 50));
      if (this.mine && this.mine.v === v) {
        this.leave();
        match.safe = 0;
        if (match.mode) match.hurt(killer, 999, cause);
      }
      for (const id of crew) {
        const bot = id && bots().byId(id);
        if (bot) { bot.safe = 0; bots().leaveVehicle(bot); bots().hurt(bot, killer, 999, cause); }
      }
      if (by === this.me && match.mode) match.wrecked(v);
      v.seats[0] = v.seats[1] = null;
      v.root.visible = false;
    }

    // ---------- Fahren ----------
    /** Ein Schritt Fahrphysik. throttle und steer von -1 bis 1. */
    drive(v, throttle, steer, dt) {
      const { cfg } = v;
      const { world } = this.ctx;
      const max = throttle < 0 ? cfg.reverse : cfg.speed;
      const want = throttle * max;
      const braking = Math.sign(want) !== Math.sign(v.speed) || Math.abs(want) < Math.abs(v.speed);
      v.speed += clamp(want - v.speed, -dt * (braking ? cfg.brake : cfg.accel), dt * (braking ? cfg.brake : cfg.accel));
      // Bergauf langsamer: die Hangneigung zieht am Tempo
      v.speed += Math.sin(-v.pitch) * -5 * dt * (Math.abs(throttle) > 0 || Math.abs(v.pitch) > 0.25 ? 1 : 0);
      const grip = cfg.pivot ? 1 : clamp(v.speed / 5, -1, 1);
      v.yaw = wrap(v.yaw - steer * cfg.turn * grip * dt * (cfg.pivot && v.speed < -0.5 ? -1 : 1));
      const f = v.forward;
      let touched = false;
      const steps = Math.max(1, Math.ceil(Math.abs(v.speed) * dt / 0.4));
      for (let i = 0; i < steps; i++) {
        const before = v.position.clone();
        v.position.addScaledVector(f, v.speed * dt / steps);
        // zu steil
        const rise = this.floor(v.position.x + f.x * cfg.length / 2 * Math.sign(v.speed), v.position.z + f.z * cfg.length / 2 * Math.sign(v.speed)) - (v.air ? before.y : this.floor(before.x, before.z));
        if (rise / (cfg.length / 2) > cfg.climb) { v.position.copy(before); v.speed *= 0.4; break; }
        touched = this.collide(v);
        if (touched) v.speed *= 0.6;
      }
      v.press = touched && Math.abs(throttle) > 0.5 ? (v.press || 0) + dt : 0;   // Panzer drücken auch aus dem Stand Wände ein
      const half = FPS.CONFIG.arena.half - 2;
      v.position.x = clamp(v.position.x, -half, half);
      v.position.z = clamp(v.position.z, -half, half);
      this.settle(v, dt);
      v.settled = false;
      this.ram(v);
    }

    airborne(v) {
      return v.kind === 'heli' && v.position.y > this.floor(v.position.x, v.position.z) + 1;
    }

    /** Helikopter: ein Schritt Flug. ahead, side, up von -1 bis 1, yaw = gewünschte Richtung. */
    fly(v, ahead, side, up, yaw, dt) {
      const { cfg } = v;
      const { space } = this.ctx.world;
      v.yaw = wrap(v.yaw + clamp(wrap(yaw - v.yaw), -cfg.turn * dt, cfg.turn * dt));
      const f = v.forward;
      const ground = this.floor(v.position.x, v.position.z);
      const landed = v.position.y - ground < 0.15;
      if (landed && up <= 0) { ahead = side = 0; }
      const want = new THREE.Vector3(f.x * ahead * cfg.speed - f.z * side * cfg.speed * 0.6, up * cfg.lift, f.z * ahead * cfg.speed + f.x * side * cfg.speed * 0.6);
      if (v.position.y > ground + cfg.ceiling) want.y = Math.min(want.y, -3);
      const k = 1 - Math.exp(-(landed ? 5 : 1.5) * dt);
      v.vel.x += (want.x - v.vel.x) * k;
      v.vel.z += (want.z - v.vel.z) * k;
      v.vel.y += (want.y - v.vel.y) * (1 - Math.exp(-2.6 * dt));
      v.position.addScaledVector(v.vel, dt);
      const half = FPS.CONFIG.arena.half - 4;
      v.position.x = clamp(v.position.x, -half, half);
      v.position.z = clamp(v.position.z, -half, half);
      this.touchdown(v);
      // Häuser, Bäume, Masten: abprallen und Schaden nach Tempo
      const p = v.position, r = 1.9;
      for (const { min, max } of space.near(p.x - r, p.z - r, p.x + r, p.z + r)) {
        if (max.y < p.y + 0.3 || min.y > p.y + 3) continue;
        const dx = p.x - clamp(p.x, min.x, max.x), dz = p.z - clamp(p.z, min.z, max.z);
        const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        const crash = Math.hypot(v.vel.x, v.vel.z);
        if (crash > 7) this.crash(v, crash * 9);
        if (d < 0.01) p.y = max.y; else { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
        v.vel.multiplyScalar(0.3);
      }
      v.speed = v.vel.x * f.x + v.vel.z * f.z;
      this.tilt(v, dt);
    }

    /** Boden unter dem Helikopter: hart aufsetzen macht Schaden. */
    touchdown(v) {
      const ground = this.floor(v.position.x, v.position.z);
      if (v.position.y > ground) return false;
      v.position.y = ground;
      if (v.vel.y < -11) this.crash(v, -v.vel.y * 45);
      v.vel.y = Math.max(0, v.vel.y);
      return true;
    }

    /** Schaden durch einen Aufprall (ohne Gegner). */
    crash(v, amount) {
      if (this.host) this.damage(v, amount, null, 'veh');
      else this.ctx.net.event({ e: 'vhit', n: v.n, d: round(amount), w: 'veh' });
    }

    /** Nase runter beim Beschleunigen. */
    tilt(v, dt) {
      v.pitch = damp(v.pitch, clamp(-v.speed * 0.014, -0.4, 0.3), 5, dt);
      const side = v.vel.x * -v.forward.z + v.vel.z * v.forward.x;
      v.roll = damp(v.roll, clamp(-side * 0.02, -0.35, 0.35), 5, dt);
      this.pose(v);
    }

    /** Bordraketen auf einen Punkt. by: 'me' oder ein Bot. */
    salvo(v, target, by) {
      const { projectiles, sound, camera } = this.ctx;
      const { rocket } = FPS.CONFIG.projectiles;
      v.rockets--;
      v.cooldown = v.rockets > 0 ? v.cfg.salvo : v.cfg.reload;
      const at = v.root.localToWorld(new THREE.Vector3(v.rockets % 2 ? 1.7 : -1.7, 1.2, -1.4));
      const dx = target.x - at.x, dz = target.z - at.z;
      const pitch = FPS.lob(Math.hypot(dx, dz), target.y - at.y, rocket.speed, rocket.gravity);
      const yaw = v.yaw + clamp(wrap(Math.atan2(-dx, -dz) - v.yaw), -0.5, 0.5);
      projectiles.fire('rocket', at, new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(rocket.speed), by, v);
      sound.launch(at.distanceTo(camera.position));
    }

    /** Aus Wänden und anderen Fahrzeugen schieben; Zäune, Bäume und Hauswände gibt es danach nicht mehr. */
    collide(v) {
      const { world } = this.ctx;
      const { cfg } = v;
      const f = v.forward;
      const r = cfg.width / 2;
      let touched = false;
      const fast = Math.abs(v.speed);
      for (const k of [-1, 0, 1]) {
        const c = v.position.clone().addScaledVector(f, k * (cfg.length / 2 - r));
        const press = v.press > 0.4;
        if (fast > 1.5 || press) world.breakables.crush(c.x, c.y, c.z, r + 0.2, cfg.crush && (fast > 3 || press) ? 2 : cfg.crush ? 1 : 0);
        for (const { min, max } of world.space.near(c.x - r, c.z - r, c.x + r, c.z + r)) {
          if (max.y < v.position.y + 0.55 || min.y > v.position.y + 1.7) continue;
          const px = clamp(c.x, min.x, max.x), pz = clamp(c.z, min.z, max.z);
          let dx = c.x - px, dz = c.z - pz;
          let d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d < 0.01) { dx = c.x - (min.x + max.x) / 2; dz = c.z - (min.z + max.z) / 2; d = Math.hypot(dx, dz) || 1; }
          const push = (r - Math.min(d, r)) / d;
          v.position.x += dx * push; v.position.z += dz * push;
          c.x += dx * push; c.z += dz * push;
          touched = true;
        }
      }
      for (const o of this.list) {
        if (o === v || o.dead > 0 || this.airborne(o)) continue;
        const dx = v.position.x - o.position.x, dz = v.position.z - o.position.z;
        const d = Math.hypot(dx, dz) || 1, least = (cfg.width + o.cfg.width) / 2 + 0.7;
        if (d >= least) continue;
        v.position.x += dx / d * (least - d); v.position.z += dz / d * (least - d);
        touched = true;
      }
      return touched;
    }

    /** Boden unter einem Fahrzeug. Ohne Geländemodell (FRONTLINE im Modus MAYHEM) zählt die Oberkante der Erdquader, nicht die Grabensohle. */
    floor(x, z) {
      const { space, terrain } = this.ctx.world;
      if (!terrain) return space.ground(x, 1.6, z);
      const y = space.floor(x, z);
      return y < -0.2 ? space.ground(x, 0.1, z) : y;   // zugefrorener See: das Eis trägt, solange es ganz ist
    }

    /** Auf den Boden stellen und an den Hang legen. */
    settle(v, dt) {
      if (v.kind === 'heli') {
        if (dt >= 1) { v.position.y = this.floor(v.position.x, v.position.z); v.pitch = v.roll = 0; }
        this.tilt(v, dt);
        return;
      }
      const { x, z } = v.position;
      const f = v.forward;
      const l = v.cfg.length * 0.38, w = v.cfg.width * 0.42;
      const at = (a, b) => this.floor(x + f.x * a - f.z * b, z + f.z * a + f.x * b);
      const front = (at(l, -w) + at(l, w)) / 2, rear = (at(-l, -w) + at(-l, w)) / 2;
      const right = (at(l, w) + at(-l, w)) / 2, left = (at(l, -w) + at(-l, -w)) / 2;
      const y = Math.max((front + rear) / 2, at(0, 0) - 0.15);
      const now = dt >= 1;
      if (v.cfg.jump && !now && this.leap(v, y, dt)) return;
      v.position.y = now ? y : damp(v.position.y, y, v.cfg.jump ? 40 : 14, dt);
      const pitch = Math.atan2(front - rear, 2 * l), roll = Math.atan2(left - right, 2 * w);
      v.pitch = now ? pitch : damp(v.pitch, pitch, 8, dt);
      v.roll = now ? roll : damp(v.roll, roll, 8, dt);
      this.pose(v);
    }

    /** Motorschlitten: fällt der Boden schneller weg als er, fliegt er. true = in der Luft. y = Boden darunter. */
    leap(v, y, dt) {
      const own = v.seats[0] === this.me || !v.shot;   // fremde Schlitten kommen mit ihrer Höhe übers Netz
      if (!own) return v.position.y > y + 0.3 && (this.pose(v), true);
      const next = v.position.y + (v.vel.y - 12 * dt) * dt;
      if (next <= y + (v.air ? 0 : 0.1)) {
        if (v.air && v.vel.y < -9) {
          if (v.seats[0] === this.me) this.ctx.rig.addShake(Math.min(1.2, -v.vel.y * 0.06));
          if (v.vel.y < -20) this.crash(v, (-v.vel.y - 20) * 8);
        }
        v.air = false;
        v.vel.y = clamp((y - v.position.y) / dt, -12, 14);   // begrenzt: eine Kante ist noch kein Sturz
        return false;
      }
      v.air = true;
      v.vel.y -= 12 * dt;
      v.position.y = next;
      v.pitch = damp(v.pitch, clamp(v.vel.y * 0.03, -0.5, 0.35), 2.5, dt);
      v.roll = damp(v.roll, 0, 3, dt);
      this.pose(v);
      return true;
    }

    /** Modell auf den Stand der Zahlen bringen. */
    pose(v) {
      v.root.position.copy(v.position);
      v.root.rotation.set(v.pitch, v.yaw, -v.roll, 'YXZ');
      if (v.turret) {
        v.turret.rotation.y = wrap(v.aimYaw - v.yaw);
        const lean = v.pitch * Math.cos(v.turret.rotation.y) + v.roll * Math.sin(v.turret.rotation.y);
        v.barrel.rotation.x = clamp(v.aimPitch - lean, -0.16, 0.42);
        v.tube.position.z = v.recoil * 0.7;
      }
      v.gun.yaw.rotation.y = wrap(v.gunYaw - v.yaw - (v.turret ? v.turret.rotation.y : 0));
      v.gun.pitch.rotation.x = v.gunPitch;
      v.root.updateMatrixWorld(true);
    }

    /** Gegner unter die Räder: nur der Fahrer (oder der Host für Bots) rechnet das. */
    ram(v) {
      if (Math.abs(v.speed) < 4.5) return;
      const { match, bots } = this.ctx;
      const by = v.seats[0];
      const driver = by === this.me ? null : bots().byId(by);
      const foes = driver ? bots().enemies(driver) : [...this.ctx.net.remotes].filter(([id, r]) => !(match.teams && match.teamOf(id) === match.teamOf(this.me)) && r.target.y > -50 && !this.seatOf(id)).map(([id, r]) => ({ id, at: r.group.position }));
      const dir = v.forward.multiplyScalar(Math.sign(v.speed));
      const now = performance.now();
      for (const foe of foes) {
        if (this.gapTo(v, foe.at) > 0.25 || Math.abs(foe.at.y - v.position.y) > 1.6 || now - (v.rammed || 0) < 400) continue;
        v.rammed = now;
        const k = [dir.x * 14, 7, dir.z * 14].map(round);
        if (driver) bots().strike(driver, foe, 140, false, k, v.kind);
        else match.send(foe.id, 140, false, k, v.kind);
      }
    }

    /** Fußgänger aus der Hülle schieben. */
    pushOut(body) {
      const p = body.position;
      for (const v of this.list) {
        if (v.dead > 0 || p.y > v.position.y + v.cfg.height - 0.3 || p.y < v.position.y - 2) continue;
        const dx = p.x - v.position.x, dz = p.z - v.position.z;
        if (Math.abs(dx) + Math.abs(dz) > 9) continue;
        const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        const w = v.cfg.width / 2 + 0.35, l = v.cfg.length / 2 + 0.35;
        if (Math.abs(lx) >= w || Math.abs(lz) >= l) continue;
        let nx = lx, nz = lz;
        if (w - Math.abs(lx) < l - Math.abs(lz)) nx = Math.sign(lx || 1) * w; else nz = Math.sign(lz || 1) * l;
        const x = v.position.x + nx * c + nz * s, z = v.position.z - nx * s + nz * c;
        if (body.fits(x, p.y + 0.1, z)) { p.x = x; p.z = z; }
      }
    }

    // ---------- Waffen ----------
    /** Turm auf eine Richtung drehen (begrenztes Tempo), liefert den Restwinkel. */
    slew(v, yaw, pitch, dt) {
      const rate = v.cfg.turret * dt;
      v.aimYaw = wrap(v.aimYaw + clamp(wrap(yaw - v.aimYaw), -rate, rate));
      v.aimPitch += clamp(clamp(pitch, -0.2, 0.45) - v.aimPitch, -rate, rate);
      return Math.max(Math.abs(wrap(yaw - v.aimYaw)), Math.abs(pitch - v.aimPitch));
    }

    /** Kanone abfeuern. by: 'me' oder ein Bot. */
    cannon(v, by) {
      const { projectiles, sound, smoke, camera, rig } = this.ctx;
      v.cooldown = v.cfg.reload;
      v.recoil = 1;
      this.pose(v);
      const at = v.muzzle.getWorldPosition(new THREE.Vector3());
      const dir = new THREE.Vector3(0, 0, -1).transformDirection(v.muzzle.matrixWorld);
      projectiles.fire('shell', at, dir.clone().multiplyScalar(FPS.CONFIG.projectiles.shell.speed), by, v);
      sound.cannon(at.distanceTo(camera.position));
      for (let i = 0; i < 22; i++) smoke.spawn(at, dir.clone().multiplyScalar(rand(2, 14)).add(new THREE.Vector3(rand(-1.5, 1.5), rand(-0.5, 1.5), rand(-1.5, 1.5))), { size: rand(0.25, 0.7), life: rand(0.3, 1.1), color: i < 8 ? 0xffb347 : 0x9a9a94, opacity: 0.6, rise: 0.6 });
      if (by === 'me') rig.addShake(0.8);
    }

    /** Auge des MG-Schützen. */
    gunEye(v) {
      if (v.kind === 'heli') return v.gun.yaw.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.15, 0));   // unter dem Rumpf
      return v.gun.yaw.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(v.gunYaw) * 0.55, 0.72, Math.cos(v.gunYaw) * 0.55));
    }

    /** Ein Frame im Fahrzeug. Liefert false, wenn man in keinem sitzt. */
    frame(dt, input, camera) {
      if (!this.mine) return false;
      const { v, seat } = this.mine;
      const { player, rig, sound, match } = this.ctx;
      if (v.seats[seat] !== this.me || v.dead > 0) { this.leave(true); return false; }
      if (input.pressed.has('KeyE')) {
        input.pressed.delete('KeyE');
        this.leave();
        return false;
      }
      if (input.pressed.has('KeyF')) { input.pressed.delete('KeyF'); this.swap(); }
      const base = FPS.CONFIG.camera.fov;
      rig.look(player, input.dx, input.dy, FPS.CONFIG.player.sensitivity * (camera.fov / base));
      player.pitch = clamp(player.pitch, -1.1, 0.7);
      player.halt();
      this.zoom = damp(this.zoom, input.aim ? 1 : 0, 12, dt);
      const look = new THREE.Vector3(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
      rig.update(dt, player);
      if (this.mine.seat === 0) {
        const throttle = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0);
        const steer = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
        if (v.kind === 'heli') this.fly(v, throttle, steer, (input.down('Space') ? 1 : 0) - (input.down('KeyC') ? 1 : 0), player.yaw, dt);
        else this.drive(v, throttle, steer, dt);
        if (!this.mine) return true;   // beim Aufprall zerschellt
        const tank = v.kind === 'tank';
        const gunner = tank && this.zoom > 0.5;
        const pivot = v.position.clone().setY(v.position.y + (tank ? 3.1 : v.kind === 'heli' ? 3.4 : 2.3));
        if (gunner) camera.position.copy(v.barrel.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0, 0.55, 0)).addScaledVector(look, 1.2);
        else {
          // Verfolgerkamera: nicht durch Wände oder unter die Erde
          let back = tank ? 9 : v.kind === 'heli' ? 13 : 7;
          this.ray.set(pivot, look.clone().negate());
          this.ray.far = back;
          const wall = this.ray.intersectObjects(this.ctx.world.solids.filter((o) => o.userData.vehicle !== v), false)[0];
          if (wall) back = Math.max(1.5, wall.distance - 0.4);
          camera.position.copy(pivot).addScaledVector(look, -back);
          camera.position.y = Math.max(camera.position.y, this.floor(camera.position.x, camera.position.z) + 0.5);
        }
        const shake = rig.trauma * rig.trauma * FPS.CONFIG.camera.shake * 0.04;
        camera.rotation.set(player.pitch + rand(-shake, shake), player.yaw + rand(-shake, shake), 0, 'YXZ');
        camera.fov = gunner ? 24 : 72;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        if (tank) this.tankGun(v, input, look, camera, dt);
        if (v.kind === 'heli') this.heliGun(v, input, look, camera);
      } else {
        v.gunYaw = player.yaw;
        v.gunPitch = v.kind === 'heli' ? clamp(player.pitch, -1.1, 0.3) : clamp(player.pitch, -0.4, 0.8);
        this.pose(v);
        camera.position.copy(this.gunEye(v));
        const shake = rig.trauma * rig.trauma * FPS.CONFIG.camera.shake * 0.03;
        camera.rotation.set(v.gunPitch + rand(-shake, shake), v.gunYaw + rand(-shake, shake), 0, 'YXZ');
        camera.fov = base + (45 - base) * this.zoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        if (input.fire && v.mgCooldown <= 0) {
          v.mgCooldown = CFG.mg.fireInterval;
          const dir = look.clone().add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(CFG.mg.spread)).normalize();
          this.ctx.shootMg(camera.position.clone(), v.gun.muzzle.getWorldPosition(new THREE.Vector3()), dir, v);
          rig.addShake(0.12);
          sound.turretShot(0);
        }
      }
      this.sit(v, player, this.mine.seat);
      this.sender -= dt;
      if (this.sender <= 0) {
        this.sender = SEND;
        if (this.mine.seat === 0) this.share(v); else this.shareGun(v);
      }
      if (match.dead > 0) this.leave(true);
      return true;
    }

    /** Turm dem Blick nachführen, Zielpunkt der Kanone zeigen, feuern. */
    tankGun(v, input, look, camera, dt) {
      const { shell } = FPS.CONFIG.projectiles;
      this.ray.set(camera.position, look);
      this.ray.far = 320;
      const hit = this.ray.intersectObjects(this.ctx.world.solids.filter((o) => o.userData.vehicle !== v).concat(this.ctx.net.hittables()), false)[0];
      const target = hit ? hit.point : camera.position.clone().addScaledVector(look, 260);
      const from = v.barrel.getWorldPosition(new THREE.Vector3());
      const flat2 = Math.hypot(target.x - from.x, target.z - from.z);
      this.slew(v, Math.atan2(from.x - target.x, from.z - target.z), FPS.lob(flat2, target.y - from.y, shell.speed, shell.gravity), dt);
      this.pose(v);
      if (input.firePressed) {
        if (v.cooldown > 0) this.ctx.sound.empty(); else this.cannon(v, 'me');
      }
      // Marke, wohin das Rohr gerade wirklich zeigt
      const dir = new THREE.Vector3(0, 0, -1).transformDirection(v.muzzle.matrixWorld);
      const at = from.clone().addScaledVector(dir, Math.max(12, flat2));
      at.y -= 0.5 * shell.gravity * (flat2 / shell.speed) ** 2;
      at.project(camera);
      this.mark.classList.toggle('hidden', at.z > 1);
      this.mark.style.transform = `translate(${((at.x + 1) / 2 * window.innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * window.innerHeight).toFixed(1)}px)`;
      this.mark.classList.toggle('ready', v.cooldown <= 0);
    }

    /** Raketen auf den Punkt in der Bildmitte; die Marke zeigt ihn. */
    heliGun(v, input, look, camera) {
      this.ray.set(camera.position, look);
      this.ray.far = 320;
      const hit = this.ray.intersectObjects(this.ctx.world.solids.filter((o) => o.userData.vehicle !== v).concat(this.ctx.net.hittables()), false)[0];
      const target = hit ? hit.point : camera.position.clone().addScaledVector(look, 220);
      const at = target.clone().project(camera);
      this.mark.classList.toggle('hidden', at.z > 1);
      this.mark.style.transform = `translate(${((at.x + 1) / 2 * window.innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * window.innerHeight).toFixed(1)}px)`;
      this.mark.classList.toggle('ready', v.cooldown <= 0 && v.rockets > 0);
      if (input.fire && v.cooldown <= 0 && v.rockets > 0) { this.salvo(v, target, 'me'); this.ctx.rig.addShake(0.35); }
      else if (input.firePressed && v.cooldown > 0) this.ctx.sound.empty();
    }

    /** Spieler oder Bot auf seinen Platz setzen. */
    sit(v, body, seat) {
      if (v.kind === 'heli') {
        body.position.copy(v.position).setY(v.position.y + 0.3);
        body.seatEye = 1.6;
      } else if (seat === 1) {
        const at = v.gun.yaw.getWorldPosition(new THREE.Vector3());
        body.position.set(at.x + Math.sin(v.gunYaw) * 0.5, at.y - 0.95, at.z + Math.cos(v.gunYaw) * 0.5);
        body.seatEye = 1.62;
      } else if (SADDLE[v.kind]) {
        body.position.copy(v.root.localToWorld(new THREE.Vector3(...SADDLE[v.kind])));
        body.seatEye = 1.5;
      } else {
        body.position.copy(v.position).setY(v.position.y + 0.3);
        body.seatEye = 1.6;
      }
      body.velocity.set(0, 0, 0);
      body.onGround = true;
    }

    /** Nach net.update: Mitspieler exakt auf ihre Plätze setzen, damit sie nicht hinterherzittern. */
    place() {
      for (const v of this.list) {
        v.seats.forEach((id, seat) => {
          const remote = id !== null && this.ctx.net.remotes.get(id);
          if (!remote) return;
          const hidden = CLOSED[v.kind][seat];
          const seated = { position: remote.group.position, velocity: new THREE.Vector3() };
          this.sit(v, seated, seat);
          remote.group.rotation.y = seat ? v.gunYaw : v.yaw;
          remote.figure.animate(0.016, { crouch: seat === 0, pitch: seat ? v.gunPitch : 0 });
          remote.stowed = hidden;
        });
      }
      for (const [id, remote] of this.ctx.net.remotes) {
        if (remote.stowed && !this.armored(id)) remote.stowed = false;
        remote.group.visible = !remote.stowed;
      }
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      const { net, match, bots, sound, camera, smoke, world } = this.ctx;
      const online = !!net.peer;
      let loud = 0, pitch = 0;
      const snow = (FPS.MAPS[world.map] || {}).step === 'snow';
      for (const v of this.list) {
        v.cooldown -= dt;
        v.mgCooldown -= dt;
        v.recoil = Math.max(0, v.recoil - dt * 1.8);
        if (v.hurtBy && (v.hurtBy.time -= dt) <= 0) v.hurtBy = null;
        if (v.dead > 0) {
          v.dead = Math.max(0.01, v.dead - dt);
          if (this.host && v.dead <= 0.02 && !this.list.some((o) => o !== v && Math.hypot(o.position.x - v.home[0], o.position.z - v.home[1]) < 5)) {
            v.reset();
            this.settle(v, 1);
            net.event({ e: 'vh', n: v.n, d: v.hp });
          }
          continue;
        }
        // Plätze von Toten und Verschwundenen freigeben
        v.seats.forEach((id, s) => {
          if (id === null || id === this.me) return;
          const remote = net.remotes.get(id);
          const bot = bots().byId(id);
          if (!remote || remote.target.y < -50 || (bot && bot.dead > 0)) v.seats[s] = null;
        });
        const driver = v.seats[0];
        const ownBot = driver !== null && bots().host && bots().byId(driver);
        if (driver !== this.me && !ownBot) {
          if (v.shot) {   // Lage des Fahrers weich nachziehen
            const k = 1 - Math.exp(-11 * dt);
            v.position.lerp(v.shot.at, k);
            v.yaw = wrap(v.yaw + wrap(v.shot.yaw - v.yaw) * k);
            v.aimYaw = wrap(v.aimYaw + wrap(v.shot.aimYaw - v.aimYaw) * k);
            v.aimPitch += (v.shot.aimPitch - v.aimPitch) * k;
            if (driver === null && v.position.distanceTo(v.shot.at) < 0.02) v.shot = null;
            v.settled = false;
          }
          if (driver === null) v.speed = 0;
          if (!v.settled) {
            this.settle(v, dt);
            v.settled = driver === null && !v.shot && (v.still = (v.still || 0) + 1) > 90;
            if (!v.settled && (v.shot || driver !== null)) v.still = 0;
          }
        }
        for (const w of v.wheels) w.rotation.x += v.speed * dt * -2.4;
        if (v.kind === 'heli') {
          if (v.rockets <= 0 && v.cooldown <= 0) v.rockets = v.cfg.rockets;
          v.spin = damp(v.spin || 0, driver !== null || this.airborne(v) ? 1 : 0, 1.2, dt);
          v.rotor.rotation.y += v.spin * dt * 26;
          v.tail.rotation.x += v.spin * dt * 34;
          // Ohne Pilot fällt er: der Host rechnet den Absturz
          if (driver === null && this.host && (this.airborne(v) || v.vel.y < -1)) {   // auch der letzte Meter gehört zum Sturz
            v.shot = null;
            v.vel.y -= 11 * dt;
            v.position.addScaledVector(v.vel, dt);
            v.yaw = wrap(v.yaw + dt * 1.4);
            this.touchdown(v);
            this.tilt(v, dt);
            v.settled = false;
            if (online && (v.falling = (v.falling || 0) - dt) <= 0) { v.falling = 0.1; this.share(v); }
            if (v.dead > 0) continue;
          }
        }
        // Verlassene Fahrzeuge fernab: nach einer Weile zurück zum Start, sonst fehlen sie
        v.idle = v.seats[0] === null && v.seats[1] === null && Math.hypot(v.position.x - v.home[0], v.position.z - v.home[1]) > 12 ? v.idle + dt : 0;
        if (this.host && v.idle > CFG.abandon) { this.damage(v, 9999, null, 'veh'); continue; }
        if (this.host && v.hp < v.cfg.hp && !v.hurtBy && v.seats[0] !== null) v.hp = Math.min(v.cfg.hp, v.hp + v.cfg.repair * dt);
        if (v.hp < v.cfg.hp * 0.45 && Math.random() < dt * 9) smoke.spawn(v.position.clone().setY(v.position.y + 1.7), new THREE.Vector3(rand(-0.4, 0.4), rand(1, 2), rand(-0.4, 0.4)), { size: rand(0.3, 0.7), life: rand(1, 2), color: v.hp < v.cfg.hp * 0.2 ? 0x1b1b1b : 0x5a5a5a, opacity: 0.6, rise: 1 });
        if (Math.abs(v.speed) > 5 && Math.random() < dt * 22 && !this.airborne(v) && v.position.distanceTo(camera.position) < 90) smoke.spawn(v.position.clone().addScaledVector(v.forward, -v.cfg.length / 2 * Math.sign(v.speed)).add(new THREE.Vector3(rand(-1, 1), 0.2, rand(-1, 1))), new THREE.Vector3(rand(-0.6, 0.6), rand(0.3, 1), rand(-0.6, 0.6)), { size: rand(0.3, 0.7), life: rand(0.6, 1.3), color: snow ? 0xf4f8fb : 0xb9a983, opacity: snow ? 0.6 : 0.35, rise: 0.3 });
        if (driver !== null) {
          const g = (v.kind === 'tank' ? 1 : v.kind === 'heli' ? 0.9 : 0.6) * clamp(1 - v.position.distanceTo(camera.position) / (v.kind === 'heli' ? 150 : 75), 0, 1);
          if (g > loud) { loud = g; pitch = (v.kind === 'tank' ? 34 : v.kind === 'heli' ? 24 : v.kind === 'sled' ? 84 : 52) * (1 + Math.abs(v.speed) / v.cfg.speed * 1.1); }
        }
      }
      if (this.list.length || this.humming) sound.engine(loud, pitch);
      this.humming = loud > 0;
      // Der Host gleicht alle paar Sekunden ab: Nachzügler und verlorene Pakete
      this.sync -= dt;
      if (online && this.host && this.sync <= 0 && this.list.length && !net.session.local) {
        this.sync = 3;
        for (const v of this.list) {
          net.event({ e: 'vh', n: v.n, d: Math.max(0, Math.round(v.hp)) });
          if (v.seats[0] === null && v.dead <= 0) this.share(v);
        }
      }
      if (this.mine && online) {   // eigener Platz, falls das Einsteigen verloren ging
        this.claim = (this.claim || 0) - dt;
        if (this.claim <= 0) { this.claim = 2; net.event({ e: 'seat', n: this.mine.v.n, d: this.mine.seat, p: 1 }); }
      }
      this.show();
    }

    show() {
      const { mine } = this;
      const key = FPS.keys.name;
      const foot = !mine && this.list.length && !(this.ctx.match.dead > 0) && this.near(this.ctx.player.position, this.me);
      this.label.classList.toggle('hidden', !mine && !foot);
      let text = '';
      if (mine) {
        const { v, seat } = mine;
        const gun = seat === 1 ? 'LMB MG · RMB ZOOM' : v.kind === 'tank' ? (v.cooldown > 0 ? `LOADING ${Math.max(0, v.cooldown).toFixed(1)}` : 'LMB FIRE · RMB SIGHT')
          : v.kind === 'heli' ? `${v.rockets > 0 ? `LMB ROCKETS ${v.rockets}` : `LOADING ${Math.max(0, v.cooldown).toFixed(1)}`} · ${key('Space')} UP · ${key('KeyC')} DOWN` : 'DRIVER';
        text = `${v.cfg.name} · ${Math.round(Math.abs(v.speed) * 3.6)} km/h · ${gun} · ${key('KeyF')} ${seat ? 'DRIVE' : 'MG'} · ${key('KeyE')} EXIT`;
        this.bar.style.width = `${clamp(v.hp / v.cfg.hp, 0, 1) * 100}%`;
        this.bar.style.background = v.hp < v.cfg.hp * 0.35 ? '#ff4757' : '';
      } else if (foot) {
        text = `${key('KeyE')} ${foot.seats[0] === null ? 'DRIVE' : 'MAN THE MG OF'} ${foot.cfg.name}`;
        this.bar.style.width = `${clamp(foot.hp / foot.cfg.hp, 0, 1) * 100}%`;
      }
      if (text !== this.shown) this.text.textContent = this.shown = text;
    }
  }

  FPS.Vehicles = Vehicles;
})();
