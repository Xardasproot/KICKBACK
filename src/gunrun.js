// Gun Run (Taste J): eine A-10 stürzt auf die markierte Bahn herab, ihre Bordkanone zieht eine Leuchtspur aus 30-mm-Granaten darüber.
// Den Schaden macht nur, wer sie gerufen hat, die anderen sehen und hören denselben Anflug.
(() => {
  const { rand, clamp, flat } = FPS.util;
  const CFG = FPS.CONFIG.gunrun;
  const UP = new THREE.Vector3(0, 1, 0);
  const START = 560;        // so weit vor dem Ziel taucht sie auf (m)
  const LEAVE = 620;        // so weit dahinter verschwindet sie
  const OPEN = 330;         // Abstand zum Ziel, wenn sie das Feuer eröffnet
  const LOW = 46;           // Höhe über dem Ziel beim Überflug
  const NOSE = new THREE.Vector3(0, -0.5, -8.4);   // Mündung der Kanone am Modell
  const FIRE = (CFG.time * CFG.speed);              // Flugstrecke, während sie schießt

  /** Flughöhe über dem Ziel an der Stelle s (m, 0 = Ziel): flacher Sturzflug, danach zieht sie hoch. */
  const height = (s) => LOW + 0.2 * 45 * Math.log1p(Math.exp((-s - 90) / 45)) + 0.0011 * Math.max(0, s) ** 2;

  // ---------- Modell ---------- (Nase nach -Z, etwa 16 m lang)
  let shape = null;
  function build() {
    if (shape) return shape.clone();
    const root = new THREE.Group();
    const GREY = 0x6f7a80, DARK = 0x565f66, METAL = 0x2c3034;
    const add = (geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geometry, flat(color));
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      root.add(mesh);
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    /** Rohr entlang der Längsachse, vorn r0, hinten r1. */
    const tube = (r0, r1, length, n = 10) => new THREE.CylinderGeometry(r1, r0, length, n).rotateX(Math.PI / 2);
    /** Tragfläche mit Zuspitzung nach außen: Wurzel- und Randtiefe, Spannweite nach +X, Pfeilung nach hinten. */
    const wing = (root0, tip, span, thick, sweep = 0) => {
      const g = box(1, 1, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const out = p.getX(i) + 0.5, chord = root0 + (tip - root0) * out;
        p.setXYZ(i, out * span, p.getY(i) * thick * (1 - 0.55 * out), p.getZ(i) * chord + sweep * out);
      }
      g.computeVertexNormals();
      return g;
    };
    // Rumpf
    add(tube(0.42, 0.86, 2.2), GREY, 0, 0, -6.7);
    add(tube(0.86, 0.92, 6), GREY, 0, 0, -2.6);
    add(tube(0.92, 0.36, 7), GREY, 0, 0.12, 3.9, -0.03);
    add(new THREE.SphereGeometry(0.42, 10, 6), DARK, 0, 0, -7.8);
    add(tube(0.2, 0.2, 1.5, 8), METAL, 0, -0.5, -7.3);                                // GAU-8
    for (let i = 0; i < 7; i++) add(tube(0.045, 0.045, 0.5, 5), 0x17191c, Math.cos(i * 0.898) * 0.12, -0.5 + Math.sin(i * 0.898) * 0.12, -8.15);
    add(new THREE.SphereGeometry(0.62, 10, 8).scale(0.9, 0.95, 2), 0x25343d, 0, 0.72, -5);   // Kanzel
    for (const z of [-5.5, -4.6]) add(new THREE.TorusGeometry(0.58, 0.035, 4, 10, Math.PI), DARK, 0, 0.7, z);
    // Haifischmaul
    for (const k of [-1, 1]) {
      add(box(0.05, 0.34, 1.5), 0x8e1f1a, k * 0.6, -0.3, -6.55, 0, k * 0.2);
      for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.09, 0.2, 4), 0xf2f0e6, k * (0.6 + i * 0.055), -0.17, -7.1 + i * 0.28, Math.PI);
      add(new THREE.SphereGeometry(0.11, 6, 4), 0xf2f0e6, k * 0.66, 0.2, -6.7);
    }
    // Tragflächen: gerade, außen leicht hochgezogen, mit Waffen darunter
    for (const k of [-1, 1]) {
      const g = wing(3, 2.5, 3.4, 0.42), outer = wing(2.5, 1.6, 5.4, 0.3, 0.25);
      if (k < 0) for (const w of [g, outer]) { w.scale(-1, 1, 1); w.index.array.reverse(); w.computeVertexNormals(); }
      add(g, GREY, k * 0.7, -0.35, -0.7);
      add(outer, GREY, k * 4.1, -0.35, -0.7, 0, 0, k * 0.11);
      add(box(0.62, 0.7, 3.6), DARK, k * 2.6, -0.72, -0.9);                            // Fahrwerksgondel
      for (const [x, color, r] of [[1.6, 0x4c5a35, 0.24], [3.7, 0x4c5a35, 0.24], [5, 0xd9dde0, 0.14], [6.1, 0xd9dde0, 0.14]]) {
        add(box(0.1, 0.35, 1), DARK, k * x, -0.65 + Math.max(0, x - 4) * 0.11, -0.7);
        add(tube(r * 0.4, r, 0.5, 8), color, k * x, -0.98 + Math.max(0, x - 4) * 0.11, -2.05);
        add(tube(r, r, 2, 8), color, k * x, -0.98 + Math.max(0, x - 4) * 0.11, -0.8);
      }
      // Triebwerke hinten oben
      add(tube(0.72, 0.78, 2.3, 12), GREY, k * 1.55, 1.25, 2.9);
      add(tube(0.78, 0.5, 1.2, 12), DARK, k * 1.55, 1.25, 4.6);
      add(tube(0.6, 0.6, 0.06, 12), 0x14171a, k * 1.55, 1.25, 1.76);
      add(tube(0.4, 0.4, 0.06, 12), 0xff9a4a, k * 1.55, 1.25, 5.2);
      add(box(1.1, 0.3, 1.5), GREY, k * 0.85, 0.95, 3, 0, 0, k * 0.4);
      // Leitwerk
      const tail = wing(1.9, 1.7, 2.7, 0.2);
      if (k < 0) { tail.scale(-1, 1, 1); tail.index.array.reverse(); tail.computeVertexNormals(); }
      add(tail, GREY, 0, 0.3, 6.9);
      add(box(0.16, 2.5, 1.7), DARK, k * 2.75, 0.85, 7);
      add(box(0.18, 0.4, 1.72), 0x9c2f28, k * 2.75, 1.95, 7);
    }
    root.traverse((o) => { o.castShadow = o.isMesh; });
    FPS.util.compact(root);
    shape = root;
    return root.clone();
  }

  class GunRun {
    /** ctx: { scene, world, net, match, targets, artillery, explosions, debris, smoke, tracers, sound, rig, hud, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.runs = [];
      // Glühender Strahl vom Bug zum Einschlag, darin ein heller Kern (Leuchtspur aus effects.js)
      this.beamShape = new THREE.BoxGeometry(1, 1, 1);
      this.beamColor = new THREE.MeshBasicMaterial({ color: 0xff3a14, transparent: true, opacity: 0.75, depthWrite: false, fog: false });
      this.hush = 0;   // solange zählen Abschüsse nicht für den nächsten Killstreak
    }

    get busy() { return this.hush > 0; }

    clear() {
      for (const run of this.runs) this.drop(run);
      this.runs = [];
      this.hush = 0;
    }

    drop(run) {
      run.root.removeFromParent();
      run.beam.removeFromParent();
    }

    /** Selbst rufen: Mitte der Bahn und Flugrichtung. */
    call(at, yaw) {
      const a = [at.x, at.z, Math.sin(yaw), Math.cos(yaw)].map((v) => Math.round(v * 100) / 100);
      this.ctx.net.event({ e: 'a10', a });
      this.start(at.x, at.z, yaw, true);
    }

    /** Anflug eines Mitspielers (Daten aus dem Netz: prüfen). */
    receive(id, msg) {
      const a = msg.a;
      if (!Array.isArray(a) || a.length !== 4 || !a.every(Number.isFinite)) return;
      const { match, camera, sound } = this.ctx, half = FPS.CONFIG.arena.half;
      const x = clamp(a[0], -half, half), z = clamp(a[1], -half, half);
      this.start(x, z, Math.atan2(a[2], a[3]), false);
      match.log(`${match.nameOf(id)} called an A-10`);
      if (Math.hypot(camera.position.x - x, camera.position.z - z) < CFG.length) { match.announce('A-10 INBOUND – TAKE COVER'); sound.siren(); }
    }

    start(x, z, yaw, mine) {
      const { scene, world } = this.ctx;
      const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      // Über Berge und Dächer hinweg: der höchste Punkt unter dem Tiefflug zählt
      let ground = -Infinity;
      for (let s = -160; s <= 160; s += 20) {
        const h = world.space.floor(x + dir.x * s, z + dir.z * s);
        ground = Math.max(ground, h - (Math.abs(s) > CFG.length ? 25 : 0));
      }
      const root = build();
      root.rotation.order = 'YXZ';
      const beam = new THREE.Mesh(this.beamShape, this.beamColor);
      beam.visible = false;
      scene.add(root, beam);
      const run = { root, beam, glow: 0, x, z, yaw, dir, ground, mine, s: -START, left: CFG.rounds, next: 0, flares: 0, roared: false, passed: false };
      this.runs.push(run);
      if (this.runs.length > 4) this.drop(this.runs.shift());
      this.fly(run, 0);
    }

    fly(run, dt) {
      const { root, x, z, dir, yaw } = run;
      run.s += CFG.speed * dt;
      const { s } = run;
      root.position.set(x + dir.x * s, run.ground + height(s), z + dir.z * s);
      const bank = clamp((s - 130) / 160, 0, 1);
      root.rotation.set(Math.atan2(height(s + 1) - height(s - 1), 2) * (s < 0 ? 1.4 : 1), yaw, bank * bank * -0.9);
      root.updateMatrixWorld();
    }

    /** Eine Granate schlägt ein: share 0..1 entlang der Bahn. */
    hit(run, share, count) {
      const { artillery, explosions, debris, smoke, tracers, match, targets, hud, sound, rig, camera } = this.ctx;
      const along = (share - 0.5) * CFG.length + rand(-1.5, 1.5), side = rand(-1, 1) * rand(0.2, 1) * CFG.width / 2;
      const half = FPS.CONFIG.arena.half;
      const at = artillery.surface(clamp(run.x + run.dir.x * along - run.dir.z * side, -half, half), clamp(run.z + run.dir.z * along + run.dir.x * side, -half, half));
      const nose = run.root.localToWorld(NOSE.clone());
      const near = at.distanceTo(camera.position);
      run.beam.position.copy(nose).add(at).multiplyScalar(0.5);
      run.beam.lookAt(at);
      run.beam.scale.set(rand(0.4, 0.75), rand(0.4, 0.75), nose.distanceTo(at));
      run.glow = 0.07;
      tracers.spawn(nose, at, 0.18, 0.13, 0xfff0b0);
      smoke.spawn(nose, run.dir.clone().multiplyScalar(CFG.speed * 0.4), { size: rand(0.8, 1.4), life: 0.7, color: 0xc9c6bd, opacity: 0.4 });
      if (count % 6 === 0) explosions.spawn(at, UP, { radius: 3, shockwaveTime: 0.25, debris: 8, air: true, launchSpeed: 9, launchLift: 6 });
      for (let i = 0; i < 3; i++) debris.spawn(at, new THREE.Vector3(rand(-4, 4), rand(5, 13), rand(-4, 4)), rand(0.06, 0.2), i ? 0x6b6256 : 0xff9a3d, rand(0.6, 1.4));
      smoke.spawn(at, new THREE.Vector3(rand(-0.6, 0.6), rand(5, 10), rand(-0.6, 0.6)), { size: rand(0.6, 1.2), life: rand(0.9, 1.9), color: 0x9d8e76, opacity: 0.6, rise: 0.4 });
      smoke.spawn(at, new THREE.Vector3(0, 2, 0), { size: 0.7, life: 0.13, color: 0xffd27a, opacity: 0.95 });
      rig.addShake(0.3 * Math.max(0, 1 - near / 50));
      if (count % 2 === 0) sound.place(at, () => sound.shellHit(near));
      if (!run.mine) return;
      const point = at.clone().setY(at.y + 0.5);
      match.blast(point, CFG, CFG.damage, 'gunrun', (body) => artillery.covered(point, body));
      const { count: kills, points } = targets.blast(point, run.dir, CFG, null);
      if (kills) hud.registerHit({ points, killed: true, head: false, kills, label: ` ${kills}× GUN RUN` });
    }

    update(dt) {
      this.hush = Math.max(0, this.hush - dt);
      const { sound, smoke, camera } = this.ctx;
      for (const run of [...this.runs]) {
        this.fly(run, dt);
        const { s, root } = run;
        const near = root.position.distanceTo(camera.position);
        if (s >= -OPEN && run.left > 0) {
          if (!run.roared) {   // der Knall kommt nach den Granaten an
            run.roared = true;
            sound.place(root.position, () => sound.brrrt(near, CFG.time));
          }
          if (run.mine) this.hush = 0.5;
          const due = Math.min(CFG.rounds, Math.ceil((s + OPEN) / FIRE * CFG.rounds));
          for (let fired = CFG.rounds - run.left; fired < due; fired++) { this.hit(run, fired / (CFG.rounds - 1), fired); run.left--; }
        }
        run.glow -= dt;
        run.beam.visible = run.glow > 0;
        if (!run.passed && s > -150) { run.passed = true; sound.place(root.position, () => sound.flyby(near * 0.4)); }
        if (s > 40 && run.flares < 10 && s > 40 + run.flares * 14) {   // Täuschkörper beim Abdrehen
          run.flares++;
          for (const k of [-1, 1]) smoke.spawn(root.position, run.dir.clone().multiplyScalar(CFG.speed * 0.5).add(new THREE.Vector3(run.dir.z * k * 14, -4, -run.dir.x * k * 14)), { size: 0.9, life: 1.6, color: 0xfff0c0, opacity: 1, rise: -2 });
        }
        if (s > LEAVE) { this.drop(run); this.runs.splice(this.runs.indexOf(run), 1); }
      }
    }
  }

  console.assert(height(0) > LOW - 1 && height(0) < LOW + 3 && height(-START) > height(-OPEN) && FIRE < OPEN, 'gunrun: dives, fires in front of the target, passes low');

  FPS.GunRun = GunRun;
})();
