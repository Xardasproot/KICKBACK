// Der eigene Soldat im Modus REALISTIC: Haltung, Ausdauer, Atem, Wunden, Munition und die karge Anzeige.
// Außerhalb des Modus tut dieses Modul nichts (match.sim = false).
(() => {
  const { clamp, damp, rand, segment } = FPS.util;
  const CFG = FPS.CONFIG.milsim;
  const $ = (id) => document.getElementById(id);
  const AMOUNTS = [[0.95, 'FULL'], [0.62, 'MORE THAN HALF'], [0.4, 'ABOUT HALF'], [0.16, 'LESS THAN HALF'], [0.001, 'ALMOST EMPTY']];
  const MODE_NAMES = { auto: 'AUTO', burst: 'BURST', semi: 'SEMI', bolt: 'BOLT', pump: 'PUMP', gl: 'GRENADE LAUNCHER' };
  const amount = (share) => (AMOUNTS.find(([least]) => share >= least) || [0, 'EMPTY'])[1];

  // ---------- Magazine ----------
  /** Neues Leben oder Versorgungskiste: Waffe geladen, Taschen voll. */
  function stock(w, load = true) {
    const { cfg } = w;
    if (load) w.ammo = cfg.magSize;
    w.nades = cfg.launcher || 0;
    w.tube = 0;
    const more = FPS.sim ? FPS.milsim.role.mags : 0;
    w.mags = cfg.shells ? [cfg.mags + more * cfg.magSize] : Array(Math.max(0, cfg.mags - 1 + more)).fill(cfg.magSize);
  }

  const spare = (w) => w.mags.reduce((sum, n) => sum + n, 0);

  /** Nachladen fertig. Halbvolle Magazine wandern zurück in die Tasche; liefert true, wenn noch eine Patrone folgt (Schrotflinte). */
  function load(w) {
    if (w.cfg.shells) {
      w.mags[0]--;
      w.ammo++;
      return w.ammo < w.cfg.magSize && w.mags[0] > 0;
    }
    const chambered = w.ammo > 0 && w.cfg.magSize > 2 && w.cfg.id !== 'lmg' ? 1 : 0;   // eine Patrone bleibt im Lauf
    const rest = w.ammo - chambered;
    w.mags.sort((a, b) => b - a);
    w.ammo = w.mags.shift() + chambered;
    if (rest > 0) w.mags.push(rest);
    return false;
  }

  /** Schaut das Opfer (Blickwinkel a) in dieselbe Richtung wie der Angreifer (b)? Dann kommt der Stich von hinten. */
  const behindOf = (a, b) => Math.cos(a - b) > 0.35;
  console.assert(behindOf(1, 1.2) && !behindOf(0, Math.PI) && behindOf(3.1, -3.1), 'soldier: behind');

  class Soldier {
    /** ctx: { net, match, player, weapons, rig, sound, hud, camera, world, tactics, ballistics, side() } */
    constructor(ctx) {
      this.ctx = ctx;
      this.body = new FPS.Body();
      this.at = new THREE.Vector3();   // Mitte des eigenen Trefferkörpers; beim Lehnen neben den Füßen
      this.box = $('sim');
      this.view = $('sim-view');
      this.tape = $('sim-tape');
      this.gunName = $('sim-name');
      this.gunState = $('sim-mag');
      this.state = $('sim-state');
      this.task = $('sim-task');
      this.taskBar = this.task.querySelector('b');
      this.parts = [...this.box.querySelectorAll('[data-zone]')];
      this.contacts = [];
      this.buildTape();
      this.reset();
    }

    get on() { return this.ctx.match.sim; }
    get cfg() { return this.ctx.weapons.current.cfg; }

    reset(hp = 100) {
      this.body.reset(hp);
      this.pack();
      for (const w of Object.values(this.ctx.weapons.weapons)) w.temp = w.jam = 0;
      Object.assign(this, { stamina: 1, rest: 0, air: 1, gasp: false, holding: false, lean: 0, ready: 1, rested: false, treating: null, held: 0, looking: 0, note: '', noteTime: 0, magTime: 0, stun: 0, sprinting: false });
      const { player } = this.ctx;
      player.prone = false;
      player.proneBlend = 0;
      player.side.set(0, 0, 0);
      this.at.copy(player.position);
    }

    /** Taschen der gewählten Rolle. */
    pack() {
      const { role } = FPS.milsim;
      this.body.bandages += role.bandages;
      this.body.kits += role.kits;
    }

    /** Match beginnt oder endet, neues Leben. */
    show(on) {
      this.box.classList.toggle('hidden', !on);
      this.ctx.hud.root.classList.toggle('sim', on);
      this.contacts = [];
      this.tour = { shots: 0, hits: 0, wounds: 0, treated: 0, walked: 0 };
      this.reset();
      this.ctx.sound.deafen(0);
      this.ctx.rig.breathRate = 1;
      this.ctx.match.feed.style.opacity = '';
    }

    say(text, time = 3) {
      this.note = text;
      this.noteTime = time;
    }

    // ---------- Steuerung (zu Fuß, vor der Bewegung) ----------
    control(dt, input) {
      const { player, weapons, sound, tactics, rig } = this.ctx;
      const { body } = this;
      const w = weapons.current;
      const moving = player.speed > 0.6;

      if (player.lie(dt, input)) this.ready = 0;

      // Ausdauer: Rennen, Springen, Klettern
      const wants = input.down('ShiftLeft') || input.down('ShiftRight');
      if (!input.aim && wants && (this.stamina <= 0 || body.legHurt || this.treating)) {
        if (this.stamina <= 0) this.say('OUT OF BREATH');
        input.keys.delete('ShiftLeft');
        input.keys.delete('ShiftRight');
      }
      if (input.pressed.has('Space')) {
        if (this.stamina < CFG.stamina.jump || body.legHurt) input.pressed.delete('Space'), input.keys.delete('Space');
        else if (player.onGround) this.tire(CFG.stamina.jump);
      }
      this.sprinting = wants && !input.aim && input.down('KeyW') && moving && !player.prone && !player.crouched && player.onGround;
      if (this.sprinting) this.tire(CFG.stamina.sprint * dt * (0.8 + this.cfg.weight * 0.06));
      if (player.mantle && !this.climbed) this.tire(CFG.stamina.mantle);
      this.climbed = !!player.mantle;

      // Luft anhalten (Umschalt beim Zielen)
      if (!input.down('ShiftLeft')) this.gasp = false;
      this.holding = input.aim && weapons.ads > 0.9 && input.down('ShiftLeft') && !this.gasp && this.air > 0;
      if (this.holding) {
        this.air = Math.max(0, this.air - CFG.stamina.breath * dt);
        if (this.air <= 0) { this.gasp = true; sound.breath(1); }
      } else this.air = Math.min(1, this.air + dt * 0.22);

      // Lehnen (Q / E), begrenzt durch Wände
      let want = this.sprinting || player.prone || player.mantle ? 0 : (input.down('KeyE') ? 1 : 0) - (input.down('KeyQ') ? 1 : 0);
      if (want) {
        const eye = this.eye;
        const reach = this.right.multiplyScalar(want * (CFG.lean.reach + 0.22)).add(eye);
        if (this.ctx.world.space.blocked(eye, reach)) want = 0;
      }
      this.lean = damp(this.lean, want, 9, dt);
      if (Math.abs(this.lean) < 0.002) this.lean = 0;

      // Verbinden (H halten)
      const need = input.down('KeyH') && player.onGround && !this.sprinting ? body.need : null;
      if (input.pressed.has('KeyH') && !body.need) this.say(body.bleed > 0 ? 'NO BANDAGES LEFT' : body.hp < 70 ? 'NO MEDICAL KIT LEFT' : 'NOTHING TO TREAT');
      if (need !== this.treating) { this.treating = need; this.held = 0; if (need) { sound.cloth(); w.reloading = 0; } }   // eine Hand für die Binde: Nachladen bricht ab
      if (this.treating) {
        this.held += dt;
        if (Math.floor(this.held / 0.9) !== Math.floor((this.held - dt) / 0.9)) sound.cloth();
        if (this.held >= this.treatTime) {
          body.hp = this.ctx.match.hp;
          body.treat(this.treating);
          this.tour.treated++;
          this.ctx.match.hp = body.hp;
          this.say(this.treating === 'bandage' ? 'BLEEDING STOPPED' : 'WOUNDS TREATED');
          this.treating = null;
          input.keys.delete('KeyH');
        }
        input.fire = input.firePressed = input.aim = false;
        for (const key of ['KeyR', 'KeyG', 'KeyX']) input.pressed.delete(key);
        input.keys.delete('KeyR');
        this.pressing = 0;
      }

      this.stoppage(dt, w, input);

      // Waffe: Feuermodus (B), kurz R = nachladen, lang R = Magazin prüfen
      if (input.pressed.has('KeyB')) this.switchMode(w);
      const tapped = input.pressed.delete('KeyR');
      if (input.down('KeyR')) {
        this.pressing = (this.pressing || 0) + dt;
        if (this.pressing >= 0.4 && this.pressing - dt < 0.4) this.check(w);
      } else {
        if (this.pressing > 0 ? this.pressing < 0.4 : tapped) weapons.startReload();   // tapped: zwischen zwei Bildern gedrückt und losgelassen
        this.pressing = 0;
      }

      // Kontakt melden (T)
      if (input.pressed.has('KeyT')) tactics.spot();
      for (const key of ['KeyH', 'KeyB', 'KeyT', 'KeyQ', 'KeyE']) input.pressed.delete(key);

      // Aufgelegt: Brustwehr oder Kiste knapp unter dem Lauf, liegend immer
      this.probe = (this.probe || 0) - dt;
      if (this.probe <= 0) {
        this.probe = 0.12;
        this.rested = player.prone || (!moving && this.support());
      }
      // Nach dem Rennen braucht die Waffe einen Moment, bis sie oben ist
      this.ready = this.sprinting || player.mantle || this.treating || (player.prone && player.proneBlend < 0.8) ? Math.max(0, this.ready - dt * 6) : Math.min(1, this.ready + dt / (0.24 * this.cfg.handling));

      // Entfernungsmesser: misst beim Zielen und stellt das Visier darauf ein
      this.gauge = (this.gauge || 0) - dt;
      if (!this.cfg.finder || weapons.ads < 0.8) this.ranged = 0;
      else if (this.gauge <= 0) {
        this.gauge = 0.2;
        this.ranged = Math.min(600, Math.round(this.ctx.range()));
      }

      rig.breathAmount = this.sway * FPS.util.smooth(weapons.ads);
      rig.breathRate = this.holding ? 0.6 : 1 + (1 - this.stamina) * 1.6;
    }

    get eye() {
      const { player } = this.ctx;
      const p = player.position;
      return new THREE.Vector3(p.x, p.y + player.eye, p.z);
    }

    get right() {
      const { yaw } = this.ctx.player;
      return new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    }

    support() {
      const { player, world } = this.ctx;
      const { x, y, z } = this.eye;
      const top = world.space.ground(x - Math.sin(player.yaw) * 0.75, y - 0.06, z - Math.cos(player.yaw) * 0.75);
      return top > y - 0.46 && top < y + 0.02;
    }

    tire(share) {
      this.stamina = Math.max(0, this.stamina - share * FPS.milsim.role.stamina);
      this.rest = CFG.stamina.rest;
    }

    /** Tempo: Gewicht der Waffe, Beinwunde, Liegen, Verbinden. */
    get pace() {
      const { player } = this.ctx;
      if (player.prone) return CFG.proneSpeed / FPS.CONFIG.player.speed;
      return clamp(1.04 - this.cfg.weight * 0.022, 0.8, 1) * (this.body.legHurt ? 0.6 : 1) * (this.treating ? 0.35 : 1) * this.ctx.match.missions.pace;
    }

    get treatTime() { return (this.treating === 'kit' ? CFG.heal.kitTime : CFG.heal.bandageTime) * FPS.milsim.role.treat; }

    // ---------- Waffe ----------
    /** Zeitfaktor beim Anlegen. */
    get handling() { return (this.body.armHurt ? 0.65 : 1) * (this.ctx.player.prone ? 0.85 : 1); }

    get stance() {
      const { player } = this.ctx;
      return player.prone ? 'prone' : player.crouched ? 'crouch' : 'stand';
    }

    get sway() {
      const s = CFG.sway;
      const { player } = this.ctx;
      let v = s.base * FPS.milsim.role.sway * this.cfg.handling * (this.cfg.steady || 1) * (s[this.stance] || 1);
      if (this.rested) v *= this.cfg.bipod ? s.bipod * 0.6 : s.bipod;
      v *= 1 + (1 - this.stamina) * (s.tired - 1);
      if (this.body.armHurt) v *= s.arm;
      if (this.gasp) v *= 1.6;
      if (player.speed > 0.6) v *= s.move;
      if (this.holding) v *= s.breath;
      return v + FPS.suppression * s.suppressed + this.stun * 0.012;
    }

    spread(w) {
      const { player, weapons } = this.ctx;
      const { ads } = weapons;
      const s = w.cfg.spread;
      const stance = { stand: 1, crouch: 0.8, prone: 0.55 }[this.stance];
      let v = (s.base + w.bloom) * stance * (1 - ads) + (s.ads + w.bloom * 0.5) * ads;
      v += s.move * clamp(player.speed / FPS.CONFIG.player.speed, 0, 1.5) * (1 - ads * 0.6);
      if (!player.onGround) v += s.air;
      if (this.body.armHurt) v *= 1.25;
      return v + FPS.suppression * 0.003;
    }

    /** Rückstoß des nächsten Schusses: [hoch, zur Seite] in Radiant nach dem festen Muster der Waffe. */
    recoil(w) {
      const { cfg } = w;
      const r = CFG.recoil;
      const p = cfg.pattern;
      const i = w.string;
      const [up, side] = i < p.length ? p[i] : p[p.length - Math.min(6, p.length) + (i - p.length) % Math.min(6, p.length)];
      let k = (r[this.stance] || 1) * FPS.milsim.role.recoil;
      if (this.rested) k *= cfg.bipod ? r.bipod * 0.7 : this.stance === 'prone' ? 0.9 : r.bipod + 0.2;
      else if (cfg.bipod) k *= 1.5;
      if (this.body.armHurt) k *= r.arm;
      if (this.ctx.player.speed > 0.6) k *= r.move;
      k *= 1 + (r.hip - 1) * (1 - this.ctx.weapons.ads);
      return [cfg.recoil.pitch * up * k * rand(0.92, 1.08), -cfg.recoil.yaw * side * k * rand(0.85, 1.15)];
    }

    // ---------- Messer und Bajonett ----------
    /** Zustechen; aus dem Lauf mit Gewehr wird daraus ein Bajonettstoß. Liefert die Abklingzeit. */
    stab() {
      const { net, match, player, sound, rig, weapons } = this.ctx;
      const k = CFG.knife;
      const charge = this.sprinting && FPS.milsim.PRIMARIES.includes(this.cfg.id);
      const eye = this.eye, look = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      this.tire(k.stamina);
      this.thrust = 1;
      weapons.kickBack.kick(-0.35, -2);   // Waffe stößt nach vorn
      sound.kick();
      net.event({ e: 'kick' });
      const blade = this.cfg.bayonet;   // aufgepflanzt: länger und auch ohne Anlauf tödlicher
      let best = null, least = (charge ? k.reach : k.range) + (blade ? 0.7 : 0);
      for (const [id, remote] of net.remotes) {
        const to = remote.group.position.clone().sub(player.position);
        if (Math.abs(to.y) > 1.4 || (match.teams && match.teamOf(id) === match.teamOf(net.peer.id))) continue;
        to.y = 0;
        const d = to.length();
        if (d > least || (d > 0.6 && to.divideScalar(d).dot(look) < 0.6) || this.ctx.world.space.blocked(eye, remote.group.position.clone().setY(remote.group.position.y + 1))) continue;
        best = { id, remote };
        least = d;
      }
      if (best) {
        const behind = behindOf(best.remote.group.rotation.y, player.yaw);
        match.send(best.id, behind ? k.behind : charge ? k.charge : blade ? k.blade : k.damage, false, undefined, charge || blade ? 'bayonet' : 'knife');
        sound.kickHit();
        rig.addShake(0.35);
      }
      return k.cooldown;
    }

    /** Lauf wird heiß; zu heiß kann die Hülse klemmen. */
    warm(w) {
      const b = CFG.barrel;
      if (this.ctx.match.fun || w.cfg.shells || w.cfg.projectile) return;
      w.temp = Math.min(1, (w.temp || 0) + b.heat);
      if (w.temp > b.limit && w.ammo > 0 && Math.random() < (w.temp - b.limit) * b.chance) { w.jam = b.clear; w.burst = 0; this.say(`STOPPAGE – ${FPS.keys.name('KeyR')} TO CLEAR`); this.ctx.sound.empty(); }
    }

    /** Ladehemmung: kein Schuss, bis R sie behoben hat. */
    stoppage(dt, w, input) {
      for (const other of Object.values(this.ctx.weapons.weapons)) if (other.temp > 0) other.temp = Math.max(0, other.temp - CFG.barrel.cool * dt);
      if (!(w.jam > 0)) return;
      if (w.reloading > 0) { w.jam = 0; return; }   // neues Magazin: Verschluss ist ohnehin offen
      if (input.firePressed) { this.ctx.sound.empty(); this.say(`STOPPAGE – ${FPS.keys.name('KeyR')} TO CLEAR`); }
      input.fire = input.firePressed = false;
      if (input.pressed.has('KeyR') && w.jam === CFG.barrel.clear) { w.jam -= 1e-3; this.ctx.sound.charge(); }
      if (w.jam < CFG.barrel.clear) {
        this.ready = 0;
        if ((w.jam -= dt) <= 0) { w.jam = 0; w.ammo = Math.max(0, w.ammo - 1); this.ctx.sound.magIn(); this.say('CLEAR'); }
      }
      input.pressed.delete('KeyR');
      input.keys.delete('KeyR');
      this.pressing = 0;
    }

    /** Schuss des Spielers. aimed() liefert eine zufällige Richtung im Streukegel. */
    shot(w, origin, start, aimed) {
      const { ballistics, net, rig } = this.ctx;
      const { cfg } = w;
      this.tour.shots++;
      this.warm(w);
      this.ctx.match.crows.noise(this.ctx.player.position, (cfg.loud || 1) * (cfg.quiet ? 0.35 : 1), net.peer.id);
      if (cfg.flame) {
        const at = aimed();
        this.ctx.fire.jet(start, at, cfg, 'me');
        net.event({ e: 'shot', a: [...start.toArray(), ...start.clone().addScaledVector(at, 100).toArray()].map((v) => Math.round(v * 100) / 100), w: cfg.id });
        rig.addShot(cfg.recoil, 1, 0, this.recoil(w));
        return;
      }
      let dir = null;
      for (let i = 0; i < (cfg.pellets || 1); i++) {
        dir = aimed();
        ballistics.fire({ gun: cfg, origin, dir, by: 'me', start, tracer: cfg.quiet && !cfg.pin ? false : null, zero: this.ranged || cfg.zero });
      }
      net.event({ e: 'shot', a: [...start.toArray(), ...start.clone().addScaledVector(dir, 100).toArray()].map((v) => Math.round(v * 100) / 100), w: cfg.id, n: (cfg.quiet ? 1 : 0) | (cfg.pellets === 1 ? 2 : 0) | (cfg.hidden ? 4 : 0) | (cfg.pin ? 8 : 0) || undefined });
      rig.addShot(cfg.recoil, 1, 0, this.recoil(w));
      this.tire(0.002 * cfg.weight / 4);
    }

    /** Schuss eines echten Mitspielers: Kugel nur zum Ansehen, Knall nach Entfernung. marks: 1 leise, 2 Flintenlaufgeschoss, 4 kein Mündungsfeuer, 8 Leuchtspur. */
    remoteShot(start, dir, id, marks, from) {
      const { ballistics } = this.ctx;
      const quiet = !!(marks & 1), parts = [marks & 2 && 'slug', marks & 8 && 'tracer'].filter(Boolean);
      const gun = parts.length ? FPS.attachments.apply(FPS.milsim.GUNS[id], parts) : FPS.milsim.GUNS[id];
      if (gun.flame) return this.ctx.fire.jet(start, dir, gun, from);
      for (let i = 0; i < Math.min(5, gun.pellets || 1); i++) {
        const d = gun.pellets ? dir.clone().add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(gun.spread.ads)) : dir;
        ballistics.fire({ gun, origin: start, dir: d, by: null, tracer: quiet && !(marks & 8) ? false : null });
      }
      ballistics.report(gun, start, dir, quiet, !!(marks & 4));
    }

    switchMode(w) {
      const { modes } = w.cfg;
      if (modes.length < 2) return;
      w.mode = (w.mode + 1) % modes.length;
      w.burst = 0;
      this.ctx.sound.selector();
      this.magTime = Math.max(this.magTime, 1.2);
    }

    /** Magazin herausziehen und nachsehen, wie viel noch drin ist. */
    check(w) {
      if (w.reloading > 0) return;
      this.ready = 0;
      this.magTime = 3.5;
      this.looking = 0.8;
      this.ctx.sound.magOut();
    }

    // ---------- Einsatzbericht ----------
    /** Zeile für das Siegerbanner. */
    get summary() {
      const r = this.tour;
      const share = r.shots ? Math.round(r.hits / r.shots * 100) : 0;
      return `AFTER-ACTION REPORT: ${r.shots} ROUNDS FIRED · ${r.hits} HITS (${share}%) · ${r.wounds} WOUNDS · ${r.treated} TREATED · ${(r.walked / 1000).toFixed(1)} km ON FOOT`;
    }

    // ---------- Schaden ----------
    /** Treffer am eigenen Körper; liefert den Schaden, den match.js abzieht. */
    wound(d, zone, cause, from) {
      const { body } = this;
      const { rig, sound, match } = this.ctx;
      this.tour.wounds++;
      const arm = body.armHurt, leg = body.legHurt;
      body.hp = match.hp;
      const taken = body.hit(zone ? d : d * (cause === 'fall' || cause === 'kick' ? 1 : FPS.CONFIG.realism.damage), zone, cause, from);
      const kick = clamp(taken / 40, 0.2, 1.4);
      rig.pendingPitch += rand(0.01, 0.035) * kick;
      rig.pendingYaw += rand(-0.04, 0.04) * kick;
      rig.addShake(0.35 * kick);
      this.treating = null;
      if (zone && taken < d * 0.5 && (zone < 3)) sound.plate(); else sound.flesh();
      if (!arm && body.armHurt) this.say('ARM HIT – UNSTEADY AIM');
      if (!leg && body.legHurt) this.say('LEG HIT – NO SPRINTING');
      return taken;
    }

    /** Zweite Zeile unter KILLED IN ACTION: Schütze, Körperstelle, Kaliber und Entfernung. */
    report(from, cause, zone, at) {
      const { match, net } = this.ctx;
      const by = from && net.remotes.get(from), gun = FPS.gun(cause);
      const line = document.createElement('small');
      line.textContent = [
        by && match.grim ? match.nameOf(from) : '',
        zone && gun ? ['', 'HEAD', 'CHEST', 'ARM', 'LEG', 'STOMACH'][zone] : '',
        zone && gun ? gun.caliber : '',
        by && by.group.position.y > -50 ? `${Math.round(by.group.position.distanceTo(at))} M` : ''
      ].filter(Boolean).join(' · ');
      return line;
    }

    /** Explosion in der Nähe: Schütteln, Taubheit, Unterdrückung. */
    blast(at, radius) {
      const { camera, rig, match } = this.ctx;
      if (match.dead > 0) return;
      const near = clamp(1 - at.distanceTo(camera.position) / (radius * 3 + 6), 0, 1);
      if (near <= 0) return;
      rig.addShake(near * 1.3);
      FPS.suppression = Math.min(1, FPS.suppression + near * 0.8);
      if (near > 0.45) this.stun = Math.max(this.stun, (near - 0.35) * 1.5);
    }

    /** Versorgungskiste: Taschen auffüllen. Liefert false, wenn nichts fehlt. */
    resupply() {
      const { weapons, tactics, sound, match } = this.ctx;
      const { body } = this;
      const guns = [weapons.weapons[this.ctx.side()], weapons.weapons[this.ctx.main()]];
      const { role } = FPS.milsim;
      const full = guns.every((w) => spare(w) >= (w.cfg.shells ? w.cfg.mags : (w.cfg.mags - 1 + role.mags) * w.cfg.magSize) && w.nades === (w.cfg.launcher || 0));
      if (full && body.bandages === CFG.heal.bandages + role.bandages && body.kits === CFG.heal.kits + role.kits && tactics.frags === FPS.CONFIG.support.frags + role.frags && tactics.smokes === FPS.CONFIG.support.smokes && match.equipment.claymores === CFG.equipment.claymores + role.claymores) return false;
      for (const w of guns) stock(w, false);
      body.supply();
      this.pack();
      tactics.refill();
      sound.magIn();
      sound.cloth();
      this.say('RESUPPLIED');
      return true;
    }

    /** Kiste vom Fallschirm: alles voll, neue Platten, dazu Funkpunkte. */
    airdrop(points) {
      const { match, tactics } = this.ctx;
      this.resupply();
      Object.assign(this.body, { plate: 1, helmet: 1, bleed: 0, arm: 0, leg: 0 });
      this.body.hp = match.hp = Math.max(match.hp, CFG.heal.kitMax);
      tactics.earn(points);
      this.say(`NEW ARMOR · +${points} SUPPORT POINTS`);
    }

    /** Meldung eines Kameraden (oder die eigene): Peilung im Kompass, kein Zeichen über dem Gegner. */
    contact(at, who) {
      const { match, player } = this.ctx;
      const p = player.position;
      const bearing = (Math.atan2(at.x - p.x, -(at.z - p.z)) * 180 / Math.PI + 360) % 360;
      const far = Math.round(Math.hypot(at.x - p.x, at.z - p.z) / 10) * 10;
      const near = this.contacts.find((c) => c.at.distanceTo(at) < 14);
      if (near) { near.at.copy(at); near.time = 14; return; }
      this.contacts.push({ at: at.clone(), time: 14 });
      if (this.contacts.length > 5) this.contacts.shift();
      match.log(`${who}: CONTACT ${String(Math.round(bearing)).padStart(3, '0')}° · ${far} m`);
    }

    // ---------- Jeden Frame ----------
    update(dt) {
      if (!this.on) return;
      const { player, match, sound, net } = this.ctx;
      const { body } = this;
      const alive = !(match.dead > 0) && !(match.ending > 0);
      this.rest -= dt;
      if (!this.sprinting && this.rest <= 0) this.stamina = Math.min(1, this.stamina + CFG.stamina.recover * dt * (player.speed < 0.6 ? 1.5 : 1) * (body.hp < 40 ? 0.6 : 1));
      this.sprinting = false;
      if (alive && match.mode) this.tour.walked += Math.min(player.speed, 12) * dt;
      this.noteTime -= dt;
      this.magTime -= dt;
      if (this.looking > 0 && (this.looking -= dt) <= 0) this.ctx.sound.magIn();
      this.stun = Math.max(0, this.stun - dt * 0.22);
      sound.deafen(this.stun);
      if (this.stamina < 0.35 && alive && (this.pant = (this.pant || 0) - dt) <= 0) { this.pant = 0.9 + this.stamina * 1.6; sound.breath(1 - this.stamina); }

      // Seitlicher Versatz beim Lehnen: Auge, Mündung und Trefferkörper wandern mit
      player.side.copy(this.right).multiplyScalar(this.lean * CFG.lean.reach);
      player.lean = this.lean;
      this.at.copy(player.position).addScaledVector(player.side, 0.6);

      if (alive && match.mode) {
        body.hp = match.hp;
        if (!(match.cheats && match.cheats.has('god'))) body.update(dt);
        match.hp = body.hp;
        if (body.hp <= 0) match.fall(net.remotes.has(body.foe) ? body.foe : null, body.cause || 'bleed');
      }
      for (const c of this.contacts) c.time -= dt;
      this.contacts = this.contacts.filter((c) => c.time > 0);
      this.draw();
    }

    // ---------- Anzeige ----------
    buildTape() {
      for (let a = -180; a <= 540; a += 15) {
        const mark = document.createElement('i');
        const deg = (a + 360) % 360;
        mark.textContent = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg] || deg;
        mark.className = deg % 90 === 0 ? 'main' : '';
        mark.style.left = `${(a + 180) * 4}px`;
        this.tape.append(mark);
      }
      this.pins = Array.from({ length: 5 }, () => {
        const pin = document.createElement('b');
        pin.textContent = '▼';
        this.tape.append(pin);
        return pin;
      });
    }

    draw() {
      const { player, match, weapons } = this.ctx;
      const { body } = this;
      // Meldungen verblassen, die Punktetafel gibt es nur auf Tastendruck
      if (this.lines !== match.lines) { this.lines = match.lines; this.linesAt = match.since; }
      match.feed.style.opacity = clamp((this.linesAt + (match.since < 16 ? 16 : 9) - match.since) / 1.5, 0, 1);
      this.ctx.hud.root.classList.toggle('board', !!match.fullBoard);
      const set = (el, text) => { if (el.shown !== text) el.textContent = el.shown = text; };
      const heading = ((-player.yaw * 180 / Math.PI) % 360 + 360) % 360;
      this.tape.style.transform = `translateX(${-(heading + 180) * 4}px)`;
      const p = player.position;
      this.pins.forEach((pin, i) => {
        const c = this.contacts[i];
        pin.hidden = !c;
        if (!c) return;
        let deg = Math.atan2(c.at.x - p.x, -(c.at.z - p.z)) * 180 / Math.PI - heading;
        deg = ((deg + 540) % 360) - 180;
        pin.style.left = `${(heading + deg + 180) * 4}px`;
        pin.style.opacity = Math.min(1, c.time / 4);
      });

      const w = weapons.current;
      if (w && w.cfg.modes) {
        const known = this.magTime > 0 && !(w.reloading > 0);
        set(this.gunName, `${w.cfg.name} · ${MODE_NAMES[w.cfg.modes[w.mode]]}`);
        const tube = w.cfg.modes[w.mode] === 'gl' && `${w.tube > 0 ? 'LOADING · ' : ''}${w.nades} ${w.nades === 1 ? 'GRENADE' : 'GRENADES'} LEFT`;
        const left = w.cfg.shells ? `${w.mags[0]} SHELLS LEFT` : `${w.mags.length} ${w.mags.length === 1 ? 'MAG' : 'MAGS'} LEFT`;
        set(this.gunState, this.ranged ? `RANGE ${this.ranged >= 600 ? '---' : `${this.ranged} M`}` : w.jam > 0 ? 'STOPPAGE' : w.reloading > 0 ? 'RELOADING' : tube ? tube : known ? `${amount(w.ammo / w.cfg.magSize)} · ${left}` : w.temp > CFG.barrel.limit ? 'BARREL HOT' : '');
      }

      const wounds = [body.bleed > 0 ? `BLEEDING${body.bandages ? ` · HOLD ${FPS.keys.name('KeyH')}` : ' · NO BANDAGE'}` : '', body.armHurt ? 'ARM' : '', body.legHurt ? 'LEG' : ''].filter(Boolean).join(' · ');
      const tail = `BANDAGE ${body.bandages}  KIT ${body.kits}`;
      set(this.state, `${this.noteTime > 0 ? `${this.note}\n` : ''}${wounds ? `${wounds}\n` : body.need === 'kit' ? `WOUNDED · HOLD ${FPS.keys.name('KeyH')}\n` : ''}${tail}`);
      for (const part of this.parts) {
        const zone = Number(part.dataset.zone);
        const bad = zone === 3 ? body.armHurt : zone === 4 ? body.legHurt : body.hits[zone] > 0 && match.hp < 60;
        const level = bad ? 'bad' : body.hits[zone] > 0 ? 'hit' : '';
        if (part.level !== level) part.setAttribute('class', part.level = level);
      }
      this.box.classList.toggle('bleeding', body.bleed > 0);

      this.task.classList.toggle('hidden', !this.treating);
      if (this.treating) {
        set(this.task.firstElementChild, this.treating === 'kit' ? 'TREATING WOUNDS' : 'BANDAGING');
        this.taskBar.style.width = `${Math.min(1, this.held / this.treatTime) * 100}%`;
      }
      // Tunnelblick: Beschuss, Blutverlust, Atemnot, Benommenheit
      const dead = match.dead > 0;
      const dark = dead ? 0 : clamp(FPS.suppression * 0.75 + segment(1 - match.hp / 100, 0.35, 1) * 0.7 + (1 - this.stamina) ** 3 * 0.35 + this.stun * 0.5, 0, 0.96);
      this.view.style.opacity = dark.toFixed(3);
      this.view.style.setProperty('--open', `${Math.round(52 - dark * 34)}%`);
    }
  }

  // Selbsttest: Magazine wandern zurück, Patrone bleibt im Lauf, Schrot einzeln.
  {
    const w = { cfg: FPS.milsim.GUNS.ar15 };
    stock(w);
    w.ammo = 11;
    load(w);
    console.assert(w.ammo === 31 && w.mags.length === 6 && w.mags.includes(10), 'soldier: tactical reload', w.ammo, w.mags);
    w.ammo = 0;
    load(w);
    console.assert(w.ammo === 30 && w.mags.length === 5, 'soldier: empty reload');
    const s = { cfg: FPS.milsim.GUNS.pump };
    stock(s);
    s.ammo = 6;
    console.assert(load(s) === true && load(s) === false && s.ammo === 8 && s.mags[0] === 22, 'soldier: shells');
    console.assert(amount(1) === 'FULL' && amount(0.5) === 'ABOUT HALF' && amount(0) === 'EMPTY', 'soldier: amount');
  }

  FPS.magazines = { stock, load, spare };
  FPS.Soldier = Soldier;
})();
