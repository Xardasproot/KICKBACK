// REALISTIC: SABOTAGE – Runden wie ONE LIFE (onelife.js), dazu zwei Munitionslager: Angreifer legen eine Ladung, Verteidiger entschärfen.
// Rot greift in ungeraden Runden an, Blau in geraden. Gelegt und entschärft meldet, wer es tut; das Rundenende bestimmt der Host.
(() => {
  const CFG = FPS.CONFIG.milsim.sabotage;
  const { flat, rand } = FPS.util;
  /** Rundensieger: null = läuft noch. charge: null | 'live' | 'boom' | 'safe'. */
  const judge = (alive, attack, charge, late) => {
    const defend = 1 - attack;
    if (charge === 'boom') return attack;
    if (charge === 'safe') return defend;
    if (!alive[defend]) return attack;
    if (charge === 'live') return null;   // auch ohne Angreifer muss noch entschärft werden
    return !alive[attack] || late ? defend : null;
  };
  console.assert(judge([0, 2], 0, 'live', true) === null && judge([0, 2], 0, null, false) === 1 && judge([1, 1], 1, null, true) === 0
    && judge([2, 0], 1, 'live', false) === null && judge([2, 0], 0, null, false) === 0 && judge([0, 3], 0, 'boom', false) === 0, 'sabotage: judge');

  class Sabotage {
    /** ctx: { scene, world, net, match, player, bots(), artillery, sound } */
    constructor(ctx) {
      this.ctx = ctx;
      this.sites = [];
      this.reset();
    }

    get active() { return this.ctx.match.mode === 'sab'; }
    /** Angreifendes Team dieser Runde. */
    get attack() { return (this.ctx.match.rounds.round + 1) % 2; }
    get mine() { const { match, net } = this.ctx; return match.teamOf(net.peer.id); }

    reset() { Object.assign(this, { charge: null, at: 0, time: 0, work: 0, beep: 0, prompt: '' }); if (this.bomb) this.bomb.visible = false; }

    clear() {
      const { colliders, solids, space } = this.ctx.world;
      const take = (list, v) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); };   // nach einem Mapwechsel sind sie schon weg
      for (const s of this.sites) { s.mesh.removeFromParent(); take(colliders, s.box); s.mesh.children.forEach((m) => take(solids, m)); }
      if (this.sites.length) space.refresh();   // erkennt Änderungen nur an der Anzahl
      if (this.bomb) this.bomb.removeFromParent();
      this.sites = [];
      this.bomb = null;
      this.reset();
    }

    /** Neue Runde: Lager beim jetzt verteidigenden Team aufstellen. */
    begin() {
      this.clear();
      if (!this.active) return;
      const { world, scene, match } = this.ctx;
      const base = match.missions.base(1 - this.attack), half = FPS.CONFIG.arena.half;
      const s = Math.sign(base.z) || 1;
      this.sites = [-1, 1].map((side, i) => {
        const at = this.free(side * s * half * 0.36, base.z * 0.42);
        const mesh = depot('AB'[i]);
        mesh.position.copy(at);
        scene.add(mesh);
        const box = new THREE.Box3(new THREE.Vector3(at.x - 1.3, at.y, at.z - 1), new THREE.Vector3(at.x + 1.3, at.y + 1.2, at.z + 0.45));
        mesh.updateMatrixWorld(true);
        return { name: 'AB'[i], at, mesh, box };
      });
      for (const { box, mesh } of this.sites) {
        world.colliders.push(box);
        world.solids.push(...mesh.children.filter((m) => m !== mesh.userData.mark));
      }
      this.bomb = charge();
      scene.add(this.bomb);
      this.pick = Math.random() < 0.5 ? 0 : 1;   // Ziel der Bots; nur der Host hat welche
      match.log(this.mine === this.attack ? 'YOU ATTACK: BLOW UP DEPOT A OR B' : 'YOU DEFEND DEPOT A AND B', true);
    }

    /** Freier Platz am Boden in der Nähe, bei allen Spielern derselbe. */
    free(x, z) {
      const { space, terrain, colliders, mgs, guns } = this.ctx.world;
      const { deck = 2.4 } = FPS.MAPS[this.ctx.world.mapId];
      for (let n = 0; n < 500; n++) {
        const a = n * 2.4, r = Math.sqrt(n) * 1.1, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        const y = terrain ? space.floor(px, pz) : space.ground(px, deck, pz);
        if (y < -5) continue;   // Meer
        const level = [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]].every(([dx, dz]) => Math.abs((terrain ? space.floor(px + dx, pz + dz) : space.ground(px + dx, y + 0.9, pz + dz)) - y) < 0.7);
        if (!level || [...mgs, ...guns].some((g) => Math.hypot(g[0] - px, g[2] - pz) < 5)) continue;
        if (!colliders.some((b) => b.max.y > y + 0.3 && b.min.y < y + 2.2 && b.max.x > px - 2 && b.min.x < px + 2 && b.max.z > pz - 2 && b.min.z < pz + 2)) return new THREE.Vector3(px, y, pz);
      }
      return new THREE.Vector3(x, space.ground(x, 30, z), z);
    }

    // ---------- Netz ----------
    receive(id, msg) {
      // trust boundary: nur wer im richtigen Team lebt und am Lager steht
      const { net, match } = this.ctx, r = net.remotes.get(id);
      const k = msg.k;
      if (!this.active || match.rounds.pause > 0 || !r || ![0, 1].includes(k) || !this.sites[k] || r.target.distanceTo(this.sites[k].at) > CFG.reach * 3) return;
      if (msg.n === 1 && match.teamOf(id) === this.attack && !this.charge) this.planted(id, k);
      if (msg.n === 2 && match.teamOf(id) !== this.attack && this.charge === 'live' && k === this.at) this.defused(id);
    }

    planted(id, k) {
      const { match, sound } = this.ctx;
      Object.assign(this, { charge: 'live', at: k, time: CFG.fuse, beep: 0 });
      this.bomb.position.copy(this.sites[k].at).add(new THREE.Vector3(0, 0, 1.25));
      this.bomb.visible = true;
      match.announce(`CHARGE PLANTED AT ${this.sites[k].name}`);
      match.log(`${match.missions.name(id)} PLANTED THE CHARGE`);
      sound.siren();
    }

    defused(id) {
      const { match, sound } = this.ctx;
      this.charge = 'safe';
      match.announce('CHARGE DEFUSED');
      match.log(`${match.missions.name(id)} DEFUSED THE CHARGE`);
      sound.streakReady();
    }

    /** Meldung des Hosts: Runde vorbei. War die Ladung scharf und hat der Angreifer gewonnen, ist sie hochgegangen. */
    over(winner) { if (this.charge === 'live' && winner === this.attack && this.time < 3) this.boom(); }

    boom() {
      const { artillery, match } = this.ctx;
      if (this.charge === 'boom') return;
      this.charge = 'boom';
      const { at, mesh } = this.sites[this.at];
      this.bomb.visible = mesh.visible = false;
      for (let i = 0; i < 6; i++) artillery.drop(at.clone().add(new THREE.Vector3(i ? Math.cos(i * 1.26) * 5 : 0, 0, i ? Math.sin(i * 1.26) * 5 : 0)), 0.05 + i * 0.13, 'wild');
      match.announce(`DEPOT ${this.sites[this.at].name} DESTROYED`);
    }

    // ---------- Jeden Frame ----------
    /** Taste halten: legen oder entschärfen (vor der Bewegung, nur solange man lebt). */
    control(dt, input) {
      this.prompt = '';
      const { player, match, net } = this.ctx;
      if (!this.active || match.rounds.pause > 0 || this.charge === 'safe' || this.charge === 'boom') { this.work = 0; return; }
      const attacker = this.mine === this.attack;
      const k = this.sites.findIndex((s) => s.at.distanceTo(player.position) < CFG.reach);
      if (k < 0 || (attacker ? this.charge : this.charge !== 'live' || k !== this.at)) { this.work = 0; return; }
      const key = FPS.keys.name('KeyF');
      this.prompt = attacker ? `HOLD ${key} · PLANT CHARGE` : `HOLD ${key} · DEFUSE`;
      if (!input.keys.has('KeyF') || ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((c) => input.down(c))) { this.work = 0; return; }   // wer losläuft, bricht ab
      this.prompt = attacker ? 'PLANTING' : 'DEFUSING';
      input.fire = input.firePressed = false;
      this.work += dt;
      if (this.work < (attacker ? CFG.plant : CFG.defuse)) return;
      this.work = 0;
      net.event({ e: 'charge', n: attacker ? 1 : 2, k });
      net.score += CFG.points;
      if (attacker) this.planted(net.peer.id, k); else this.defused(net.peer.id);
    }

    get progress() { return this.work / (this.mine === this.attack ? CFG.plant : CFG.defuse); }

    update(dt) {
      if (!this.active) { if (this.sites.length) this.clear(); return; }
      const { camera, sound, net, match } = this.ctx;
      for (const s of this.sites) {
        const mark = s.mesh.userData.mark;
        mark.quaternion.copy(camera.quaternion);
        mark.scale.setScalar(FPS.util.clamp(s.at.distanceTo(camera.position) / 14, 0.4, 5));
      }
      if (match.rounds.pause > 0 || match.ending > 0) return;
      if (this.charge === 'live') {
        this.time -= dt;
        if ((this.beep -= dt) <= 0) {
          this.beep = Math.max(0.12, this.time / CFG.fuse);
          sound.bombBeep(this.bomb.position.distanceTo(camera.position));
          this.bomb.userData.lamp.visible = !this.bomb.userData.lamp.visible;
        }
        if (this.time <= 0) this.boom();
      }
      if (net.hosting) this.bots(dt);
    }

    judge(alive, late) { return judge(alive, this.attack, this.charge, late); }

    // ---------- Bots ----------
    bots(dt) {
      const { match } = this.ctx;
      for (const bot of this.ctx.bots().list) {
        const attacker = match.teamOf(bot.id) === this.attack;
        const k = attacker ? this.pick : this.at, s = this.sites[k];
        const busy = !(bot.dead > 0) && (attacker ? !this.charge : this.charge === 'live') && bot.player.position.distanceTo(s.at) < CFG.reach && !(bot.target && bot.seen > 0.2);
        bot.work = busy ? (bot.work || 0) + dt : 0;
        if (busy) bot.input.keys.add('KeyC');
        if (bot.work < (attacker ? CFG.plant : CFG.defuse)) continue;
        bot.work = 0;
        bot.goal = null;
        bot.score += CFG.points;
        this.ctx.bots().relay(bot, { e: 'charge', n: attacker ? 1 : 2, k });
        if (attacker) this.planted(bot.id, k); else this.defused(bot.id);
        for (const b of this.ctx.bots().list) if (!b.climbing) b.goal = null;   // neue Lage, neue Aufträge
      }
    }

    /** Auftrag für einen Bot, null = Modus läuft nicht. */
    goal(bot) {
      if (!this.active || this.sites.length < 2) return null;
      const { match } = this.ctx, { nav, list } = this.ctx.bots();
      const attacker = match.teamOf(bot.id) === this.attack;
      const mates = list.filter((b) => !(b.dead > 0) && match.teamOf(b.id) === match.teamOf(bot.id));
      const live = this.charge === 'live';
      const { at } = this.sites[live ? this.at : attacker ? this.pick : list.indexOf(bot) % 4 < 2 ? 0 : 1];
      const worker = attacker ? !live : live;
      if (worker && !mates.some((b) => b !== bot && b.goal && b.goal.worker)) return { at: nav.near(at.x + 0.9, at.y, at.z + 1.6), worker: true, wait: attacker ? CFG.plant + 3 : CFG.defuse + 3, hurry: 60 };
      // die anderen sichern ringsum
      const a = rand(0, Math.PI * 2), r = rand(4, attacker && !live ? 12 : 17);
      return { at: nav.near(at.x + Math.cos(a) * r, at.y, at.z + Math.sin(a) * r), wait: attacker ? rand(2, 5) : rand(6, 14), face: Math.atan2(-Math.cos(a), -Math.sin(a)), hurry: 40 };
    }

    // ---------- Anzeige ----------
    get text() {
      return ` · ${['RED', 'BLUE'][this.mine]}, ${this.mine === this.attack ? 'ATTACK' : 'DEFEND'}${this.charge === 'live' ? `\nCHARGE AT ${this.sites[this.at].name}: ${Math.max(0, Math.ceil(this.time))}s` : ''}`;
    }

    get lines() { return this.active ? this.sites.map((s) => `\nDEPOT ${s.name}    ${this.ctx.match.missions.where(s.at)}`).join('') : ''; }
  }

  /** Munitionslager mit Buchstabe darüber. */
  function depot(name) {
    const g = new THREE.Group();
    const add = (geometry, color, x, y, z, turn = 0) => { const m = new THREE.Mesh(geometry, flat(color)); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = true; g.add(m); };
    for (const [x, y, turn] of [[-0.75, 0.3, 0.1], [0.75, 0.3, -0.08], [0, 0.9, 0.2]]) { add(new THREE.BoxGeometry(1.3, 0.6, 0.8), 0x55603c, x, y, 0, turn); add(new THREE.BoxGeometry(1.32, 0.1, 0.82), 0xd1a63a, x, y + 0.08, 0, turn); }
    for (const x of [-1.2, -0.7, 1.2]) add(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 9), 0x8a2f22, x, 0.45, -0.85);
    g.userData.mark = sign(name);
    g.add(g.userData.mark);
    return g;
  }

  /** Schild, das man durch Wände sieht. */
  function sign(name) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#000b'; pen.fillRect(4, 4, 56, 56);
    pen.strokeStyle = pen.fillStyle = '#ffd32a'; pen.lineWidth = 4; pen.strokeRect(5, 5, 54, 54);
    pen.font = 'bold 44px Bahnschrift, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(name, 32, 35);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false, fog: false }));
    mark.position.y = 2.7;
    mark.renderOrder = 5;
    return mark;
  }

  function charge() {
    const g = new THREE.Group();
    const add = (geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); g.add(m); return m; };
    for (const x of [-0.14, 0, 0.14]) add(new THREE.BoxGeometry(0.12, 0.2, 0.4), flat(0xb8a06a), x, 0.1, 0);
    add(new THREE.BoxGeometry(0.26, 0.08, 0.2), flat(0x1b1c1f), 0, 0.24, 0);
    g.userData.lamp = add(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 0.08, 0.31, 0);
    g.visible = false;
    return g;
  }

  Sabotage.sign = sign;
  FPS.Sabotage = Sabotage;
})();
