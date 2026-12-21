// Spielmodi im Raum: der Host startet ein Match, gespielt wird, bis einer das Ziel erreicht.
// Jeder zählt seine eigenen Punkte und schickt sie mit der Position mit; der Host entscheidet, wer gewonnen hat.
(() => {
  const LADDER = ['ar15', 'sniper', 'rail', 'ar15', 'sniper'];   // Gun Game: Waffe pro Stufe
  const MODES = {
    dm: { name: 'DEATHMATCH', info: 'Free for all. First to 10 kills wins.', limit: 10, unit: ' kills' },
    koth: { name: 'KING OF THE HILL', info: 'Stand in the glowing zone to score. First to 60 seconds wins. Kills don\'t count.', limit: 60, unit: 's' },
    gg: { name: 'GUN GAME', info: 'Every kill gives you the next weapon: AR-15 → Sniper → Rail-Cannon → AR-15 → Sniper. First through the ladder wins.', limit: LADDER.length, unit: ' kills' }
  };
  // Party-Regeln, die der Host in der Lobby einschaltet (als Buchstaben-String übers Netz)
  const RULES = { b: 'Big heads', l: 'Low gravity', i: 'Instagib (one hit kills)' };
  const MAX_HP = 100;
  const MAX_DAMAGE = 250;   // trust boundary: Obergrenze pro Treffer; mehr als 100 HP braucht ohnehin keiner
  const MAX_KNOCK = 60;     // trust boundary: Obergrenze fürs Wegschleudern (m/s)
  const BANNER_TIME = 4;    // Sekunden Siegesanzeige, danach zurück in die Lobby
  const SPAWN_SAFE = 2;     // Sekunden unverwundbar nach dem Respawn (gegen Spawn-Camper)
  const DEATH_TIME = 2;     // Sekunden Todesbildschirm
  const BASE_GRAVITY = FPS.CONFIG.player.gravity;
  const round = (v) => Math.round(v * 10) / 10;

  class Match {
    constructor({ net, player, hud, sound, scene }) {
      Object.assign(this, { net, player, hud, sound });
      this.mode = null;       // null = kein Match (Solo oder freies Herumlaufen im Raum)
      this.rules = '';
      this.hp = MAX_HP;
      this.held = 0;          // King of the Hill: Sekunden in der Zone
      this.since = 0;
      this.ending = 0;
      this.onStart = null;    // () => {} wenn ein Match beginnt
      this.onEnd = null;      // () => {} nach der Siegesanzeige
      this.onWeapon = null;   // (id) => {} Gun Game gibt die Waffe vor
      this.box = document.getElementById('match');
      this.status = document.getElementById('match-status');
      this.hpBar = document.getElementById('match-hp');
      this.feed = document.getElementById('match-feed');
      this.banner = document.getElementById('match-banner');
      this.announcer = document.getElementById('announce');
      this.board = document.getElementById('match-board');
      this.deathText = document.getElementById('death');
      this.dead = 0;
      this.damage = document.getElementById('damage');

      // Leuchtender Ring für King of the Hill
      this.zone = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1, 48),
        new THREE.MeshBasicMaterial({ color: 0xffd32a, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
      );
      this.zone.rotation.x = -Math.PI / 2;
      this.zone.visible = false;
      scene.add(this.zone);

      net.onEvent = (id, msg) => this.event(id, msg);
    }

    /** Gun Game: diese Waffe muss man gerade tragen (sonst null). */
    get forced() {
      return this.mode === 'gg' ? LADDER[Math.min(this.net.score, LADDER.length - 1)] : null;
    }

    nameOf(id) {
      const remote = this.net.remotes.get(id);
      return remote ? remote.name : 'Someone';
    }

    /** Nachrichten anderer Spieler. Start/Ende lässt das Netz nur vom Host durch. */
    event(id, msg) {
      const me = this.net.peer && this.net.peer.id;
      if (msg.e === 'start' && Object.hasOwn(MODES, msg.g)) return this.start(msg.g);
      if (msg.e === 'end' && this.mode && !this.ending) return this.end(String(msg.w || '?').slice(0, 16));
      if (msg.e === 'hit' && msg.to === me) {
        // Wegschleudern geht auch ohne Match – Freunde durch die Gegend schießen macht auch im Free Roam Spaß.
        if (Array.isArray(msg.k) && msg.k.length === 3 && msg.k.every(Number.isFinite)) this.knock(msg.k);
        if (this.mode && !this.ending && Number.isFinite(msg.d) && msg.d > 0) this.hurt(id, Math.min(msg.d, MAX_DAMAGE));
        return;
      }
      if (msg.e !== 'died' || !this.mode || this.ending) return;
      this.log(`${msg.by === me ? 'You' : this.nameOf(msg.by)} ✖ ${this.nameOf(id)}`);
      this.firstBlood();
      if (msg.by === me) this.scored(id);
    }

    /** Eigener Kill: Punkte, Gun-Game-Stufe, Multi-Kill-Ansage. */
    scored(victim) {
      if (this.mode !== 'koth') this.net.score++;
      this.hud.registerHit({ points: 100, killed: true, head: false, kills: 0, label: ` KILLED ${this.nameOf(victim)}` });
      if (this.mode === 'gg' && this.net.score < LADDER.length && this.onWeapon) this.onWeapon(this.forced);
      this.streak++;
      this.multi = this.since - this.lastKill < 4 ? this.multi + 1 : 1;
      this.lastKill = this.since;
      const text = this.streak === 10 ? 'UNSTOPPABLE' : this.streak === 5 ? 'RAMPAGE'
        : this.multi >= 4 ? 'MULTI KILL' : this.multi === 3 ? 'TRIPLE KILL' : this.multi === 2 ? 'DOUBLE KILL' : '';
      if (text) this.announce(text);
    }

    firstBlood() {
      if (this.blooded) return;
      this.blooded = true;
      this.announce('FIRST BLOOD');
    }

    announce(text) {
      this.announcer.textContent = text;
      this.announcer.classList.remove('show');
      void this.announcer.offsetWidth;   // Animation neu starten
      this.announcer.classList.add('show');
      this.sound.streakReady();
    }

    start(mode) {
      this.mode = mode;
      this.rules = this.net.rules;
      this.net.score = 0;
      this.held = this.since = this.ending = this.streak = this.multi = 0;
      this.lastKill = -99;
      this.blooded = false;
      FPS.CONFIG.player.gravity = BASE_GRAVITY * (this.rules.includes('l') ? 0.4 : 1);
      const zone = FPS.MAPS[this.net.map].zone;   // [x, z, Boden-y, Radius]
      this.zone.visible = mode === 'koth';
      if (zone) {
        this.zone.position.set(zone[0], zone[2] + 0.05, zone[1]);
        this.zone.scale.setScalar(zone[3]);
      }
      this.box.classList.remove('hidden');
      this.banner.classList.add('hidden');
      const rules = [...this.rules].map((r) => RULES[r].split(' (')[0].toUpperCase());
      this.feed.textContent = `${MODES[mode].name}${rules.length ? ` + ${rules.join(' + ')}` : ''} – GO!`;
      this.respawn();
      if (this.forced && this.onWeapon) this.onWeapon(this.forced);
      if (this.onStart) this.onStart();
    }

    end(winner) {
      this.ending = BANNER_TIME;
      this.banner.textContent = `${winner} WINS`;
      this.banner.classList.remove('hidden');
      this.sound.streakReady();
    }

    stop() {
      if (this.dead > 0) this.respawn();   // nicht unter der Map hängen bleiben
      this.mode = null;
      this.rules = '';
      this.net.score = 0;
      FPS.CONFIG.player.gravity = BASE_GRAVITY;
      this.zone.visible = false;
      this.box.classList.add('hidden');
      this.banner.classList.add('hidden');
    }

    respawn() {
      const spawns = FPS.MAPS[this.net.map].spawns;
      FPS.CONFIG.arena.spawn = spawns[Math.floor(Math.random() * spawns.length)];
      this.player.spawn();
      this.hp = MAX_HP;
      this.safe = SPAWN_SAFE;
      this.dead = 0;
      this.deathText.classList.add('hidden');
    }

    /** Treffer an einen Mitspieler schicken: Schaden nur im Match, Wegschleudern (k) immer. */
    send(id, d, head, k) {
      const live = this.mode && !this.ending;
      if (!live && !k) return;
      if (live && this.rules.includes('i')) d = MAX_DAMAGE;
      this.net.event({ e: 'hit', to: id, d: live ? d : 0, k });
      if (!live) return;
      this.hud.registerHit({ points: Math.round(Math.min(d, MAX_HP)), killed: false, head, kills: 0 });
      this.sound.hit(head);
    }

    /** Eigener Kugeltreffer auf einen Mitspieler. */
    shoot(id, cfg, head) {
      this.send(id, cfg.damage * (head ? cfg.headMultiplier || 1 : 1), head);
    }

    /** Eigene Explosion (Rail-Cannon, Slam): Schaden mit Abfall nach außen, alle im Radius fliegen weg. */
    blast(point, cfg, damage) {
      for (const [id, remote] of this.net.remotes) {
        const dir = remote.group.position.clone().setY(remote.group.position.y + 1).sub(point);
        const distance = dir.length();
        if (distance > cfg.radius) continue;
        const f = 1 - 0.6 * distance / cfg.radius;
        dir.setY(0);
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
        dir.normalize();
        this.send(id, damage * f, false, [dir.x * cfg.launchSpeed * f, cfg.launchLift * f, dir.z * cfg.launchSpeed * f].map(round));
      }
    }

    /** Von einer fremden Explosion weggeschleudert werden. */
    knock([x, y, z]) {
      const clamp = (v) => Math.max(-MAX_KNOCK, Math.min(MAX_KNOCK, v));
      const p = this.player;
      p.knock.x += clamp(x);
      p.knock.z += clamp(z);
      p.velocity.y = Math.max(p.velocity.y, clamp(y));
      p.onGround = false;
      p.launched = true;
      p.airTime = 0;
      p.wall = null;
    }

    hurt(from, d) {
      if (this.safe > 0 || this.dead > 0) return;
      this.hp -= d;
      this.damage.style.opacity = 0.7;
      this.sound.hit(false);
      if (this.hp > 0) return;
      this.net.event({ e: 'died', by: from });
      this.log(`${this.nameOf(from)} ✖ You`);
      this.firstBlood();
      this.streak = 0;
      // Todesbildschirm: kurz auf den Killer schauen, dann Respawn. Die eigene Figur verschwindet so lange unter der Map.
      this.dead = DEATH_TIME;
      this.killer = from;
      this.deathAt = this.player.position.clone();
      this.player.position.y = -60;
      this.player.velocity.set(0, 0, 0);
      this.deathText.textContent = `KILLED BY ${this.nameOf(from)}`;
      this.deathText.classList.remove('hidden');
    }

    /** Kamera während des Todesbildschirms: von oben hinter dem Todesort auf den Killer. */
    deathView(camera) {
      const killer = this.net.remotes.get(this.killer);
      const look = killer ? killer.group.position.clone().setY(killer.group.position.y + 1.2) : this.deathAt;
      const back = this.deathAt.clone().sub(look).setY(0);
      if (back.lengthSq() < 1e-4) back.set(0, 0, 1);
      camera.position.copy(this.deathAt).addScaledVector(back.normalize(), 2.5).setY(this.deathAt.y + 3);
      camera.lookAt(look);
    }

    log(text) {
      this.feed.textContent = text;
    }

    /** Alle Spieler mit Punkten, eigene zuerst. */
    scores() {
      const me = { name: (this.net.session && this.net.session.name) || 'You', score: this.net.score };
      return [me, ...[...this.net.remotes.values()].map((r) => ({ name: r.name, score: r.score }))];
    }

    update(dt) {
      this.damage.style.opacity = Math.max(0, (Number(this.damage.style.opacity) || 0) - dt * 1.5);
      // Big Heads: Köpfe (und Visier) der Mitspieler aufblasen – größere Trefferfläche
      const head = this.mode && this.rules.includes('b') ? 2.4 : 1;
      for (const remote of this.net.remotes.values()) {
        const [, skull, visor] = remote.group.children;
        skull.scale.setScalar(head);
        visor.scale.setScalar(head);
        visor.position.z = -0.23 * head;
      }
      if (!this.mode) return;
      if (!this.net.session) return this.stop();   // Raum verlassen
      if (this.ending > 0) {
        this.ending -= dt;
        if (this.ending <= 0) {
          this.stop();
          if (this.onEnd) this.onEnd();
        }
        return;
      }
      this.since += dt;
      this.safe -= dt;
      if (this.dead > 0) {
        this.dead -= dt;
        if (this.dead <= 0) this.respawn();
      }
      const cfg = MODES[this.mode];
      let inZone = false;
      if (this.mode === 'koth' && this.zone.visible) {
        const p = this.player.position;
        const z = this.zone.position;
        inZone = Math.hypot(p.x - z.x, p.z - z.z) < this.zone.scale.x && p.y > z.y - 0.6;
        if (inZone) this.held += dt;
        this.net.score = Math.floor(this.held);
        this.zone.material.color.set(inZone ? 0x3dff7a : 0xffd32a);
      }

      const all = this.scores();
      const lead = all.reduce((a, b) => (b.score > a.score ? b : a));
      // Erst nach einer Sekunde prüfen: alte Punktstände aus dem letzten Match sind dann überschrieben.
      if (this.net.session.mode === 'host' && this.since > 1 && lead.score >= cfg.limit) {
        this.net.event({ e: 'end', w: lead.name });
        this.end(lead.name);
      }
      const extra = this.mode === 'koth' ? (inZone ? ' · IN THE ZONE' : ' · GET TO THE ZONE')
        : this.mode === 'gg' ? ` · ${FPS.CONFIG.weapons[this.forced].name}` : '';
      this.status.textContent = `${cfg.name} · YOU ${this.net.score}/${cfg.limit}${cfg.unit}${extra}${this.safe > 0 ? ' · SPAWN PROTECTION' : ''}`;
      this.hpBar.style.width = `${Math.max(0, this.hp)}%`;
      const board = all.slice(1).concat(all[0]).sort((a, b) => b.score - a.score).slice(0, 6)
        .map((p, i) => `${i + 1}. ${p === all[0] ? '▶ ' : ''}${p.name}  ${p.score}`).join('\n');
      if (board !== this.lastBoard) this.board.textContent = this.lastBoard = board;
    }
  }

  FPS.MODES = MODES;
  FPS.RULES = RULES;
  FPS.MATCH_WEAPONS = ['ar15', 'sniper', 'rail'];   // Supernova und Ragnarök sind zu groß fürs Match – gesperrt
  FPS.Match = Match;
})();
