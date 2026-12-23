// Ausrüstung der Kriegssimulation: Claymore (6) und FPV-Kamikazedrohne (7). Nur wenn match.sim gilt.
(() => {
  const { clamp, damp, rand, flat } = FPS.util;
  const CFG = FPS.CONFIG.milsim.equipment;
  const round = (v) => Math.round(v * 100) / 100;

  function droneMesh() {
    const group = new THREE.Group();
    const add = (geometry, color, x, y, z, ry = 0) => { const m = new THREE.Mesh(geometry, flat(color)); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
    add(new THREE.BoxGeometry(0.24, 0.08, 0.32), 0x262a31, 0, 0, 0);
    for (const a of [0.78, -0.78]) add(new THREE.BoxGeometry(0.74, 0.03, 0.05), 0x3a404b, 0, 0, 0, a);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 7).rotateX(Math.PI / 2), 0x4c5a35, 0, -0.09, -0.05);
    group.rotors = [-1, 1].flatMap((x) => [-1, 1].map((z) => add(new THREE.BoxGeometry(0.34, 0.01, 0.04), 0x17191e, x * 0.26, 0.05, z * 0.26)));
    return group;
  }

  class Equipment {
    /** ctx: { scene, world, net, match, player, bots(), projectiles, tactics, sound, hud, camera, eye } */
    constructor(ctx) {
      this.ctx = ctx;
      this.claymores = 0;
      this.mine = null;            // eigene Drohne: { at, yaw, pitch, speed, battery }
      this.others = new Map();     // ID → { mesh, to, yaw, age, buzz }
      this.ray = new THREE.Raycaster();
      this.box = document.getElementById('fpv');
      this.text = this.box.querySelector('span');
    }

    refill() { this.claymores = CFG.claymores + FPS.milsim.role.claymores; }
    get price() { return CFG.drone.cost - FPS.milsim.role.drone; }

    clear() {
      this.land();
      for (const o of this.others.values()) o.mesh.removeFromParent();
      this.others.clear();
      this.refill();
    }

    land() {
      this.mine = null;
      this.box.classList.add('hidden');
    }

    // ---------- Tasten zu Fuß ----------
    control(input) {
      const { match, tactics, sound, player, projectiles, eye } = this.ctx;
      if (!match.sim) return;
      if (input.pressed.has('Digit6')) {
        if (this.claymores <= 0 || !player.onGround) { sound.empty(); return; }
        this.claymores--;
        const at = eye().add(new THREE.Vector3(-Math.sin(player.yaw) * 0.8, -0.7, -Math.cos(player.yaw) * 0.8));
        const p = projectiles.fire('claymore', at, new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), 'me');
        p.yaw = player.yaw;
        sound.selector();
        match.soldier.say('CLAYMORE ARMED');
      }
      if (input.pressed.has('Digit7')) {
        if (tactics.points < this.price) { sound.empty(); match.soldier.say(`DRONE NEEDS ${this.price} SUPPORT POINTS`); return; }
        tactics.points -= this.price;
        this.mine = { at: eye().add(new THREE.Vector3(0, 0.8, 0)), yaw: player.yaw, pitch: 0.25, speed: 4, battery: CFG.drone.battery, send: 0, buzz: 0, hp: match.hp };
        this.box.classList.remove('hidden');
      }
    }

    /** Eine Kugel fliegt vorbei: fremde Drohne getroffen? */
    shot(from, dir, length) {
      const { net, match } = this.ctx;
      for (const [id, o] of this.others) {
        const to = o.mesh.position.clone().sub(from);
        const t = clamp(to.dot(dir), 0, length);
        if (to.addScaledVector(dir, -t).length() > 0.45 || (match.teams && match.teamOf(id) === match.teamOf(net.peer.id))) continue;
        net.event({ e: 'dhit', to: id });
      }
    }

    receive(id, msg) {
      const { net, scene } = this.ctx;
      if (msg.e === 'dhit') { if (msg.to === net.peer.id && this.mine) this.burst(); return; }
      if (!this.ctx.match.sim || !Array.isArray(msg.a) || msg.a.length !== 4 || !msg.a.every(Number.isFinite)) return;
      let o = this.others.get(id);
      if (!o) {
        o = { mesh: droneMesh(), buzz: 0 };
        o.mesh.position.set(msg.a[0], msg.a[1], msg.a[2]);
        scene.add(o.mesh);
        this.others.set(id, o);
      }
      o.to = new THREE.Vector3(msg.a[0], msg.a[1], msg.a[2]);
      o.yaw = msg.a[3];
      o.age = 0;
    }

    /** Drohne zünden; vehicle = direkt getroffenes Fahrzeug. */
    burst(vehicle = null) {
      const { projectiles } = this.ctx;
      const p = projectiles.fire('drone', this.mine.at, new THREE.Vector3(), 'me');
      this.land();
      projectiles.explode(p, vehicle);
    }

    /** Ein Frame am Bildschirm der Drohne. Liefert false, wenn keine fliegt. */
    frame(dt, input, camera) {
      const d = this.mine;
      if (!d) return false;
      const { player, match, world, net, sound } = this.ctx;
      if (match.dead > 0 || !match.sim) { this.land(); return false; }
      if (match.hp < d.hp - 8) { this.burst(); match.soldier.say('HIT – DRONE LOST'); return false; }   // der Pilot steht ungeschützt da
      d.hp = match.hp;
      player.velocity.x = player.velocity.z = 0;
      d.battery -= dt;
      const invert = FPS.CONFIG.player.invertY ? -1 : 1;
      d.yaw -= input.dx * 0.0022;
      d.pitch = clamp(d.pitch - input.dy * 0.0022 * invert, -1.5, 1.1);
      d.speed = damp(d.speed, input.fire || input.down('KeyW') ? CFG.drone.boost : input.down('KeyS') ? 4 : CFG.drone.speed, 2.2, dt);
      const c = Math.cos(d.pitch);
      const dir = new THREE.Vector3(-Math.sin(d.yaw) * c, Math.sin(d.pitch), -Math.cos(d.yaw) * c);
      const step = d.speed * dt;
      this.ray.set(d.at, dir);
      this.ray.far = step + 0.35;
      const hit = this.ray.intersectObjects(world.solids.concat(net.hittables()), false)[0];
      d.at.addScaledVector(dir, hit ? Math.max(0, hit.distance - 0.2) : step);
      const near = [...net.remotes].some(([id, r]) => !(match.teams && match.teamOf(id) === match.teamOf(net.peer.id)) && r.group.position.clone().setY(r.group.position.y + 1).distanceTo(d.at) < 1.6);
      const ignite = input.pressed.has('KeyX') || input.pressed.has('Digit7');
      for (const key of ['KeyX', 'Digit7']) input.pressed.delete(key);   // sonst wirft dieselbe Taste gleich noch Rauch
      if (hit || near || ignite || d.battery <= 0) { this.burst(hit && hit.object.userData.vehicle); return false; }
      if (this.gunned(d, dt)) { this.burst(); return false; }

      if ((d.send -= dt) <= 0) { d.send = 0.09; net.event({ e: 'drone', a: [...d.at.toArray(), d.yaw].map(round) }); }
      if ((d.buzz -= dt) <= 0) { d.buzz = 0.12; sound.buzz(0, d.speed / CFG.drone.boost); }
      camera.position.copy(d.at);
      camera.rotation.set(d.pitch, d.yaw, clamp(input.dx * -0.004, -0.25, 0.25), 'YXZ');
      camera.fov = 95;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const far = d.at.distanceTo(player.position);
      const text = `FPV · BATTERY ${Math.ceil(d.battery)} s · RANGE ${Math.round(far)} m · ${Math.round(d.speed * 3.6)} km/h\nMOUSE STEER · LMB FULL SPEED · S SLOW · ${FPS.keys.name('KeyX')} DETONATE`;
      if (text !== this.shown) this.text.textContent = this.shown = text;
      input.dx = input.dy = 0;
      return true;
    }

    /** Bots, die sie sehen, schießen auf die Drohne: je näher und langsamer, desto eher trifft einer. */
    gunned(d, dt) {
      const { net, match, world } = this.ctx;
      const me = match.teamOf(net.peer.id);
      const guns = [...net.remotes].filter(([id, r]) => {   // über die Figuren: gilt so auch für die Drohnen der Gäste
        if (!FPS.isBot(id) || r.target.y < -50 || match.teamOf(id) === me) return false;
        const eye = r.group.position.clone().setY(r.group.position.y + 1.6);
        return eye.distanceTo(d.at) < 45 && !world.space.blocked(eye, d.at);
      }).length;
      return Math.random() < guns * 0.09 * (CFG.drone.speed / Math.max(CFG.drone.speed, d.speed)) * dt;
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      const { sound, camera } = this.ctx;
      for (const [id, o] of this.others) {
        o.age += dt;
        if (o.age > 0.6) { o.mesh.removeFromParent(); this.others.delete(id); continue; }
        o.mesh.position.lerp(o.to, 1 - Math.exp(-14 * dt));
        o.mesh.rotation.y = o.yaw;
        for (const r of o.mesh.rotors) r.rotation.y += dt * 60;
        if ((o.buzz -= dt) <= 0) { o.buzz = 0.12; sound.buzz(o.mesh.position.distanceTo(camera.position), rand(0.5, 0.8)); }
      }
    }

    /** Zeilen für die Anzeige links oben. */
    get lines() {
      const { points } = this.ctx.tactics;
      const cost = this.price;
      return `\nCLAYMORE   ${this.claymores} – 6\nFPV DRONE  ${points >= cost ? 'READY – 7' : `${points} / ${cost}`}`;
    }
  }

  FPS.Equipment = Equipment;
})();
