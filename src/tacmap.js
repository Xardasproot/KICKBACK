// Minikarte (dreht sich mit dem Blick) und große Karte (M). Der Hintergrund wird einmal pro Map gemalt.
(() => {
  const SIZE = 400;          // Pixel des Hintergrunds
  const RANGE = 62;          // Meter vom Spieler bis zum Rand der Minikarte
  const INSIDE = 105;         // … der großen Karte unter Tage
  const TEAM = ['#ff4757', '#3b8dff'];
  const FOE = '#ff3b2f';
  const FRIEND = '#5dff9b';
  const DEEP = 1024;         // Pixel des Stollenplans (feiner: Gänge sind nur 5 m breit)
  const LEVELS = { '-12': 'SAP', 0: 'TUNNELS', 12: 'GALLERY', 24: 'UPPER GALLERY', 36: 'STAIRWELL' };
  /** Ebene eines Stollens: alle 12 m eine, die Treppe zählt bis zur nächsten zur unteren. */
  const levelOf = (y) => Math.floor(y / 12) * 12;

  class TacMap {
    /** ctx: { world, net, match, player, vehicles, tactics, conquest, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.canvas = document.getElementById('tacmap');
      this.pen = this.canvas.getContext('2d');
      this.back = document.createElement('canvas');
      this.back.width = this.back.height = SIZE;
      this.timer = 0;
      this.big = false;
      this.on = true;
    }

    /** Hintergrund aus Gelände und Kollisionsboxen. */
    paint() {
      const { world } = this.ctx;
      const half = this.half = FPS.CONFIG.arena.half;
      const pen = this.back.getContext('2d');
      const scale = SIZE / (half * 2);
      const { terrain } = world;
      if (terrain) {
        const image = pen.createImageData(SIZE, SIZE);
        for (let j = 0; j < SIZE; j++) {
          for (let i = 0; i < SIZE; i++) {
            const x = i / scale - half, z = j / scale - half;
            const c = terrain.tintAt(x, z);
            const shade = 0.62 + FPS.util.clamp((terrain.height(x - 2, z - 2) - terrain.height(x + 2, z + 2)) * -0.09, -0.3, 0.35);
            const k = (j * SIZE + i) * 4;
            for (let q = 0; q < 3; q++) image.data[k + q] = Math.min(255, Math.pow(c[q], 0.4545) * 255 * shade * 1.15);
            image.data[k + 3] = 255;
          }
        }
        pen.putImageData(image, 0, 0);
      } else {
        pen.fillStyle = '#26303f';
        pen.fillRect(0, 0, SIZE, SIZE);
      }
      const buried = (b) => terrain && b.max.y < terrain.height((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2) - 0.3;   // Stollenwände
      const boxes = world.colliders.filter((b) => !b.wire && !buried(b) && b.max.x - b.min.x < half * 1.9 && b.max.z - b.min.z < half * 1.9).sort((a, b) => a.max.y - b.max.y);
      const top = Math.max(1, ...boxes.map((b) => b.max.y));
      for (const { min, max } of boxes) {
        const l = terrain ? 20 : 26 + 34 * Math.max(0, max.y) / top;
        pen.fillStyle = `hsl(${terrain ? 30 : 215}, ${terrain ? 12 : 22}%, ${l}%)`;
        pen.fillRect((min.x + half) * scale, (min.z + half) * scale, Math.max(1, (max.x - min.x) * scale), Math.max(1, (max.z - min.z) * scale));
      }
    }

    /** Stollenplan: die eigene Ebene hell, die anderen als Schatten. Einmal pro Ebene gemalt. */
    plan(level) {
      this.plans ||= new Map();
      if (this.plans.has(level)) return this.plans.get(level);
      const sheet = document.createElement('canvas');
      sheet.width = sheet.height = DEEP;
      const pen = sheet.getContext('2d'), { half } = this, scale = DEEP / (half * 2);
      pen.drawImage(this.back, 0, 0, DEEP, DEEP);
      pen.fillStyle = 'rgba(12,16,22,.8)';
      pen.fillRect(0, 0, DEEP, DEEP);
      const { caves } = this.ctx.world;
      for (const own of [false, true]) {
        for (const grow of own ? [1, 0] : [0]) {   // eigene Ebene mit dunklem Rand
          pen.fillStyle = grow ? '#0b0e13' : own ? '#d9c9a0' : 'rgba(150,165,185,.28)';
          for (const c of caves) if ((levelOf(c.y) === level) === own) pen.fillRect((c.x0 + half) * scale - grow, (c.z0 + half) * scale - grow, (c.x1 - c.x0) * scale + grow * 2, (c.z1 - c.z0) * scale + grow * 2);
        }
      }
      // Treppen: Felder zwischen zwei Ebenen
      pen.fillStyle = '#8f7a4a';
      for (const c of caves) if (Math.abs(c.y - level) < 12 && c.y !== Math.round(c.y / 12) * 12 && levelOf(c.y) === level) pen.fillRect((c.x0 + half) * scale, (c.z0 + half) * scale, (c.x1 - c.x0) * scale, (c.z1 - c.z0) * scale);
      this.plans.set(level, sheet);
      return sheet;
    }

    update(dt, input, playing) {
      if (playing && input.pressed.has('KeyM')) this.big = !this.big;
      const show = playing && this.ctx.match.mode && (this.on || this.big);
      this.canvas.classList.toggle('hidden', !show);
      this.timer -= dt;
      if (!show || this.timer > 0) return;
      this.timer = 1 / 20;
      if (this.half === undefined) { this.plans = null; this.paint(); }
      this.canvas.classList.toggle('full', this.big);
      this.draw();
    }

    draw() {
      const { player, net, match, vehicles, tactics, medic, conquest } = this.ctx;
      const { pen, canvas, half, big } = this;
      const size = big ? 640 : 220;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const { yaw } = player;
      const at = match.dead > 0 ? match.deathAt : player.position;
      const shaft = this.ctx.world.caves.length && match.mode && this.ctx.world.space.cave(at.x, at.z, at.y + 0.5);
      const whole = big && !(shaft && half > INSIDE * 2);   // unter Tage zeigt auch die große Karte nur die Umgebung
      const scale = size / 2 / (whole ? half : Math.min(big ? INSIDE : RANGE, half));
      const cos = big ? 1 : Math.cos(yaw), sin = big ? 0 : Math.sin(yaw);
      const cx = whole ? 0 : at.x, cz = whole ? 0 : at.z;
      const place = (x, z) => { const dx = (x - cx) * scale, dz = (z - cz) * scale; return [size / 2 + dx * cos - dz * sin, size / 2 + dx * sin + dz * cos]; };
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.fillStyle = '#161d28';
      pen.fillRect(0, 0, size, size);
      pen.setTransform(cos, sin, -sin, cos, size / 2, size / 2);
      const sheet = shaft ? this.plan(levelOf(shaft.y)) : this.back, px0 = sheet.width;
      pen.scale(scale * half * 2 / px0, scale * half * 2 / px0);
      pen.drawImage(sheet, -(cx + half) * px0 / (half * 2), -(cz + half) * px0 / (half * 2));
      pen.setTransform(1, 0, 0, 1, 0, 0);
      const edge = (x, z) => {   // Ziele außerhalb der Minikarte bleiben am Rand sichtbar
        let [px, py] = place(x, z);
        const dx = px - size / 2, dy = py - size / 2, m = size / 2 - 11, far = Math.max(Math.abs(dx), Math.abs(dy)) / m;
        if (far > 1) { px = size / 2 + dx / far; py = size / 2 + dy / far; }
        return [px, py];
      };
      const dot = (x, z, r, color) => { const [px, py] = place(x, z); pen.beginPath(); pen.arc(px, py, r, 0, 7); pen.fillStyle = color; pen.fill(); pen.strokeStyle = '#000a'; pen.lineWidth = 1; pen.stroke(); };
      const arrow = (x, z, turn, r, color) => {
        const [px, py] = place(x, z);
        pen.save(); pen.translate(px, py); pen.rotate((big ? 0 : yaw) - turn);
        pen.beginPath(); pen.moveTo(0, -r); pen.lineTo(r * 0.7, r * 0.8); pen.lineTo(0, r * 0.4); pen.lineTo(-r * 0.7, r * 0.8); pen.closePath();
        pen.fillStyle = color; pen.fill(); pen.strokeStyle = '#000c'; pen.lineWidth = 1.2; pen.stroke(); pen.restore();
      };
      const k = big ? 1.5 : 1;
      if (conquest.active) {
        const { open } = conquest;
        for (const f of conquest.flags) {
          pen.globalAlpha = open.includes(f) ? 1 : 0.45;
          const [px, py] = edge(f.x, f.z);
          const color = f.owner < 0 ? '#e8e3d5' : TEAM[f.owner];
          const [ox, oy] = place(f.x, f.z);
          pen.beginPath(); pen.arc(ox, oy, f.r * scale, 0, 7); pen.strokeStyle = color; pen.lineWidth = 1.5; pen.stroke();
          pen.fillStyle = '#000b'; pen.fillRect(px - 9 * k, py - 9 * k, 18 * k, 18 * k);
          pen.strokeStyle = color; pen.lineWidth = 2; pen.strokeRect(px - 9 * k, py - 9 * k, 18 * k, 18 * k);
          pen.fillStyle = color; pen.font = `bold ${13 * k}px Bahnschrift, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(f.name, px, py + 1);
        }
        pen.globalAlpha = 1;
      } else if (match.mode === 'koth' || match.holds) {
        const at = match.holds ? match.stand.home : match.zone.position;
        const [px, py] = edge(at.x, at.z);
        pen.strokeStyle = '#ffd32a'; pen.lineWidth = 2.5; pen.strokeRect(px - 6, py - 6, 12, 12);
      }
      if (match.hot) {   // Brennpunkt: gekreuzte Klingen am Rand oder im Kreis
        const { hot } = match, [px, py] = edge(hot.x, hot.z), r = 6 * k;
        pen.strokeStyle = '#ff7a3d'; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(px - r, py - r); pen.lineTo(px + r, py + r); pen.moveTo(px + r, py - r); pen.lineTo(px - r, py + r); pen.stroke();
        pen.beginPath(); pen.arc(px, py, r * 1.7, 0, 7); pen.lineWidth = 1.5; pen.stroke();
      }
      for (const s of match.charge.sites) {   // SABOTAGE: Munitionslager
        const [px, py] = edge(s.at.x, s.at.z);
        pen.fillStyle = '#000b'; pen.fillRect(px - 8 * k, py - 8 * k, 16 * k, 16 * k); pen.strokeStyle = pen.fillStyle = '#ffd32a'; pen.lineWidth = 2; pen.strokeRect(px - 8 * k, py - 8 * k, 16 * k, 16 * k);
        pen.font = `bold ${12 * k}px Bahnschrift, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(s.name, px, py + 1);
      }
      if (match.convoy.active) {   // CONVOY: Strecke und Lastwagen
        const { convoy } = match;
        pen.strokeStyle = '#ffd32a99'; pen.lineWidth = 2; pen.beginPath();
        for (let s = convoy.s; s <= convoy.length; s += 6) { const p = convoy.at(s); pen.lineTo(...place(p.x, p.z)); }
        pen.stroke();
        const [px, py] = edge(convoy.truck.position.x, convoy.truck.position.z);
        pen.fillStyle = '#ffd32a'; pen.fillRect(px - 5 * k, py - 5 * k, 10 * k, 10 * k);
      }
      match.toys.mark(pen, place, k);
      const { world } = this.ctx, { names } = FPS.MAPS[world.mapId];
      if (big) this.weapons(place, (y) => !shaft || levelOf(y) === levelOf(shaft.y));
      pen.setLineDash([3, 3]);
      for (const { a, b } of this.ctx.world.ropes) {   // Abseilseile: gestrichelt, Punkt am oberen Ende
        const [ax, ay] = place(a.x, a.z), [bx, by] = place(b.x, b.z);
        pen.strokeStyle = '#e08a2c'; pen.lineWidth = big ? 2 : 1.2; pen.beginPath(); pen.moveTo(ax, ay); pen.lineTo(bx, by); pen.stroke();
        pen.fillStyle = '#e08a2c'; pen.beginPath(); pen.arc(ax, ay, 2 * k, 0, 7); pen.fill();
      }
      pen.setLineDash([]);
      if (shaft) for (const { x, z, alongX, half, state } of this.ctx.world.doors) {   // Panzertore im Stollenplan: rot = zu
        const [dx, dz] = alongX ? [0, half] : [half, 0];
        pen.strokeStyle = state === 1 ? '#ff4b3e' : '#4be07a'; pen.lineWidth = big ? 4 : 3;
        pen.beginPath(); pen.moveTo(...place(x - dx, z - dz)); pen.lineTo(...place(x + dx, z + dz)); pen.stroke();
      }
      for (const ride of this.ctx.world.rides) {   // Seilbahn: Seil und fahrende Kabine, Aufzug: Kästchen
        const [x, y] = place(ride.at.x, ride.at.z), r = 3 * k;
        if (ride.sag) {
          const [ax, ay] = place(ride.a.x, ride.a.z), [bx, by] = place(ride.b.x, ride.b.z);
          pen.strokeStyle = 'rgba(20,20,20,.7)'; pen.lineWidth = 1.2; pen.beginPath(); pen.moveTo(ax, ay); pen.lineTo(bx, by); pen.stroke();
        }
        pen.fillStyle = '#ffd32a'; pen.strokeStyle = '#111'; pen.lineWidth = 1;
        pen.fillRect(x - r / 2, y - r / 2, r, r); pen.strokeRect(x - r / 2, y - r / 2, r, r);
      }
      for (const v of vehicles.list) {
        if (v.dead > 0) continue;
        const crew = vehicles.crewTeam(v);
        const mine = crew !== null && tactics.friend(v.seats[0] ?? v.seats[1]);
        if (crew !== null && !mine && !v.seats.some((id) => id !== null && this.visible(id))) continue;
        const [px, py] = place(v.position.x, v.position.z);
        pen.save(); pen.translate(px, py); pen.rotate((big ? 0 : yaw) - v.yaw);
        const [w, h] = v.kind === 'tank' ? [4.5 * k, 7 * k] : v.kind === 'heli' ? [2 * k, 8 * k] : [3 * k, 5 * k];
        pen.fillStyle = crew === null ? '#cfd3da' : mine ? FRIEND : FOE;
        pen.fillRect(-w, -h, w * 2, h * 2); pen.strokeStyle = '#000'; pen.lineWidth = 1; pen.strokeRect(-w, -h, w * 2, h * 2);
        if (v.kind === 'heli') { pen.fillRect(-8 * k, -3 * k, 16 * k, 3 * k); }
        pen.fillStyle = '#000'; pen.fillRect(-1, -h - 3, 2, h);
        pen.restore();
      }
      for (const f of medic.fallen.values()) {   // gefallene Kameraden
        if (!f.mark) continue;
        const [px, py] = place(f.at.x, f.at.z);
        pen.fillStyle = '#ff5a6a'; pen.fillRect(px - 5 * k, py - 1.7 * k, 10 * k, 3.4 * k); pen.fillRect(px - 1.7 * k, py - 5 * k, 3.4 * k, 10 * k);
      }
      for (const [id, r] of net.remotes) {
        if (r.target.y < -50) continue;
        const p = r.group.position;
        if (tactics.friend(id)) arrow(p.x, p.z, r.group.rotation.y, 6 * k, FRIEND);
        else if (this.visible(id)) dot(p.x, p.z, 4 * k, FOE);
      }
      arrow(at.x, at.z, yaw, 8 * k, '#fff');
      if (shaft) for (const g of this.ctx.world.generators) {   // Generatoren im Stollenplan: Blitz, rot = aus
        const [px, py] = place(g.at.x, g.at.z);
        pen.fillStyle = g.off > 0 ? '#ff5a4a' : '#ffd84a';
        pen.beginPath(); for (const [u, v] of [[1, -6], [-4, 1], [0, 1], [-1, 6], [4, -1], [0, -1]]) pen.lineTo(px + u * k, py + v * k); pen.fill();
      }
      if (shaft) for (const d of this.ctx.world.dumps) {   // Munitionslager: Granate in der Farbe der Seite, grau = gesprengt
        const [px, py] = place(d.at.x, d.at.z);
        pen.fillStyle = d.gone > 0 ? '#777' : d.side > 0 ? '#ff6a5a' : '#5aa2ff';
        pen.beginPath(); for (const [u, v] of [[0, -7], [3, -2], [3, 6], [-3, 6], [-3, -2]]) pen.lineTo(px + u * k, py + v * k); pen.fill();
      }
      if (shaft && big) {
        pen.textBaseline = 'middle'; pen.textAlign = 'center'; pen.font = 'bold 13px Bahnschrift, sans-serif'; pen.lineWidth = 3; pen.strokeStyle = '#000c'; pen.fillStyle = '#fff';
        for (const [name, x, z, y] of FPS.MAPS[world.mapId].rooms || []) if (levelOf(y) === levelOf(shaft.y)) { const [px, py] = place(x, z); pen.strokeText(name, px, py); pen.fillText(name, px, py); }
      }
      if (shaft) {
        pen.fillStyle = '#000a'; pen.fillRect(6, size - 24, 118, 18);
        pen.fillStyle = '#e7d8ae'; pen.font = 'bold 12px Bahnschrift, sans-serif'; pen.textAlign = 'left'; pen.textBaseline = 'middle';
        pen.fillText(LEVELS[levelOf(shaft.y)] || 'UNDERGROUND', 11, size - 14);
      }
      if (big && names && !shaft) this.legend(names, place, size);
      if (!big) {   // Norden
        const n = size / 2 - 8;
        pen.fillStyle = '#ffd32a'; pen.font = 'bold 13px Bahnschrift, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
        pen.fillText('N', size / 2 + n * Math.sin(yaw), size / 2 - n * Math.cos(yaw));
      }
      if (tactics.uav > 0) {   // Aufklärer: umlaufender Strahl
        const a = performance.now() / 700;
        pen.strokeStyle = 'rgba(93,255,155,.55)'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(size / 2, size / 2); pen.lineTo(size / 2 + Math.cos(a) * size, size / 2 + Math.sin(a) * size); pen.stroke();
      }
    }

    /** Große Karte: feste MGs (Keil in Schussrichtung) und Geschütze (Kreis mit Rohr). */
    weapons(place, shown) {
      const { pen } = this, { mgs, guns } = this.ctx.world;
      pen.strokeStyle = '#000'; pen.lineWidth = 1;
      for (const [x, y, z, yaw, kind] of mgs) {
        if (!shown(y)) continue;
        const [px, py] = place(x, z);
        pen.save(); pen.translate(px, py); pen.rotate(-yaw);
        pen.beginPath(); pen.moveTo(0, 2); pen.lineTo(-4, -7); pen.lineTo(4, -7); pen.closePath();
        pen.fillStyle = kind ? '#ff9a5a' : '#ffe27a'; pen.fill(); pen.stroke(); pen.restore();
      }
      for (const [x, y, z, yaw] of guns) {
        if (!shown(y)) continue;
        const [px, py] = place(x, z);
        pen.save(); pen.translate(px, py); pen.rotate(-yaw); pen.fillStyle = '#ff7a6a';
        pen.beginPath(); pen.arc(0, 0, 3.6, 0, 7); pen.fill(); pen.stroke(); pen.fillRect(-1, -9, 2, 7); pen.restore();
      }
    }

    /** Große Karte: Ortsnamen und Zeichenerklärung (Maps mit names: [Name, x, z]). */
    legend(names, place, size) {
      const { pen } = this;
      pen.textBaseline = 'middle'; pen.textAlign = 'center'; pen.font = 'bold 12px Bahnschrift, sans-serif'; pen.lineWidth = 3; pen.strokeStyle = '#000c'; pen.fillStyle = '#fff';
      for (const [name, x, z] of names) { const [px, py] = place(x, z); pen.strokeText(name, px, py); pen.fillText(name, px, py); }
      pen.fillStyle = '#000b'; pen.fillRect(0, size - 22, size, 22);
      pen.textAlign = 'left'; pen.font = 'bold 11px Bahnschrift, sans-serif';
      let x = 10;
      for (const [color, text] of [['#ffe27a', 'MACHINE GUN'], ['#ff9a5a', 'FORT GUN / FLAK'], ['#ff7a6a', 'ARTILLERY'], ['#ffd32a', 'CABLE CAR / LIFT'], ['#e08a2c', 'ROPE DOWN'], ['#ff7a3d', '✕ HEAVY FIGHTING']]) {
        if (text[0] !== '✕') { pen.fillStyle = color; pen.fillRect(x, size - 15, 8, 8); x += 13; }
        pen.fillStyle = text[0] === '✕' ? color : '#e7e2d2'; pen.fillText(text, x, size - 10); x += pen.measureText(text).width + 14;
      }
    }

    /** Ist dieser Gegner auf der Karte zu sehen? */
    visible(id) {
      const { tactics, match } = this.ctx;
      return tactics.uav > 0 || tactics.known(id) || match.xray > 0;
    }
  }

  FPS.TacMap = TacMap;
})();
