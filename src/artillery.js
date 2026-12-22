// Geschütze der Map (world.guns): F übernimmt eins, das Ziel wählt man von oben, die Granate schlägt Sekunden später ein.
// Den Schaden macht nur der Schütze (oder sein Bot), die anderen sehen und hören den Einschlag.
(() => {
  const { flat, rand, clamp } = FPS.util;
  const { box } = FPS.viewmodelKit;
  const CFG = FPS.CONFIG.artillery;
  const GREEN = 0x55613f;
  const STEEL = 0x3a404b;
  const SEAT = 1.9;          // so weit hinter dem Geschütz steht der Schütze
  const VIEW = 78;           // Höhe der Zielkamera

  function build() {
    const root = new THREE.Group();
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
      box(root, GREEN, 0.72, 0.95, 0.06, k * 0.52, 1.15, -0.42, -0.12, 0, 0);          // Schild
    }
    box(root, STEEL, 1.9, 0.14, 0.14, 0, 0.62, 0);
    box(root, GREEN, 0.46, 0.4, 1, 0, 1.02, 0.1);
    const barrel = new THREE.Group();                 // Rohr, läuft beim Schuss zurück
    barrel.position.set(0, 1.18, 0.1);
    barrel.rotation.x = 0.62;
    root.add(barrel);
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
    return { root, tube, muzzle };
  }

  class Artillery {
    /** ctx: { scene, world, player, net, match, bots(), explosions, smoke, sound, hud, rig, weapons, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.guns = [];
      this.shells = [];
      this.active = null;
      this.aim = new THREE.Vector3();
      this.ray = new THREE.Raycaster();
      this.label = document.getElementById('arty');
      // Zielkreis am Boden und ein Vorrat fallender Granaten
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
      this.ring.rotation.x = -Math.PI / 2;
      this.ring.renderOrder = 998;
      this.ring.visible = false;
      ctx.scene.add(this.ring);
      this.models = Array.from({ length: 6 }, () => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 7), flat(0x24272b));
        m.rotation.x = Math.PI;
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
      this.guns = world.guns.map(([x, y, z, yaw]) => {
        const gun = { ...build(), at: [x, y, z, yaw], cooldown: 0, seat: new THREE.Vector3(x + Math.sin(yaw) * SEAT, y, z + Math.cos(yaw) * SEAT) };
        gun.root.position.set(x, y, z);
        gun.root.rotation.y = yaw;
        scene.add(gun.root);
        gun.root.updateMatrixWorld(true);
        const block = new THREE.Box3(new THREE.Vector3(x - 1.05, y, z - 0.75), new THREE.Vector3(x + 1.05, y + 1.5, z + 0.75));
        block.wire = true;   // niedrig genug, um darüber zu schießen
        world.colliders.push(block);
        return gun;
      });
    }

    /** Neues Match: alle Geschütze geladen, keine Granaten mehr in der Luft. */
    reset() {
      this.leave();
      this.shells = [];
      for (const gun of this.guns) gun.cooldown = 0;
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
      const [x, , z, yaw] = gun.at;
      this.aim.set(x - Math.sin(yaw) * 110, 0, z - Math.cos(yaw) * 110);
      hud.root.classList.add('mounted', 'spotting');
      sound.heavyUnlock();
    }

    leave() {
      if (!this.active) return;
      this.active = null;
      this.ring.visible = false;
      this.ctx.hud.root.classList.remove('mounted', 'spotting');
      this.ctx.sound.heavyUnlock();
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
      const inRange = away.length() >= CFG.minRange;
      this.aim.y = this.surface(this.aim.x, this.aim.z).y;
      if (input.firePressed) {
        if (gun.cooldown > 0 || !inRange) sound.empty();
        else this.fire(gun, this.aim);
      }
      this.ring.visible = true;
      this.ring.position.copy(this.aim).setY(this.aim.y + 0.15);
      this.ring.scale.setScalar(CFG.radius);
      this.ring.material.color.set(!inRange ? 0x888888 : gun.cooldown > 0 ? 0xffa62b : 0xff3b3b);
      const zoom = input.aim ? 0.55 : 1;
      camera.position.set(this.aim.x + sin * 26 * zoom, this.aim.y + VIEW * zoom, this.aim.z + cos * 26 * zoom);
      camera.lookAt(this.aim.x, this.aim.y, this.aim.z);
      camera.fov = 55;
      camera.updateProjectionMatrix();
      this.text = `${!inRange ? 'TOO CLOSE' : gun.cooldown > 0 ? `LOADING ${Math.ceil(gun.cooldown)}s` : 'READY · LMB FIRE'} · ${Math.round(away.length())} m · RMB ZOOM · ${FPS.keys.name('KeyF')} LEAVE`;
      return true;
    }

    /** Granate abfeuern. bot = Schütze, wenn es nicht der Spieler ist. */
    fire(gun, target, bot = null) {
      const { net, sound, smoke, camera } = this.ctx;
      gun.cooldown = CFG.reload;
      const at = this.surface(target.x + rand(-CFG.spread, CFG.spread), target.z + rand(-CFG.spread, CFG.spread));
      const a = at.toArray().map((v) => Math.round(v * 10) / 10);
      if (bot) this.drop(at, CFG.flight, bot);
      else {
        this.drop(at, CFG.flight, 'me');
        net.event({ e: 'shell', a, d: CFG.flight });
      }
      gun.tube.position.z = 0.7;
      const muzzle = gun.muzzle.getWorldPosition(new THREE.Vector3());
      sound.explosion(muzzle.distanceTo(camera.position) + 25);
      const out = new THREE.Vector3(0, 0, -1).transformDirection(gun.muzzle.matrixWorld);
      for (let i = 0; i < 26; i++) smoke.spawn(muzzle, out.clone().multiplyScalar(rand(2, 11)).add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1))), { size: rand(0.3, 0.8), life: rand(0.4, 1.4), color: i < 8 ? 0xffb347 : 0x9a9a94, opacity: 0.6, rise: 0.6 });
    }

    /** Granate eines Mitspielers (Daten aus dem Netz: prüfen). */
    receive(msg) {
      if (!Array.isArray(msg.a) || msg.a.length !== 3 || !msg.a.every(Number.isFinite) || !Number.isFinite(msg.d)) return;
      this.drop(new THREE.Vector3(...msg.a), clamp(msg.d, 0.5, 10), null);
    }

    /** by: 'me', ein Bot oder null (nur ansehen). */
    drop(at, time, by) {
      if (this.shells.length > 60) return;
      this.shells.push({ at, time, by, whistle: false });
    }

    burst({ at, by }) {
      const { explosions, sound, camera, rig, match } = this.ctx;
      const point = at.clone().setY(at.y + 0.7);
      explosions.spawn(at, new THREE.Vector3(0, 1, 0), CFG);
      const distance = at.distanceTo(camera.position);
      sound.place(at, () => sound.explosion(distance));
      rig.addShake(1.3 * Math.max(0, 1 - distance / 45));
      // Wer hinter einer Wand oder im Nachbargraben steht, ist sicher
      if (by === 'me') match.blast(point, CFG, CFG.damage, 'arty', (body) => this.covered(point, body));
      else if (by === 'wild') match.mayhem.zap(point, CFG, CFG.damage, 'arty');   // MAYHEM: gehört niemandem
      else if (by) this.ctx.bots().blast(by, point, CFG, CFG.damage, 'arty', true);
    }

    covered(from, to) {
      const dir = to.clone().sub(from);
      const far = dir.length();
      this.ray.set(from, dir.normalize());
      const hit = this.ray.intersectObjects(this.ctx.world.solids, false)[0];
      return !!hit && hit.distance < far - 0.3;
    }

    update(dt) {
      if (this.active && this.ctx.match.dead > 0) this.leave();
      for (const gun of this.guns) {
        gun.cooldown -= dt;
        gun.tube.position.z = FPS.util.damp(gun.tube.position.z, 0, 4, dt);
      }
      for (const model of this.models) model.visible = false;
      let shown = 0;
      for (const shell of [...this.shells]) {
        shell.time -= dt;
        if (!shell.whistle && shell.time < 1.1) {
          shell.whistle = true;
          this.ctx.sound.meteorWhistle(shell.at.distanceTo(this.ctx.camera.position));
        }
        if (shell.time <= 0) {
          this.shells.splice(this.shells.indexOf(shell), 1);
          this.burst(shell);
        } else if (shell.time < 1.2 && shown < this.models.length) {
          const model = this.models[shown++];
          model.visible = true;
          model.position.copy(shell.at).setY(shell.at.y + shell.time * 85);
        }
      }
      this.show();
    }

    show() {
      const text = this.active ? this.text || '' : this.guns.length && this.near() ? `${FPS.keys.name('KeyF')} USE ARTILLERY` : '';
      if (text === this.shown) return;
      this.shown = text;
      this.label.textContent = text;
      this.label.classList.toggle('hidden', !text);
    }
  }

  FPS.Artillery = Artillery;
})();
