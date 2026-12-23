// Killstreak: schweres MG zum Aufstellen (Taste B). Wer davorsteht, kann es mit F benutzen – auch Gegner, sobald es frei ist.
// Jeder Spieler hat höchstens ein MG, deshalb ist die ID des Besitzers auch die ID des MGs.
(() => {
  const { flat, rand, damp, clamp } = FPS.util;
  const { box, tube, anchor } = FPS.viewmodelKit;
  const CFG = FPS.CONFIG.turret;
  // 5. Wert in world.mgs: 'flak' = Zwillingskanone mit Sprenggranaten, 'fort' = Festungskanone (Einzelschuss)
  const KINDS = { mg: { ...CFG, id: 'mg', name: 'HEAVY MG' }, flak: { ...CFG, ...FPS.CONFIG.flak }, fort: { ...CFG, ...FPS.CONFIG.fort } };
  const PIVOT = 1.2;                                   // Höhe des Drehpunkts
  const SEAT = new THREE.Vector3(0, 0.38, 0.95);       // Auge des Schützen, vom Drehpunkt aus
  const SYNC = 1.5;                                    // Sekunden zwischen zwei Abgleichen durch den Besitzer
  const LOST = 6;                                      // so lange ohne Abgleich, dann gilt das MG als weg

  const SHOW = 150;                                    // weiter weg wird keins gezeichnet (COLD SUMMIT hat über 50)

  const GREEN = 0x4d5a3c;
  const STEEL = 0x3a404b;
  const BLACK = 0x15181f;
  const BRASS = 0xe0b04a;

  function build(kind = 'mg') {
    const root = new THREE.Group();
    for (const [x, z] of [[0, -0.75], [-0.6, 0.42], [0.6, 0.42]]) {   // Dreibein
      const leg = box(root, STEEL, 0.07, 0.07, Math.hypot(x, z, PIVOT - 0.2), x / 2, (PIVOT - 0.2) / 2, z / 2);
      leg.lookAt(x, 0, z);
      box(root, BLACK, 0.18, 0.05, 0.18, x, 0.025, z);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 8), flat(STEEL));
    post.position.y = PIVOT - 0.18;
    root.add(post);

    const head = new THREE.Group();
    head.position.y = PIVOT;
    head.rotation.order = 'YXZ';
    root.add(head);
    box(head, GREEN, 0.17, 0.19, 0.62, 0, 0.02, 0.05);                 // Gehäuse
    box(head, BLACK, 0.12, 0.04, 0.4, 0, 0.125, 0.02);                 // Deckel
    box(head, STEEL, 0.2, 0.06, 0.12, 0, -0.08, -0.12);
    const barrel = new THREE.Group();                                  // Lauf im Mantel, läuft beim Schuss zurück
    head.add(barrel);
    const hot = new THREE.MeshStandardMaterial({ color: 0x2a2e36, emissive: 0xff3a10, emissiveIntensity: 0, flatShading: true });
    const pipe = tube(barrel, STEEL, 0.05, 0.75, 0, 0.03, -0.62);
    pipe.material = hot;
    for (let i = 0; i < 6; i++) tube(barrel, BLACK, 0.064, 0.035, 0, 0.03, -0.34 - i * 0.11);
    tube(barrel, BLACK, 0.07, 0.14, 0, 0.03, -1.04, 6);
    box(barrel, BRASS, 0.015, 0.05, 0.02, 0, 0.11, -0.98);             // Korn
    box(head, GREEN, 0.2, 0.22, 0.28, -0.22, -0.04, 0.02);             // Munitionskiste
    for (let i = 0; i < 5; i++) box(head, BRASS, 0.05, 0.025, 0.1, -0.16 + i * 0.03, 0.09 + Math.sin(i) * 0.012, -0.02);
    for (const side of [-1, 1]) {                                      // Spatengriffe
      box(head, STEEL, 0.03, 0.03, 0.12, side * 0.08, 0.02, 0.42);
      box(head, BLACK, 0.035, 0.15, 0.035, side * 0.08, 0.02, 0.48);
    }
    // Schutzschild: deckt den Körper, der Kopf bleibt frei
    const shield = [];
    for (const side of [-1, 1]) {
      shield.push(box(head, GREEN, 0.5, 0.62, 0.045, side * 0.36, -0.06, -0.3, 0, side * -0.18, 0));
      box(head, BRASS, 0.5, 0.035, 0.05, side * 0.36, 0.2, -0.305, 0, side * -0.18, 0);
    }
    if (kind === 'flak') {   // zwei lange Rohre, Drehkranz und breiter Schild
      for (const side of [-1, 1]) {
        tube(barrel, STEEL, 0.055, 1.9, side * 0.2, 0.03, -1.15);
        tube(barrel, BLACK, 0.085, 0.24, side * 0.2, 0.03, -2.1, 6);
        box(head, GREEN, 0.16, 0.3, 0.75, side * 0.2, 0.02, 0);
        shield.push(box(head, GREEN, 0.55, 0.95, 0.05, side * 0.82, 0.04, -0.28, 0, side * -0.3, 0));
      }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.24, 12), flat(STEEL));
      base.position.y = 0.12;
      root.add(base);
    }
    if (kind === 'fort') {   // kurzes dickes Rohr mit Rohrbremse, Verschluss, Sockel im Beton
      tube(barrel, STEEL, 0.13, 1.7, 0, 0.03, -1.05);
      tube(barrel, GREEN, 0.18, 0.7, 0, 0.03, -0.45);
      tube(barrel, BLACK, 0.19, 0.3, 0, 0.03, -1.85, 8);
      for (const side of [-1, 1]) {
        tube(barrel, STEEL, 0.05, 0.9, side * 0.17, 0.17, -0.6);
        shield.push(box(head, GREEN, 0.5, 1, 0.07, side * 0.78, 0.02, -0.26, 0, side * -0.25, 0));
      }
      box(head, GREEN, 0.4, 0.42, 0.6, 0, 0, 0.05);
      box(head, BLACK, 0.28, 0.28, 0.14, 0, 0.02, 0.38);
      box(head, BRASS, 0.05, 0.2, 0.05, 0.22, 0.1, 0.38, 0, 0, -0.5);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.7, PIVOT - 0.2, 10), flat(STEEL));
      base.position.y = (PIVOT - 0.2) / 2;
      root.add(base);
    }
    root.traverse((o) => { o.castShadow = o.isMesh; });
    FPS.util.compact(root, shield);
    const muzzle = anchor(barrel, 0, 0.03, kind === 'flak' ? -2.25 : kind === 'fort' ? -2.05 : -1.14);
    return { root, head, barrel, hot, shield, muzzle };
  }

  class Turrets {
    /** ctx: { scene, world, player, net, match, targets, sound, hud, rig, weapons, camera, eye(), aim(), ready(), used(), shoot(origin, start, dir), dust(at) } */
    constructor(ctx) {
      this.ctx = ctx;
      this.map = new Map();    // Besitzer-ID → MG
      this.mounted = null;     // MG, an dem man selbst steht
      this.placing = false;
      this.ghost = null;
      this.ray = new THREE.Raycaster();
      this.box = document.getElementById('mg');
      this.label = this.box.querySelector('span');
      this.bar = this.box.querySelector('b');
    }

    /** Neue Map oder neues Match: alles weg, die festen MGs der Map kommen neu hin (bei allen dieselben). */
    reset() {
      this.clear();
      this.ctx.world.mgs.forEach(([x, y, z, yaw, kind], i) => { this.put(`map${i}`, [x, y, z, yaw], Infinity, kind).fixed = true; });
    }

    get me() {
      return this.ctx.net.peer ? this.ctx.net.peer.id : 'me';
    }

    // ---------- Aufstellen und Abbauen ----------
    put(owner, [x, y, z, yaw], time, kind = 'mg') {
      this.remove(this.map.get(owner));
      const t = { ...build(kind), cfg: KINDS[kind], owner, mine: owner === this.me, at: [x, y, z, yaw], time, user: null, since: 0, seen: 0, sync: 0, heat: 0, jam: 0, rest: 0, cooldown: 0, flash: new FPS.fx.MuzzleFlash() };
      t.muzzle.add(t.flash.group);
      t.root.position.set(x, y, z);
      t.head.rotation.y = yaw;
      for (const plate of t.shield) {
        plate.userData.turret = t;
        this.ctx.world.solids.push(plate);
      }
      this.ctx.scene.add(t.root);
      t.root.updateMatrixWorld(true);
      this.map.set(owner, t);
      return t;
    }

    remove(t) {
      if (!t) return;
      if (this.mounted === t) this.dismount();
      const { solids } = this.ctx.world;
      for (const plate of t.shield) if (solids.includes(plate)) solids.splice(solids.indexOf(plate), 1);
      t.root.removeFromParent();
      t.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      t.hot.dispose();
      this.map.delete(t.owner);
    }

    clear() {
      for (const t of [...this.map.values()]) this.remove(t);
      this.cancel();
    }

    cancel() {
      this.placing = false;
      if (this.ghost) this.ghost.root.visible = false;
    }

    /** Stelle vor dem Spieler: { at: [x, y, z, yaw], ok }. Braucht ebenen Boden und Platz für MG und Schützen. */
    spot() {
      const { player, world } = this.ctx;
      const fx = -Math.sin(player.yaw);
      const fz = -Math.cos(player.yaw);
      const cast = (origin, dir, far) => {
        this.ray.set(origin, dir);
        this.ray.far = far;
        return this.ray.intersectObjects(world.solids, false)[0];
      };
      const flatTop = (hit) => hit && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.9;
      const look = cast(this.ctx.eye(), this.ctx.aim(), 7);
      const p = player.position;
      const reach = flatTop(look) ? clamp(Math.hypot(look.point.x - p.x, look.point.z - p.z), 1.4, 5) : 1.8;
      const x = p.x + fx * reach;
      const z = p.z + fz * reach;
      const from = Math.max(p.y, flatTop(look) ? look.point.y : p.y) + 0.9;
      const ground = cast(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0), 6);
      const y = ground ? ground.point.y : p.y;
      const ok = !!flatTop(ground) && !ground.object.userData.turret && player.fits(x, y + 0.02, z) && player.fits(x - fx * SEAT.z, y + 0.02, z - fz * SEAT.z);
      return { at: [x, y, z, player.yaw].map((v) => Math.round(v * 100) / 100), ok };
    }

    place() {
      const { at, ok } = this.spot();
      if (!ok) return this.ctx.sound.empty();
      this.cancel();
      this.ctx.used();
      const t = this.put(this.me, at, CFG.time);
      this.share(t);
      this.ctx.dust(t.root.position.clone());
      this.ctx.sound.heavyLock();
      this.mount(t);
    }

    share(t) {
      t.sync = SYNC;
      this.ctx.net.event({ e: 'mg', a: t.at, d: Math.round(t.time * 10) / 10, by: t.user || undefined });
    }

    // ---------- Auf- und Absteigen ----------
    mount(t) {
      const { player, weapons, net, sound, hud } = this.ctx;
      weapons.cancelCharge();
      weapons.ads = 0;
      player.halt();
      this.zoom = 0;
      this.mounted = t;
      t.user = this.me;
      t.since = 0;
      net.event({ e: 'mgu', to: t.owner, n: 1 });
      hud.root.classList.add('mounted');
      sound.heavyUnlock();
      this.seat();
    }

    dismount() {
      const t = this.mounted;
      if (!t) return;
      this.mounted = null;
      this.ctx.player.seatEye = null;
      if (t.user === this.me) t.user = null;
      t.since = 0;
      this.ctx.net.event({ e: 'mgu', to: t.owner, n: 0 });
      this.ctx.hud.root.classList.remove('mounted');
      this.ctx.sound.heavyUnlock();
    }

    /** Schütze steht immer hinter der Waffe; ist dort eine Wand, bleibt er stehen und nur die Waffe dreht sich. */
    seat() {
      const { player } = this.ctx;
      const t = this.mounted;
      const [x, y, z] = t.at;
      player.pitch = clamp(player.pitch, -0.75, 1);
      t.head.rotation.set(player.pitch, player.yaw, 0);
      const eye = SEAT.clone().applyEuler(t.head.rotation);
      if (player.fits(x + eye.x, y + 0.02, z + eye.z)) player.position.set(x + eye.x, y, z + eye.z);
      else player.position.y = y;
      player.seatEye = PIVOT + eye.y;
    }

    /** Freies MG in Reichweite (oder ein besetztes, nur für den Hinweis). */
    near() {
      const p = this.ctx.player.position;
      let best = null;
      for (const t of this.map.values()) {
        const [x, y, z] = t.at;
        if (Math.hypot(p.x - x, p.z - z) > CFG.reach || Math.abs(p.y - y) > 1.6) continue;
        if (!best || (best.user && !t.user)) best = t;
      }
      return best;
    }

    /** Zu Fuß: aufstellen (B) und aufsteigen (F). Schluckt beim Aufstellen die Maustasten, damit die Waffe nicht schießt. */
    control(input) {
      const { match } = this.ctx;
      if (input.pressed.has(match.real ? 'KeyI' : 'KeyB')) {   // im Krieg schaltet B den Feuermodus um
        if (this.placing) this.cancel();
        else if (this.ctx.ready()) this.placing = true;
        else this.ctx.sound.empty();
      }
      if (this.placing) {
        const click = input.firePressed;
        if (input.aim) this.cancel();
        input.fire = input.firePressed = input.aim = false;
        if (this.placing) this.showGhost();
        if (click && this.placing) this.place();
        return;
      }
      if (!input.pressed.has('KeyF')) return;
      const t = this.near();
      if (t && !t.user) this.mount(t);
    }

    showGhost() {
      if (!this.ghost) {
        this.ghost = build();
        this.ghost.paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
        this.ghost.root.traverse((o) => { if (o.isMesh) { o.material = this.ghost.paint; o.castShadow = false; } });
        this.ctx.scene.add(this.ghost.root);
      }
      const { at, ok } = this.spot();
      this.ghost.root.visible = true;
      this.ghost.root.position.set(at[0], at[1], at[2]);
      this.ghost.head.rotation.y = at[3];
      this.ghost.paint.color.set(ok ? 0x3dff7a : 0xff3b3b);
    }

    /** Ein Frame am MG: umsehen, zielen, feuern. Liefert false, wenn man keins bedient. */
    frame(dt, input, camera) {
      const t = this.mounted;
      if (!t) return false;
      const { player, rig, sound } = this.ctx;
      const base = FPS.CONFIG.camera.fov;
      rig.look(player, input.dx, input.dy, FPS.CONFIG.player.sensitivity * (camera.fov / base));
      // Tritt, Haken und Explosionen werfen den Schützen herunter
      if (input.pressed.has('KeyF') || Math.hypot(player.knock.x, player.knock.z) > CFG.throwOff || player.velocity.y > CFG.throwOff) {
        input.pressed.delete('KeyF');   // sonst steigt control() im selben Frame wieder auf
        this.dismount();
        return false;
      }
      player.knock.set(0, 0, 0);
      player.velocity.set(0, 0, 0);
      this.seat();
      if (input.fire && t.cooldown <= 0 && t.jam <= 0) {
        const { cfg } = t;
        t.cooldown += cfg.fireInterval;
        t.heat += cfg.heat;
        t.rest = 0.3;
        if (t.heat >= 1) {
          t.jam = cfg.jam;
          sound.hiss();
        }
        const dir = this.ctx.aim();
        dir.x += rand(-1, 1) * cfg.spread;
        dir.y += rand(-1, 1) * cfg.spread;
        dir.z += rand(-1, 1) * cfg.spread;
        t.root.updateMatrixWorld(true);
        this.ctx.shoot(this.ctx.eye(), t.muzzle.getWorldPosition(new THREE.Vector3()), dir.normalize(), t);
        this.kick(t);
        rig.addShot(cfg.recoil, 1, 0);
        if (cfg.id === 'fort') { sound.cannon(0); t.rack = cfg.fireInterval; } else if (cfg.id === 'flak') sound.cannon(60); else sound.turretShot(0);
      }
      rig.breathAmount = 0;
      rig.update(dt, player);
      this.zoom = damp(this.zoom, input.aim ? 1 : 0, 14, dt);
      rig.apply(player, base + (CFG.zoomFov - base) * this.zoom);
      return true;
    }

    kick(t) {
      t.barrel.position.z = t.cfg.id === 'fort' ? 0.42 : 0.09;
      t.flash.trigger(t.cfg.id === 'fort' ? 5 : 2.4);
    }

    // ---------- Netz ----------
    /** Nachricht eines Mitspielers (Daten aus dem Netz: prüfen). */
    receive(id, msg) {
      if (msg.e === 'mg') {
        if (!Array.isArray(msg.a) || msg.a.length !== 4 || !msg.a.every(Number.isFinite) || !Number.isFinite(msg.d)) return;
        let t = this.map.get(id);
        if (!t || t.at.some((v, i) => v !== msg.a[i])) t = this.put(id, msg.a, CFG.time);
        t.time = clamp(msg.d, 0, CFG.time);
        t.seen = 0;
        // Der Besitzer gleicht ab, wer am MG steht (falls ein Auf- oder Absteigen verloren ging)
        if (t.user !== this.me && t.since > 1) t.user = this.ctx.net.remotes.has(msg.by) || msg.by === id ? msg.by : null;
        return;
      }
      const t = this.map.get(msg.to);
      if (!t) return;
      if (msg.n !== 1) {
        if (t.user === id) { t.user = null; t.since = 0; }
        return;
      }
      // Gleichzeitig aufgestiegen: bei allen gewinnt die kleinere ID, ein echter Spieler immer gegen einen Bot
      const wins = FPS.isBot(t.user) === FPS.isBot(id) ? t.since < 1 && id < t.user : FPS.isBot(t.user);
      if (t.user && t.user !== id && !wins) return;
      if (this.mounted === t) this.dismount();
      t.user = id;
      t.since = 0;
    }

    /** Ein Mitspieler feuert ein MG ab. */
    fired(id) {
      for (const t of this.map.values()) if (t.user === id) this.kick(t);
    }

    /** Läuft jeden Frame, auch im Menü. */
    update(dt) {
      const { net, match } = this.ctx;
      if (this.mounted && match.dead > 0) this.dismount();
      for (const t of [...this.map.values()]) {
        t.time -= dt;
        t.since += dt;
        t.seen += dt;
        if (t.time <= 0 || (!t.mine && !t.fixed && t.seen > LOST)) {
          this.ctx.dust(t.root.position.clone().setY(t.at[1] + 1));
          this.remove(t);
          continue;
        }
        if ((t.sync -= dt) <= 0) {
          if (t.mine) this.share(t);
          else if (t.fixed && this.mounted === t) {   // hat keinen Besitzer: wer dransteht, sagt es immer wieder
            t.sync = SYNC;
            net.event({ e: 'mgu', to: t.owner, n: 1 });
          }
        }
        const remote = t.user && t.user !== this.me ? net.remotes.get(t.user) : null;
        if (t.user && t.user !== this.me && !remote) t.user = null;   // Schütze hat den Raum verlassen
        if (remote) t.head.rotation.set(remote.pitch || 0, remote.group.rotation.y, 0);
        t.cooldown = Math.max(t.cooldown - dt, -dt);
        if (t.jam > 0) {
          t.jam -= dt;
          t.heat = Math.max(0, t.jam / t.cfg.jam);
        } else if ((t.rest -= dt) <= 0) t.heat = Math.max(0, t.heat - t.cfg.cool * dt);
        t.root.visible = this.mounted === t || t.root.position.distanceToSquared(this.ctx.camera.position) < SHOW * SHOW;
        t.hot.emissiveIntensity = t.heat * t.heat * 1.6;
        t.barrel.position.z = damp(t.barrel.position.z, 0, t.cfg.id === 'fort' ? 3.5 : 26, dt);   // Kanone gleitet langsam wieder vor
        if (t.rack > 0 && (t.rack -= dt) < 0.5) { t.rack = 0; if (this.mounted === t) this.ctx.sound.heavyLock(); }
        t.flash.update(dt);
      }
      this.show();
    }

    show() {
      const t = this.mounted;
      const near = !t && !this.placing && this.map.size ? this.near() : null;
      const text = t ? `${t.jam > 0 ? 'OVERHEATED' : t.cfg.id === 'fort' && t.cooldown > 0 ? 'LOADING' : t.cfg.name} · ${t.fixed ? '' : `${Math.ceil(t.time)}s · `}${FPS.keys.name('KeyF')} LEAVE`
        : this.placing ? 'LMB PLACE MG · RMB CANCEL'
        : near ? (near.user ? `${near.cfg.name} IN USE` : `${FPS.keys.name('KeyF')} USE ${near.cfg.name}`) : '';
      if (text !== this.shown) {
        this.shown = text;
        this.label.textContent = text;
        this.box.classList.toggle('hidden', !text);
        this.box.classList.toggle('on', !!t);
        this.box.classList.toggle('jam', !!t && t.jam > 0);
      }
      if (t) this.bar.style.width = `${(t.cfg.id === 'fort' ? 1 - Math.max(0, t.cooldown) / t.cfg.fireInterval : Math.min(1, t.heat)) * 100}%`;
    }
  }

  FPS.Turrets = Turrets;
})();
