// Fliegende Kugeln für den Modus REALISTIC: Flugzeit, Luftwiderstand, Fall, Durchschlag, Querschläger, knappe Vorbeischüsse.
// Treffer rechnet der Schütze (Spieler oder Bot). Kugeln echter Mitspieler fliegen hier nur zum Ansehen mit (by = null).
(() => {
  const { rand, clamp } = FPS.util;
  const CFG = FPS.CONFIG.milsim;
  const CELL = 8;
  const MAX_AGE = 3;

  /** Raster über alle festen Bauteile: eine Kugel prüft nur, was auf ihrem nächsten Stück liegt. */
  class SolidGrid {
    constructor(world) {
      this.world = world;
      this.count = -1;
    }

    refresh() {
      const { solids } = this.world;
      const last = solids[solids.length - 1];
      if (this.count === solids.length && this.last === last && this.root === this.world.root) return;
      Object.assign(this, { count: solids.length, last, root: this.world.root, moving: [], ground: null, floors: [], run: 0 });
      this.half = Math.ceil(FPS.CONFIG.arena.half) + 16;
      this.size = Math.ceil(this.half * 2 / CELL);
      this.cells = Array.from({ length: this.size * this.size }, () => []);
      for (const mesh of solids) {
        if (mesh.userData.turret || mesh.userData.vehicle || mesh.userData.roll) { this.moving.push(mesh); continue; }
        if (this.world.terrain && mesh.material.vertexColors) { this.ground = mesh; this.floors.push({ mesh, box: new THREE.Box3().setFromObject(mesh) }); continue; }   // für Kugeln zählt die Höhenfunktion
        mesh.updateWorldMatrix(true, false);
        const item = { mesh, box: new THREE.Box3().setFromObject(mesh), run: 0 };
        for (let j = this.index(item.box.min.z); j <= this.index(item.box.max.z); j++) {
          for (let i = this.index(item.box.min.x); i <= this.index(item.box.max.x); i++) this.cells[j * this.size + i].push(item);
        }
      }
    }

    index(v) {
      return clamp(Math.floor((v + this.half) / CELL), 0, this.size - 1);
    }

    /** Geländekacheln unter einem Punkt (für Geschosse, die am echten Boden abprallen). */
    under(at, margin) { return this.floors.filter(({ box: { min, max } }) => at.x >= min.x - margin && at.x <= max.x + margin && at.z >= min.z - margin && at.z <= max.z + margin).map((f) => f.mesh); }

    /** Bauteile, deren Hülle die Strecke berührt. */
    along(a, b) {
      this.refresh();
      const run = ++this.run;
      const found = [];
      const lo = new THREE.Vector3().copy(a).min(b), hi = new THREE.Vector3().copy(a).max(b);
      for (let j = this.index(lo.z); j <= this.index(hi.z); j++) {
        for (let i = this.index(lo.x); i <= this.index(hi.x); i++) {
          for (const item of this.cells[j * this.size + i]) {
            if (item.run === run) continue;
            item.run = run;
            const { min, max } = item.box;
            if (max.x >= lo.x && min.x <= hi.x && max.y >= lo.y && min.y <= hi.y && max.z >= lo.z && min.z <= hi.z) found.push(item.mesh);
          }
        }
      }
      for (const mesh of this.moving) { mesh.updateWorldMatrix(true, false); found.push(mesh); }
      return found;
    }
  }

  /** Trefferzone aus der Höhe am Körper (für Schüsse der Bots, die nur auf einen Quader prüfen). */
  function zoneAt(point, foe, dir) {
    if (foe.height < 0.9) return point.y > foe.at.y + 0.3 ? 2 : Math.random() < 0.5 ? 3 : 4;   // liegt
    const h = (point.y - foe.at.y) / foe.height;
    if (h < 0.45) return 4;
    if (h < 0.57) return 5;
    const flat = Math.hypot(dir.x, dir.z) || 1;
    const aside = Math.abs((point.x - foe.at.x) * dir.z - (point.z - foe.at.z) * dir.x) / flat;
    return aside > 0.22 ? 3 : 2;
  }

  const POP = { radius: 3, damage: 32, launchSpeed: 12, launchLift: 8, shockwaveTime: 0.22, debris: 8 };

  class Ballistics {
    /** ctx: { world, net, match, player, camera, bots(), vehicles, tracers, impact(hit, groß), sound, rig, playing() } */
    constructor(ctx) {
      this.ctx = ctx;
      this.grid = new SolidGrid(ctx.world);
      this.list = [];
      this.ray = new THREE.Raycaster();
      this.count = 0;       // für die Leuchtspur: jede n-te Kugel
    }

    clear() {
      this.list = [];
    }

    /**
     * Kugel abfeuern. by: 'me', ein Bot oder null (nur ansehen). start: sichtbarer Anfang der Leuchtspur (Mündung).
     * skip: eigenes MG oder Fahrzeug. zero: Entfernung, auf die das Visier eingestellt ist.
     */
    fire({ gun, origin, dir, by, start = null, skip = null, tracer = null, zero = gun.zero }) {
      const v = dir.clone().normalize();
      if (zero) {   // Visier auf eine Entfernung eingeschossen: der Lauf zeigt etwas nach oben
        const t = zero / gun.velocity;
        v.y += CFG.gravity * t / 2 / gun.velocity;
        v.normalize();
      }
      const every = gun.tracer ?? 0;
      this.list.push({
        gun, by, skip, from: origin.clone(), at: origin.clone(), v: v.multiplyScalar(gun.velocity), wall: gun.wall, age: 0, seen: start ? start.clone() : origin.clone(),
        heard: false, tracer: tracer ?? (every > 0 && this.count++ % every === 0), hit: null
      });
      if (this.list.length > 260) this.list.shift();
    }

    /** Knall: kommt mit Schallgeschwindigkeit an, dazu kurzes Aufblitzen an der Mündung. */
    report(gun, start, dir, quiet, hidden = false) {
      const { sound, camera, tracers } = this.ctx;
      const distance = start.distanceTo(camera.position);
      if (!quiet && !hidden) tracers.spawn(start, start.clone().addScaledVector(dir, 0.35), 0.09, 0.05, 0xffb347);
      sound.place(start, () => sound.gunshot(gun, distance, quiet));
      this.ctx.match.crows.noise(start, gun.loud * (quiet ? 0.35 : 1));
    }

    update(dt) {
      if (!this.list.length) return;
      this.list = this.list.filter((b) => this.fly(b, dt));
    }

    fly(b, dt) {
      const { gun } = b;
      b.age += dt;
      b.v.y -= CFG.gravity * dt;
      const speed = b.v.length();
      let length = speed * dt;
      const dir = b.v.clone().divideScalar(speed);
      b.v.multiplyScalar(Math.exp(-gun.drag * length));
      const from = b.seen;
      for (let guard = 0; guard < 6 && length > 0; guard++) {
        const hit = this.cast(b, dir, length);
        this.pass(b, dir, hit ? hit.distance : length);
        if (!hit) { b.at.addScaledVector(dir, length); break; }
        b.at.copy(hit.point);
        length -= hit.distance;
        const on = hit.foe ? this.wound(b, hit, dir) : this.strike(b, hit, dir);
        if (!on) { this.streak(b, from, b.at); return false; }
        length = Math.min(length, on.length ?? length);
        dir.copy(b.v).normalize();
      }
      this.streak(b, from, b.at);
      b.seen = b.at.clone();
      const half = FPS.CONFIG.arena.half + 12;
      return b.age < MAX_AGE && b.v.lengthSq() > 900 && Math.abs(b.at.x) < half && Math.abs(b.at.z) < half && b.at.y > -30 && b.at.y < (this.ctx.world.terrain ? 230 : 90);
    }

    /** Sichtbare Bahn: Leuchtspur hell, sonst nur ein Hauch. */
    streak(b, from, to) {
      if (from.distanceToSquared(to) < 0.01) return;
      if (b.tracer) this.ctx.tracers.spawn(from, to, 0.045, 0.05, b.by === 'me' ? 0xffc04a : 0xff7a3d);
      else if (b.by !== 'me') this.ctx.tracers.spawn(from, to, 0.012, 0.03, 0x6b6456);
    }

    /** Was liegt auf den nächsten length Metern? { distance, point, face?, object? } oder { distance, point, foe, zone }. */
    cast(b, dir, length) {
      const { world, net, match } = this.ctx;
      const end = b.at.clone().addScaledVector(dir, length);
      this.ray.set(b.at, dir);
      this.ray.near = 0;
      this.ray.far = length;
      let solids = this.grid.along(b.at, end);
      if (b.skip) solids = solids.filter((o) => o.userData.turret !== b.skip && o.userData.vehicle !== b.skip);
      let best = solids.length ? this.ray.intersectObjects(solids, false)[0] || null : null;
      if (world.terrain) {
        const n = Math.ceil(length / 1.5);
        for (let k = 1; k <= n; k++) {
          const d = length * k / n;
          if (best && d > best.distance + 1.5) break;
          const p = b.at.clone().addScaledVector(dir, d);
          if (world.terrain.height(p.x, p.z) < p.y || world.space.floor(p.x, p.z, p.y) < p.y) continue;
          const back = length / n / 2;
          if (!best || d - back < best.distance) best = { distance: Math.max(0, d - back), point: p.addScaledVector(dir, -back), face: { normal: new THREE.Vector3(0, 1, 0) }, object: this.grid.ground };
          break;
        }
      }
      const reach = best ? best.distance : length;
      if (b.by === 'me' && match.equipment?.others.size) match.equipment.shot(b.at, dir, reach);
      if (b.by && match.fun) {   // Hühner lassen sich abschießen. shortcut: nur die eigene Kopie; bei fremden Hühnern knallt es erst, wenn der Besitzer es meldet
        for (const p of this.ctx.projectiles().list) if (p.cfg.walk && p.by && passes(b.at, dir, reach, { x: p.at.x, y: p.at.y - 0.8, z: p.at.z }, 0.4)) p.fuse = 0;
      }
      if (b.by === 'me') {
        for (const [id, remote] of net.remotes) {
          const at = remote.group.position;
          if (id === b.hit || at.y < -50 || !passes(b.at, dir, reach, at, 1.5)) continue;
          remote.group.updateMatrixWorld(true);
          for (const found of this.ray.intersectObjects(remote.figure.meshes, false)) {
            const { zone } = found.object.userData;
            if (!zone || found.distance > reach) continue;
            if (!best || found.distance < best.distance) best = { distance: found.distance, point: found.point, foe: id, zone };
            break;
          }
        }
      } else if (b.by) {
        for (const foe of this.ctx.bots().enemies(b.by)) {
          if (foe.id === b.hit || !passes(b.at, dir, reach, foe.at, 1.5)) continue;
          const body = this.ctx.bots().bodyHit(b.at, dir, foe);
          if (!body || body.t > (best ? best.distance : length)) continue;
          const point = b.at.clone().addScaledVector(dir, body.t);
          best = { distance: body.t, point, foe, zone: body.head ? 1 : zoneAt(point, foe, dir) };
        }
      }
      return best;
    }

    /** Flak und MAYHEM-Ereignis EXPLOSIVE BULLETS: jeder Einschlag knallt. */
    pop(b, at) {
      const { match, explosions, sound, camera } = this.ctx;
      const cfg = b.gun.burst || (match.party && match.party.id === 'ammo' && POP);   // burst: Sprenggranaten der Flak
      if (!cfg) return false;
      if (this.popped && b.age < 0.2 && performance.now() - this.popped < 50) return true;   // Minigun: nicht jede Kugel einzeln
      this.popped = performance.now();
      explosions.spawn(at, new THREE.Vector3(0, 1, 0), cfg);
      sound.place(at, () => sound.explosion(at.distanceTo(camera.position) + 45));
      if (b.by === 'me') match.blast(at, cfg, cfg.damage, b.gun.id);
      else if (b.by) this.ctx.bots().blast(b.by, at, cfg, cfg.damage, b.gun.id);
      return true;
    }

    /** Körpertreffer. Schwere Kugeln gehen durch und fliegen mit halber Kraft weiter. */
    wound(b, hit, dir) {
      const { match, blood } = this.ctx;
      const { gun } = b;
      const damage = gun.damage * b.v.length() / gun.velocity;
      blood(hit.point, dir);
      this.pop(b, hit.point);
      if (b.by === 'me') match.shoot(hit.foe, gun, hit.zone === 1, dir, damage, hit.zone);
      else this.ctx.bots().strike(b.by, hit.foe, damage, hit.zone === 1, match.pelletPush(gun, dir), gun.id, hit.zone);
      if (gun.pen < 40) return null;
      b.hit = b.by === 'me' ? hit.foe : hit.foe.id;
      b.v.multiplyScalar(0.55);
      return {};
    }

    /** Wand, Boden oder Schild: durchschlagen, abprallen oder stecken bleiben. */
    strike(b, hit, dir) {
      const { vehicles, sound, camera, match, net } = this.ctx;
      const { gun } = b;
      const { vehicle } = hit.object.userData;
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      const near = hit.point.distanceTo(camera.position) < 110;
      if (near) this.ctx.impact(hit, gun.damage > 100);
      if (vehicle) {
        if (b.by) vehicles.hit(vehicle, gun.damage * (gun.vehicle || vehicle.cfg.bullet), b.by === 'me' ? vehicles.me : b.by.id, gun.id);
        return null;
      }
      const { barrel } = hit.object.userData;
      if (barrel) { if (b.by) match.hazards.shot(barrel, b.by === 'me' ? net.peer.id : b.by.id); return null; }
      const { beacon } = hit.object.userData;
      if (beacon && b.by) { match.mountain.lights.shot(beacon); return null; }
      const { toy } = hit.object.userData;
      if (toy) { if (b.by) match.toys.shot(toy, b.by === 'me' ? net.peer.id : b.by.id, dir, gun.damage); return null; }
      if (this.pop(b, hit.point)) return null;
      const material = FPS.milsim.materialOf(hit.object);
      if (material && b.wall > 0) {
        // Dicke: vom weitesten Punkt, den die Kugel schaffen könnte, zurück auf dasselbe Bauteil schauen
        const most = Math.min(3, b.wall * (b.v.length() / gun.velocity) / material.resist);
        this.ray.set(hit.point.clone().addScaledVector(dir, most), dir.clone().negate());
        this.ray.far = most;
        const back = this.ray.intersectObject(hit.object, false)[0];
        if (back) {
          const thick = most - back.distance;
          b.v.multiplyScalar(1 - 0.55 * thick / most);
          b.v.addScaledVector(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), b.v.length() * 0.012);
          b.wall -= thick * material.resist;
          b.at.copy(back.point).addScaledVector(dir, 0.004);
          if (near) this.ctx.impact(back, false);
          return { length: 6 };   // der Rest dieses Frames reicht für ein kurzes Stück dahinter
        }
      }
      const graze = -dir.dot(normal);
      if (graze < 0.24 && !gun.pellets && Math.random() < 0.4) {
        b.v.addScaledVector(normal, -2 * b.v.dot(normal)).multiplyScalar(rand(0.3, 0.55));
        b.v.addScaledVector(new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1)), b.v.length() * 0.08);
        b.at.addScaledVector(normal, 0.02);
        b.wall = 0;
        if (near) sound.place(hit.point, () => sound.ricochet(hit.point.distanceTo(camera.position)));
        return { length: 4 };
      }
      return null;
    }

    /** Kugel fliegt knapp an einem feindlichen Bot vorbei. */
    scare(b, bot, dir, length) {
      const id = b.by === 'me' ? this.ctx.net.peer.id : b.by.id;
      if (bot.dead > 0 || bot.id === id || (b.scared && b.scared.has(bot)) || this.ctx.bots().friends(bot.id, id) || !passes(b.at, dir, length, bot.player.position, 2.6)) return;
      (b.scared ||= new Set()).add(bot);
      this.ctx.bots().tactics.suppress(bot, clamp(b.gun.damage / 58, 0.3, 2) * 0.13 * (b.gun.pin || 1), b.from);
    }

    /** Fremde Kugel nahe am Kopf: Überschallknall und Unterdrückung. */
    pass(b, dir, length) {
      if (b.by) for (const bot of this.ctx.bots().list) this.scare(b, bot, dir, length);
      if (b.heard || b.by === 'me') return;
      const { camera, sound, rig, match, net } = this.ctx;
      if (b.by && net.peer && this.ctx.bots().friends(b.by.id, net.peer.id)) return;
      const to = camera.position.clone().sub(b.at);
      const along = clamp(to.dot(dir), 0, length);
      const gap = to.addScaledVector(dir, -along).length();
      const { radius, gain } = CFG.suppression;
      if (gap > radius || (b.age < 0.03 && along < 5)) return;
      b.heard = true;
      sound.crack(gap, b.v.length() > 343);
      if (!this.ctx.playing() || match.dead > 0) return;
      const power = (1 - gap / radius) * clamp(b.gun.damage / 58, 0.5, 2) * (b.gun.pin || 1);
      FPS.suppression = Math.min(1, FPS.suppression + gain * power * FPS.milsim.role.suppress);
      rig.addShake(0.1 + 0.18 * power);
    }
  }

  /** Kommt die Strecke dem Körper bei at näher als r? */
  function passes(from, dir, length, at, r) {
    const x = at.x - from.x, y = at.y + 0.9 - from.y, z = at.z - from.z;
    const t = clamp(x * dir.x + y * dir.y + z * dir.z, 0, length);
    return Math.hypot(x - dir.x * t, y - dir.y * t, z - dir.z * t) < r;
  }

  // Selbsttest: Fall und Flugzeit stimmen, Holz wird durchschlagen, Ziegel hält die MP5 auf, Zonen passen.
  {
    const solids = [];
    const wall = (x, color, thick) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(6, 6, thick), FPS.util.flat(color));
      mesh.position.set(x, 1.5, -20);
      mesh.updateMatrixWorld(true);
      solids.push(mesh);
    };
    wall(0, 0x8a6a45, 0.1);
    wall(20, 0x9a5a45, 0.4);
    const none = () => {};
    const sim = new Ballistics({
      world: { solids, terrain: null, root: 1 }, net: { remotes: new Map(), peer: null }, match: { dead: 1 }, camera: { position: new THREE.Vector3(0, 500, 0) }, bots: () => ({ list: [], enemies: () => [], friends: () => false }),
      vehicles: null, tracers: { spawn: none }, impact: none, blood: none, sound: { crack: none, ricochet: none }, rig: { addShake: none }, playing: () => false
    });
    const shoot = (id, x, y, reach) => {   // Höhe über der Schusslinie, sobald die Kugel reach Meter weit ist
      sim.list = [];
      sim.fire({ gun: FPS.milsim.GUNS[id], origin: new THREE.Vector3(x, y, 0), dir: new THREE.Vector3(0, 0, -1), by: 'me' });
      const b = sim.list[0];
      let t = 0;
      while (sim.list.length && -b.at.z < reach && t < 2) { sim.update(1 / 240); t += 1 / 240; }
      return { alive: sim.list.length > 0, dy: b.at.y - y, t, b };
    };
    const half = FPS.CONFIG.arena.half;
    FPS.CONFIG.arena.half = 400;
    const far = shoot('ar15', -60, 1.5, 300), zero = shoot('ar15', -60, 1.5, 100);
    console.assert(far.alive && far.dy < -0.2 && far.dy > -0.9 && far.t > 0.33 && far.t < 0.5 && Math.abs(zero.dy) < 0.06, 'ballistics: drop', far.dy, far.t, zero.dy);
    const wood = shoot('ar15', 0, 1.5, 40);
    console.assert(wood.alive && wood.b.v.length() < 850, 'ballistics: through wood');
    console.assert(!shoot('smg', 20, 1.5, 40).alive && shoot('sniper', 20, 1.5, 40).alive === false, 'ballistics: brick stops');
    FPS.CONFIG.arena.half = half;
    const foe = { at: new THREE.Vector3(), height: 1.8 }, z = new THREE.Vector3(0, 0, -1), p = (x, y) => new THREE.Vector3(x, y, 0);
    console.assert(zoneAt(p(0, 1.3), foe, z) === 2 && zoneAt(p(0.3, 1.3), foe, z) === 3 && zoneAt(p(0, 0.4), foe, z) === 4 && zoneAt(p(0, 0.95), foe, z) === 5, 'ballistics: zones');
  }

  FPS.Ballistics = Ballistics;
})();
