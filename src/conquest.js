// Modus CONQUEST: Flaggen einnehmen, Tickets herunterspielen, an eigenen Flaggen einsteigen.
// Modus BREAKTHROUGH: dieselben Flaggen, aber in Abschnitten nacheinander – Rot greift an, Blau verteidigt.
// Der Host rechnet Flaggen und Tickets und schickt den Stand zweimal pro Sekunde; alle zeigen ihn nur an.
(() => {
  const { clamp, flat } = FPS.util;
  const CFG = FPS.CONFIG.conquest;
  const PUSH = FPS.CONFIG.breakthrough;
  const NAMES = ['RED', 'BLUE'];
  const COLORS = [0xff4757, 0x3b8dff];
  const CSS = ['#ff4757', '#3b8dff'];
  const NEUTRAL = 0xe8e3d5;

  /**
   * Eine Flagge weiterrechnen. value: -1 = ganz Rot, 1 = ganz Blau. count: Spieler im Kreis [rot, blau].
   * owner wechselt erst am Anschlag; auf dem Weg dorthin wird sie bei 0 neutral.
   */
  function advance(flag, count, dt) {
    const lead = clamp(count[1] - count[0], -CFG.maxCrew, CFG.maxCrew);
    if (!lead && (count[0] || count[1])) return;   // umkämpft: steht
    const pull = lead ? lead : flag.owner < 0 ? 0 : (flag.owner ? 1 : -1) * 0.5;
    const speed = (0.55 + 0.45 * Math.abs(pull)) / CFG.captureTime;
    const before = flag.value;
    if (pull) flag.value = clamp(flag.value + Math.sign(pull) * speed * dt, -1, 1);
    else flag.value = Math.abs(flag.value) < speed * dt ? 0 : flag.value - Math.sign(flag.value) * speed * dt;
    if (flag.owner >= 0 && Math.sign(flag.value || -before) !== (flag.owner ? 1 : -1)) flag.owner = -1;
    if (flag.value === 1) flag.owner = 1;
    if (flag.value === -1) flag.owner = 0;
  }
  {
    const f = { value: 0, owner: -1 };
    for (let i = 0; i < 400; i++) advance(f, [2, 0], 0.05);
    console.assert(f.owner === 0 && f.value === -1, 'conquest: red captures');
    advance(f, [1, 1], 5);
    console.assert(f.value === -1, 'conquest: contested flag holds');
    for (let i = 0; i < 400 && f.owner === 0; i++) advance(f, [0, 1], 0.05);
    console.assert(f.owner === -1, 'conquest: flag turns neutral first');
  }

  /** Flaggen einer Map; Maps ohne eigene Liste bekommen drei auf der Achse zwischen den Startpunkten. */
  function flagsOf(map) {
    if (map.flags) return map.flags;
    const [zx, zz] = map.zone;
    const [a, b = [-a[0], -a[1]]] = map.spawns;
    return [['A', 0.5, a], ['B', 0, a], ['C', 0.5, b]].map(([name, f, s]) => ({ name, title: `POINT ${name}`, x: zx + (s[0] - zx) * f, z: zz + (s[1] - zz) * f, r: 9 }));
  }

  /** Abschnitt einer Flagge beim Angriff von Rot (Süden, +z) nach Blau: 0, 1 oder 2. */
  const sectorOf = (z, half) => (z > half * PUSH.line ? 0 : z < -half * PUSH.line ? 2 : 1);
  /** Umkämpfter Abschnitt: der erste, in dem Rot noch nicht die Mehrheit der Flaggen hat. Alles erobert: Infinity. */
  const front = (flags) => Math.min(...flags.map((f) => f.sector).filter((s) => flags.reduce((n, f) => n + (f.sector !== s ? 0 : f.owner === 0 ? 1 : -1), 0) <= 0));
  console.assert(front([0, 0, 1].map((owner) => ({ owner, sector: 1 })).concat({ owner: 1, sector: 2 })) === 2 && front([0, 1, 1].map((owner) => ({ owner, sector: 1 }))) === 1, 'conquest: two of three flags open the next sector');
  console.assert(sectorOf(90, 200) === 0 && sectorOf(-2, 200) === 1 && sectorOf(-90, 200) === 2, 'conquest: sectors run south to north');
  console.assert(front([{ owner: 0, sector: 0 }, { owner: 1, sector: 1 }, { owner: 1, sector: 2 }]) === 1 && front([{ owner: 0, sector: 2 }]) === Infinity, 'conquest: front moves on');

  class Conquest {
    /** ctx: { scene, world, net, match, player, bots(), sound, hud } */
    constructor(ctx) {
      this.ctx = ctx;
      this.flags = [];
      this.tickets = [0, 0];
      this.choice = null;       // Name der Flagge, an der man einsteigen will (null = HQ)
      this.root = null;
      this.bar = document.getElementById('conquest');
      this.deploy = document.getElementById('deploy');
      this.marks = document.getElementById('marks');
    }

    get active() { return this.ctx.match.mode === 'conq' || this.push; }
    /** Läuft BREAKTHROUGH? */
    get push() { return this.ctx.match.mode === 'brk'; }
    /** Flaggen, um die gerade gekämpft werden kann. */
    get open() {
      if (!this.push) return this.flags;
      const now = front(this.flags);
      return this.flags.filter((f) => f.sector === now && f.owner !== 0);
    }
    get myTeam() { return this.ctx.match.teamOf(this.ctx.net.peer.id); }

    start() {
      this.stop();
      const { world, scene, net, match } = this.ctx;
      this.root = new THREE.Group();
      scene.add(this.root);
      this.flags = flagsOf(FPS.MAPS[net.map]).map((f) => {
        const y = f.y ?? (world.terrain ? world.space.floor(f.x, f.z) : world.space.ground(f.x, 30, f.z));
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 9, 6), flat(0xd5d9e0));
        const spot = [f.x + (world.terrain ? 3 : 0), f.z];
        const py = world.terrain ? world.space.floor(...spot, y + 2) : y;
        pole.position.set(spot[0], py + 4.5, spot[1]);
        const material = new THREE.MeshStandardMaterial({ color: NEUTRAL, side: THREE.DoubleSide, roughness: 0.9, flatShading: true });
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5, 6, 1).translate(1.35, 0, 0), material);
        cloth.position.set(spot[0], py + 8, spot[1]);
        cloth.castShadow = true;
        // Ring am Boden folgt dem Gelände
        const points = Array.from({ length: 49 }, (_, i) => {
          const a = i / 48 * Math.PI * 2, x = f.x + Math.cos(a) * f.r, z = f.z + Math.sin(a) * f.r;
          return new THREE.Vector3(x, world.space.ground(x, y + 6, z) + 0.25, z);
        });
        const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: NEUTRAL, transparent: true, opacity: 0.8 }));
        this.root.add(pole, cloth, ring);
        const mark = document.createElement('div');
        mark.innerHTML = '<b></b><small></small>';
        mark.firstChild.textContent = f.name;
        this.marks.append(mark);
        const start = this.push ? { value: 1, owner: 1, last: 1, sector: sectorOf(f.z, FPS.CONFIG.arena.half) } : { value: 0, owner: -1 };
        return { ...f, y, ...start, cloth, ring, mark, count: [0, 0] };
      });
      const long = FPS.MAPS[net.map].long || 1;
      this.rate = { ...PUSH, ...FPS.MAPS[net.map].push };   // Werte für BREAKTHROUGH auf dieser Map
      this.rate.reward *= long;
      this.rate.pace /= long;   // doppelte Tickets, dafür fallen die Flaggen halb so schnell: gleich fair, nur länger
      this.tickets = [0, 0].map(() => Math.round((this.push ? this.rate : CFG).tickets * match.length));
      this.full = this.tickets[0];
      this.bleed = 0;
      this.sync = 0;
      this.choice = null;
      this.time = 0;
      this.shown = '';
      this.bar.classList.remove('hidden');
    }

    stop() {
      if (this.root) {
        this.root.removeFromParent();
        this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      this.root = null;
      this.flags = [];
      this.marks.replaceChildren();
      this.bar.classList.add('hidden');
      this.deploy.classList.add('hidden');
    }

    /** Host: ein Spieler ist gestorben. */
    death(id, change = -1) {
      const { net, match } = this.ctx;
      if (net.session.mode !== 'host' || match.ending > 0) return;
      const team = match.teamOf(id);
      if (this.push && team === 1) return;   // Verteidiger haben unbegrenzt Leute
      this.tickets[team] = Math.max(0, this.tickets[team] + change);
    }

    /** Wiederbelebt: das Ticket kommt zurück. */
    refund(id) {
      this.death(id, 1);
    }

    /** Alle Lebenden mit Ort: [ID, Position, Team]. */
    bodies() {
      const { net, match, player } = this.ctx;
      const list = [...net.remotes].filter(([, r]) => r.target.y > -50).map(([id, r]) => [id, r.target, match.teamOf(id)]);
      if (!(match.dead > 0)) list.push([net.peer.id, player.position, this.myTeam]);
      return list;
    }

    inside(flag, at) {
      return Math.hypot(at.x - flag.x, at.z - flag.z) < flag.r && Math.abs(at.y - flag.y) < 9;
    }

    /** Stand vom Host: [Wert × 100, Besitzer] pro Flagge, dann Tickets Rot und Blau. */
    receive(a) {
      const n = this.flags.length;
      if (!Array.isArray(a) || a.length !== n * 2 + 2 || !a.every(Number.isInteger)) return;
      this.flags.forEach((f, i) => {
        f.value = clamp(a[i * 2] / 100, -1, 1);
        this.own(f, a[i * 2 + 1]);
      });
      this.tickets = [Math.max(0, a[n * 2]), Math.max(0, a[n * 2 + 1])];
    }

    /** Besitzerwechsel ansagen; wer im Kreis steht, bekommt Punkte. */
    own(flag, owner) {
      if (flag.last === owner) return;
      const first = flag.last === undefined;
      const before = this.push && front(this.flags);
      flag.last = flag.owner = owner;
      if (this.push && flag.sector < before) { flag.value = -1; return; }   // Rest eines gefallenen Abschnitts
      if (first || (owner !== 0 && owner !== 1)) return;
      const { match, player, net, bots, hud } = this.ctx;
      const mine = owner === this.myTeam;
      match.log(`${NAMES[owner]} captured ${flag.name} – ${flag.title}`);
      const moved = this.push && front(this.flags) !== before;
      match.announce(!moved ? `${flag.name} ${mine ? 'SECURED' : 'LOST'}` : mine ? 'SECTOR TAKEN – PUSH ON' : 'SECTOR LOST – FALL BACK');
      if (this.push && net.session.mode === 'host' && owner === 0) this.tickets[0] += this.rate.reward;
      if (mine && !(match.dead > 0) && this.inside(flag, player.position)) {
        net.score += 2;
        match.earn(2);
        hud.registerHit({ points: 200, killed: false, head: false, kills: 0, label: ' FLAG CAPTURED' });
      }
      if (net.hosting) for (const b of bots().list) if (!(b.dead > 0) && match.teamOf(b.id) === owner && this.inside(flag, b.player.position)) b.score += 2;
    }

    update(dt) {
      if (!this.active) return;
      const { net, match } = this.ctx;
      this.time += dt;
      const bodies = this.bodies();
      for (const f of this.flags) {
        f.count = [0, 0];
        for (const [, at, team] of bodies) if (this.inside(f, at)) f.count[team]++;
      }
      if (net.session.mode === 'host' && !(match.ending > 0)) {
        for (const f of this.open) {
          advance(f, f.count, this.push ? dt * this.rate.pace : dt);
          const o = f.owner;
          f.owner = f.last ?? -1;
          this.own(f, o);
        }
        if (this.push) for (const f of this.flags) if (f.owner !== 0 && f.sector < front(this.flags)) this.own(f, 0);
        // CONQUEST: Wer weniger Flaggen hält, verliert laufend Tickets
        const held = [0, 1].map((t) => this.flags.filter((f) => f.owner === t).length);
        this.bleed += dt;
        if (!this.push && this.bleed >= CFG.bleedTime) {
          this.bleed = 0;
          const lead = held[0] - held[1];
          if (lead) { const t = lead > 0 ? 1 : 0; this.tickets[t] = Math.max(0, this.tickets[t] - Math.ceil(Math.abs(lead) / 2)); }
        }
        this.sync -= dt;
        if (this.sync <= 0) {
          this.sync = 0.5;
          net.event({ e: 'flag', a: [...this.flags.flatMap((f) => [Math.round(f.value * 100), f.owner]), ...this.tickets] });
        }
        const loser = this.tickets[0] <= 0 ? 0 : this.tickets[1] <= 0 ? 1 : -1;
        if (this.push && !this.open.length) match.finish('RED TEAM');
        else if (loser >= 0) match.finish(`${NAMES[1 - loser]} TEAM`);
      }
      for (const f of this.flags) {
        const color = f.owner < 0 ? NEUTRAL : COLORS[f.owner];
        f.cloth.material.color.set(color);
        f.ring.material.color.set(color);
        const p = f.cloth.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(this.time * 5 - p.getX(i) * 2.2) * 0.13 * p.getX(i));
        p.needsUpdate = true;
        f.cloth.geometry.computeVertexNormals();
      }
      this.show();
    }

    // ---------- Einsteigen ----------
    /** Mögliche Einstiegspunkte des eigenen Teams. Verteidiger steigen hinter dem umkämpften Abschnitt ein. */
    options(team = this.myTeam) {
      const { open } = this;
      return [null, ...this.flags.filter((f) => f.owner === team && !(this.push && open.includes(f)))];
    }

    /** Startpunkt [x, z, Blickrichtung, Höhe] an der gewählten Flagge (oder null = HQ). */
    spot(flag, team) {
      if (!flag || !this.options(team).includes(flag)) return null;
      const foes = this.bodies().filter(([, , t]) => t !== team).map(([, at]) => at);
      const { world } = this.ctx;
      let best = null, far = -1;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, r = flag.r * (0.6 + Math.random() * 0.8);
        const x = flag.x + Math.cos(a) * r, z = flag.z + Math.sin(a) * r;
        const y = world.terrain ? world.space.floor(x, z, flag.y + 2) : world.space.ground(x, 2, z);
        if (!this.ctx.player.fits(x, y + 0.05, z)) continue;
        const d = Math.min(50, ...foes.map((p) => Math.hypot(p.x - x, p.z - z)));
        if (d > far) { far = d; best = [x, z, Math.atan2(x - flag.x, z - flag.z), y]; }
      }
      return best;
    }

    /** Während des Todesbildschirms: Zifferntaste wählt den Einstieg. */
    pick(input) {
      const list = this.options();
      for (let i = 0; i < list.length; i++) if (input.pressed.has(`Digit${i + 1}`)) this.choice = list[i] ? list[i].name : null;
      if (!list.some((f) => (f ? f.name : null) === this.choice)) this.choice = null;
    }

    // ---------- Anzeige ----------
    show() {
      const { match } = this.ctx;
      const mine = this.myTeam;
      const { open } = this;
      const here = !(match.dead > 0) && open.find((f) => this.inside(f, this.ctx.player.position));
      const key = JSON.stringify([this.tickets, this.flags.map((f) => [f.owner, Math.round(f.value * 20), f.count[0] > 0 && f.count[1] > 0]), here && here.name, match.dead > 0 && this.choice, Math.ceil(match.dead)]);
      if (key === this.shown) return;
      this.shown = key;
      const cell = (f) => {
        const el = document.createElement('i');
        el.textContent = f.name;
        el.style.borderColor = f.owner < 0 ? '#e8e3d5' : CSS[f.owner];
        const share = Math.abs(f.value) * 100;
        el.style.background = `linear-gradient(to top, ${f.value ? CSS[f.value < 0 ? 0 : 1] : 'transparent'} ${share}%, rgba(0,0,0,.5) ${share}%)`;
        el.classList.toggle('fight', f.count[0] > 0 && f.count[1] > 0);
        el.classList.toggle('locked', !open.includes(f));
        return el;
      };
      const side = (t) => {
        const el = document.createElement('b');
        el.style.color = CSS[t];
        el.textContent = `${t === mine ? '▶ ' : ''}${NAMES[t]} ${this.push && t ? '∞' : this.tickets[t]}`;
        return el;
      };
      const row = document.createElement('div');
      row.append(side(0), ...(this.push ? [...this.flags].sort((a, b) => a.sector - b.sector) : this.flags).map(cell), side(1));
      const note = document.createElement('small');
      if (here) {
        const contested = here.count[0] && here.count[1];
        const own = here.owner === mine && Math.abs(here.value) === 1;
        note.textContent = contested ? `${here.title} · CONTESTED` : own ? `${here.title} · SECURE` : `${here.title} · CAPTURING ${Math.round(Math.abs(here.value) * 100)}%`;
      }
      this.bar.replaceChildren(row, note);
      const dead = match.dead > 0;
      this.deploy.classList.toggle('hidden', !dead);
      if (dead) {
        this.deploy.replaceChildren(...this.options().map((f, i) => {
          const el = document.createElement('span');
          el.textContent = `${i + 1} ${f ? `${f.name} ${f.title}` : 'HQ'}`;
          el.classList.toggle('on', (f ? f.name : null) === this.choice);
          return el;
        }));
      }
    }

    /** Flaggensymbole über dem Gelände, mit Entfernung. */
    mark(camera) {
      if (!this.active) return;
      const v = new THREE.Vector3();
      const { open } = this;
      for (const f of this.flags) {
        v.set(f.x, f.y + 10, f.z);
        const d = v.distanceTo(camera.position);
        v.project(camera);
        const off = !open.includes(f) || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        f.mark.classList.toggle('hidden', off);
        if (off) continue;
        f.mark.style.transform = `translate(${((v.x + 1) / 2 * window.innerWidth).toFixed(1)}px, ${((1 - v.y) / 2 * window.innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
        f.mark.style.setProperty('--team', f.owner < 0 ? '#e8e3d5' : CSS[f.owner]);
        const text = `${Math.round(d)} m`;
        if (f.mark.lastChild.textContent !== text) f.mark.lastChild.textContent = text;
      }
    }
  }

  FPS.Conquest = Conquest;
})();
