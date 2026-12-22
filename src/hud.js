// HUD: Fadenkreuz, Trefferanzeige, Munition, Punkte, Zielfernrohr.
(() => {
  const $ = (id) => document.getElementById(id);

  class Hud {
    constructor() {
      this.root = $('hud');
      this.crosshair = $('crosshair');
      this.hitmarker = $('hitmarker');
      this.popups = $('popups');
      this.reload = $('reload');
      this.reloadBar = this.reload.querySelector('b');
      this.mag = $('mag');
      this.pips = $('pips');
      this.scope = $('scope');
      this.wallrun = $('wallrun');
      this.chargeBox = $('charge');
      this.chargeBar = this.chargeBox.querySelector('b');
      this.pullFx = $('pull');
      this.uplinkBox = $('uplink');
      this.uplinkBar = this.uplinkBox.querySelector('b');
      this.orbital = null;
      this.flashDecay = 9;
      this.pull = 0;
      this.wallBar = this.wallrun.querySelector('b');
      this.speedo = $('speedo');
      this.dashPips = [...$('dash').children];
      this.moveState = $('move-state');
      this.speedLines = $('speedlines');
      this.shownSpeed = -1;
      this.shownState = '';
      this.points = $('points');
      this.kills = $('kills');
      this.name = $('weapon-name');
      this.flashScreen = $('flash');
      this.flashAlpha = 0;
      this.hitTime = 0;
      this.gap = 8;
      this.reset();
    }

    /** Killstreak-Anzeige unter dem Punktestand. */
    setStreak(count, needed, text) {
      if (this.streakKey === text) return;   // läuft jeden Frame: DOM nur bei Änderung anfassen
      this.streakKey = text;
      if (!this.streakBox) {
        this.streakBox = $('streak');
        this.streakBar = this.streakBox.querySelector('b');
        this.streakText = $('streak-text');
      }
      const ready = count >= needed;
      this.streakBox.classList.toggle('ready', ready);
      this.streakBar.style.width = `${Math.min(1, count / needed) * 100}%`;
      this.streakText.textContent = text.replace(/ {2,}/g, '\t');   // Spalten: die Schrift ist nicht dicktengleich
    }

    reset() {
      this.score = 0;
      this.killCount = 0;
      this.points.textContent = '0';
      this.kills.textContent = '0';
    }

    show(visible) {
      this.root.classList.toggle('hidden', !visible);
      this.flash(0);
      if (visible) this.fadeIn();
    }

    /** Weißes Aufblitzen des ganzen Bildschirms. */
    flash(alpha, decay = 9) {
      this.flashDecay = decay;
      this.flashAlpha = alpha;
      this.flashScreen.style.opacity = alpha;
    }

    setWeapon(config) {
      this.name.textContent = config.name;
      this.pips.classList.toggle('big', config.magSize <= 10);
      this.pips.innerHTML = '<i></i>'.repeat(config.magSize);
      this.shownAmmo = -1;
      $('ammo').animate([{ transform: 'translateX(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }

    /** Aus dem Schwarzen einblenden: Einstieg, neues Leben. */
    fadeIn(ms = 320) {
      $('fade').animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
    }

    registerHit({ points, killed, head, kills = killed ? 1 : 0, label = head ? ' HEADSHOT' : '' }) {
      this.score += points;
      this.killCount += kills;
      this.points.textContent = this.score;
      this.kills.textContent = this.killCount;

      this.hitTime = killed ? 0.28 : 0.16;
      this.hitmarker.classList.toggle('kill', killed);

      if (kills && this.onKills) this.onKills(kills);

      const popup = document.createElement('div');
      popup.className = head ? 'popup head' : 'popup';
      popup.textContent = `+${points}${label}`;
      popup.style.top = `${(this.popups.childElementCount % 5) * 26}px`;   // mehrere auf einmal untereinander
      popup.addEventListener('animationend', () => popup.remove());
      this.popups.appendChild(popup);
    }

    update(dt, { weapons, player, camera, rig }) {
      const weapon = weapons.current;

      // Fadenkreuz entspricht der Streuung, optisch etwas überzeichnet.
      const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
      const target = 4 + (Math.tan(weapons.spread(player)) / Math.tan(halfFov)) * (window.innerHeight / 2) * 1.25;
      this.gap = FPS.util.damp(this.gap, target, 28, dt);
      this.crosshair.style.setProperty('--gap', `${Math.min(this.gap, 150).toFixed(1)}px`);
      this.crosshair.style.opacity = Math.max(0, 1 - weapons.ads * 2);

      if (this.flashAlpha > 0) {
        this.flash(this.flashAlpha < 0.01 ? 0 : this.flashAlpha * Math.exp(-this.flashDecay * dt), this.flashDecay);
      }

      this.hitTime -= dt;
      this.hitmarker.style.opacity = FPS.util.clamp(this.hitTime / 0.1, 0, 1);   // blendet aus, statt zu verschwinden
      this.hitmarker.style.transform = `scale(${1 + Math.pow(Math.max(0, this.hitTime) * 3.4, 2)})`;

      const aimed = FPS.util.smooth(weapons.ads) * (weapon.cfg.vignette || 0);
      this.scope.style.opacity = aimed;
      this.scope.style.visibility = aimed > 0.01 ? 'visible' : 'hidden';

      // Supernova: Ladebalken und Sog-Vignette (Aufladen oder fremde Singularität in der Nähe).
      const charge = weapons.chargeFraction;
      const charging = !!weapon.charging;
      const moon = !!weapon.cfg.moon;
      const orbital = !!weapon.cfg.orbital || moon;
      this.chargeBox.classList.toggle('hidden', !charging);
      this.chargeBox.classList.toggle('full', charge >= 1);
      this.chargeBox.classList.toggle('red', orbital);
      if (charging) {
        this.chargeBar.style.width = `${charge * 100}%`;
        const label = weapon.cfg.bang ? (charge >= 1 ? 'EVERYTHING IN ONE POINT – RELEASE' : 'FOLDING THE UNIVERSE') : moon ? (charge >= 1 ? 'MOON IN REACH – RELEASE' : 'REACHING FOR THE MOON') : orbital ? (charge >= 1 ? 'TARGET LOCKED – RELEASE' : 'ACQUIRING TARGET') : 'SINGULARITY CHARGING';
        if (this.chargeLabel !== label) this.chargeBox.firstElementChild.textContent = this.chargeLabel = label;
      }
      const pull = Math.max(charge * charge * 0.9, this.pull);
      this.pullFx.classList.toggle('red', orbital && this.pull < 0.05);
      this.pullFx.style.opacity = pull;
      this.pullFx.style.visibility = pull > 0.01 ? 'visible' : 'hidden';

      // RAGNARÖK: Phase des Orbitalschlags mit Restzeit
      const status = this.orbital;
      this.uplinkBox.classList.toggle('hidden', !status);
      if (status) {
        if (this.uplinkLabel !== status.label) this.uplinkBox.firstElementChild.textContent = this.uplinkLabel = status.label;
        this.uplinkBar.style.width = `${FPS.util.clamp(status.fraction, 0, 1) * 100}%`;
      }

      // Wallrun-Anzeige: Restzeit an der Wand.
      const wall = player.wall;
      this.wallrun.classList.toggle('hidden', !wall);
      if (wall) this.wallBar.style.width = `${Math.max(0, 1 - player.wallTime / FPS.CONFIG.player.wallrun.maxTime) * 100}%`;

      // Movement: Tacho, Dash-Ladungen, aktueller Zustand und Speedlines.
      const speed = Math.round(Math.hypot(player.velocity.x + player.knock.x, player.velocity.z + player.knock.z));
      if (speed !== this.shownSpeed) {
        this.shownSpeed = speed;
        this.speedo.textContent = speed;
      }
      this.dashPips.forEach((pip, i) => {
        const fill = FPS.util.clamp(player.dashCharge - i, 0, 1);
        pip.style.setProperty('--fill', `${fill * 100}%`);
        pip.classList.toggle('ready', fill >= 1);
      });
      const state = player.mantle ? 'CLIMB' : player.slamming ? 'SLAM' : player.sliding ? 'SLIDE'
        : player.dashTime > 0 ? 'DASH' : player.crouched ? 'CROUCH' : '';
      if (state !== this.shownState) {
        this.shownState = state;
        this.moveState.textContent = state;
      }
      const lines = Math.pow(player.speedBlend, 1.4) * 0.75 * (1 - weapons.ads);
      this.speedLines.style.opacity = lines;
      this.speedLines.style.visibility = lines > 0.02 ? 'visible' : 'hidden';
      this.lineTime = (this.lineTime || 0) + dt;
      if (lines > 0.02 && this.lineTime > 0.045) {   // fester Takt: bei 144 Hz flimmert es sonst
        this.lineTime = 0;
        this.speedLines.style.transform = `rotate(${(Math.random() * 4).toFixed(2)}deg)`;
      }

      if (weapon.ammo !== this.shownAmmo) {
        this.shownAmmo = weapon.ammo;
        this.mag.textContent = weapon.ammo;
        this.mag.classList.toggle('low', weapon.ammo <= weapon.cfg.magSize * 0.2);
        [...this.pips.children].forEach((pip, i) => pip.classList.toggle('used', i >= weapon.ammo));
      }

      const progress = weapons.reloadProgress;
      // Solange der Orbitalschlag läuft, ist "leer" kein Hinweis wert.
      const empty = weapon.ammo === 0 && progress === 0 && !((orbital || weapon.cfg.bang) && status);
      this.reload.classList.toggle('hidden', progress === 0 && !empty);
      const loading = { rail: 'LOADING ENERGY CORES', nova: 'LOADING SINGULARITY CELL', ragnarok: 'SWAPPING TARGET MODULE', moon: 'GROWING A NEW MOON', bigbang: 'GROWING A NEW UNIVERSE' }[weapon.cfg.id] || 'RELOADING';
      this.reload.firstElementChild.textContent = empty ? `EMPTY – PRESS ${FPS.keys.name('KeyR')}` : loading;
      this.reloadBar.style.width = `${progress * 100}%`;
    }
  }

  FPS.Hud = Hud;
})();
