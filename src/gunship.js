// Gunship-Killstreak: Kamera kreist hoch über der Arena, Wärmebild-Optik,
// drei Bordkanonen (25 mm, 40 mm, 105 mm). Ziele leuchten weiß-heiß.
(() => {
  const { rand, clamp } = FPS.util;
  const UP = new THREE.Vector3(0, 1, 0);

  class Gunship {
    /**
     * ctx: { scene, camera, canvas, targets, world, debris, smoke, decals, explosions, tracers, sound, hud, player }
     */
    constructor(ctx) {
      this.ctx = ctx;
      this.cfg = FPS.CONFIG.gunship;
      this.active = false;
      this.raycaster = new THREE.Raycaster();
      this.raycaster.far = 400;
      this.aim = new THREE.Vector3();
      this.shells = [];
      this.swapped = null;
      this.blackHot = false;

      // Markierung über dem eigenen Spieler, damit man sich nicht selbst sucht
      this.friend = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, fog: false }));
      this.friend.visible = false;
      ctx.scene.add(this.friend);

      // Overlay
      const $ = (id) => document.getElementById(id);
      this.root = $('gunship');
      this.noise = $('gs-noise');
      this.crosshair = $('gs-cross');
      this.timeText = $('gs-time');
      this.modeText = $('gs-mode');
      this.telemetry = $('gs-tele');
      this.slots = [...this.root.querySelectorAll('.gs-gun')];
      this.noise.style.backgroundImage = `url(${this.makeNoise()})`;
      this.teleTimer = 0;
    }

    /** Kleines Rauschbild als Kachel für das Bildrauschen der Kamera. */
    makeNoise() {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d');
      const image = c.createImageData(size, size);
      for (let i = 0; i < image.data.length; i += 4) {
        const v = Math.random() * 255;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
        image.data[i + 3] = 255;
      }
      c.putImageData(image, 0, 0);
      return canvas.toDataURL();
    }

    enter() {
      const ctx = this.ctx;
      const { real } = ctx.match();
      this.cfg = real ? { ...FPS.CONFIG.gunship, ...FPS.CONFIG.support.plane } : FPS.CONFIG.gunship;
      this.active = true;
      this.time = this.cfg.duration;
      // Im Krieg kreist es um den Rufer statt um die Mitte der Map und hoch genug über Berge und Dächer
      this.home = real ? ctx.player.position.clone().setY(this.ceiling(ctx.player.position, this.cfg.orbitRadius)) : new THREE.Vector3();
      this.angle = Math.atan2(ctx.player.position.z, ctx.player.position.x) + Math.PI;
      if (real) this.aim.copy(ctx.player.position);
      else this.aim.set(ctx.player.position.x * 0.5, 0, ctx.player.position.z * 0.5 - 10);
      this.gun = 0;
      this.cooldowns = this.cfg.guns.map(() => 0);
      this.zoom = 0;
      this.kick = 0;
      this.kills = 0;
      this.shells = [];
      this.thermal(true);
      this.root.classList.remove('hidden');
      ctx.hud.root.classList.add('gunship');
      ctx.sound.gunshipDrone(true);
      ctx.sound.gunshipEnter();
      ctx.hud.flash(0.7, 6);
      this.selectGun(0);
    }

    /** Höchster Boden im Umkreis. */
    ceiling({ x, z }, radius) {
      const { space } = this.ctx.world;
      let top = space.floor(x, z);
      for (let i = 0; i < 12; i++) for (const r of [radius / 2, radius]) top = Math.max(top, space.floor(x + Math.cos(i * Math.PI / 6) * r, z + Math.sin(i * Math.PI / 6) * r));
      return top;
    }

    exit() {
      if (!this.active) return;
      const ctx = this.ctx;
      this.active = false;
      this.thermal(false);
      this.root.classList.add('hidden');
      ctx.hud.root.classList.remove('gunship');
      ctx.sound.gunshipDrone(false);
      ctx.hud.flash(0.5, 6);
      this.friend.visible = false;
    }

    /** Wärmebild: Ziele weiß-heiß, die Welt kalt und grau, das Bild entsättigt und verrauscht. */
    thermal(on) {
      const { scene, canvas, world, targets } = this.ctx;
      if (on) {
        const hot = new Set();
        for (const target of targets.list) target.group.traverse((o) => hot.add(o));
        const players = new Set(this.ctx.hot ? this.ctx.hot() : []);   // Mitspieler glühen wie Gegner
        const enemyMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const boardMaterial = new THREE.MeshBasicMaterial({ color: 0xa8a8a8 });
        const debrisMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const cold = new Map();
        const coldFor = (material) => {
          if (!cold.has(material)) {
            const c = material.color || new THREE.Color(0x808080);
            const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
            const g = 0.05 + lum * 0.16;
            cold.set(material, new THREE.MeshLambertMaterial({ color: new THREE.Color(g, g, g), flatShading: true }));
          }
          return cold.get(material);
        };
        this.swapped = [];
        scene.traverse((o) => {
          if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
          const m = o.material;
          let next = null;
          if (players.has(o)) next = enemyMaterial;
          else if (hot.has(o)) next = o.userData.target && o.userData.target.legs ? enemyMaterial : boardMaterial;
          else if (o.isInstancedMesh && (o === this.ctx.debris.mesh || !this.ctx.match().real)) next = debrisMaterial;   // im Krieg sind auch Bäume Instanzen
          else if (!m.transparent && !m.isMeshBasicMaterial) next = coldFor(m);
          if (!next) return;
          this.swapped.push([o, m]);
          o.material = next;
        });
        this.sky = scene.background.clone();
        scene.background.set(0x0c0c0c);
        scene.fog.color.set(0x161616);
        this.applyFilter();
      } else {
        for (const [o, m] of this.swapped || []) o.material = m;
        this.swapped = null;
        world.applySky();
        canvas.style.filter = '';
      }
    }

    applyFilter() {
      this.ctx.canvas.style.filter = `grayscale(1) contrast(1.5) brightness(1.05)${this.blackHot ? ' invert(1)' : ''} blur(0.4px)`;
      this.modeText.textContent = this.blackHot ? 'BLACK-HOT' : 'WHITE-HOT';
    }

    selectGun(index) {
      this.gun = index;
      const gun = this.cfg.guns[index];
      this.slots.forEach((slot, i) => slot.classList.toggle('active', i === index));
      this.crosshair.className = `gs-cross-${gun.id}`;
      this.ctx.sound.click(1600, 0, 0.3);
    }

    update(dt, input) {
      const ctx = this.ctx;
      const cfg = this.cfg;
      const camera = ctx.camera;
      this.time -= dt;

      if (input.pressed.has('Digit1')) this.selectGun(0);
      if (input.pressed.has('Digit2')) this.selectGun(1);
      if (input.pressed.has('Digit3')) this.selectGun(2);
      if (input.pressed.has('KeyF')) {
        this.blackHot = !this.blackHot;
        this.applyFilter();
      }

      // Flugbahn: Kreis über der Arena
      this.angle += dt * cfg.orbitSpeed;
      const pos = new THREE.Vector3(Math.cos(this.angle) * cfg.orbitRadius, cfg.altitude, Math.sin(this.angle) * cfg.orbitRadius).add(this.home);

      // Zoom (Rechtsklick)
      this.zoom += clamp((input.aim ? 1 : 0) - this.zoom, -dt * 5, dt * 5);
      const fov = THREE.MathUtils.lerp(cfg.fov, cfg.zoomFov, this.zoom);

      // Maus verschiebt den Zielpunkt am Boden: so bleibt das Bild trotz Kreisflug auf dem Ziel.
      const toAim = this.aim.clone().sub(pos);
      const distance = toAim.length();
      const forward = toAim.clone().setY(0).normalize();
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      const scale = distance * FPS.CONFIG.player.sensitivity * (fov / FPS.CONFIG.camera.fov) * 0.9;
      this.aim.addScaledVector(right, input.dx * scale);
      this.aim.addScaledVector(forward, -input.dy * scale * 1.6);
      const limit = FPS.CONFIG.arena.half + 15;
      this.aim.x = clamp(this.aim.x, -limit, limit);
      this.aim.z = clamp(this.aim.z, -limit, limit);
      if (ctx.match().real) this.aim.y += (ctx.world.space.floor(this.aim.x, this.aim.z) - this.aim.y) * Math.min(1, dt * 5);   // Gelände statt ebener Arena

      // Kamera ausrichten, mit leichtem Schwanken und Rückstoß der Kanonen
      const dir = this.aim.clone().sub(pos).normalize();
      this.kick = Math.max(0, this.kick - dt * 3);
      const t = performance.now() / 1000;
      const yaw = Math.atan2(-dir.x, -dir.z) + Math.sin(t * 0.7) * 0.003 + rand(-1, 1) * this.kick * 0.01;
      const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) + Math.sin(t * 0.9) * 0.003 + this.kick * 0.02;
      camera.position.copy(pos);
      camera.rotation.set(pitch, yaw, 0);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // Feuern
      this.cooldowns = this.cooldowns.map((c) => c - dt);
      const gun = cfg.guns[this.gun];
      const trigger = gun.auto ? input.fire : input.firePressed;
      if (trigger && this.cooldowns[this.gun] <= 0) this.fire(gun, pos);
      this.updateShells(dt);

      // Freund-Markierung
      const p = ctx.player.position;
      this.friend.visible = true;
      this.friend.position.set(p.x, p.y + 3.2, p.z);
      this.friend.rotation.y += dt * 2;

      this.overlay(dt, gun);
      if (this.time <= 0) this.exit();
    }

    fire(gun, from) {
      const ctx = this.ctx;
      this.cooldowns[this.gun] = gun.interval;
      // Streuung, dann Strahl durch die Bildmitte
      const dir = new THREE.Vector3(rand(-1, 1) * gun.spread, rand(-1, 1) * gun.spread, -1).normalize().applyQuaternion(ctx.camera.quaternion);
      this.raycaster.set(from, dir);
      const hit = this.raycaster.intersectObjects(ctx.world.solids.concat(ctx.targets.hittables()), false)[0];
      const point = hit ? hit.point.clone() : from.clone().addScaledVector(dir, (from.y - this.home.y) / -Math.min(-0.05, dir.y));
      const normal = hit && hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : UP.clone();
      const travel = from.distanceTo(point) / gun.velocity;
      this.shells.push({ gun, point, normal, time: travel, from: from.clone(), dir });
      this.kick = Math.min(1, this.kick + gun.kick);
      ctx.sound.gunshipShot(gun.id);
      if (gun.id === '105') ctx.hud.flash(0.25, 10);
    }

    updateShells(dt) {
      const ctx = this.ctx;
      for (const shell of this.shells) {
        shell.time -= dt;
        // Leuchtspur des Geschosses (im Wärmebild ein heißer Strich)
        if (shell.gun.tracer && !shell.traced) {
          shell.traced = true;
          // Die Kanone sitzt seitlich am Rumpf, nicht in der Kamera: so sieht man die Spur schräg ins Bild laufen.
          const side = new THREE.Vector3(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
          const gunPos = shell.from.clone().addScaledVector(side, -14).add(new THREE.Vector3(0, -3, 0));
          const start = gunPos.lerp(shell.point, 0.45);
          ctx.tracers.spawn(start, shell.point, shell.gun.tracer, Math.max(0.08, shell.time), 0xffffff);
        }
        if (shell.time > 0) continue;
        this.impact(shell);
      }
      this.shells = this.shells.filter((s) => s.time > 0);
    }

    impact({ gun, point, normal }) {
      const ctx = this.ctx;
      const { count, points } = ctx.targets.blast(point.clone().addScaledVector(normal, 0.5), normal.clone().negate(),
        { radius: gun.radius, launchSpeed: gun.launchSpeed, launchLift: gun.launchLift }, null);
      if (ctx.onImpact) ctx.onImpact(point, gun);   // Multiplayer: Mitspieler treffen und die Explosion zeigen
      if (count) {
        this.kills += count;
        ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: count > 1 ? ` ${count}× KILL CONFIRMED` : ' KILL CONFIRMED' });
        ctx.sound.hit(false);
      }
      if (gun.id === '25') {
        for (let i = 0; i < 6; i++) {
          const v = normal.clone().multiplyScalar(rand(2, 6)).add(new THREE.Vector3(rand(-3, 3), rand(0, 4), rand(-3, 3)));
          ctx.debris.spawn(point, v, rand(0.05, 0.14), 0xffffff, rand(0.4, 0.8));
        }
        ctx.smoke.spawn(point, normal.clone().multiplyScalar(2), { size: rand(0.4, 0.7), life: rand(0.5, 0.9), color: 0xffffff, opacity: 0.7, rise: 0.4 });
        if (Math.random() < 0.3) ctx.decals.spawn(point, normal, rand(0.6, 0.9));
        ctx.sound.gunshipImpact('25');
      } else {
        ctx.explosions.spawn(point, normal, { radius: gun.radius, shockwaveTime: gun.id === '105' ? 0.8 : 0.4, debris: gun.id === '105' ? 140 : 30 });
        ctx.decals.spawn(point, normal, gun.id === '105' ? 6 : 2.4);
        ctx.sound.gunshipImpact(gun.id);
        if (gun.id === '105') this.kick = 1;
      }
    }

    overlay(dt, gun) {
      // Rauschen und Restzeit
      this.noise.style.backgroundPosition = `${(Math.random() * 128) | 0}px ${(Math.random() * 128) | 0}px`;
      this.timeText.textContent = Math.max(0, Math.ceil(this.time));
      this.root.classList.toggle('ending', this.time < 5);
      this.slots.forEach((slot, i) => {
        const g = this.cfg.guns[i];
        slot.style.setProperty('--load', `${clamp(1 - this.cooldowns[i] / g.interval, 0, 1) * 100}%`);
      });
      this.teleTimer -= dt;
      if (this.teleTimer <= 0) {
        this.teleTimer = 0.12;
        const cam = this.ctx.camera;
        const range = cam.position.distanceTo(this.aim);
        this.telemetry.innerHTML =
          `ALT ${(this.cfg.altitude * 31.2).toFixed(0)} FT<br>RNG ${(range * 3.28).toFixed(0)} FT<br>` +
          `AZ ${(((THREE.MathUtils.radToDeg(cam.rotation.y) % 360) + 360) % 360).toFixed(1)}°<br>` +
          `ZOOM ${(this.cfg.fov / cam.fov).toFixed(1)}×<br>KILLS ${this.kills}`;
      }
    }
  }

  FPS.Gunship = Gunship;
})();
