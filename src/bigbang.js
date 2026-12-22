// BIG BANG: stärkste Waffe des Movement-Shooters. Saugt das Universum in einen Punkt über der Arena, dann ist
// eine halbe Sekunde lang nichts, dann alles auf einmal. Niemand überlebt, außer dem Schützen – aber wer ihn
// erwischt, solange der Punkt noch wächst, hält den Urknall auf. Ein Faden aus Licht verrät, wo er steht.
(() => {
  const { rand, clamp, lerp, segment, smooth } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const DOWN = new THREE.Vector3(0, -1, 0);
  const COLORS = [0x6fe6ff, 0xb48cff, 0xff8ad8, 0xffd98a];
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false
  });

  // ---------- Waffe in der Hand: ein Universum im Glas ----------
  FPS.viewmodels.bigbang = () => {
    const HULL = 0x2a2140;
    const BLACK = 0x12101c;
    const CHROME = 0xb9c2d4;
    const JAR = 0.05;   // Kugel etwas über dem Rumpf, sonst sieht man sie aus der Hüfte nicht
    const group = new THREE.Group();
    const glow = new THREE.MeshStandardMaterial({ color: 0x3a2a66, emissive: 0xb48cff, emissiveIntensity: 1, flatShading: true });
    const lit = (mesh) => { mesh.material = glow; return mesh; };

    box(group, HULL, 0.22, 0.2, 0.62, 0, -0.02, 0.06);
    box(group, BLACK, 0.25, 0.06, 0.5, 0, -0.14, 0.06);
    box(group, HULL, 0.18, 0.22, 0.24, 0, -0.04, 0.46);
    box(group, BLACK, 0.19, 0.24, 0.04, 0, -0.04, 0.59);
    for (let i = 0; i < 5; i++) box(group, BLACK, 0.12, 0.012, 0.022, 0, 0.084, 0.24 - i * 0.05);
    for (const side of [-1, 1]) {
      lit(box(group, HULL, 0.012, 0.024, 0.5, side * 0.114, 0.04, 0.06));
      box(group, CHROME, 0.02, 0.1, 0.12, side * 0.115, -0.05, -0.12);
      tube(group, CHROME, 0.016, 0.42, side * 0.09, -0.11, -0.3);
    }
    tube(group, BLACK, 0.1, 0.1, 0, 0, -0.28, 16);
    tube(group, CHROME, 0.108, 0.02, 0, 0, -0.32, 16);
    for (let i = 0; i < 3; i++) {   // drei Klauen halten die Kugel
      const claw = new THREE.Group();
      claw.rotation.z = i * Math.PI * 2 / 3 + Math.PI;
      box(claw, CHROME, 0.034, 0.024, 0.22, 0, 0.145, -0.41, 0.28);
      box(claw, CHROME, 0.03, 0.022, 0.2, 0, 0.155, -0.6, -0.2);
      lit(box(claw, HULL, 0.036, 0.03, 0.03, 0, 0.132, -0.71));
      claw.position.y = JAR;
      group.add(claw);
    }
    box(group, BLACK, 0.07, 0.17, 0.08, 0, -0.21, 0.18, 0.36);
    box(group, BLACK, 0.06, 0.13, 0.06, 0, -0.2, -0.26, -0.15);
    arm(group, [0.015, -0.24, 0.19], [0.3, -0.56, 0.56]);
    arm(group, [0, -0.23, -0.26], [-0.36, -0.6, 0.1]);

    // Galaxie: Spiralarme aus Punkten, dazu ein heller Kern und zwei Kreiselringe
    const jar = new THREE.Group();
    jar.position.set(0, JAR, -0.54);
    group.add(jar);
    const at = [], colors = [], c = new THREE.Color();
    for (let i = 0; i < 420; i++) {
      const r = Math.sqrt(Math.random()) * 0.115;
      const a = r * 38 + (i % 3) * Math.PI * 2 / 3 + rand(-0.35, 0.35);
      at.push(Math.cos(a) * r, rand(-1, 1) * 0.012 * (1.3 - r * 9), Math.sin(a) * r);
      colors.push(...c.set(r < 0.03 ? 0xfff2d0 : COLORS[i % 4]).toArray());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const dust = new THREE.PointsMaterial({ size: 0.0055, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const galaxy = new THREE.Points(geometry, dust);
    jar.add(galaxy);
    const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.034, 2), additive(0xd8b8ff, 0.4));
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 3), additive(0x4a3a90, 0.16));
    jar.add(heart, halo, shell);
    const rings = [0.142, 0.155].map((r) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0045, 6, 40), new THREE.MeshStandardMaterial({ color: CHROME, metalness: 0.7, roughness: 0.3 }));
      jar.add(ring);
      return ring;
    });

    // Visier: Glas mit Umlaufbahn
    const sightY = 0.27;
    for (const side of [-1, 1]) box(group, BLACK, 0.007, 0.15, 0.014, side * 0.067, sightY - 0.075, -0.16);
    FPS.glass.pane(group, 0.13, 0.11, 0, sightY, -0.16).userData.on(0);
    const fine = new THREE.MeshBasicMaterial({ color: 0xd8b8ff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    const reticle = new THREE.Group();
    reticle.position.set(0, sightY, -0.16);
    const planet = new THREE.Mesh(new THREE.CircleGeometry(0.003, 10), fine);
    planet.position.x = 0.0225;
    reticle.add(new THREE.Mesh(new THREE.RingGeometry(0.0215, 0.0235, 32), fine), new THREE.Mesh(new THREE.CircleGeometry(0.0022, 8), fine), planet);
    group.add(reticle);

    let last = 0;
    return {
      group,
      parts: {},
      muzzle: anchor(group, 0, JAR, -0.76),
      ejectPort: anchor(group, 0.1, 0.11, 0),
      ventPoint: anchor(group, 0, 0.12, 0.1),
      hip: new THREE.Vector3(0.27, -0.29, -0.74),
      ads: new THREE.Vector3(0, -sightY, -0.42),
      venting: false,
      reloadCues: [[0.05, 'heavyUnlock'], [0.14, 'hiss'], [0.5, 'coreIn'], [0.7, 'heavyLock'], [0.76, 'chargeUp'], [0.97, 'ready']],

      animate({ reload, ammo, sinceShot, time, charge = 0 }) {
        const dt = clamp(time - last, 0, 0.1);
        last = time;
        // Beim Nachladen wächst ein neues Universum aus einem Funken; beim Aufladen stürzt es in sich zusammen.
        const there = reload > 0 ? segment(reload, 0.3, 0.7) : ammo > 0 ? 1 : 0;
        const shiver = charge * 0.005;
        jar.position.x = rand(-shiver, shiver);
        jar.position.y = JAR + rand(-shiver, shiver);
        galaxy.visible = heart.visible = halo.visible = there > 0.01;
        galaxy.scale.setScalar(Math.max(0.01, there * (1 - smooth(charge) * 0.8)));
        galaxy.rotation.set(0.5, galaxy.rotation.y + dt * (0.7 + charge * 22), 0.25);
        heart.scale.setScalar(Math.max(0.01, there) * (1 + charge * 0.9));
        halo.scale.setScalar(Math.max(0.01, there) * (1 + charge * 2.2 + Math.sin(time * 6) * 0.05));
        halo.material.opacity = 0.35 + charge * 0.5;
        shell.material.opacity = 0.1 + there * 0.08 + charge * 0.15;
        rings[0].rotation.x += dt * (0.8 + charge * 14);
        rings[1].rotation.y += dt * (0.6 + charge * 11);
        glow.emissiveIntensity = (there ? 0.9 : 0.1) + charge * 4 + Math.max(0, 1 - sinceShot) * 5;
        this.venting = reload > 0.12 && reload < 0.3;
        reticle.visible = ammo > 0 && reload === 0;
        reticle.rotation.z = -time * 0.8 - charge * 5;
      }
    };
  };

  // ---------- Der Urknall ----------
  /** Alle Sterne in einem Zeichenaufruf: uGather zieht sie spiralig in den Punkt, uBang schleudert sie wieder hinaus. */
  const STARS = {
    vertexShader: `
      attribute vec3 tint;
      attribute float seed;
      uniform float uGather, uBang, uPixels;
      varying vec3 vTint;
      void main() {
        float inward = smoothstep(seed * 0.6, seed * 0.6 + 0.4, uGather);
        float r = uBang > 0.0 ? uBang * (25.0 + 190.0 * seed) : mix(90.0 + 90.0 * seed, 0.5, inward);
        float a = uBang > 0.0 ? uBang * 0.9 * (1.0 - seed) : inward * inward * 9.0 + uGather * 0.6;
        vec3 p = position;
        p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
        vec4 view = modelViewMatrix * vec4(p * r, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(uPixels * (0.35 + 0.5 * fract(seed * 17.0)) / max(1.0, -view.z), 1.5, 26.0);
        vTint = tint;
      }`,
    fragmentShader: `
      uniform float uAlpha;
      varying vec3 vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(mix(vTint, vec3(1.0), smoothstep(0.5, 0.0, d)), uAlpha * smoothstep(1.0, 0.1, d));
      }`
  };

  class BigBang {
    /** ctx wie bei Moonfall, dazu owner() → { at, name } des Schützen (name = null: man selbst) oder null. */
    constructor(ctx) {
      this.ctx = ctx;
      this.state = 'idle';
      this.t = 0;
      this.dim = this.tint = 0;
      this.status = null;
      this.waves = [];
      this.point = new THREE.Vector3();   // Boden unter dem Punkt
      this.core = new THREE.Vector3();
      const { scene } = ctx;

      const at = [], tint = [], seed = [], c = new THREE.Color();
      for (let i = 0; i < 2600; i++) {
        const y = rand(-0.15, 1), a = rand(0, Math.PI * 2), flat = Math.sqrt(1 - y * y);   // kaum etwas unter dem Boden
        at.push(Math.cos(a) * flat, y, Math.sin(a) * flat);
        tint.push(...c.set(COLORS[i % 4]).toArray());
        seed.push(Math.random());
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
      geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
      this.sky = { uGather: { value: 0 }, uBang: { value: 0 }, uAlpha: { value: 0 }, uPixels: { value: 900 } };
      this.stars = new THREE.Points(geometry, new THREE.ShaderMaterial({ ...STARS, uniforms: this.sky, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

      this.hole = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
      this.halo = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), additive(0xd8b8ff, 0.5));
      this.rings = COLORS.slice(0, 3).map((color, i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 6, 72), additive(color, 0.6));
        ring.rotation.set(i * 1.1 + 0.4, i * 0.8, 0);
        return ring;
      });
      this.thread = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), additive(0xff8ad8, 0.75));
      // Das Nichts: schwarze Kugel um die Kamera, davor nur noch der Punkt
      this.dark = new THREE.Mesh(new THREE.SphereGeometry(20, 12, 8), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
      this.dark.renderOrder = 998;
      this.spark = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      this.spark.renderOrder = 999;
      this.shells = [0xffffff, 0xb48cff, 0xffb070].map((color) => new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), additive(color, 0)));
      this.parts = [this.stars, this.hole, this.halo, ...this.rings, this.thread, this.dark, this.spark, ...this.shells];
      for (const mesh of this.parts) { mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); }
    }

    get active() { return this.state !== 'idle'; }

    fire(target, cfg) {
      const { ctx } = this;
      this.reset();
      this.cfg = cfg;
      this.point.copy(FPS.Moonfall.landing(target, ctx.groundSolids()));
      this.core.copy(this.point).y += cfg.height;
      for (const mesh of [this.stars, this.hole, this.halo, ...this.rings]) { mesh.visible = true; mesh.position.copy(this.core); }
      this.sky.uBang.value = 0;
      this.state = 'gather';
      this.t = 0;
      const { name } = ctx.owner() || {};
      ctx.warn(name ? `BIG BANG – KILL ${name}` : 'BIG BANG – STAY ALIVE');
      ctx.sound.uplink();
      ctx.sound.universe(cfg.gatherTime);
    }

    /** Schütze tot oder weg: Solange sich der Punkt noch sammelt, verpufft er. */
    cancel() {
      if (this.state !== 'gather') return;
      this.ctx.explosions.spawn(this.core, new THREE.Vector3(0, 1, 0), { radius: 10, shockwaveTime: 0.7, debris: 60 });
      this.ctx.sound.novaAbort();
      this.ctx.warn('BIG BANG STOPPED');
      this.reset();
    }

    update(dt) {
      this.t += dt;
      let dim = 0;
      this.status = null;
      if (this.state === 'gather') dim = this.updateGather(dt);
      else if (this.state === 'void') dim = this.updateVoid();
      else if (this.state === 'bang') dim = this.updateBang();
      this.dim += (dim - this.dim) * (1 - Math.exp(-2.5 * dt));
    }

    updateGather(dt) {
      const { ctx, cfg, t } = this;
      const p = clamp(t / cfg.gatherTime, 0, 1);
      const owner = ctx.owner();
      const left = Math.max(0, cfg.gatherTime - t);
      this.status = { label: `BIG BANG IN ${left.toFixed(1)} – ${owner && owner.name ? `KILL ${owner.name}` : 'STAY ALIVE'}`, fraction: p };
      this.sky.uGather.value = p;
      this.sky.uAlpha.value = Math.min(1, t / 1.2);
      const size = lerp(0.6, 5.5, smooth(p)) * (1 + Math.sin(t * (5 + p * 25)) * 0.05);
      this.hole.scale.setScalar(size);
      this.halo.scale.setScalar(size * (1.25 + p * 0.25));
      this.halo.material.opacity = 0.25 + p * 0.4;
      this.rings.forEach((ring, i) => {
        ring.scale.setScalar(size * 1.5 + (1 - ((t * (0.35 + p) + i / 3) % 1)) * 16);   // laufen immer wieder nach innen
        ring.rotation.z += dt * 2;
        ring.rotation.x += dt * (0.5 + p * 2);
      });
      this.thread.visible = !!(owner && owner.name);   // den eigenen Faden hätte man nur im Gesicht
      if (this.thread.visible) {
        this.thread.position.copy(owner.at).lerp(this.core, 0.5);
        this.thread.lookAt(this.core);
        this.thread.scale.set(0.1 + p * 0.12, 0.1 + p * 0.12, owner.at.distanceTo(this.core));
      }
      ctx.rig.trauma = Math.max(ctx.rig.trauma, 0.08 + p * p * 0.6);
      const { player } = ctx;
      if (!player.onGround) player.velocity.y += FPS.CONFIG.player.gravity * cfg.lift * p * dt;
      if (Math.random() < 0.4 + p) {   // Schutt vom Boden fällt nach oben in den Punkt
        const from = new THREE.Vector3(this.core.x + rand(-30, 30), this.point.y + 0.3, this.core.z + rand(-30, 30));
        ctx.debris.spawn(from, this.core.clone().sub(from).multiplyScalar(0.7 + p * 0.5), rand(0.08, 0.35), COLORS[Math.floor(rand(0, 4))], rand(0.8, 1.2), 0);
      }
      if (p >= 1) {
        this.state = 'void';
        this.t = 0;
        for (const mesh of [this.stars, this.hole, this.halo, this.thread, ...this.rings]) mesh.visible = false;
        this.dark.visible = this.spark.visible = true;
        this.spark.position.copy(this.core);
      }
      return 0.35 + p * 0.55;
    }

    /** Eine halbe Sekunde Stille und Schwarz, nur ein Punkt ist noch da. */
    updateVoid() {
      const p = clamp(this.t / this.cfg.voidTime, 0, 1);
      this.dark.position.copy(this.ctx.camera.position);
      this.dark.material.opacity = Math.min(1, p * 5);
      this.spark.scale.setScalar(lerp(1.2, 0.12, smooth(p)));
      if (p >= 1) this.bang();
      return 1;
    }

    bang() {
      const { ctx, cfg } = this;
      this.state = 'bang';
      this.t = 0;
      this.dark.visible = this.spark.visible = false;
      this.stars.visible = true;
      for (const mesh of this.shells) { mesh.visible = true; mesh.position.copy(this.core); }
      this.waves = Array.from({ length: 6 }, (_, i) => cfg.reach * (i + 1) / 6);
      ctx.explosions.spawn(this.point, new THREE.Vector3(0, 1, 0), { radius: 70, shockwaveTime: 1.4, debris: 320 });
      ctx.explosions.light.intensity = 6000;
      ctx.decals.spawn(this.point.clone().setY(this.point.y + 0.02), new THREE.Vector3(0, 1, 0), 18);

      const { player } = ctx;
      const away = player.position.clone().sub(this.core).setY(0);
      if (away.lengthSq() < 0.01) away.set(0, 0, 1);
      player.shove(away.normalize(), { impulse: 40, lift: 34, maxRise: 44 });
      ctx.rig.addShake(3);
      ctx.rig.fovKick = Math.max(ctx.rig.fovKick, 50);
      ctx.rig.fovRecover = 2.2;
      ctx.hud.flash(1, 1.5);
      ctx.freeze(0.2);
      ctx.slowmo(2, 0.22);
      ctx.sound.ragnarok(0);
      ctx.sound.creation();
    }

    updateBang() {
      const { ctx, cfg, t } = this;
      const r = cfg.reach * clamp(t / cfg.bangTime, 0, 1);
      while (this.waves.length && r >= this.waves[0] - 0.01) this.hit(this.waves.shift());
      this.shells.forEach((mesh, i) => {
        const p = clamp((t - i * 0.18) / (cfg.bangTime + i * 0.5), 0, 1);
        mesh.scale.setScalar(Math.max(0.01, cfg.reach * p));
        mesh.material.opacity = p > 0 ? 0.55 * (1 - p) * (1 - p) : 0;
      });
      // Danach hängt das neue Universum noch eine Weile über der Arena.
      const old = clamp(t / cfg.afterTime, 0, 1);
      this.sky.uBang.value = 0.02 + 0.98 * (1 - Math.pow(1 - old, 3));
      this.sky.uAlpha.value = 1 - segment(old, 0.6, 1);
      this.status = t < 1.8 ? { label: 'LET THERE BE LIGHT', fraction: 1 - t / 1.8 } : null;
      if (t > cfg.afterTime) this.reset();
      return 1 - segment(old, 0.55, 1);
    }

    hit(radius) {
      const { ctx, cfg } = this;
      const inner = radius - cfg.reach / 6 - 8;   // nur der neue Ring, sonst zählt jede Welle denselben Gegner noch einmal
      const { count, points } = ctx.blast(this.core, DOWN, { radius, launchSpeed: cfg.launchSpeed, launchLift: cfg.launchLift }, (at) => at.distanceTo(this.core) < inner);
      if (!count) return;
      ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× BIG BANG` });
      ctx.sound.hit(false);
    }

    reset() {
      this.state = 'idle';
      this.status = null;
      this.waves = [];
      for (const mesh of this.parts) mesh.visible = false;
    }
  }

  const { bang } = FPS.CONFIG.weapons.bigbang;
  console.assert(bang.reach > FPS.CONFIG.weapons.moon.moon.reach && bang.reach > Math.hypot(90, 90) * 2, 'bigbang: reaches from corner to corner of the biggest arena');
  FPS.BigBang = BigBang;
})();
