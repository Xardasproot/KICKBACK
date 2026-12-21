// Orbitalschlag von RAGNARÖK:
// Laser markiert das Ziel → Uplink-Strahl in den Himmel → Orbitallanze, die dem Fadenkreuz folgt
// → Meteoritenhagel → Finale in Zeitlupe.
(() => {
  const { rand, clamp, lerp } = FPS.util;
  const UP = new THREE.Vector3(0, 1, 0);
  const DOWN = new THREE.Vector3(0, -1, 0);
  const SKY = 220;

  const additive = (color, opacity, extra) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: false, ...extra
  });
  const EMBERS = [0xff3b1f, 0xffd32a, 0xff7a1a, 0xffffff, 0x58606f];

  /** Senkrechte Lichtsäule aus mehreren Schichten. */
  class Column {
    constructor(scene, colors) {
      this.group = new THREE.Group();
      this.group.visible = false;
      const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
      this.layers = colors.map(([color, width, opacity]) => {
        const mesh = new THREE.Mesh(tube, additive(color, opacity));
        mesh.userData = { width, opacity };
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      });
      scene.add(this.group);
    }

    /** Säule von unten (y0) bis oben (y1), Radius r, Helligkeit a. */
    set(x, y0, y1, z, r, a) {
      this.group.visible = a > 0.01 && r > 0.001;
      if (!this.group.visible) return;
      this.group.position.set(x, (y0 + y1) / 2, z);
      for (const mesh of this.layers) {
        const { width, opacity } = mesh.userData;
        mesh.scale.set(r * width, Math.max(0.01, y1 - y0), r * width);
        mesh.material.opacity = opacity * a;
      }
    }
  }

  class Orbital {
    /**
     * ctx: { scene, targets, world, debris, smoke, decals, explosions, sound, hud, rig, player, camera,
     *        solids(), groundSolids(), freeze(s), slowmo(seconds, scale), aimPoint() }
     */
    constructor(ctx) {
      this.ctx = ctx;
      this.state = 'idle';
      this.raycaster = new THREE.Raycaster();
      this.tint = 0;
      this.timers = [];
      const scene = ctx.scene;

      // Ziellaser und Markierung am Boden
      this.laser = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), additive(0xff2a1a, 0.9));
      this.laser.visible = false;
      this.laser.frustumCulled = false;
      this.marker = new THREE.Group();
      this.marker.visible = false;
      const flatRing = (inner, outer, color, opacity) => {
        const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40, 1), additive(color, opacity));
        mesh.rotation.x = -Math.PI / 2;
        this.marker.add(mesh);
        return mesh;
      };
      this.markOuter = flatRing(0.94, 1, 0xff2a1a, 0.9);
      this.markInner = flatRing(0.3, 0.36, 0xffffff, 0.9);
      this.markArrows = new THREE.Group();
      this.marker.add(this.markArrows);
      for (let i = 0; i < 4; i++) {
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 3), additive(0xff5a3d, 0.95));
        const a = (i / 4) * Math.PI * 2;
        arrow.position.set(Math.cos(a) * 1.4, 0.05, Math.sin(a) * 1.4);
        arrow.rotation.set(0, -a, Math.PI / 2);
        this.markArrows.add(arrow);
      }
      scene.add(this.laser, this.marker);

      // Uplink, Lanze, Finale
      this.uplink = new Column(scene, [[0xffffff, 0.35, 1], [0xff2a1a, 1, 0.75], [0xff5a3d, 2.2, 0.22]]);
      this.beam = new Column(scene, [[0xffffff, 0.4, 1], [0xffb08a, 0.7, 0.7], [0xff2a1a, 1, 0.65], [0xff3b1f, 1.9, 0.25], [0x8a0f08, 3.2, 0.12]]);
      this.finaleBeam = new Column(scene, [[0xffffff, 0.5, 1], [0xff2a1a, 1, 0.8], [0xff7a1a, 2.4, 0.3]]);
      this.rings = Array.from({ length: 6 }, () => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 4, 28), additive(0xffd0b0, 0.8));
        ring.rotation.x = Math.PI / 2;
        ring.visible = false;
        scene.add(ring);
        return ring;
      });
      this.scorch = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 36, 1), additive(0xff7a1a, 0.7));
      this.scorch.rotation.x = -Math.PI / 2;
      this.scorch.visible = false;
      scene.add(this.scorch);

      // Meteoriten
      this.meteors = Array.from({ length: 10 }, () => {
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x2a1410 })));
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), additive(0xff5a1a, 0.6)));
        group.visible = false;
        scene.add(group);
        return { group, active: false, velocity: new THREE.Vector3(), target: new THREE.Vector3(), size: 1 };
      });

      // Pilzwolke des Finales
      this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0xfff0e0, 0));
      this.dome.visible = false;
      this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), additive(0xff3b1f, 0, { wireframe: true }));
      this.shell.visible = false;
      scene.add(this.dome, this.shell);
      this.blast = null;

      // Licht immer in der Szene, damit keine Shader neu kompiliert werden.
      this.light = new THREE.PointLight(0xff3b1f, 0, 140, 1.4);
      scene.add(this.light);

      this.point = new THREE.Vector3();     // aktueller Einschlagpunkt der Lanze
      this.designated = new THREE.Vector3();
      this.status = null;                   // für das HUD: { label, fraction }
    }

    get active() {
      return this.state !== 'idle';
    }

    later(delay, fn) {
      this.timers.push({ delay, fn });
    }

    /** Oberste Fläche unter (x, z): Dach, Brücke oder Boden. */
    ground(x, z, out = new THREE.Vector3()) {
      const half = FPS.CONFIG.arena.half - 1;
      x = clamp(x, -half, half);
      z = clamp(z, -half, half);
      this.raycaster.set(out.set(x, 60, z), DOWN);
      this.raycaster.far = 80;
      const hit = this.raycaster.intersectObjects(this.ctx.groundSolids(), false)[0];
      return out.set(x, hit ? hit.point.y : 0, z);
    }

    /** Während des Aufladens: Laser von der Waffe zum Ziel, Markierung schrumpft bis zur Erfassung. */
    designate(from, to, charge) {
      const show = !!from && this.state === 'idle';
      this.laser.visible = show;
      this.marker.visible = show || this.state === 'uplink';
      if (!show) return;
      this.ground(to.x, to.z, this.designated);
      const end = to.clone();
      this.laser.position.copy(from).add(end).multiplyScalar(0.5);
      this.laser.lookAt(end);
      const width = 0.012 + charge * 0.03 + Math.random() * 0.01;
      this.laser.scale.set(width, width, from.distanceTo(end));
      this.laser.material.opacity = 0.5 + charge * 0.5;
      this.placeMarker(charge, performance.now() / 1000);
    }

    placeMarker(charge, time) {
      this.marker.position.copy(this.designated).y += 0.06;
      const size = lerp(5, 2.2, charge);
      this.markOuter.scale.setScalar(size);
      this.markInner.scale.setScalar(1 + Math.sin(time * 14) * 0.15);
      this.markArrows.scale.setScalar(size * 0.7);
      this.markArrows.rotation.y = time * (1 + charge * 6);
      const locked = charge >= 1;
      this.markOuter.material.color.setHex(locked && Math.sin(time * 30) > 0 ? 0xffffff : 0xff2a1a);
    }

    fire(origin, target, cfg, power) {
      const ctx = this.ctx;
      this.cfg = cfg;
      this.power = power;
      this.ground(target.x, target.z, this.designated);
      this.point.copy(this.designated);
      this.origin = origin.clone();
      this.state = 'uplink';
      this.t = 0;
      this.laser.visible = false;
      this.marker.visible = true;
      this.kills = 0;
      this.points = 0;
      ctx.sound.uplink();
    }

    update(dt) {
      for (const timer of this.timers) timer.delay -= dt;
      const due = this.timers.filter((t) => t.delay <= 0);
      this.timers = this.timers.filter((t) => t.delay > 0);
      due.forEach((t) => t.fn());

      let tint = 0;
      if (this.state === 'uplink') tint = this.updateUplink(dt);
      else if (this.state === 'beam') tint = this.updateBeam(dt);
      else if (this.state === 'meteors') tint = this.updateMeteors(dt);
      else if (this.state === 'finale') tint = this.updateFinale(dt);
      this.status = this.state === 'beam'
        ? { label: 'ORBITALLANZE – MIT DER MAUS STEUERN', fraction: 1 - this.t / this.beamTime }
        : this.state === 'meteors' ? { label: 'METEORITENHAGEL', fraction: 1 - this.t / this.cfg.meteorTime }
        : this.state === 'uplink' ? { label: 'UPLINK ZUM SATELLITEN', fraction: this.t / this.cfg.uplinkTime }
        : this.state === 'finale' ? { label: this.fired ? 'RAGNARÖK' : 'LETZTER SCHLAG', fraction: this.fired ? 0 : 1 }
        : null;

      this.updateMeteorBodies(dt);
      this.updateBlast(dt);

      const charge = this.chargeTint || 0;
      tint = Math.max(tint, charge);
      this.tint += (tint - this.tint) * (1 - Math.exp(-(tint > this.tint ? 4 : 1.2) * dt));
      this.ctx.world.setTint(this.tint);
      if (this.state === 'idle') this.light.intensity *= Math.exp(-5 * dt);
    }

    // ---------- Uplink: Strahl schießt vom Spieler senkrecht in den Himmel ----------
    updateUplink(dt) {
      const cfg = this.cfg;
      this.t += dt;
      const p = clamp(this.t / cfg.uplinkTime, 0, 1);
      const o = this.origin;
      const top = lerp(o.y, SKY, Math.min(1, p * 3));
      this.uplink.set(o.x, o.y - 1.5, top, o.z, 0.5 + p * 0.6, 1 - p * 0.7);
      this.placeMarker(1, this.t);
      // Vorbote: dünner Zielstrahl von oben
      if (p > 0.55) {
        const q = (p - 0.55) / 0.45;
        const d = this.designated;
        this.beam.set(d.x, lerp(SKY, d.y, q), SKY, d.z, 0.25, 0.8);
      }
      this.ctx.rig.trauma = Math.max(this.ctx.rig.trauma, 0.25 + p * 0.3);
      if (p >= 1) this.beginBeam();
      return 0.45 + p * 0.25;
    }

    beginBeam() {
      const ctx = this.ctx;
      const cfg = this.cfg;
      this.uplink.set(0, 0, 0, 0, 0, 0);
      this.marker.visible = false;
      this.state = 'beam';
      this.t = 0;
      this.tick = 0;
      this.blastTimer = 0;
      this.decalTimer = 0;
      this.beamTime = cfg.beamTime * (0.55 + 0.45 * this.power);
      this.radius = cfg.beamRadius * (0.7 + 0.3 * this.power);
      this.rings.forEach((ring, i) => { ring.visible = true; ring.userData.y = (i / this.rings.length) * 60; });
      this.scorch.visible = true;
      const dist = this.point.distanceTo(ctx.camera.position);
      ctx.sound.orbitalStrike(dist, this.beamTime);
      ctx.explosions.spawn(this.point.clone(), UP, { radius: 14, shockwaveTime: 0.7, debris: 120 });
      ctx.hud.flash(0.8, 4);
      ctx.rig.addShake(2 * clamp(1.2 - dist / 70, 0.3, 1));
      ctx.rig.fovKick = Math.max(ctx.rig.fovKick, 22);
      ctx.freeze(0.08);
      this.hit(this.cfg.killRadius * 1.5);
    }

    /** Druckwelle an der Lanze; zählt Abschüsse für die Anzeige. */
    hit(radius, label = 'ORBITALLANZE', power = this.cfg) {
      const ctx = this.ctx;
      const at = this.point.clone().setY(this.point.y + 1);
      const { count, points } = ctx.targets.blast(at, DOWN, { radius, launchSpeed: power.launchSpeed, launchLift: power.launchLift }, null);
      if (count) {
        ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× ${label}` });
        ctx.sound.hit(false);
      }
    }

    /** Schleudert den Spieler weg, wenn er der Lanze zu nahe kommt. */
    pushPlayer(center, reach, impulse, lift, maxRise = 30) {
      const player = this.ctx.player;
      const dx = player.position.x - center.x;
      const dz = player.position.z - center.z;
      const d = Math.hypot(dx, dz);
      if (d > reach || Math.abs(player.position.y - center.y) > reach * 1.5) return d;
      const s = 1 - 0.7 * clamp(d / reach, 0, 1);
      const away = new THREE.Vector3(dx, 0, dz);
      if (away.lengthSq() < 0.01) away.set(rand(-1, 1), 0, rand(-1, 1));
      away.normalize();
      player.shove(away, { impulse: impulse * s, lift: lift * s + 2, maxRise });
      return d;
    }

    // ---------- Lanze: folgt dem Fadenkreuz und brennt eine Schneise ----------
    updateBeam(dt) {
      const ctx = this.ctx;
      const cfg = this.cfg;
      this.t += dt;
      const p = clamp(this.t / this.beamTime, 0, 1);

      // Dem Fadenkreuz folgen, mit Höchsttempo. Erst wenn der Rückstoß abgeklungen ist,
      // sonst rast die Lanze gleich dorthin, wo der Hochschlag die Kamera hinreißt.
      const aim = this.t > cfg.anchorTime ? ctx.aimPoint() : null;
      if (aim) {
        const goal = this.ground(aim.x, aim.z);
        const dx = goal.x - this.point.x;
        const dz = goal.z - this.point.z;
        const d = Math.hypot(dx, dz);
        const step = Math.min(d, cfg.followSpeed * dt);
        if (d > 0.001) {
          this.point.x += (dx / d) * step;
          this.point.z += (dz / d) * step;
        }
        this.point.y = this.ground(this.point.x, this.point.z).y;
      }

      // Lanze pulsiert und flackert, am Ende wird sie dünner
      const flicker = 1 + Math.sin(this.t * 47) * 0.06 + rand(-0.05, 0.05);
      const r = this.radius * flicker * (p > 0.85 ? 1 - (p - 0.85) / 0.15 * 0.7 : 1) * Math.min(1, this.t * 6);
      const pt = this.point;
      this.beam.set(pt.x, pt.y - 0.5, SKY, pt.z, r, 1);
      this.rings.forEach((ring) => {
        ring.userData.y -= dt * 70;
        if (ring.userData.y < 0) ring.userData.y += 60;
        const y = ring.userData.y;
        ring.position.set(pt.x, pt.y + y, pt.z);
        ring.scale.setScalar(r * (1.4 + y * 0.03));
        ring.material.opacity = 0.8 * (1 - y / 60);
      });
      this.scorch.position.set(pt.x, pt.y + 0.05, pt.z);
      this.scorch.scale.setScalar(r * (2.4 + Math.sin(this.t * 20) * 0.3));
      this.light.position.set(pt.x, pt.y + 3, pt.z);
      this.light.intensity = 2600 * flicker;

      // Trümmer und Glut spritzen am Fußpunkt
      for (let i = 0; i < 5; i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(6, 16);
        ctx.debris.spawn(new THREE.Vector3(pt.x + Math.cos(a) * r, pt.y + 0.3, pt.z + Math.sin(a) * r),
          new THREE.Vector3(Math.cos(a) * s, rand(6, 18), Math.sin(a) * s), rand(0.06, 0.24), EMBERS[(Math.random() * EMBERS.length) | 0], rand(0.8, 1.8));
      }
      if (Math.random() < 0.7) {
        const a = rand(0, Math.PI * 2);
        ctx.smoke.spawn(new THREE.Vector3(pt.x + Math.cos(a) * r * 1.2, pt.y + 0.4, pt.z + Math.sin(a) * r * 1.2),
          new THREE.Vector3(Math.cos(a) * 4, rand(2, 6), Math.sin(a) * 4),
          { size: rand(0.6, 1.2), life: rand(0.8, 1.6), color: Math.random() < 0.5 ? 0x3a2a2a : 0xff7a1a, opacity: 0.6, rise: 0.6 });
      }

      // Brandspur
      this.decalTimer -= dt;
      if (this.decalTimer <= 0) {
        this.decalTimer = 0.07;
        ctx.decals.spawn(new THREE.Vector3(pt.x + rand(-0.6, 0.6), pt.y + 0.01, pt.z + rand(-0.6, 0.6)), UP, r * rand(1.4, 1.9));
      }

      // Treffer und Explosionen entlang der Schneise
      this.tick -= dt;
      if (this.tick <= 0) {
        this.tick = cfg.tick;
        this.hit(cfg.killRadius);
      }
      this.blastTimer -= dt;
      if (this.blastTimer <= 0) {
        this.blastTimer = cfg.blastEvery;
        ctx.explosions.spawn(pt.clone(), UP, { radius: 9, shockwaveTime: 0.5, debris: 40 });
        ctx.sound.explosion(pt.distanceTo(ctx.camera.position) + 10);
      }

      const d = this.pushPlayer(pt, cfg.playerReach, cfg.playerImpulse, cfg.playerLift);
      const near = clamp(1.2 - d / 70, 0.25, 1);
      ctx.rig.trauma = Math.max(ctx.rig.trauma, 0.55 * near + 0.15);

      if (p >= 1) this.beginMeteors();
      return cfg.tint;
    }

    // ---------- Meteoritenhagel ----------
    beginMeteors() {
      const cfg = this.cfg;
      this.state = 'meteors';
      this.t = 0;
      this.beam.set(0, 0, 0, 0, 0, 0);
      this.rings.forEach((ring) => { ring.visible = false; });
      this.scorch.visible = false;
      const count = Math.round(cfg.meteors * (0.6 + 0.4 * this.power));
      const half = FPS.CONFIG.arena.half - 3;
      for (let i = 0; i < count; i++) {
        const near = i % 2 === 0;
        const x = near ? this.point.x + rand(-18, 18) : rand(-half, half);
        const z = near ? this.point.z + rand(-18, 18) : rand(-half, half);
        this.later((i / count) * cfg.meteorTime + rand(0, 0.12), () => this.launchMeteor(x, z));
      }
      this.ctx.sound.meteorStorm(cfg.meteorTime);
    }

    launchMeteor(x, z) {
      const meteor = this.meteors.find((m) => !m.active);
      if (!meteor) return;
      const target = this.ground(x, z, meteor.target);
      const from = new THREE.Vector3(target.x + rand(-30, 30), 90, target.z + rand(-30, 30));
      meteor.velocity.copy(target).sub(from).normalize().multiplyScalar(rand(75, 95));
      meteor.group.position.copy(from);
      meteor.size = rand(0.8, 1.6);
      meteor.group.scale.setScalar(meteor.size);
      meteor.group.visible = true;
      meteor.active = true;
      this.ctx.sound.meteorWhistle(from.distanceTo(this.ctx.camera.position));
    }

    updateMeteors(dt) {
      this.t += dt;
      if (this.t >= this.cfg.meteorTime + 0.6 && !this.meteors.some((m) => m.active)) this.beginFinale();
      return this.cfg.tint;
    }

    updateMeteorBodies(dt) {
      const ctx = this.ctx;
      for (const meteor of this.meteors) {
        if (!meteor.active) continue;
        const g = meteor.group;
        g.position.addScaledVector(meteor.velocity, dt);
        g.rotation.x += dt * 5;
        g.rotation.y += dt * 3;
        for (let i = 0; i < 2; i++) {
          ctx.smoke.spawn(g.position.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5))), new THREE.Vector3(),
            { size: rand(0.4, 0.9) * meteor.size, life: rand(0.3, 0.7), color: i ? 0xff7a1a : 0x4a3a3a, opacity: 0.8, rise: 0.1 });
        }
        if (g.position.y > meteor.target.y + 0.5) continue;

        // Einschlag
        meteor.active = false;
        g.visible = false;
        const at = meteor.target.clone();
        ctx.explosions.spawn(at, UP, { radius: this.cfg.meteorRadius, shockwaveTime: 0.6, debris: 70 });
        ctx.decals.spawn(at.clone().setY(at.y + 0.01), UP, rand(3, 4.5));
        const { count, points } = ctx.targets.blast(at.clone().setY(at.y + 1), DOWN,
          { radius: this.cfg.meteorRadius, launchSpeed: 28, launchLift: 20 }, null);
        if (count) {
          ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× METEOR` });
          ctx.sound.hit(false);
        }
        const d = this.pushPlayer(at, this.cfg.meteorRadius, 22, 14);
        const near = clamp(1.1 - d / 60, 0, 1);
        ctx.rig.addShake(0.9 * near);
        ctx.sound.explosion(d);
      }
    }

    // ---------- Finale: dünner Zielstrahl, Stille, dann alles auf einmal ----------
    beginFinale() {
      this.state = 'finale';
      this.t = 0;
      this.fired = false;
      this.ctx.sound.finaleWhine();
    }

    updateFinale(dt) {
      const ctx = this.ctx;
      const f = this.cfg.finale;
      this.t += dt;
      const pt = this.point;
      if (!this.fired) {
        // Dünner, gleißender Faden, der immer heller wird
        const q = clamp(this.t / 0.7, 0, 1);
        this.finaleBeam.set(pt.x, pt.y, SKY, pt.z, 0.15 + q * 0.2, 0.4 + q * 0.6);
        this.light.position.set(pt.x, pt.y + 2, pt.z);
        this.light.intensity = 800 + q * 4000;
        ctx.rig.trauma = Math.max(ctx.rig.trauma, 0.3 + q * 0.5);
        if (q >= 1) this.detonate();
        return this.cfg.tint;
      }
      // Nach der Detonation: dicke Säule verblasst
      const fade = clamp(1 - (this.t - 0.7) / 1.4, 0, 1);
      this.finaleBeam.set(pt.x, pt.y, SKY, pt.z, 5 + (1 - fade) * 5, fade);
      if (fade <= 0 && !this.blast) {
        this.state = 'idle';
        this.finaleBeam.set(0, 0, 0, 0, 0, 0);
      }
      return this.cfg.tint * fade;
    }

    detonate() {
      const ctx = this.ctx;
      const f = this.cfg.finale;
      const pt = this.point.clone();
      this.fired = true;
      ctx.explosions.spawn(pt, UP, { radius: f.radius, shockwaveTime: f.shockwaveTime, debris: f.debris });
      ctx.explosions.light.intensity = 4000;
      this.later(0.12, () => ctx.explosions.spawn(pt, UP, { radius: f.radius * 0.6, shockwaveTime: f.shockwaveTime * 0.8, debris: 120 }));
      this.later(0.3, () => ctx.explosions.spawn(pt, UP, { radius: f.radius * 1.35, shockwaveTime: f.shockwaveTime * 1.2, debris: 80 }));
      ctx.decals.spawn(pt.clone().setY(pt.y + 0.02), UP, 12);
      this.hit(f.radius, 'RAGNARÖK', f);
      // Was danach noch steht, erwischt die dritte Welle.
      this.later(0.3, () => this.hit(f.radius * 1.35, 'RAGNARÖK', f));

      const d = this.pushPlayer(pt, f.radius * 1.1, f.playerImpulse, f.playerLift, f.playerMaxRise);
      const near = clamp(1.15 - d / 120, 0.35, 1);
      ctx.rig.addShake(f.shake * near);
      ctx.rig.fovKick = Math.max(ctx.rig.fovKick, f.fovPunch * near);
      ctx.rig.fovRecover = 3;
      ctx.hud.flash(f.flash, 3);
      ctx.freeze(f.hitstop);
      ctx.slowmo(f.slowmo, f.slowScale);
      ctx.sound.ragnarok(d);
      this.blast = { age: 0, radius: f.radius, at: pt };
      this.dome.position.copy(pt);
      this.shell.position.copy(pt);
      this.dome.visible = this.shell.visible = true;
    }

    updateBlast(dt) {
      const blast = this.blast;
      if (!blast) return;
      blast.age += dt;
      const t = blast.age;
      const grow = 1 - Math.pow(1 - Math.min(1, t / 0.7), 3);
      this.dome.scale.setScalar(1 + grow * blast.radius * 0.8);
      this.dome.material.opacity = Math.pow(Math.max(0, 1 - t / 0.45), 2) * 0.6;
      this.shell.scale.setScalar(2 + grow * blast.radius * 1.4);
      this.shell.rotation.y = t * 0.8;
      this.shell.material.opacity = Math.max(0, 1 - t / 1.3) * 0.8;
      // Aufsteigende Pilzwolke
      if (t < 1.6) {
        const ctx = this.ctx;
        for (let i = 0; i < 3; i++) {
          const a = rand(0, Math.PI * 2);
          const r = rand(0, 4);
          ctx.smoke.spawn(new THREE.Vector3(blast.at.x + Math.cos(a) * r, blast.at.y + rand(0, 3), blast.at.z + Math.sin(a) * r),
            new THREE.Vector3(Math.cos(a) * 2, rand(14, 24), Math.sin(a) * 2),
            { size: rand(1.2, 2.2), life: rand(1.4, 2.4), color: i ? 0x4a3a3a : 0xff7a1a, opacity: 0.65, rise: 0.4 });
        }
      }
      if (t > 1.6) {
        this.blast = null;
        this.dome.visible = this.shell.visible = false;
      }
    }

    /** Bricht alles ab (z. B. wenn das Spiel neu startet). */
    reset() {
      this.state = 'idle';
      this.timers = [];
      this.laser.visible = this.marker.visible = false;
      [this.uplink, this.beam, this.finaleBeam].forEach((c) => c.set(0, 0, 0, 0, 0, 0));
      this.rings.forEach((ring) => { ring.visible = false; });
      this.meteors.forEach((m) => { m.active = false; m.group.visible = false; });
      this.scorch.visible = false;
    }
  }

  FPS.Orbital = Orbital;
})();
