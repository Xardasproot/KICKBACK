// Ferngesteuerte Rakete (Killstreak, Taste X): startet hoch über der Arena, Wärmebild wie im Gunship,
// mit der Maus lenken, Linksklick gibt Schub – in die Gegner krachen. Nutzt Overlay und Wärmebild des Gunships.
(() => {
  const { clamp } = FPS.util;
  const UP = new THREE.Vector3(0, 1, 0);
  const CFG = {
    kills: 6,          // so viele Killstreak-Punkte (Spieler-Kills zählen doppelt: 3 Kills)
    time: 12,          // Sekunden, dann zündet sie in der Luft
    altitude: 110,
    speed: 30,         // Starttempo (m/s)
    cruise: 55,        // ohne Schub beschleunigt sie bis hierhin
    boost: 110,        // mit gedrückter linker Maustaste
    turn: 0.0026,      // Lenkung pro Mauspixel (Radiant)
    hitRange: 2.6      // so nah an einem Gegner zündet sie
  };
  const GUN = { id: 'm', radius: 9, launchSpeed: 30, launchLift: 20 };   // für Treffer und Netz wie eine Gunship-Granate

  class Missile {
    /** gunship: liefert Wärmebild, Overlay und ctx (camera, world, targets, explosions, sound, hud, player, hot(), onImpact) */
    constructor(gunship) {
      this.gs = gunship;
      this.ctx = gunship.ctx;
      this.active = false;
      this.pos = new THREE.Vector3();
      this.dir = new THREE.Vector3();
      this.raycaster = new THREE.Raycaster();
      this.title = this.gs.root.querySelector('.gs-title');
      this.help = this.gs.root.querySelector('.gs-help');
    }

    enter() {
      const p = this.ctx.player;
      this.active = true;
      this.time = CFG.time;
      this.speed = CFG.speed;
      this.real = this.ctx.match().real;   // Krieg: senkrecht über dem Rufer, über Berge hinweg, schwächere Ladung
      this.gun = this.real ? FPS.CONFIG.support.rocket : GUN;
      if (this.real) this.pos.copy(p.position).setY(this.gs.ceiling(p.position, 60) + CFG.altitude);
      else this.pos.set(p.position.x * 0.4, CFG.altitude, p.position.z * 0.4);
      this.yaw = p.yaw;
      this.pitch = -1.25;
      this.gs.thermal(true);
      this.gs.root.classList.remove('hidden');
      this.gs.root.classList.add('missile');
      this.gs.crosshair.className = 'gs-cross-40';
      this.title.textContent = 'MISSILE';
      this.oldHelp = this.help.textContent;
      this.help.textContent = 'Mouse Steer · LMB Boost · X Detonate';
      this.ctx.hud.root.classList.add('gunship');
      this.ctx.sound.gunshipEnter();
      this.ctx.hud.flash(0.7, 6);
    }

    exit() {
      if (!this.active) return;
      this.active = false;
      this.gs.thermal(false);
      this.gs.root.classList.add('hidden');
      this.gs.root.classList.remove('missile');
      this.title.textContent = 'GUNSHIP';
      this.help.textContent = this.oldHelp;
      this.ctx.hud.root.classList.remove('gunship');
      this.ctx.hud.flash(0.9, 4);
    }

    update(dt, input) {
      const ctx = this.ctx;
      this.time -= dt;
      const invert = FPS.CONFIG.player.invertY ? -1 : 1;
      this.yaw -= input.dx * CFG.turn;
      this.pitch = clamp(this.pitch - input.dy * CFG.turn * invert, -1.55, -0.12);   // immer nach unten
      const goal = input.fire ? CFG.boost : CFG.cruise;
      this.speed += clamp(goal - this.speed, -60 * dt, (input.fire ? 120 : 25) * dt);
      const c = Math.cos(this.pitch);
      this.dir.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c);

      // Kollision auf der Strecke dieses Frames: Wände, Boden, Ziele, Mitspieler
      const step = this.speed * dt;
      this.raycaster.set(this.pos, this.dir);
      this.raycaster.far = step + 0.6;
      const hit = this.raycaster.intersectObjects(ctx.world.solids.concat(ctx.targets.hittables(), ctx.hot()), false)[0];
      if (hit) return this.impact(hit.point);
      this.pos.addScaledVector(this.dir, step);
      const near = ctx.hot().some((m) => m.getWorldPosition(new THREE.Vector3()).distanceTo(this.pos) < CFG.hitRange);
      if (near || this.pos.y <= (this.real ? -40 : 0.3) || this.time <= 0 || input.pressed.has('KeyX')) return this.impact(this.pos.clone());

      const camera = ctx.camera;
      camera.position.copy(this.pos);
      camera.rotation.set(this.pitch, this.yaw, Math.sin(performance.now() / 300) * 0.01);
      camera.fov = 72 + (this.speed - CFG.cruise) * 0.12;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const gs = this.gs;
      gs.noise.style.backgroundPosition = `${(Math.random() * 128) | 0}px ${(Math.random() * 128) | 0}px`;
      gs.timeText.textContent = Math.max(0, Math.ceil(this.time));
      gs.root.classList.toggle('ending', this.time < 4);
      gs.telemetry.innerHTML = `ALT ${(this.pos.y * 3.28).toFixed(0)} FT<br>SPD ${(this.speed * 3.6).toFixed(0)} KM/H<br>${input.fire ? 'BOOST' : 'CRUISE'}`;
    }

    impact(point) {
      const ctx = this.ctx;
      ctx.explosions.spawn(point, UP, { radius: this.gun.radius, shockwaveTime: 0.7, debris: 140 });
      ctx.decals.spawn(point.clone().setY(this.real ? point.y + 0.02 : Math.max(0.01, point.y)), UP, 5);
      const { count, points } = ctx.targets.blast(point.clone().setY(point.y + 0.5), UP.clone().negate(), GUN, null);
      if (count) ctx.hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× MISSILE` });
      if (ctx.onImpact) ctx.onImpact(point, this.gun);
      ctx.sound.gunshipImpact('105');
      this.exit();
    }
  }

  Missile.KILLS = CFG.kills;
  Missile.GUN = GUN;
  FPS.Missile = Missile;
})();
