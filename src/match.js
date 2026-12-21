// Spielmodi im Raum: der Host startet ein Match, gespielt wird, bis einer das Ziel erreicht.
// Jeder zählt seine eigenen Punkte und schickt sie mit der Position mit; der Host entscheidet, wer gewonnen hat.
(() => {
  const MODES = {
    dm: { name: 'DEATHMATCH', info: 'Free for all. First to 10 kills wins.', limit: 10, unit: ' kills' },
    koth: { name: 'KING OF THE HILL', info: 'Stand in the glowing zone to score. First to 60 seconds wins. Kills don\'t count.', limit: 60, unit: 's' }
  };
  const MAX_HP = 100;
  const MAX_DAMAGE = 250;   // trust boundary: Obergrenze pro Treffer; mehr als 100 HP braucht ohnehin keiner
  const BANNER_TIME = 4;    // Sekunden Siegesanzeige, danach zurück in die Lobby

  class Match {
    constructor({ net, player, hud, sound, scene }) {
      Object.assign(this, { net, player, hud, sound });
      this.mode = null;       // null = kein Match (Solo oder freies Herumlaufen im Raum)
      this.hp = MAX_HP;
      this.held = 0;          // King of the Hill: Sekunden in der Zone
      this.since = 0;
      this.ending = 0;
      this.onStart = null;    // () => {} wenn ein Match beginnt
      this.onEnd = null;      // () => {} nach der Siegesanzeige
      this.box = document.getElementById('match');
      this.status = document.getElementById('match-status');
      this.hpBar = document.getElementById('match-hp');
      this.feed = document.getElementById('match-feed');
      this.banner = document.getElementById('match-banner');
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

    nameOf(id) {
      const remote = this.net.remotes.get(id);
      return remote ? remote.name : 'Someone';
    }

    /** Nachrichten anderer Spieler. Start/Ende lässt das Netz nur vom Host durch. */
    event(id, msg) {
      const me = this.net.peer && this.net.peer.id;
      if (msg.e === 'start' && Object.hasOwn(MODES, msg.g)) this.start(msg.g);
      else if (msg.e === 'end' && this.mode && !this.ending) this.end(String(msg.w || '?').slice(0, 16));
      else if (!this.mode || this.ending) return;
      else if (msg.e === 'hit' && msg.to === me && Number.isFinite(msg.d) && msg.d > 0) this.hurt(id, Math.min(msg.d, MAX_DAMAGE));
      else if (msg.e === 'died') {
        this.log(`${msg.by === me ? 'You' : this.nameOf(msg.by)} ✖ ${this.nameOf(id)}`);
        if (msg.by === me && this.mode === 'dm') {
          this.net.score++;
          this.hud.registerHit({ points: 100, killed: true, head: false, kills: 0, label: ` KILLED ${this.nameOf(id)}` });
        }
      }
    }

    start(mode) {
      this.mode = mode;
      this.net.score = 0;
      this.held = this.since = this.ending = 0;
      const zone = FPS.MAPS[this.net.map].zone;   // [x, z, Boden-y, Radius]
      this.zone.visible = mode === 'koth';
      if (zone) {
        this.zone.position.set(zone[0], zone[2] + 0.05, zone[1]);
        this.zone.scale.setScalar(zone[3]);
      }
      this.box.classList.remove('hidden');
      this.banner.classList.add('hidden');
      this.feed.textContent = `${MODES[mode].name} – GO!`;
      this.respawn();
      if (this.onStart) this.onStart();
    }

    end(winner) {
      this.ending = BANNER_TIME;
      this.banner.textContent = `${winner} WINS`;
      this.banner.classList.remove('hidden');
      this.sound.streakReady();
    }

    stop() {
      this.mode = null;
      this.net.score = 0;
      this.zone.visible = false;
      this.box.classList.add('hidden');
      this.banner.classList.add('hidden');
    }

    respawn() {
      const spawns = FPS.MAPS[this.net.map].spawns;
      FPS.CONFIG.arena.spawn = spawns[Math.floor(Math.random() * spawns.length)];
      this.player.spawn();
      this.hp = MAX_HP;
    }

    /** Eigener Treffer auf einen Mitspieler. */
    shoot(id, cfg, head) {
      if (!this.mode || this.ending) return;
      const d = cfg.damage * (head ? cfg.headMultiplier || 1 : 1);
      this.net.event({ e: 'hit', to: id, d });
      this.hud.registerHit({ points: Math.round(Math.min(d, MAX_HP)), killed: false, head, kills: 0 });
      this.sound.hit(head);
    }

    hurt(from, d) {
      this.hp -= d;
      this.damage.style.opacity = 0.7;
      this.sound.hit(false);
      if (this.hp > 0) return;
      this.net.event({ e: 'died', by: from });
      this.log(`${this.nameOf(from)} ✖ You`);
      this.respawn();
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
      const zoneText = this.mode === 'koth' ? (inZone ? ' · IN THE ZONE' : ' · GET TO THE ZONE') : '';
      this.status.textContent = `${cfg.name} · YOU ${this.net.score}/${cfg.limit}${cfg.unit} · LEAD ${lead.name} ${lead.score}${zoneText}`;
      this.hpBar.style.width = `${Math.max(0, this.hp)}%`;
    }
  }

  FPS.MODES = MODES;
  FPS.MATCH_WEAPONS = ['ar15', 'sniper'];   // Super-Waffen treffen nur Ziele, keine Spieler – im Match gesperrt
  FPS.Match = Match;
})();
