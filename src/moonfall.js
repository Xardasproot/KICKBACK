// MOONFALL: zweitstärkste Waffe des Movement-Shooters (nach BIG BANG). Harpuniert den Mond und zieht ihn auf die Arena.
// Kette in den Himmel → der Mond fällt (geringe Schwerkraft, Countdown für alle) → Einschlag: im Kern stirbt
// jeder, weiter draußen läuft eine Bodenwelle, die nur überlebt, wer in dem Moment hoch genug in der Luft ist.
(() => {
  const { rand, clamp, lerp, segment, flat } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const UP = new THREE.Vector3(0, 1, 0);
  const DOWN = new THREE.Vector3(0, -1, 0);
  const GOLD = 0xffd98a;
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false
  });

  /** Kantiger Mond mit Kratern (Radius 1). */
  function moonGeometry(detail) {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const craters = Array.from({ length: 11 }, (_, i) => new THREE.Vector3(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 4.1 + 1)).normalize());
    const at = geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      let r = 1;
      craters.forEach((c, k) => { if (v.angleTo(c) < 0.24 + (k % 3) * 0.07) r = 0.94; });
      at.setXYZ(i, v.x * r, v.y * r, v.z * r);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  // ---------- Waffe in der Hand ----------
  function buildLauncher() {
    const NAVY = 0x232a4a;
    const BLACK = 0x10121c;
    const STEEL = 0x9aa3b5;
    const group = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0x5a4a20, emissive: GOLD, emissiveIntensity: 1, flatShading: true });
    const lit = (mesh) => { mesh.material = gold; return mesh; };

    box(group, NAVY, 0.26, 0.24, 0.7, 0, 0, -0.02);
    box(group, BLACK, 0.29, 0.07, 0.58, 0, -0.14, -0.02);
    box(group, NAVY, 0.22, 0.24, 0.28, 0, -0.03, 0.44);
    box(group, BLACK, 0.2, 0.26, 0.04, 0, -0.03, 0.59);
    for (const side of [-1, 1]) {
      lit(box(group, NAVY, 0.012, 0.03, 0.56, side * 0.135, 0.07, -0.02));
      box(group, STEEL, 0.03, 0.05, 0.62, side * 0.13, 0.07, -0.62, 0, side * -0.16);   // Gabel um den kleinen Mond
      lit(box(group, NAVY, 0.035, 0.07, 0.07, side * 0.18, 0.09, -0.93));
    }
    tube(group, BLACK, 0.09, 0.3, 0, -0.02, -0.46, 8);
    box(group, BLACK, 0.08, 0.18, 0.09, 0, -0.2, 0.14, 0.36);
    box(group, BLACK, 0.07, 0.15, 0.07, 0, -0.2, -0.34, -0.15);
    arm(group, [0.015, -0.24, 0.15], [0.3, -0.56, 0.52]);
    arm(group, [0, -0.24, -0.34], [-0.36, -0.6, 0.06]);

    // Kettenwinde links am Rumpf
    const winch = new THREE.Group();
    winch.position.set(-0.19, 0.03, 0.06);
    group.add(winch);
    for (let i = 0; i < 6; i++) box(winch, i % 2 ? STEEL : BLACK, 0.07, 0.17, 0.045, 0, 0, 0, i * Math.PI / 6);
    lit(box(winch, NAVY, 0.02, 0.05, 0.05, -0.045, 0, 0));

    // Kleiner Mond in der Gabel, Sterne kreisen darum
    const moon = new THREE.Mesh(moonGeometry(1), new THREE.MeshStandardMaterial({ color: 0xd9d5c6, emissive: 0x8a7f60, emissiveIntensity: 0.5, flatShading: true }));
    group.add(moon);
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), additive(GOLD, 0.3));
    group.add(halo);
    const orbit = new THREE.Group();
    group.add(orbit);
    for (let i = 0; i < 5; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), new THREE.MeshBasicMaterial({ color: GOLD }));
      const a = (i / 5) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.17, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.17);
      orbit.add(star);
    }

    // Visier: Ring mit Mondsichel
    const sightY = 0.3;
    for (const side of [-1, 1]) box(group, BLACK, 0.012, 0.18, 0.02, side * 0.07, sightY - 0.1, -0.3);
    FPS.glass.pane(group, 0.13, 0.11, 0, sightY, -0.3).userData.on(0);
    const reticle = new THREE.Group();
    reticle.position.set(0, sightY, -0.3);
    group.add(reticle);
    const fine = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    reticle.add(new THREE.Mesh(new THREE.RingGeometry(0.021, 0.024, 24, 1, 0.6, 5), fine), new THREE.Mesh(new THREE.CircleGeometry(0.0022, 8), fine));

    let last = 0;
    return {
      group,
      parts: {},
      muzzle: anchor(group, 0, 0, -0.95),
      ejectPort: anchor(group, 0.1, 0.11, 0),
      ventPoint: anchor(group, 0, 0.14, -0.3),
      hip: new THREE.Vector3(0.27, -0.34, -0.76),
      ads: new THREE.Vector3(0, -sightY, -0.42),
      venting: false,
      reloadCues: [[0.05, 'heavyUnlock'], [0.14, 'hiss'], [0.55, 'coreIn'], [0.7, 'heavyLock'], [0.76, 'chargeUp'], [0.97, 'ready']],

      animate({ reload, ammo, sinceShot, time, charge = 0 }) {
        const dt = clamp(time - last, 0, 0.1);
        last = time;
        const loading = reload > 0;
        // Beim Nachladen sinkt ein neuer kleiner Mond von oben in die Gabel.
        const there = loading ? segment(reload, 0.3, 0.56) : ammo > 0 ? 1 : 0;
        const shiver = charge * 0.006;
        const y = 0.09 + (loading ? (1 - there) * 0.5 : 0) + Math.sin(time * 2) * 0.006;
        moon.visible = halo.visible = there > 0.01;
        moon.position.set(rand(-shiver, shiver), y + rand(-shiver, shiver), -0.78);
        moon.scale.setScalar(Math.max(0.01, 0.105 * there * (1 + charge * 0.25)));
        moon.rotation.y += dt * (0.5 + charge * 12);
        halo.position.copy(moon.position);
        halo.scale.setScalar(Math.max(0.01, 0.13 * there * (1 + charge * 0.5 + Math.sin(time * 6) * 0.04)));
        halo.material.opacity = 0.18 + charge * 0.6;
        orbit.position.copy(moon.position);
        orbit.rotation.set(0.35, orbit.rotation.y + dt * (1.2 + charge * 16), 0);
        orbit.visible = there > 0.6;
        winch.rotation.x += dt * (charge * 22 + (!loading && ammo === 0 && sinceShot < 1.2 ? 40 : 0));
        gold.emissiveIntensity = (there ? 0.9 : 0.1) + charge * 4 + Math.max(0, 1 - sinceShot) * 5;
        this.venting = reload > 0.12 && reload < 0.3;
        reticle.visible = ammo > 0 && !loading;
        reticle.rotation.z = -charge * 4;
      }
    };
  }
  FPS.viewmodels.moon = buildLauncher;

  // ---------- Der Mond selbst ----------
  class Moonfall {
    /** ctx wie bei Orbital, dazu blast(point, dir, cfg, covered) und warn(text). */
    constructor(ctx) {
      this.ctx = ctx;
      this.state = 'idle';
      this.t = 0;
      this.dim = this.tint = 0;
      this.status = null;
      this.waves = [];
      const { scene } = ctx;

      this.rock = new THREE.MeshStandardMaterial({ color: 0xcfcaba, emissive: 0x6b6350, emissiveIntensity: 0.7, flatShading: true, fog: false });
      this.moon = new THREE.Group();
      this.moon.add(new THREE.Mesh(moonGeometry(3), this.rock));
      const plain = (color) => new THREE.MeshBasicMaterial({ color, fog: false });
      const part = (geometry, color, x, y, rz = 0, out = 0) => {
        const mesh = new THREE.Mesh(geometry, plain(color));
        mesh.position.set(x, y, Math.sqrt(Math.max(0.1, 1 - x * x - y * y)) + out);
        mesh.rotation.z = rz;
        this.moon.add(mesh);
        return mesh;
      };
      // Es schaut den Spieler an und ist nicht gut gelaunt.
      for (const side of [-1, 1]) {
        part(new THREE.IcosahedronGeometry(0.17, 1), 0xfff6d8, side * 0.33, 0.2, 0, -0.06);
        part(new THREE.IcosahedronGeometry(0.075, 1), 0x7a1206, side * 0.3, 0.17, 0, 0.09);
        part(new THREE.BoxGeometry(0.42, 0.09, 0.12), 0x5d584c, side * 0.33, 0.41, side * 0.42, 0.05);
      }
      part(new THREE.BoxGeometry(0.72, 0.26, 0.1), 0x2a1410, 0, -0.38, 0, 0.03);
      for (let i = 0; i < 6; i++) for (const row of [-0.31, -0.45]) part(new THREE.BoxGeometry(0.1, 0.1, 0.06), 0xfff6d8, -0.29 + i * 0.116, row, 0, 0.09);
      this.heat = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 2), additive(0xff6a1a, 0));
      this.moon.add(this.heat);

      this.chain = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), additive(GOLD, 0.9));
      const flatOn = (geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.rotation.x = -Math.PI / 2; return mesh; };
      this.shade = flatOn(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
      this.ring = flatOn(new THREE.RingGeometry(0.96, 1, 64), additive(0xff5a3d, 0.9));
      // Bodenwelle: leuchtender Wall, so hoch wie die Höhe, ab der man sicher ist
      this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0), additive(0xffb070, 0));
      this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0xfff0d8, 0));
      this.shards = Array.from({ length: 16 }, (_, i) => {
        const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), this.rock);
        mesh.scale.set(rand(2, 5), rand(1.5, 4), rand(2, 5));
        mesh.userData = { velocity: new THREE.Vector3(), a: (i / 16) * Math.PI * 2 };
        return mesh;
      });
      this.parts = [this.moon, this.chain, this.shade, this.ring, this.wall, this.dome, ...this.shards];
      for (const mesh of this.parts) { mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); }
      this.point = new THREE.Vector3();
      this.from = new THREE.Vector3();
      this.origin = new THREE.Vector3();
    }

    get active() { return this.state !== 'idle'; }

    /** Höhe über dem Einschlag, ab der die Bodenwelle unter einem durchläuft (Körpermitte). */
    static safe(at, point, cfg) { return at.y > point.y + cfg.waveHeight; }

    /** Boden unter dem Ziel, innerhalb der Arena. */
    static landing(target, solids) {
      const half = FPS.CONFIG.arena.half - 4;
      const at = new THREE.Vector3(clamp(target.x, -half, half), 60, clamp(target.z, -half, half));
      const hit = new THREE.Raycaster(at, DOWN, 0, 80).intersectObjects(solids, false)[0];
      return at.setY(hit ? hit.point.y : 0);
    }

    fire(origin, target, cfg) {
      const { ctx } = this;
      this.reset();
      this.cfg = cfg;
      this.point.copy(Moonfall.landing(target, ctx.groundSolids()));
      this.origin.copy(origin);
      const away = this.point.clone().sub(origin).setY(0);
      if (away.lengthSq() < 1) away.set(0, 0, -1);
      this.from.copy(this.point).addScaledVector(away.normalize(), 120).setY(260);
      this.state = 'hook';
      this.t = 0;
      ctx.sound.uplink();
      ctx.warn('THE MOON IS FALLING – BE IN THE AIR WHEN IT HITS');
    }

    update(dt) {
      this.t += dt;
      let dim = 0;
      let tint = 0;
      this.status = null;
      if (this.state === 'hook') [dim, tint] = this.updateHook();
      else if (this.state === 'fall') [dim, tint] = this.updateFall(dt);
      else if (this.state === 'impact') [dim, tint] = this.updateImpact(dt);
      this.dim += (dim - this.dim) * (1 - Math.exp(-2.5 * dt));
      this.tint += (tint - this.tint) * (1 - Math.exp(-2.5 * dt));
    }

    /** Mond auf seiner Bahn: p = 0 oben am Himmel, 1 am Boden. */
    place(p) {
      const e = Math.pow(p, 2.4);
      const { radius } = this.cfg;
      this.moon.visible = true;
      this.moon.position.lerpVectors(this.from, this.point, e);
      this.moon.position.y += radius * 0.6 * e;
      this.moon.scale.setScalar(radius);
      this.moon.lookAt(this.ctx.camera.position);
      this.heat.material.opacity = segment(p, 0.55, 1) * 0.55;
      this.shade.visible = this.ring.visible = true;
      this.shade.position.copy(this.point).y += 0.05;
      this.shade.scale.setScalar(radius * (0.3 + e * 1.1));
      this.shade.material.opacity = 0.15 + e * 0.6;
      this.ring.position.copy(this.point).y += 0.08;
      this.ring.scale.setScalar(lerp(this.cfg.core, radius, p));
      this.ring.material.opacity = 0.5 + Math.sin(this.t * (6 + p * 20)) * 0.4;
    }

    updateHook() {
      const p = clamp(this.t / this.cfg.hookTime, 0, 1);
      this.place(0);
      const end = this.origin.clone().lerp(this.moon.position, Math.min(1, p * 1.6));
      this.chain.visible = true;
      this.chain.position.copy(this.origin).lerp(end, 0.5);
      this.chain.lookAt(end);
      this.chain.scale.set(0.35, 0.35, this.origin.distanceTo(end));
      this.status = { label: 'MOON HOOKED', fraction: p };
      if (p >= 1) {
        this.state = 'fall';
        this.t = 0;
        this.chain.visible = false;
        this.ctx.sound.moonfall(this.cfg.fallTime);
        this.ctx.rig.addShake(0.8);
      }
      return [0.3, 0];
    }

    updateFall(dt) {
      const { ctx, cfg } = this;
      const p = clamp(this.t / cfg.fallTime, 0, 1);
      this.place(p);
      const left = cfg.fallTime - this.t;
      this.status = { label: `MOON IMPACT IN ${Math.max(0, left).toFixed(1)} – ${left < 1.6 ? 'JUMP!' : 'GET IN THE AIR'}`, fraction: p };
      ctx.rig.trauma = Math.max(ctx.rig.trauma, 0.12 + p * p * 0.75);
      // Die Anziehung des Mondes hebt alles an: Sprünge tragen weit, Schutt schwebt hoch.
      const { player } = ctx;
      if (!player.onGround) player.velocity.y += FPS.CONFIG.player.gravity * cfg.lift * p * dt;
      if (Math.random() < 0.3 + p) {
        const at = new THREE.Vector3(player.position.x + rand(-25, 25), this.point.y + 0.2, player.position.z + rand(-25, 25));
        ctx.debris.spawn(at, new THREE.Vector3(rand(-0.5, 0.5), rand(2, 6) * (0.5 + p), rand(-0.5, 0.5)), rand(0.05, 0.25), 0x9a917d, rand(1, 2), -2);
      }
      if (p > 0.6) {
        const spot = this.moon.position.clone().add(new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).multiplyScalar(cfg.radius));
        ctx.smoke.spawn(spot, new THREE.Vector3(0, 12, 0), { size: rand(1.5, 3), life: 0.7, color: 0xff7a1a, opacity: 0.6, rise: 0.4 });
      }
      if (p >= 1) this.impact();
      return [0.3 + p * 0.35, segment(p, 0.5, 1) * 0.6];
    }

    impact() {
      const { ctx, cfg } = this;
      const pt = this.point.clone();
      this.state = 'impact';
      this.t = 0;
      this.moon.visible = this.shade.visible = this.ring.visible = false;
      this.wall.visible = this.dome.visible = true;
      this.wall.position.copy(pt);
      this.dome.position.copy(pt);
      this.shards.forEach((mesh) => {
        const { a, velocity } = mesh.userData;
        const out = rand(0.2, 0.7) * cfg.radius;
        mesh.visible = true;
        mesh.position.set(pt.x + Math.cos(a) * out, pt.y + rand(3, 14), pt.z + Math.sin(a) * out);
        velocity.set(Math.cos(a) * rand(18, 42), rand(16, 40), Math.sin(a) * rand(18, 42));
      });
      ctx.explosions.spawn(pt, UP, { radius: cfg.core, shockwaveTime: 1.3, debris: 320 });
      ctx.explosions.light.intensity = 5000;
      ctx.decals.spawn(pt.clone().setY(pt.y + 0.02), UP, 16);
      this.hit(cfg.core, null);
      this.waves = [0.5, 1].map((f) => lerp(cfg.core, cfg.reach, f));

      const { player } = ctx;
      const away = player.position.clone().sub(pt).setY(0);
      const d = away.length();
      if (d < 0.1) away.set(0, 0, 1);
      const near = clamp(1.1 - d / cfg.reach, 0.3, 1);
      player.shove(away.normalize(), { impulse: 46 * near, lift: 26 * near, maxRise: 40 });
      ctx.rig.addShake(3 * near);
      ctx.rig.fovKick = Math.max(ctx.rig.fovKick, 44 * near);
      ctx.rig.fovRecover = 2.6;
      ctx.hud.flash(1, 2.2);
      ctx.freeze(0.2);
      ctx.slowmo(1.7, 0.25);
      ctx.sound.ragnarok(d * 0.5);
      ctx.sound.moonImpact();
    }

    hit(radius, covered) {
      const { ctx, cfg } = this;
      const { count, points } = ctx.blast(this.point.clone().setY(this.point.y + 1), DOWN,
        { radius, launchSpeed: cfg.launchSpeed, launchLift: cfg.launchLift }, covered);
      if (!count) return;
      ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× MOONFALL` });
      ctx.sound.hit(false);
    }

    updateImpact(dt) {
      const { ctx, cfg, t } = this;
      const grow = clamp(t / cfg.waveTime, 0, 1);
      const r = lerp(cfg.radius, cfg.reach, grow);
      while (this.waves.length && r >= this.waves[0] - 0.01) this.hit(this.waves.shift(), (at) => Moonfall.safe(at, this.point, cfg));
      this.wall.scale.set(r, cfg.waveHeight * (1 - grow * 0.3), r);
      this.wall.material.opacity = 0.75 * (1 - Math.pow(grow, 4));
      this.dome.scale.setScalar(cfg.radius + (cfg.core - cfg.radius) * (1 - Math.pow(1 - Math.min(1, t / 0.8), 3)));
      this.dome.material.opacity = 0.7 * Math.pow(Math.max(0, 1 - t / 0.7), 2);
      if (grow < 1) for (let i = 0; i < 4; i++) {
        const a = rand(0, Math.PI * 2);
        ctx.smoke.spawn(new THREE.Vector3(this.point.x + Math.cos(a) * r, this.point.y + rand(0, 3), this.point.z + Math.sin(a) * r),
          new THREE.Vector3(Math.cos(a) * 8, rand(2, 7), Math.sin(a) * 8), { size: rand(1.4, 2.8), life: rand(1, 2), color: i ? 0x8a8272 : 0xff9a4a, opacity: 0.6, rise: 0.4 });
      }
      for (const mesh of this.shards) {
        if (!mesh.visible) continue;
        const v = mesh.userData.velocity;
        v.y -= 22 * dt;
        mesh.position.addScaledVector(v, dt);
        mesh.rotation.x += dt * 2;
        mesh.rotation.z += dt * 1.3;
        if (v.y > 0 || mesh.position.y > this.point.y) continue;
        mesh.visible = false;
        ctx.explosions.spawn(mesh.position.clone().setY(this.point.y), UP, { radius: 7, shockwaveTime: 0.5, debris: 30 });
        ctx.sound.explosion(mesh.position.distanceTo(ctx.camera.position));
      }
      this.status = t < 1.5 ? { label: 'MOONFALL', fraction: 1 - t / 1.5 } : null;
      if (t > 5) this.reset();
      const fade = clamp(1 - t / 4, 0, 1);
      return [0.5 * fade, 0.75 * fade];
    }

    reset() {
      this.state = 'idle';
      this.status = null;
      this.waves = [];
      for (const mesh of this.parts) mesh.visible = false;
    }
  }

  const { moon } = FPS.CONFIG.weapons.moon;
  const zero = new THREE.Vector3();
  console.assert(moon.core > FPS.CONFIG.weapons.ragnarok.orbital.finale.radius * 1.35 && moon.reach > moon.core
    && Moonfall.safe(new THREE.Vector3(80, moon.waveHeight + 1, 0), zero, moon) && !Moonfall.safe(new THREE.Vector3(80, 1, 0), zero, moon), 'moonfall: stronger than RAGNARÖK, airborne players survive');
  FPS.Moonfall = Moonfall;
})();
