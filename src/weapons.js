// Waffenlogik (Magazin, Feuerrate, Nachladen) und Viewmodel-Animation.
(() => {
  const { clamp, damp, rand, segment, Spring } = FPS.util;

  class Weapon {
    constructor(config) {
      this.base = config;
      this.model = FPS.viewmodels[config.id]();
      this.findHands();
      this.fit();
      this.reset();
    }

    /** Hände und die Teile, nach denen sie greifen, in Ruhelage merken. */
    findHands() {
      const { group, parts } = this.model;
      const middle = (part) => {
        part.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3());
      };
      this.hands = {};
      for (const o of group.children) if (o.userData.hand) this.hands[o.userData.hand.left ? 'left' : 'right'] = o;   // Hände an beweglichen Teilen (Pumpe) führt das Modell selbst
      this.grips = {};
      for (const name of ['magazine', 'charge', 'bolt']) if (parts[name]) this.grips[name] = { part: parts[name], rest: parts[name].position.clone(), at: middle(parts[name]) };
      if (this.grips.bolt) this.grips.bolt.at.x += 0.05;   // am Kammerstängel, nicht in der Mitte
    }

    /**
     * Linke Hand: Magazin greifen, herausziehen, neues bringen, durchladen, zurück an den Handschutz. Rechte Hand: Kammerstängel.
     * p = Fortschritt des Nachladens, check = Magazin nur ansehen (0..1), bolt = Hand am Verschluss (0..1).
     */
    moveHands(p, check, bolt) {
      const { left, right } = this.hands;
      const { magazine, charge } = this.grips;
      const reach = (grip, hand, share, out) => out.addScaledVector(grip.at.clone().sub(hand.userData.hand.at).add(grip.part.position).sub(grip.rest), share);
      if (left) {
        left.position.set(0, 0, 0);
        const busy = p > 0 && !this.cfg.charge;
        const pull = busy && charge ? segment(p, 0.7, 0.8) * (1 - segment(p, 0.92, 1)) : 0;
        const hold = Math.max(check, busy ? segment(p, 0.03, 0.15) * (1 - segment(p, charge ? 0.68 : 0.8, charge ? 0.8 : 0.96)) : 0);
        if (magazine) reach(magazine, left, hold, left.position);
        else if (busy) {   // Patrone holen und in die Kammer stecken
          const fetch = segment(p, 0.12, 0.28) * (1 - segment(p, 0.42, 0.58));
          const push = segment(p, 0.42, 0.6) * (1 - segment(p, 0.76, 0.92));
          left.position.addScaledVector(new THREE.Vector3(0.02, 0.03, -0.02).sub(left.userData.hand.at), push);
          left.position.y -= fetch * 0.3;
          left.position.z += fetch * 0.12;
        }
        if (pull) reach(charge, left, pull, left.position);
        left.rotation.z = (hold - pull) * 0.12;
      }
      if (right) {
        right.position.set(0, 0, 0);
        if (bolt > 0) reach(this.grips.bolt || { at: new THREE.Vector3(0.075, 0, 0.08), part: this.model.group, rest: this.model.group.position }, right, bolt, right.position);
      }
    }

    /** Gewählte Aufsätze übernehmen: neue Werte, sichtbare Teile, volles Magazin. */
    fit() {
      const ids = FPS.attachments.list(this.base.id);
      this.cfg = FPS.attachments.apply(FPS.gun(this.base.id), ids);
      FPS.attachments.dress(this.model, this.base.id, ids);
      this.ammo = this.cfg.magSize;
      if (this.cfg.mags) FPS.magazines.stock(this);
      this.tone();
    }

    /** Glanz auf alle Teile, dazu gedeckte Farben im Modus REALISTIC. Tauscht das Material pro Teil, denn flat() teilt es im ganzen Spiel. */
    tone() {
      this.model.group.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData.vivid) { o.material = o.userData.vivid; delete o.userData.vivid; }
        FPS.viewmodelKit.polish(o);
        if (!FPS.sim || !o.material.isMeshStandardMaterial || o.material.transparent || o.material.emissive.getHex()) return;
        const { h, s, l } = o.material.color.getHSL({});
        if (s < 0.3) return;
        const { roughness, metalness } = o.userData.vivid = o.material;
        o.material = FPS.util.flat(new THREE.Color().setHSL(h, s * 0.5, l * 0.75).getHex(), { roughness, metalness });
      });
    }

    /** Nachladezeit; mit leerer Waffe dauert es im Modus REALISTIC länger. */
    get duration() {
      return this.dry && this.cfg.reloadEmpty ? this.cfg.reloadEmpty : this.cfg.reloadTime;
    }

    reset() {
      this.cooldown = 0;
      this.reloading = 0;     // verstrichene Nachladezeit, 0 = nicht am Nachladen
      this.sinceShot = 10;
      this.cycling = false;   // Sniper repetiert
      this.charge = 0;        // Supernova: aufgeladene Sekunden
      this.charging = false;
      this.power = 1;         // Stärke des letzten Schusses (0..1)
      this.bloom = 0;
      this.heat = 0;
      // nur REALISTIC
      this.dry = false;       // mit leerer Waffe nachgeladen
      this.mode ??= 0;        // Feuermodus aus cfg.modes
      this.burst = 0;         // noch ausstehende Schüsse eines Feuerstoßes
      this.string = 0;        // Schüsse ohne Pause: Stelle im Rückstoßmuster
      this.pumping = false;
    }
  }

  class WeaponSystem {
    constructor(viewScene, sound, effects) {
      this.sound = sound;
      this.fx = effects;       // { flash, casings, smoke }
      this.onShot = null;
      this.holder = new THREE.Group();
      viewScene.add(this.holder);

      this.weapons = {};
      for (const [id, config] of Object.entries(FPS.CONFIG.weapons)) {
        const weapon = new Weapon(config);
        weapon.model.group.visible = false;
        this.holder.add(weapon.model.group);
        // Das Absehen liegt im Kameraraum, damit es im Ruhezustand exakt mittig steht.
        if (weapon.model.optic) this.holder.add(weapon.model.optic.reticle);
        this.weapons[id] = weapon;
      }

      // Federn für die übertriebene Rückstoß-Animation.
      this.kickBack = new Spring(190, 15);
      this.kickUp = new Spring(170, 13);
      this.kickRise = new Spring(130, 10);
      this.kickRoll = new Spring(150, 8);
      this.kickSide = new Spring(140, 9);
      this.springs = [this.kickBack, this.kickUp, this.kickRise, this.kickRoll, this.kickSide];

      this.sway = new THREE.Vector2();
      this.ads = 0;
      this.equip = 1;
      this.climb = this.check = 0;   // 0..1: an einer Kante, Magazin wird geprüft
      this.stride = this.air = this.drift = 0;   // weich nachgeführt, sonst ruckt die Waffe beim Anhalten und Landen
      this.time = 0;
      this.current = null;
    }

    select(id) {
      const next = this.weapons[id];
      if (this.current !== next) {
        if (this.holster) this.holster.model.group.visible = false;
        this.holster = this.current && { model: this.current.model, time: 0 };   // alte Waffe taucht sichtbar ab
        if (this.current) {
          this.cancelCharge();
          this.current.model.optic?.hide();
          this.current.reset();
        }
        this.current = next;
        next.reset();
        this.springs.forEach((s) => s.reset());
        this.fx.flash.group.removeFromParent();
        next.model.muzzle.add(this.fx.flash.group);
        next.model.group.visible = true;
        this.equip = 0;
      }
      this.ads = 0;
    }

    /** Neues Leben: alle Waffen geladen. */
    refill() {
      this.cancelCharge();
      for (const w of Object.values(this.weapons)) {
        w.reset();
        w.ammo = w.cfg.magSize;
        if (w.cfg.mags) FPS.magazines.stock(w);
      }
    }

    /** Modus REALISTIC beginnt oder endet: alle Waffen mit den passenden Werten neu aufbauen. */
    refit() {
      this.cancelCharge();
      for (const w of Object.values(this.weapons)) {
        w.fit();
        w.reset();
        w.mode = 0;
      }
    }

    get reloadProgress() {
      const w = this.current;
      return w.reloading > 0 ? w.reloading / w.duration : 0;
    }

    startReload() {
      const w = this.current;
      if (w.reloading > 0 || w.ammo >= w.cfg.magSize || w.cycling || w.charging) return;
      if (FPS.sim) {
        if (FPS.magazines.spare(w) <= 0) return this.soldier.say('NO AMMO LEFT');
        w.dry = w.ammo === 0;
        w.burst = 0;
      }
      w.reloading = 1e-4;
      w.heat = 0;
    }

    /** Aktuelle Streuung in Radiant. */
    spread(player) {
      const w = this.current;
      if (FPS.sim) return this.soldier.spread(w);
      const s = w.cfg.spread;
      let value = s.base + (s.ads - s.base) * this.ads;
      value += w.bloom * (1 - this.ads * 0.5);
      value += s.move * clamp(player.speed / FPS.CONFIG.player.speed, 0, 1) * (1 - this.ads * 0.7);
      if (!player.onGround) value += s.air;
      if (FPS.realistic) value += FPS.CONFIG.realism.hipSpread * (1 - this.ads) + FPS.suppression * 0.02;   // unter Beschuss zittern die Hände
      return value;
    }

    update(dt, input, player) {
      const w = this.current;
      const cfg = w.cfg;
      w.cooldown = Math.max(w.cooldown - dt, -dt);
      w.sinceShot += dt;
      w.bloom = Math.max(0, w.bloom - cfg.spread.recover * dt * (w.sinceShot > 0.1 ? 1 : 0.15));
      if (w.sinceShot > 0.2) w.heat = Math.max(0, w.heat - dt * 28);

      if (input.pressed.has('KeyR')) this.startReload();
      if (cfg.autoReloadDelay && !FPS.sim && w.ammo === 0 && w.sinceShot > cfg.autoReloadDelay) this.startReload();

      if (w.reloading > 0) this.updateReload(dt, w);
      if (w.cycling) this.updateBolt(dt, w);

      if (cfg.charge) {
        this.updateCharge(dt, input, player, w);
        this.animate(dt, input, player);
        return;
      }

      const trigger = FPS.sim ? this.simTrigger(input, w) : cfg.auto ? input.fire || input.firePressed : input.firePressed;
      if (trigger && w.reloading === 0 && w.cooldown <= 0 && !w.cycling && this.equip >= 1 && (!FPS.sim || this.soldier.ready >= 1)) {
        if (w.ammo > 0) {
          this.fire(w, player);
        } else if (input.firePressed) {
          this.sound.empty();
          if (!FPS.sim) this.startReload();
          else this.soldier.say(`EMPTY – PRESS ${FPS.keys.name('KeyR')}`);
        }
      }

      this.animate(dt, input, player);
    }

    /** Abzug im Modus REALISTIC: Einzelschuss, Feuerstoß oder Dauerfeuer, Pumpen, Schrotladen unterbrechen. */
    simTrigger(input, w) {
      const { cfg } = w;
      if (w.sinceShot > 0.35) w.string = 0;
      if (w.pumping && w.sinceShot > 0.3) {
        w.pumping = false;
        this.sound.boltOpen();
        this.eject(w, 0xb8322c, 0.03);
      }
      if (cfg.shells && w.reloading > 0 && w.ammo > 0 && input.firePressed) w.reloading = 0;
      const mode = cfg.modes[w.mode];
      if (mode === 'auto') return input.fire || input.firePressed;
      if (mode !== 'burst') return input.firePressed;
      if (w.ammo === 0) w.burst = 0;
      if (w.burst > 0) return true;
      if (input.firePressed && w.cooldown <= 0 && w.ammo > 0) w.burst = 3;
      return input.firePressed;
    }

    /** Aufladewaffe (Supernova): Halten lädt auf, Loslassen feuert, zu kurzes Halten bricht ab. */
    updateCharge(dt, input, player, w) {
      const c = w.cfg.charge;
      if (input.firePressed && w.ammo === 0 && w.reloading === 0) {
        this.sound.empty();
        this.startReload();
      }
      // RAGNARÖK: solange der Orbitalschlag läuft, gibt es keinen zweiten.
      const busy = this.isBusy ? this.isBusy(w) : false;
      if (busy && input.firePressed && w.ammo > 0) this.sound.empty();
      const ready = w.reloading === 0 && w.cooldown <= 0 && this.equip >= 1 && w.ammo > 0 && !busy;
      if (w.charging) {
        if (!ready) {
          this.cancelCharge();
          return;
        }
        w.charge += dt;
        if (!input.fire || w.charge >= c.time + c.hold) this.releaseCharge(w, player);
      } else if (ready && input.fire) {
        w.charging = true;
        w.charge = 0;
        if (w.cfg.orbital || w.cfg.moon || w.cfg.bang) this.sound.ragnarokCharge(c.time);
        else this.sound.novaCharge(c.time);
      }
    }

    releaseCharge(w, player) {
      const c = w.cfg.charge;
      const amount = Math.min(1, w.charge / c.time);
      this.cancelCharge();
      if (amount < c.minimum) {
        this.sound.novaAbort();
        w.cooldown = 0.25;
        return;
      }
      w.power = c.minPower + (1 - c.minPower) * ((amount - c.minimum) / (1 - c.minimum));
      this.fire(w, player);
    }

    /** Bricht das Aufladen ohne Schuss ab (Menü, Nachladen, Waffenwechsel). */
    cancelCharge() {
      const w = this.current;
      if (!w || !w.charging) return;
      w.charging = false;
      w.charge = 0;
      this.sound.novaChargeStop();
    }

    /** 0..1: Fortschritt zur vollen Ladung (nur bei Aufladewaffen). */
    get chargeFraction() {
      const w = this.current;
      return w && w.cfg.charge && w.charging ? Math.min(1, w.charge / w.cfg.charge.time) : 0;
    }

    fire(w, player) {
      const cfg = w.cfg;
      w.ammo--;
      w.cooldown += cfg.fireInterval;
      w.sinceShot = 0;

      const scale = 1 + w.heat * cfg.recoil.escalation;
      if (this.onShot) this.onShot(w, scale, w.heat);

      w.heat = Math.min(cfg.recoil.maxHeat, w.heat + 1);
      w.bloom = Math.min(cfg.spread.max, w.bloom + cfg.spread.perShot);

      const kick = cfg.viewKick;
      const calm = 1 - this.ads * 0.45;    // beim Zielen etwas gebändigt
      const grow = 1 + Math.min(scale - 1, 1.2) * 0.5;
      this.kickBack.kick(kick.back * calm * grow, kick.back * 2.2);
      this.kickUp.kick(kick.up * calm, kick.up * 3);
      this.kickRise.kick(kick.rise * calm * grow * rand(0.8, 1.2), kick.rise * 2.4);
      this.kickRoll.kick(rand(-kick.roll, kick.roll) * calm * grow, kick.roll * 2);
      this.kickSide.kick(rand(-kick.side, kick.side) * calm * grow, kick.side * 3);

      if (FPS.sim) {
        w.string++;
        w.pumping = cfg.modes[0] === 'pump';
        if (w.burst > 0 && --w.burst === 0) w.cooldown += cfg.burstPause;
      }
      const flashSize = cfg.flash || { ar15: 1.1, lmg: 1.5, rocket: 3.2, deagle: 2, shotgun: 3, sniper: 2.1, rail: 4, nova: 8, ragnarok: 9, moon: 8 }[cfg.id];
      this.fx.flash.trigger(flashSize * (cfg.quiet ? 0.3 : 1), { rail: 0x6fe6ff, nova: 0xc9a8ff, ragnarok: 0xff4a2a, moon: 0xffd98a, bigbang: 0xd8b8ff }[cfg.id]);
      if (cfg.sound) this.sound[cfg.sound](0); else if (cfg.caliber) this.sound.gunshot(cfg, 0, cfg.quiet); else this.sound.shot(cfg.id, cfg.quiet);

      if (cfg.id === 'ar15' || cfg.id === 'lmg') this.eject(w, 0xf2b134, 0.018);
      if (FPS.sim && ['ak', 'famas', 'smg', 'dmr', 'pistol', 'scar', 'p90', 'g18', 'minigun', 'amr', 'val', 'aa12', 'mg42', 'garand', 'stg', 'bar', 'mp40', 'thompson', 'luger', 'ppsh', 'svd', 'pkm'].includes(cfg.id)) this.eject(w, 0xf2b134, ['smg', 'pistol', 'p90', 'g18', 'mp40', 'thompson', 'luger', 'ppsh'].includes(cfg.id) ? 0.013 : 0.02);
      if (cfg.ping && w.ammo === 0) { this.eject(w, 0x8a919c, 0.04); this.sound.ping(); }
      if (cfg.id === 'deagle') this.eject(w, 0xf2b134, 0.026);
      if (cfg.id === 'sniper' || cfg.id === 'kar') w.cycling = { step: 0 };
    }

    eject(w, color, size) {
      const position = this.holder.worldToLocal(w.model.ejectPort.getWorldPosition(new THREE.Vector3()));
      const velocity = new THREE.Vector3(rand(0.7, 1.3), rand(0.5, 1.1), rand(-0.2, 0.4));
      this.fx.casings.spawn(position, velocity, size, color, 0.8, 5);
      this.sound.casing();
    }

    updateReload(dt, w) {
      const before = w.reloading / w.duration;
      w.reloading += dt;
      const after = w.reloading / w.duration;
      // Jede Waffe kann eigene Geräuschmarken mitbringen.
      const cues = w.model.reloadCues || [[0.18, 'magOut'], [0.66, 'magIn'], [0.84, 'charge']];
      for (const [mark, name] of cues) {
        if (before < mark && after >= mark) {
          this.sound[name]();
          if (name === 'breakOpen') for (let i = 0; i < 4; i++) this.eject(w, i % 2 ? 0xd93636 : 0xe0b04a, 0.03);
        }
      }
      if (after >= 1) {
        w.reloading = 0;
        if (!w.cfg.mags) w.ammo = w.cfg.magSize;
        else if (FPS.magazines.load(w)) w.reloading = 1e-4;   // nächste Schrotpatrone
        else this.soldier.magTime = 1.8;
        if (FPS.fun) FPS.magazines.stock(w, false);           // MAYHEM: Munition geht nie aus
      }
    }

    /** Kammerstängel hoch, zurück, vor, runter. */
    updateBolt(dt, w) {
      const t = w.sinceShot;
      const state = w.cycling;
      if (state.step === 0 && t > 0.38) { this.sound.boltOpen(); state.step = 1; }
      if (state.step === 1 && t > 0.62) { this.eject(w, 0xf2b134, 0.032); state.step = 2; }
      if (state.step === 2 && t > 0.86) { this.sound.boltClose(); state.step = 3; }
      if (t >= w.cfg.fireInterval - 0.1) w.cycling = false;
    }

    animate(dt, input, player) {
      const w = this.current;
      const model = w.model;
      this.time += dt;
      const drawn = this.equip;
      this.equip = Math.min(1, this.equip + dt * 2.8);
      if (drawn < 1 && this.equip === 1) this.kickRise.kick(0.02);   // rastet am Ende des Ziehens ein
      const away = Math.pow(1 - this.equip, 3);                      // schnell hoch, sanft in die Ruhelage

      // Zielen; die Sniper verlässt zum Repetieren kurz das Zielfernrohr.
      const lowered = FPS.sim ? 1 - this.soldier.ready : 0;   // Waffe unten beim Rennen, Verbinden, Magazinprüfen
      const blocked = w.reloading > 0 || (w.cycling && w.sinceShot > w.cfg.boltUnscopeDelay) || lowered > 0.6;
      const target = input.aim && !blocked ? 1 : 0;
      const rate = dt / w.cfg.adsTime * (FPS.sim ? this.soldier.handling : 1);
      const before = this.ads;
      this.ads += clamp(target - this.ads, -rate, rate);
      if (target && before === 0) this.sound.adsIn(!!model.optic);
      if (!target && before === 1) this.sound.adsOut();
      // Beim Anschlagen setzt die Waffe mit einem kleinen Stoß an der Schulter auf.
      if (this.ads === 1 && before < 1) {
        this.kickBack.kick(0.016);
        this.kickRise.kick(-0.02);
        this.kickRoll.kick(0.014);
      }
      const ads = segment(this.ads, 0, 1);
      // Bogen der Bewegung: 0 in der Hüfte und am Auge, dazwischen schwingt die Waffe hoch und kippt ein.
      const arc = Math.sin(this.ads * Math.PI) * (target ? 1 : 0.55);
      const free = 1 - ads * 0.85;

      this.sway.x = damp(this.sway.x, clamp(-input.dx * 0.0016, -0.08, 0.08), 9, dt);
      this.sway.y = damp(this.sway.y, clamp(input.dy * 0.0016, -0.08, 0.08), 9, dt);

      this.stride = damp(this.stride, clamp(player.speed / FPS.CONFIG.player.speed, 0, 1) * (player.onGround ? 1 : 0.2) * (1 - (player.slideBlend || 0)), 10, dt);
      const { stride } = this;
      const bobX = Math.sin(player.bobPhase) * 0.017 * stride;
      const bobY = -Math.abs(Math.cos(player.bobPhase)) * 0.017 * stride + Math.sin(this.time * 1.7) * 0.0028;
      const air = this.air = damp(this.air, clamp(-player.velocity.y * 0.004, -0.04, 0.04), 14, dt);
      // Beim seitlichen Laufen hängt die Waffe etwas nach.
      const { x: vx, z: vz } = player.velocity;
      this.drift = damp(this.drift, clamp((vx * Math.cos(player.yaw) - vz * Math.sin(player.yaw)) * 0.0022, -0.02, 0.02), 7, dt);

      // Schwere Waffen federn träger (tempo < 1).
      this.springs.forEach((s) => s.update(dt * (w.cfg.viewKick.tempo || 1)));

      this.check = damp(this.check, FPS.sim && this.soldier.looking > 0 ? 1 : 0, 10, dt);

      // Nachlade- und Repetierbewegung
      let tilt = 0;
      let magDrop = 0;
      let chargePull = 0;
      if (w.reloading > 0) {
        const p = w.reloading / w.duration;
        tilt = segment(p, 0, 0.18) * (1 - segment(p, 0.82, 1));
        magDrop = segment(p, 0.18, 0.34) * (1 - segment(p, 0.5, 0.66));
        chargePull = segment(p, 0.82, 0.87) * (1 - segment(p, 0.9, 0.95));
      }
      const raise = model.animate ? 0 : tilt;   // Waffen mit eigener Mechanik kippen wie bisher
      if (raise) tilt = 0;
      let boltLift = 0;
      let boltBack = 0;
      let boltTilt = 0;
      if (w.cycling) {
        const t = w.sinceShot;
        boltLift = segment(t, 0.36, 0.48) * (1 - segment(t, 0.96, 1.08));
        boltBack = segment(t, 0.5, 0.64) * (1 - segment(t, 0.82, 0.93));
        boltTilt = segment(t, 0.28, 0.5) * (1 - segment(t, 0.95, 1.2));
      }

      // Waffen mit eigener Mechanik (Rail-Cannon) animieren ihre Teile selbst.
      if (model.animate) {
        const reload = w.reloading > 0 ? w.reloading / w.duration : 0;
        model.animate({ reload, ammo: w.ammo, sinceShot: w.sinceShot, time: this.time, charge: this.chargeFraction, ads: this.ads });
        // Aufladen: die ganze Kanone vibriert.
        const charging = segment(reload, 0.76, 0.96) * (reload < 0.97 ? 1 : 0);
        this.kickSide.x += Math.sin(this.time * 90) * 0.004 * charging;
        // Beim Aufladen der Supernova rüttelt die ganze Waffe.
        const rattle = this.chargeFraction;
        this.kickSide.x += Math.sin(this.time * 83) * 0.0035 * rattle * rattle;
        this.kickUp.x += Math.cos(this.time * 71) * 0.0025 * rattle * rattle;
      } else {
        const { magazine } = w.grips;
        magazine.part.position.y = magazine.rest.y - magDrop * 0.34 - this.check * 0.07;
        magazine.part.rotation.x = magDrop * 0.35;   // kippt nach vorn aus dem Schacht
      }
      if (w.grips.charge && !model.animate) {   // beim Schuss läuft der Verschluss mit
        const { part, rest } = w.grips.charge;
        part.position.z = rest.z + Math.max(chargePull * 0.06, Math.max(0, 1 - w.sinceShot / (w.cfg.slam || 0.07)) * 0.045);
      }
      if (model.parts.bolt) {
        model.parts.bolt.rotation.z = boltLift * 1.0;
        model.parts.bolt.position.z = 0.05 + boltBack * 0.11 + chargePull * 0.11;
      }

      const reloading = w.reloading > 0 ? w.reloading / w.duration : 0;
      w.moveHands(reloading, this.check, w.cycling || (w.cfg.id === 'kar' && reloading) ? Math.max(segment(w.sinceShot, 0.24, 0.38) * (1 - segment(w.sinceShot, 1.02, 1.2)), segment(reloading, 0.02, 0.08) * (1 - segment(reloading, 0.92, 1))) : 0);

      // Optik: Beim Zielen kommt nur ein Teil des Rückstoßes am Auge an.
      const optic = model.optic;
      const soft = optic ? w.cfg.viewKick.ads : null;
      const shift = soft ? 1 - ads * (1 - soft.shift) : free;
      const back = this.kickBack.x * (soft ? 1 - ads * (1 - soft.back) : 1 - ads * 0.35);
      const rise = this.kickRise.x * (soft ? 1 - ads * (1 - soft.rise) : 1);

      // Atem-Bewegung des Gehäuses; die Zielrichtung selbst atmet in der Kamera.
      const breathing = w.cfg.breath ? ads : 0;
      const breathX = Math.sin(this.time * 1.15) * 0.0011 * breathing;
      const breathY = Math.sin(this.time * 1.9) * 0.0014 * breathing;

      const group = model.group;
      group.position.copy(model.hip).lerp(model.ads, ads);
      if (optic) {
        // Schmale Fenster: Optik etwas weiter weg, damit sie ganz ins Bild passt.
        const narrow = Math.min(1, window.innerWidth / Math.max(1, window.innerHeight) / 1.15);
        group.position.z -= (-model.ads.z - optic.eyeZ) * (1 / narrow - 1) * ads;
      }
      // Beim Wallrunning schiebt es die Waffe von der Wand weg und kippt sie mit der Kamera.
      // Im Slide hängt die Waffe tiefer und kippt nach innen.
      const lean = (player.wallTilt || 0) + (player.slideBlend || 0) * 0.32;
      group.position.x -= lean * 0.2 * free;
      group.position.y -= (player.slideBlend || 0) * 0.035 * free;
      const eye = group.position.clone();   // Ruhelage ohne Wippen und Rückstoß
      group.position.x += (bobX + this.sway.x * 0.5 - this.drift) * free + breathX + this.kickSide.x * shift;
      group.position.y += (bobY + this.sway.y * 0.5 + air) * free + breathY + this.kickUp.x * shift - tilt * 0.07 - away * 0.35;
      group.position.z += soft ? Math.min(back, 0.6 - ads * 0.54) : back;
      group.rotation.set(
        rise + this.sway.y * free - tilt * 0.35 - away * 0.9 + boltTilt * 0.1,
        this.sway.x * 1.4 * free + this.kickSide.x * 1.5 * shift + tilt * 0.35,
        this.kickRoll.x * (soft ? shift : 1) + (this.sway.x - this.drift * 1.5) * free + lean * 0.9 * free + tilt * 0.6 + away * 0.25 - boltTilt * 0.28 - Math.sin(player.bobPhase) * 0.012 * stride * free
      );

      // Klettern: die Hände sind an der Kante, die Waffe hängt weg. Kriechen: sie schiebt sich im Takt der Ellbogen vor.
      this.climb = damp(this.climb, player.mantle ? 1 : 0, player.mantle ? 18 : 9, dt);
      const crawl = player.proneBlend * Math.min(1, player.speed / 0.6) * (1 - ads);
      const elbows = Math.sin(this.time * 4.4);
      group.position.x += elbows * 0.03 * crawl;
      group.position.y -= this.climb * 0.24 + Math.abs(elbows) * 0.025 * crawl;
      group.position.z += elbows * 0.03 * crawl;
      group.rotation.x -= this.climb * 0.7;
      group.rotation.z += this.climb * 0.45 + elbows * 0.1 * crawl + this.check * 0.55;
      group.rotation.y += this.check * 0.3;
      if (this.holster) {
        const { model: old } = this.holster;
        const down = FPS.util.smooth(Math.min(1, (this.holster.time += dt) / 0.16));
        old.group.position.copy(old.hip).y -= down * 0.4;
        old.group.rotation.set(-down * 0.7, down * 0.3, down * 0.5);
        if (down === 1) { if (old !== model) old.group.visible = false; this.holster = null; }
      }

      // Nachladen: Waffe hoch und quer vor das Gesicht, damit man Schacht und Hand sieht
      if (raise > 0) {
        group.position.x -= raise * 0.07;
        group.position.y += raise * 0.13;
        group.rotation.x += raise * 0.3 + Math.sin(this.time * 9) * 0.012 * raise;
        group.rotation.y += raise * 0.35;
        group.rotation.z -= raise * 0.62;
      }

      if (lowered > 0) {
        group.position.y -= lowered * 0.09;
        group.rotation.x -= lowered * 0.35;
        group.rotation.y += lowered * 0.55;
      }

      // Anlegen: Waffe taucht kurz ab, kippt nach innen und dreht sich dann in die Visierlinie.
      group.position.x += arc * 0.012;
      group.position.y -= arc * 0.03;
      group.position.z += arc * 0.045;
      group.rotation.x += arc * 0.1;
      group.rotation.y += arc * 0.07;
      group.rotation.z += arc * 0.16;

      // Verkippung und Fortschritt an das Glas aller Visiere
      const glass = FPS.glass.shared;
      glass.uAds.value = ads;
      glass.uTime.value = this.time;
      glass.uTilt.value.set(
        this.sway.x * 0.9 + this.kickSide.x * 0.8 + this.kickRoll.x * 0.25 + bobX * 0.6 + arc * 0.05,
        this.sway.y * 0.9 + rise * 0.22 + this.kickUp.x * 0.5 + Math.sin(this.time * 1.3) * 0.002
      );

      if (optic) {
        // Der Hochschlag dreht beim Zielen um das Okular, sonst träfe das Rohr das Auge.
        const pivot = new THREE.Vector3(0, -model.ads.y, optic.eyeZ);
        const turned = pivot.clone().applyEuler(group.rotation);
        group.position.addScaledVector(pivot.clone().sub(turned), ads);

        optic.update(ads);
        const height = -model.ads.y;
        optic.reticle.position.set(
          eye.x + this.kickSide.x * shift,
          eye.y + height + this.kickUp.x * shift + rise * 0.02,
          eye.z + optic.eyeZ + Math.min(back, 0.06)
        );
        optic.reticle.rotation.z = this.kickRoll.x * shift;
      }
    }

    get scoped() {
      return (this.current.cfg.id === 'sniper' || !!this.current.cfg.scope) && this.ads > 0.92;
    }
  }

  FPS.WeaponSystem = WeaponSystem;
})();
