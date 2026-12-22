// REALISTIC: CONVOY – Rot bringt einen Lastwagen quer über die Map, Blau hält ihn auf. Mit Begleitung fährt er zügig, allein kriecht er, und wo ein Blauer steht, hält er.
// Fahrt und Uhr rechnet der Host, die anderen fahren zwischen seinen Meldungen weiter.
(() => {
  const CFG = FPS.CONFIG.milsim.convoy;
  const { flat, clamp, rand } = FPS.util;
  const CELL = 2;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /** Billigster Weg durch ein N × N-Raster (8 Nachbarn): Felder von a nach b. cost(c) ≥ 1, Infinity = gesperrt. */
  function route(N, cost, a, b) {
    const far = new Float64Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1);
    const heap = [[0, a]];
    far[a] = 0;
    const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
    while (heap.length) {
      const [d, c] = heap[0], tail = heap.pop();
      if (heap.length) {
        heap[0] = tail;
        for (let i = 0; ;) {
          let k = i;
          for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[k][0]) k = q;
          if (k === i) break;
          swap(i, k); i = k;
        }
      }
      if (c === b) break;
      if (d > far[c]) continue;
      const ci = c % N, cj = (c - ci) / N;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj, n = j * N + i;
        if ((!di && !dj) || i < 0 || j < 0 || i >= N || j >= N) continue;
        const t = d + (di && dj ? 1.414 : 1) * cost(n, c);
        if (!(t < far[n])) continue;
        far[n] = t; from[n] = c;
        heap.push([t, n]);
        for (let q = heap.length - 1; q > 0;) { const up = (q - 1) >> 1; if (heap[up][0] <= heap[q][0]) break; swap(q, up); q = up; }
      }
    }
    const path = [b];
    while (path[0] !== a && from[path[0]] >= 0) path.unshift(from[path[0]]);
    return path;
  }
  {
    const wall = (n) => (n % 5 === 2 && n !== 22 ? Infinity : 1);   // 5 × 5, Mauer in Spalte 2 mit Lücke ganz unten
    const p = route(5, wall, 0, 4);
    console.assert(p[0] === 0 && p[p.length - 1] === 4 && p.includes(22), 'convoy: route');
  }

  class Convoy {
    /** ctx: { scene, world, net, match, player, bots(), sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.truck = null;
    }

    get active() { return this.ctx.match.mode === 'convoy' && !!this.truck; }
    get host() { const { session } = this.ctx.net; return session.local || session.mode === 'host'; }
    get mine() { const { match, net } = this.ctx; return match.teamOf(net.peer.id); }

    clear() {
      if (!this.truck) return;
      const { solids } = this.ctx.world;
      this.truck.removeFromParent();
      for (const m of this.truck.children) { const i = solids.indexOf(m); if (i >= 0) solids.splice(i, 1); }
      this.truck = null;
    }

    start() {
      this.clear();
      const { scene, world, match } = this.ctx;
      if (match.mode !== 'convoy') return;
      this.points = this.plan();
      this.marks = [0];
      for (let i = 1; i < this.points.length; i++) this.marks.push(this.marks[i - 1] + Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].z - this.points[i - 1].z));
      this.length = this.marks[this.marks.length - 1];
      this.pace = clamp(this.length / CFG.ride, 0.9, 3.4);
      Object.assign(this, { s: 0, v: 0, time: CFG.time, stage: 0, state: 'CRAWLING', sync: 0, supply: 0, spoke: -99, sound: 0 });
      this.truck = lorry();
      this.truck.traverse((m) => { if (m.isMesh && m !== this.truck.userData.mark) { m.userData.roll = true; world.solids.push(m); } });
      const at = this.at(0), next = this.at(3);
      this.yaw = Math.atan2(at.x - next.x, at.z - next.z);
      scene.add(this.truck);
      this.pose(1);
      match.log(this.mine === 0 ? 'STAY WITH THE TRUCK – ALONE IT ONLY CRAWLS · IT CARRIES AMMO' : 'STOP THE TRUCK – STAND NEXT TO IT AND KILL THE ESCORT', true);
    }

    /** Strecke von der roten zur blauen Seite. Häuser und Mauern sind teuer, das Meer gesperrt. Bei allen Spielern gleich. */
    plan() {
      const { world, match } = this.ctx;
      const { space, terrain } = world;
      const half = FPS.CONFIG.arena.half - 6, N = Math.floor(half * 2 / CELL);
      const X = (c) => (c % N + 0.5) * CELL - half, Z = (c) => (Math.floor(c / N) + 0.5) * CELL - half;
      const cell = (x, z) => clamp(Math.floor((z + half) / CELL), 0, N - 1) * N + clamp(Math.floor((x + half) / CELL), 0, N - 1);
      const { deck = 2, sea } = FPS.MAPS[world.mapId];
      const gap = sea ? 1.2 : 1.7;   // auf der Bohrinsel geht es eng zu
      const ys = new Map(), base = new Map();
      const y = (c) => { if (!ys.has(c)) ys.set(c, terrain ? space.floor(X(c), Z(c)) : space.ground(X(c), deck, Z(c))); return ys.get(c); };
      const own = (c) => {
        if (base.has(c)) return base.get(c);
        const x = X(c), z = Z(c), h = y(c);
        const walls = space.near(x - gap, z - gap, x + gap, z + gap).filter((b) => b.max.y > h + 1 && b.min.y < h + 2.6).length;
        const v = h < -5 ? Infinity : 1 + Math.min(walls, 3) * 45;
        base.set(c, v);
        return v;
      };
      const a = match.missions.base(0).multiplyScalar(0.92);
      let b = match.missions.base(1).multiplyScalar(0.92);
      if (a.distanceTo(b) < 30) b = a.clone().multiplyScalar(-1);
      let points = route(N, (n, from) => own(n) + Math.min(400, Math.max(0, Math.abs(y(n) - y(from)) - 0.7) * 25), cell(a.x, a.z), cell(b.x, b.z)).map((c) => ({ x: X(c), z: Z(c) }));
      for (let k = 0; k < 3; k++) points = points.flatMap((p, i) => {   // Ecken abrunden
        const q = points[i + 1];
        if (!q) return [p];
        const cut = (t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
        return i ? [cut(0.25), cut(0.75)] : [p, cut(0.25), cut(0.75)];
      });
      return points;
    }

    /** Punkt der Strecke nach s Metern. */
    at(s) {
      s = clamp(s, 0, this.length);
      let i = 1;
      while (i < this.marks.length - 1 && this.marks[i] < s) i++;
      const t = (s - this.marks[i - 1]) / Math.max(1e-6, this.marks[i] - this.marks[i - 1]);
      const p = this.points[i - 1], q = this.points[i];
      return new THREE.Vector3(p.x + (q.x - p.x) * t, 0, p.z + (q.z - p.z) * t);
    }

    height(x, z) {
      const { space, terrain, mapId } = this.ctx.world;
      return terrain ? space.floor(x, z) : space.ground(x, FPS.MAPS[mapId].deck ?? 2, z);
    }

    /** Lastwagen auf die Strecke stellen, blend 0..1 = wie schnell er der Straße folgt. */
    pose(blend) {
      const { position } = this.truck, p = this.at(this.s), ahead = this.at(this.s + 2.5), behind = this.at(this.s - 2.5);
      this.yaw += wrap(Math.atan2(behind.x - ahead.x, behind.z - ahead.z) - this.yaw) * blend;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const front = this.height(p.x - sin * 2, p.z - cos * 2), back = this.height(p.x + sin * 2, p.z + cos * 2);
      const y = Math.max(this.height(p.x, p.z), (front + back) / 2);   // über Gräben rollt er hinweg
      position.set(p.x, position.y + (y - position.y) * blend, p.z);
      this.truck.rotation.set(clamp(Math.atan2(front - back, 4), -0.4, 0.4) * blend + this.truck.rotation.x * (1 - blend), this.yaw, 0, 'YXZ');
    }

    /** Lebende nahe am Lastwagen: [Rote, Blaue]. */
    crowd() {
      const { net, match, player } = this.ctx;
      const at = this.truck.position, n = [0, 0];
      const add = (id, p) => { const team = match.teamOf(id); if (Math.abs(p.y - at.y) < 4 && Math.hypot(p.x - at.x, p.z - at.z) < (team ? CFG.block : CFG.escort)) n[team]++; };
      if (!(match.dead > 0)) add(net.peer.id, player.position);
      for (const [id, r] of net.remotes) if (r.target.y > -50) add(id, r.target);
      return n;
    }

    receive(msg) {
      // trust boundary: kommt nur vom Host (net.js), trotzdem nur Zahlen in Grenzen
      if (!this.active || !Array.isArray(msg.a) || msg.a.length !== 4 || !msg.a.every(Number.isFinite)) return;
      const [s, v, time, stage] = msg.a;
      if (stage > this.stage) this.checkpoint(stage);
      Object.assign(this, { s: clamp(s, 0, this.length), v: clamp(v, 0, 6), time, stage: clamp(Math.round(stage), 0, 3), state: ['CRAWLING', 'MOVING', 'BLOCKED'][msg.n] || 'CRAWLING' });
    }

    checkpoint(stage) {
      const { match, sound } = this.ctx;
      match.announce('CHECKPOINT');
      match.log(`THE CONVOY REACHED CHECKPOINT ${stage} OF 2 · +${CFG.bonus} SECONDS`, true);
      sound.streakReady();
    }

    update(dt) {
      if (!this.truck) return;
      const { match, net, player, sound, camera } = this.ctx;
      if (match.mode !== 'convoy') return this.clear();
      const { mark } = this.truck.userData;
      mark.quaternion.copy(this.truck.quaternion).invert().multiply(camera.quaternion);
      mark.scale.setScalar(clamp(this.truck.position.distanceTo(camera.position) / 14, 0.5, 5));
      if (match.ending > 0) return;
      if (this.host) this.drive(dt); else { this.time -= dt; }
      this.s = Math.min(this.length, this.s + this.v * dt);
      this.pose(1 - Math.exp(-3 * dt));
      for (const w of this.truck.userData.wheels) w.rotation.x -= this.v * dt / 0.5;
      this.push(player);
      if (net.session.local) for (const b of this.ctx.bots().list) if (!(b.dead > 0)) this.push(b.player);
      if ((this.sound -= dt) <= 0) { this.sound = 0.4; sound.diesel(this.truck.position.distanceTo(camera.position), this.v / this.pace); }
      // Rot füllt am Lastwagen nach
      if (this.mine === 0 && !(match.dead > 0) && (this.supply -= dt) <= 0 && player.position.distanceTo(this.truck.position) < 4.5) { this.supply = CFG.supply; match.soldier.resupply(); }
    }

    drive(dt) {
      const { match, net } = this.ctx;
      const [red, blue] = this.crowd();
      this.state = blue ? 'BLOCKED' : red ? 'MOVING' : 'CRAWLING';
      const want = this.state === 'MOVING' ? this.pace * Math.min(1.5, 1 + (red - 1) * 0.17) : this.state === 'CRAWLING' ? this.pace * CFG.creep : 0;
      this.v += clamp(want - this.v, -4 * dt, 1.2 * dt);
      this.time -= dt;
      if (this.stage < 2 && this.s > this.length * (this.stage + 1) / 3) { this.time = Math.max(0, this.time) + CFG.bonus; this.checkpoint(++this.stage); }
      if ((this.sync -= dt) <= 0) {
        this.sync = 0.5;
        net.event({ e: 'convoy', a: [this.s, this.v, this.time, this.stage].map((v) => Math.round(v * 100) / 100), n: ['CRAWLING', 'MOVING', 'BLOCKED'].indexOf(this.state) });
      }
      if (this.s >= this.length - 0.5) return match.finish('RED TEAM');
      if (this.time <= 0 && !red) match.finish('BLUE TEAM');   // Nachspielzeit, solange noch jemand am Lastwagen steht
    }

    /** Der Lastwagen ist fest: wer drinsteht, wird zur Seite geschoben. */
    push(body) {
      const p = body.position, at = this.truck.position;
      if (p.y > at.y + 2.6 || p.y < at.y - 2) return;
      const dx = p.x - at.x, dz = p.z - at.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c, w = 1.55, l = 3.5;
      if (Math.abs(lx) >= w || Math.abs(lz) >= l) return;
      let nx = lx, nz = lz;
      if (w - Math.abs(lx) < l - Math.abs(lz)) nx = Math.sign(lx || 1) * w; else nz = Math.sign(lz || 1) * l;
      const x = at.x + nx * c + nz * s, z = at.z - nx * s + nz * c;
      if (body.fits(x, p.y + 0.1, z)) { p.x = x; p.z = z; }
    }

    /** Einstieg: Rot hinter dem Lastwagen, Blau ein gutes Stück voraus. [x, z, Blick, y] */
    seat(team) {
      const { player } = this.ctx;
      for (let i = 0; i < 40; i++) {
        const s = team ? Math.min(this.length, this.s + CFG.ahead + rand(0, 20)) : Math.max(0, this.s - CFG.behind - rand(0, 10));
        const p = this.at(s), x = p.x + rand(-9, 9), z = p.z + rand(-9, 9), y = this.height(x, z);
        if (y > -5 && player.fits(x, y + 0.05, z)) return [x, z, Math.atan2(x - this.truck.position.x, z - this.truck.position.z), y];
      }
      const { x, z } = this.at(team ? this.length : 0);
      return [x, z, team ? Math.PI : 0, this.height(x, z)];
    }

    /** Auftrag für einen Bot: Rot läuft mit, zwei voraus; Blau lauert an der Strecke oder stellt sich in den Weg. */
    goal(bot) {
      if (!this.active) return null;
      const { nav, list } = this.ctx.bots();
      const red = this.ctx.match.teamOf(bot.id) === 0, n = list.indexOf(bot);
      const scout = red && n % 5 === 4;
      const stop = !red && Math.random() < 0.45;
      const d = red ? (scout ? rand(14, 26) : rand(-4, 6)) : stop ? rand(0, 5) : rand(14, 46);
      const p = this.at(this.s + d), q = this.at(this.s + d + 1), way = Math.atan2(q.x - p.x, q.z - p.z);
      const side = (Math.random() < 0.5 ? -1 : 1) * (red && !scout ? rand(2.4, 5) : stop ? rand(2.2, 4) : rand(4, 18));
      const x = p.x + Math.cos(way) * side, z = p.z - Math.sin(way) * side;
      const at = nav.near(x, this.height(x, z), z);
      return red ? { at, wait: rand(1, 3), hurry: 14, press: !scout }   // press: dranbleiben statt Deckung suchen
        : { at, wait: rand(5, 11), hurry: 40, face: Math.atan2(x - this.truck.position.x, z - this.truck.position.z) };
    }

    get text() {
      const t = Math.max(0, Math.ceil(this.time));
      return ` · ${this.mine ? 'BLUE, STOP THE TRUCK' : 'RED, ESCORT THE TRUCK'}\nCONVOY ${Math.floor(100 * this.s / this.length)}% · ${this.state} · ${t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : 'OVERTIME'}`;
    }

    get lines() { return this.active ? `\nTRUCK      ${this.ctx.match.missions.where(this.truck.position)}` : ''; }
  }

  function lorry() {
    const g = new THREE.Group();
    const add = (geometry, color, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geometry, flat(color)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 10).rotateZ(Math.PI / 2);
    g.userData.wheels = [-1, 1].flatMap((k) => [-2.1, 1.1, 2.3].map((z) => add(wheel, 0x1b1c1f, k * 1, 0.5, z)));
    add(B(1.9, 0.24, 6.4), 0x2b2f34, 0, 0.8, 0);
    add(B(1.8, 0.8, 1.3), 0x55603c, 0, 1.25, -2.6);
    add(B(1.5, 0.5, 0.06), 0x24272b, 0, 1.2, -3.27);
    for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8), 0xffe9a8, k * 0.68, 1.35, -3.28, Math.PI / 2);
    add(B(2.1, 1.35, 1.35), 0x55603c, 0, 1.6, -1.3);
    add(B(1.8, 0.55, 0.05), 0x7fa5ad, 0, 1.95, -1.99);
    add(B(2.3, 0.7, 3.9), 0x4d5736, 0, 1.25, 1.35);
    add(B(2.2, 1.1, 3.7), 0x7d7a55, 0, 2.1, 1.35);                       // Plane
    add(new THREE.CylinderGeometry(1.1, 1.1, 3.7, 9, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0x86835c, 0, 2.6, 1.35).scale.y = 0.35;
    for (const [s, c] of [[1.1, 0.26], [0.26, 1.1]]) add(B(0.04, s, c), 0xe8e3d5, 1.12, 2.1, 1.4);
    const mark = g.userData.mark = FPS.Sabotage.sign('▲');
    mark.position.y = 4;
    g.add(mark);
    return g;
  }

  FPS.Convoy = Convoy;
})();
