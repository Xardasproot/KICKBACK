// Skier auf Maps mit skis (COLD SUMMIT): K schnallt sie an oder ab. Das Tempo kommt vom Hang, gelenkt wird mit dem Blick.
// W stößt mit den Stöcken an, S ist der Schneepflug, Ducken macht schneller. Andere erfahren nur „an" oder „ab" (Ereignis ski).
(() => {
  const { clamp } = FPS.util;
  const G = 15, TURN = 1.9, POLE = 4.6, TOP = 27;
  const STRAP = 1.1;         // Sekunden zum Anschnallen
  const CRASH = 0.5;         // so viel vom Tempo muss auf einen Schlag weg sein

  /** Ein Zeitschritt auf dem Schnee. off: Winkel vom Kurs zum Blick, along: Gefälle in Blickrichtung (Höhe pro Meter, bergab positiv). Liefert [Tempo, Drehung]. */
  function glide(speed, off, along, { push = false, brake = false, tuck = false, bare = false }, dt) {
    const turn = clamp(off, -TURN * dt, TURN * dt);
    let a = G * along / (1 + along * along) - (tuck ? 0.0035 : 0.0065) * speed * speed - (bare ? 7 : 0.5);
    if (push && speed < POLE) a += 7;
    if (brake) a -= 9;
    a -= Math.min(1, Math.abs(off)) * speed * 0.35;              // Schwünge kosten Tempo
    return [clamp(speed + a * dt, 0, TOP), speed < 0.4 ? off : turn];
  }
  {
    const run = (along, keys, t = 20, v = 0) => { for (let i = 0; i < t * 60; i++) v = glide(v, 0, along, keys, 1 / 60)[0]; return v; };
    const flat = run(0, { push: true }), steep = run(0.6, {}), tuck = run(0.6, { tuck: true });
    console.assert(run(0, {}) === 0 && flat > 3.5 && flat < 5 && steep > 18 && steep <= TOP && tuck >= steep && run(0.6, { brake: true }) === 0 && run(-0.3, {}, 6, 12) === 0 && run(0, { bare: true }, 2, 12) === 0, 'skis: glide');
    console.assert(Math.abs(glide(10, 1, 0, {}, 0.1)[1] - 0.19) < 1e-9, 'skis: turning takes time');
  }

  function build() {
    const group = new THREE.Group();
    const add = (color, w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), FPS.util.flat(color)); m.position.set(x, y, z); m.rotation.x = rx; group.add(m); };
    for (const e of [-1, 1]) {
      const x = e * 0.15;
      add(0x9a6436, 0.1, 0.03, 1.9, x, 0.06, -0.15);
      add(0x9a6436, 0.09, 0.025, 0.32, x, 0.12, -1.22, 0.4);      // aufgebogene Spitze
      add(0xe8e2cf, 0.102, 0.032, 0.16, x, 0.061, -0.75);
      add(0x2b2f36, 0.09, 0.05, 0.26, x, 0.09, 0.05);            // Bindung
    }
    FPS.util.compact(group);
    group.visible = false;
    return group;
  }

  class Skis {
    /** ctx: { scene, world, net, match, player, sound, smoke, rig, bots() } */
    constructor(ctx) {
      this.ctx = ctx;
      this.wait = 0;         // > 0: schnallt gerade an
      this.meshes = new Map();
      this.fast = 0;         // Tempo im letzten Frame
    }

    get allowed() { const { match, world } = this.ctx; return !!match.mode && !!match.real && !!(FPS.MAPS[world.mapId] || {}).skis; }

    /** Steht man auf Gelände unter freiem Himmel? */
    outside(p) {
      const { world } = this.ctx;
      return !!world.terrain && !world.space.cave(p.x, p.z, p.y + 0.5) && Math.abs(p.y - world.terrain.height(p.x, p.z)) < 0.5;
    }

    set(on) {
      const { player, net, sound } = this.ctx;
      this.wait = 0;
      if (!!player.skis === on) return;
      player.skis = on ? this : null;
      this.fast = 0;
      sound.heavyUnlock();
      net.event({ e: 'ski', n: on ? 1 : 0 });
    }

    control(input, dt) {
      const { player, match, sound } = this.ctx;
      if (!this.allowed) return;
      if (this.wait > 0) {
        if (player.speed > 2 || !player.onGround) { this.wait = 0; return; }
        if ((this.wait -= dt) <= 0) this.set(true);
        return;
      }
      if (!input.pressed.has('KeyK')) return;
      if (player.skis) return this.set(false);
      if (!this.outside(player.position) || player.prone) { sound.empty(); match.soldier.say('SKIS ONLY WORK ON SNOW'); return; }
      this.wait = STRAP;
      sound.selector();
    }

    /** Von Player.update am Boden aufgerufen: setzt die waagerechte Geschwindigkeit. */
    glide(p, fx, fz, forward, dt) {
      const { space } = this.ctx.world, at = p.position;
      const v = Math.hypot(p.velocity.x, p.velocity.z), course = v > 0.4 ? Math.atan2(p.velocity.x, p.velocity.z) : Math.atan2(fx, fz);
      const off = Math.atan2(fx, fz) - course;
      const fall = space.floor(at.x - fx * 0.7, at.z - fz * 0.7, at.y + 0.3) - space.floor(at.x + fx * 0.7, at.z + fz * 0.7, at.y + 0.3);
      const [speed, turn] = glide(v, Math.atan2(Math.sin(off), Math.cos(off)), clamp(fall / 1.4, -1.2, 1.2), { push: forward > 0, brake: forward < 0, tuck: p.crouched, bare: !this.outside(at) }, dt);
      p.velocity.x = Math.sin(course + turn) * speed;
      p.velocity.z = Math.cos(course + turn) * speed;
    }

    get hint() {
      const { player } = this.ctx, key = FPS.keys.name('KeyK');
      if (this.wait > 0) return 'PUTTING ON SKIS';
      return player.skis ? `${Math.round(player.speed * 3.6)} km/h · ${key} TAKE OFF SKIS` : '';
    }

    receive(id, msg) {
      const remote = this.ctx.net.remotes.get(id);
      if (remote) remote.skis = msg.n === 1;
    }

    place(id, at, yaw, speed, dt) {
      const { scene, world, smoke } = this.ctx;
      let mesh = this.meshes.get(id);
      if (!mesh) { this.meshes.set(id, mesh = build()); scene.add(mesh); }
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), { space } = world;
      const rise = space.floor(at.x + fx * 0.7, at.z + fz * 0.7, at.y + 0.3) - space.floor(at.x - fx * 0.7, at.z - fz * 0.7, at.y + 0.3);
      mesh.visible = true;
      mesh.position.copy(at);
      mesh.rotation.set(Math.atan(clamp(rise / 1.4, -1.2, 1.2)), yaw, 0, 'YXZ');
      if (speed > 6 && Math.random() < dt * speed * 1.6) {   // Schneefahne
        const side = Math.random() - 0.5;
        smoke.spawn(at.clone().add(new THREE.Vector3(-fx * 0.8 + fz * side * 0.5, 0.1, -fz * 0.8 - fx * side * 0.5)), new THREE.Vector3(fz * side * 4, 0.8 + Math.random(), -fx * side * 4), { size: 0.2 + speed * 0.012, life: 0.7, color: 0xf2f6fa, opacity: 0.6 });
      }
    }

    update(dt, playing) {
      const { player, match, net, sound, rig, world, camera } = this.ctx;
      for (const mesh of this.meshes.values()) mesh.visible = false;
      if (!this.allowed) { player.skis = null; this.wait = 0; return; }
      for (const [id, r] of net.remotes) {
        if (r.skis && r.group.visible && r.pose !== 4 && r.group.position.y > -50 && r.group.position.distanceTo(camera.position) < 160) this.place(id, r.group.position, r.group.rotation.y, r.speed, dt);
      }
      if (!player.skis) return;
      const p = player.position;
      if (!playing || match.dead > 0 || player.prone || match.vehicles.mine || match.mountain.on || match.mountain.rope || world.space.cave(p.x, p.z, p.y + 0.5)) return this.set(false);
      if (match.mountain.ice.wet(p)) return this.set(false);
      this.place('me', p, player.yaw, player.onGround ? player.speed : 0, dt);
      if (player.onGround && player.speed > 3 && (this.swish = (this.swish || 0) - dt) <= 0) { this.swish = 0.1; sound.slideLoop(Math.min(1, player.speed / 20)); }
      if (this.fast > 11 && player.speed < this.fast * CRASH) {   // gegen Fels, Baum oder Mauer
        const hard = this.fast;
        this.set(false);
        rig.addShake(1);
        sound.slam();
        match.soldier.say('CRASHED');
        match.hurt(null, Math.round((hard - 8) * 4.5), 'ski');
        return;
      }
      this.fast = player.speed;
    }
  }

  FPS.Skis = Skis;
})();
