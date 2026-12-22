// LAST EXPRESS (nur Kriegssimulation): Gefecht auf zwei Panzerzügen, die nebeneinander durch die Steppe rasen.
// Die Züge stehen, die Landschaft fährt vorbei. Unter den Wagen ist eine offene Senke: Wer herunterfällt, bleibt zurück (hazards.js).
// Alle 40 Sekunden kommt eine niedrige Brücke: wer dann aufrecht auf einem Dach steht, wird abgeräumt. Die Zeit kommt aus der Matchuhr.
(() => {
  const { kit } = FPS.warkit;
  const { flat, rand } = FPS.util;
  const HALF = 64, FLOOR = 1.6, ROOF = FLOOR + 3.2, X = 3.5, W = 5, LONG = 14;   // Wagen 5 × 14 m, Mitte bei x = ±3.5, alle 15 m
  const STEEL = 0x59626a, DARK = 0x3c444b, WOOD = 0x6d5236, WOOD_DARK = 0x4c3a27, RUST = 0x8a4a2c, GREEN = 0x4c5a35, SAND = 0xa8895c;
  const SPEED = 24, TILE = 240;
  const BRIDGE = { every: 40, from: -170, low: ROOF + 1.45, warn: 74 };   // low: Unterkante; geduckt (1,15 m) passt man durch

  function train(w) {
    w.pits.push([-HALF - 4, -HALF - 4, HALF + 4, HALF + 4, 30, true]);
    const k = kit(w, 1918, () => FLOOR);
    const { prop, deco, collider, roll } = k;
    const boxAt = (s, x, y, z, sx, sy, sz, color) => w.box(s * x, y, s * z, sx, sy, sz, color);

    /** Untergestell mit Boden, Drehgestellen und Übergang zum nächsten Wagen (Richtung -z). */
    const chassis = (s, z, link = true) => {
      boxAt(s, X, FLOOR - 0.4, z, W, 0.4, LONG, DARK);
      deco(s * X, 0.55, s * z, 3.4, 0.6, 12, 0x262a2e);
      for (const e of [-4.6, 4.6]) for (const q of [-0.8, 0.8]) for (const a of [-1.5, 1.5]) prop(new THREE.CylinderGeometry(0.48, 0.48, 0.18, 10), 0x4a5058, s * X + a, 0.48, s * z + e + q, [0, 0, Math.PI / 2]);
      if (link) boxAt(s, X, FLOOR - 0.16, z - 7.5, 1.7, 0.15, 1.4, STEEL);
    };
    /** Stirnwand mit Durchgang, end = ±1. */
    const front = (s, z, end, color) => {
      const at = z + end * (LONG / 2 - 0.08);
      for (const e of [-1, 1]) boxAt(s, X + e * (W / 4 + 0.35), FLOOR, at, W / 2 - 0.7, 3, 0.16, color);
      boxAt(s, X, FLOOR + 2.2, at, 1.4, 0.8, 0.16, color);
    };
    const roof = (s, z) => {
      boxAt(s, X, FLOOR + 3, z, W + 0.2, 0.2, LONG, DARK);
      deco(s * X, FLOOR + 2.96, s * z, W - 0.3, 0.04, LONG - 0.4, 0xb8ab90);   // helle Decke, sonst ist es innen schwarz
      for (let q = -6; q <= 6; q += 2) deco(s * X, ROOF, s * (z + q), W + 0.2, 0.03, 0.12, STEEL);
    };
    /** Güterwagen: Schiebetüren in der Mitte offen, Schießschlitze, Kisten als Deckung. */
    const boxcar = (s, z, color) => {
      chassis(s, z);
      for (const e of [-1, 1]) {
        const x = X + e * (W / 2 - 0.07);
        for (const h of [-1, 1]) { boxAt(s, x, FLOOR, z + h * 4.3, 0.14, 1.15, 5.4, color); boxAt(s, x, FLOOR + 1.6, z + h * 4.3, 0.14, 1.4, 5.4, color); for (const q of [-2.6, 0, 2.6]) deco(s * x, FLOOR, s * (z + h * 4.3 + q), 0.24, 3, 0.16, WOOD_DARK); }
        boxAt(s, x, FLOOR + 2.4, z, 0.14, 0.6, 3.2, color);
        front(s, z, e, color);
      }
      roof(s, z);
      w.crate(s * (X - 1.7), s * (z + 4.6), 1.1, FLOOR);
      w.crate(s * (X + 1.7), s * (z - 4.4), 1.1, FLOOR);
      w.crate(s * (X + 1.8), s * (z + 5.8), 0.9, FLOOR);
      k.lantern(s * X, FLOOR + 2.7, s * z);
      w.posts.push([s * (X - 1.8), s * (z - 3.2), FLOOR, s > 0 ? Math.PI / 2 : -Math.PI / 2, 2], [s * X, s * (z - 1), FLOOR, s > 0 ? 0 : Math.PI, 2]);
    };
    /** Personenwagen: Fensterreihen und Sitzbänke. */
    const coach = (s, z) => {
      chassis(s, z);
      for (const e of [-1, 1]) {
        const x = X + e * (W / 2 - 0.07);
        boxAt(s, x, FLOOR, z, 0.14, 1, LONG, GREEN);
        boxAt(s, x, FLOOR + 2.2, z, 0.14, 0.8, LONG, GREEN);
        for (let q = -7; q <= 7; q += 2.8) boxAt(s, x, FLOOR + 1, z + q * 0.985, 0.14, 1.2, 0.3, GREEN);
        deco(s * (x + e * 0.08), FLOOR + 0.8, s * z, 0.03, 0.12, LONG, 0xc9a227);
        front(s, z, e, GREEN);
        for (const q of [-4, -1.5, 1.5, 4]) { boxAt(s, X + e * 1.75, FLOOR, z + q, 1.2, 0.5, 0.6, WOOD); boxAt(s, X + e * 1.75, FLOOR + 0.5, z + q + 0.27, 1.2, 0.6, 0.08, WOOD); }
      }
      roof(s, z);
      for (const q of [-4, 4]) k.lantern(s * X, FLOOR + 2.8, s * (z + q));
    };

    for (const s of [1, -1]) {
      const yaw = s > 0 ? 0 : Math.PI, side = s > 0 ? 0 : 1;
      coach(s, 52.5);
      boxcar(s, 37.5, WOOD);
      // Flachwagen mit Treppe auf das Dach des nächsten Wagens
      chassis(s, 22.5);
      for (let q = 1; q <= 8; q++) boxAt(s, X + 1.5, FLOOR, 23.5 - q, 2, q * 0.4, 1, q % 2 ? WOOD : WOOD_DARK);
      boxAt(s, X + 1.5, ROOF - 0.15, 14.7, 2, 0.15, 1, STEEL);
      k.bags(s * (X - 1.4), s * 26.6, 1.6, 0.6, 0.95, FLOOR);
      k.bags(s * (X - 1.6), s * 18.2, 1.5, 0.6, 0.95, FLOOR);
      w.crate(s * (X + 1.7), s * 27.4, 1.2, FLOOR);
      boxcar(s, 7.5, RUST);
      // Kesselwagen: schmaler Steg innen, Laufsteg oben
      chassis(s, -7.5);
      prop(new THREE.CylinderGeometry(1.2, 1.2, 12.4, 12), 0x7d868c, s * (X + 0.9), FLOOR + 1.4, s * -7.5, [Math.PI / 2, 0, 0], true);
      for (const q of [-4, 0, 4]) prop(new THREE.CylinderGeometry(1.24, 1.24, 0.25, 12), RUST, s * (X + 0.9), FLOOR + 1.4, s * (-7.5 + q), [Math.PI / 2, 0, 0]);
      collider(s * (X + 0.9), FLOOR, s * -7.5, 2.2, 2.4, 12.4);
      boxAt(s, X + 0.9, FLOOR + 2.65, -7.5, 1.8, 0.15, 13, STEEL);
      boxAt(s, X + 0.9, ROOF - 0.2, -0.5, 1.8, 0.15, 1.2, STEEL);
      // Flachwagen mit MG-Stellung und abgedecktem Panzer
      chassis(s, -22.5);
      boxAt(s, X + 1.2, FLOOR, -24.5, 2.4, 1.5, 6, GREEN);
      prop(new THREE.BoxGeometry(1.7, 0.7, 2.6), GREEN, s * (X + 1.2), FLOOR + 1.8, s * -24.1, [0, 0, 0], true);
      prop(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 7), DARK, s * (X + 1.2), FLOOR + 1.85, s * -26.4, [Math.PI / 2, 0, 0]);
      k.bags(s * (X + 1.3), s * -17.4, 1.4, 0.6, 0.95, FLOOR);
      boxcar(s, -37.5, WOOD);
      // Lok am Ende: Führerstand offen, Kessel, Schlot
      chassis(s, -52.5, false);
      for (const e of [-1, 1]) boxAt(s, X + e * (W / 2 - 0.1), FLOOR, -47.6, 0.2, 1.1, 4, DARK);
      boxAt(s, X, FLOOR + 2.9, -47.6, W, 0.2, 4, DARK);
      for (const e of [-1, 1]) for (const q of [-45.8, -49.4]) boxAt(s, X + e * (W / 2 - 0.15), FLOOR + 1.1, q, 0.25, 1.8, 0.25, DARK);
      boxAt(s, X, FLOOR, -50, W, 2.9, 0.8, DARK);
      prop(new THREE.CylinderGeometry(1.5, 1.5, 8.4, 12), 0x262a2e, s * X, FLOOR + 1.6, s * -54.8, [Math.PI / 2, 0, 0], true);
      collider(s * X, FLOOR, s * -54.8, 2.8, 3, 8.4);
      prop(new THREE.CylinderGeometry(0.42, 0.32, 1.6, 9), 0x262a2e, s * X, FLOOR + 3.7, s * -57.4, [0, 0, 0], true);
      prop(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 10), 0xffe2a0, s * X, FLOOR + 2, s * -59.1, [Math.PI / 2, 0, 0]);
      for (const e of [-1, 1]) deco(s * (X + e * 1.9), FLOOR, s * -54.8, 0.9, 1.1, 8, RUST);

      // Bretter zwischen den Zügen: Türen zu Türen, Flachwagen zu Flachwagen
      for (const z of [7.5, 22.5, 37.5]) boxAt(s, 0, FLOOR - 0.12, z, 2.2, 0.12, 1.6, WOOD);
      w.mgs.push([s * (X - 1), FLOOR, s * -19.6, yaw]);
      w.posts.push([s * (X - 1.4), s * 27.6, FLOOR, yaw, side], [s * (X - 1), s * 1.6, ROOF, yaw, side], [s * (X - 1), s * 12, ROOF, yaw, 2], [s * (X - 1.5), s * -20.6, FLOOR, yaw, 2], [s * X, s * 46.4, FLOOR, yaw, side], [s * X, s * -47, FLOOR, yaw + Math.PI, 1 - side]);
      for (const [x, z, y] of [[X + 1.9, 28.8, FLOOR], [X - 2, 33, FLOOR], [X - 1.9, -28.6, FLOOR], [X + 1.7, 2.6, FLOOR], [X + 1.8, -42.6, FLOOR]]) w.barrel(s * x, y, s * z);
    }

    // Landschaft: zwei gleiche Kacheln hintereinander, die unter den Zügen durchlaufen
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), flat(SAND));
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    w.root.add(ground);
    for (const x of [-X, X]) for (const e of [-0.8, 0.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 500), flat(0x8b9298)); m.position.set(x + e, 0.05, 0); w.root.add(m); }
    const strip = new THREE.Group(), dummy = new THREE.Object3D();
    const many = (geometry, color, list) => {
      const mesh = new THREE.InstancedMesh(geometry, flat(color), list.length * 2);
      list.forEach(([x, y, z, scale = 1, turn = 0], i) => { for (const t of [0, 1]) { dummy.position.set(x, y, z - t * TILE); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(scale); dummy.updateMatrix(); mesh.setMatrixAt(i * 2 + t, dummy.matrix); } });
      mesh.frustumCulled = false;
      strip.add(mesh);
    };
    const spread = (n, near, far, make) => Array.from({ length: n }, () => { const side = roll(0, 1) < 0.5 ? -1 : 1; return make(side * roll(near, far), roll(0, TILE)); });
    many(new THREE.BoxGeometry(9.5, 0.08, 0.35), WOOD_DARK, Array.from({ length: TILE / 1.6 }, (_, i) => [0, -0.05, i * 1.6]));
    const poles = Array.from({ length: 8 }, (_, i) => [13, 0, i * 30]);
    many(new THREE.CylinderGeometry(0.12, 0.16, 9, 6), WOOD, poles.map(([x, , z]) => [x, 4.4, z]));
    many(new THREE.BoxGeometry(2.4, 0.14, 0.14), WOOD, poles.map(([x, , z]) => [x, 8.2, z]));
    many(new THREE.IcosahedronGeometry(1, 0), 0x7a7a44, spread(130, 10, 90, (x, z) => [x, 0.2, z, roll(0.3, 1.1), roll(0, 3)]));
    many(new THREE.IcosahedronGeometry(1, 0), 0x8d8474, spread(40, 11, 90, (x, z) => [x, 0.1, z, roll(0.4, 1.8), roll(0, 3)]));
    const trees = spread(46, 18, 110, (x, z) => [x, 0, z, roll(0.8, 1.6)]);
    many(new THREE.CylinderGeometry(0.18, 0.28, 3, 5).translate(0, 1.5, 0), WOOD_DARK, trees);
    many(new THREE.IcosahedronGeometry(1.9, 0).translate(0, 4.2, 0), 0x6f7a3c, trees);
    const farms = [[-34, 0, 40, 1, 0.2], [48, 0, 130, 1.2, 1], [-60, 0, 190, 1.4, 0.6]];
    many(new THREE.BoxGeometry(8, 4, 6).translate(0, 2, 0), 0xb8ab90, farms);
    many(new THREE.ConeGeometry(6.2, 3, 4).rotateY(0.785).translate(0, 5.5, 0), 0x7a3f30, farms);
    w.root.add(strip);

    // Brücke: Unterkante knapp über den Dächern
    const bridge = new THREE.Group();
    const stone = (sx, sy, sz, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), flat(0x7a746a)); m.position.set(x, y, 0); m.castShadow = true; bridge.add(m); };
    stone(26, 2.2, 3, 0, BRIDGE.low + 1.1);
    for (const e of [-1, 1]) { stone(3, 9, 3.6, e * 11, 4); stone(60, 3, 6, e * 42, BRIDGE.low); }
    stone(26, 0.8, 0.4, 0, BRIDGE.low + 2.6);
    bridge.visible = false;
    w.root.add(bridge);
    w.express = { strip, bridge };
  }

  /** Wo steht die Brücke t Sekunden nach ihrem Auftauchen? null = gerade keine unterwegs. */
  const bridgeAt = (t) => { const z = BRIDGE.from + t * SPEED; return t >= 0 && z < 170 ? z : null; };
  console.assert(Math.abs(bridgeAt(1) - (BRIDGE.from + SPEED)) < 1e-6 && bridgeAt(-1) === null && bridgeAt(39) === null, 'express: bridge');

  class Express {
    /** ctx: { world, match, net, player, bots(), smoke, sound, rig } */
    constructor(ctx) { this.ctx = ctx; this.way = 0; this.clack = 0; this.puff = 0; this.last = null; this.t = -1; this.count = 0; }

    /** Die Brücke taucht auf. Den Takt gibt der Host vor, damit sie bei allen gleichzeitig kommt. */
    start() { this.t = 0; }

    get on() { return this.ctx.world.mapId === 'train'; }

    /** Kommt gleich eine Brücke, und steht dieser Körper auf einem Dach? Dann ducken (Bots). */
    duck(p) { return this.on && this.last !== null && p.position.y > ROOF - 0.7 && p.position.z > this.last - 2 && p.position.z - this.last < 40; }

    update(dt) {
      const { world, match, net, player, bots, smoke, sound, rig } = this.ctx;
      if (!this.on) { this.last = null; return; }
      const { strip, bridge } = world.express;
      this.way = (this.way + SPEED * dt) % TILE;
      strip.position.z = this.way;
      if ((this.puff -= dt) <= 0) {
        this.puff = 0.09;
        for (const s of [1, -1]) smoke.spawn(new THREE.Vector3(s * X, FLOOR + 4.8, s * -57.4), new THREE.Vector3(rand(-0.6, 0.6), rand(2, 3.5), SPEED * 0.7), { size: rand(0.8, 1.5), life: rand(1.6, 2.6), color: 0x33363a, opacity: 0.6, rise: 1.2 });
      }
      if (match.mode && (this.clack -= dt) <= 0) {
        this.clack = 0.62;
        for (const delay of [0, 0.13]) sound.noise({ duration: 0.05, gain: 0.05, type: 'bandpass', from: 700, to: 260, delay });
      }
      if (!match.mode || match.ending > 0 || match.since < 1) this.t = -1;
      else if (this.t >= 0) this.t += dt;
      const count = Math.floor(match.since / BRIDGE.every);
      if (net.session && net.session.mode !== 'join' && count > this.count && match.mode) { this.start(); net.event({ e: 'bridge' }); }
      this.count = count;
      const z = this.t < 0 ? null : bridgeAt(this.t), before = this.last;
      this.last = z;
      bridge.visible = z !== null;
      if (z === null) return;
      bridge.position.z = z;
      if (before === null) { sound.trainHorn(); match.log('LOW BRIDGE AHEAD – GET DOWN IF YOU ARE ON A ROOF', true); return; }
      const hit = (p) => p.position.y > ROOF - 0.7 && p.position.y + p.height > BRIDGE.low && p.position.y < BRIDGE.low + 2 && p.position.z > before - 1.5 && p.position.z < z + 1.5;
      if (!(match.dead > 0) && hit(player)) { rig.addShake(1); match.hurt(null, 400, 'bridge'); }
      if (net.session && net.session.local) for (const bot of bots().list) if (!(bot.dead > 0) && hit(bot.player)) bots().hurt(bot, null, 400, 'bridge');
    }
  }

  FPS.Express = Express;
  FPS.MAPS.train = {
    name: 'LAST EXPRESS', sim: true, step: 'metal', not: ['convoy', 'wave', 'dead', 'sab'],
    info: 'REALISTIC only: two armored trains side by side at full speed. Fight through boxcars, cross on planks, climb the roofs – and duck when the horn sounds. Whoever falls off stays behind.',
    half: HALF, sky: 0xd9a878, fog: [45, 190], sides: true, deck: FLOOR + 0.4, roof: FLOOR + 1.4, moving: true, lane: 11, sea: 0.8,
    spawns: [[X, 57, 0, FLOOR], [-X, -57, Math.PI, FLOOR], [X, 52.5, 0, FLOOR], [-X, -52.5, Math.PI, FLOOR], [X, 49, 0, FLOOR], [-X, -49, Math.PI, FLOOR], [X, 41, 0, FLOOR], [-X, -41, Math.PI, FLOOR]],
    zone: [X, 0, FLOOR, 6],
    packs: [[X - 1.6, 35.5, FLOOR], [1.6 - X, -35.5, FLOOR], [X - 1.8, 9.8, FLOOR], [1.8 - X, -9.8, FLOOR], [X + 1, 10, ROOF], [-X - 1, -10, ROOF]],
    build: train, targets: {}
  };
})();
