// Gefallene Kameraden wiederbeleben (REALISTIC, CONQUEST, BREAKTHROUGH): F halten.
// Ob jemand aufsteht, entscheidet immer der Gefallene selbst: Helfer schickt 'aid' (0 = fängt an, 1 = fertig), der Gefallene antwortet mit 'up'.
(() => {
  const CFG = FPS.CONFIG.revive;

  /** Nächster Gefallener im Umkreis, für den ok(f) gilt. */
  function closest(fallen, at, reach, ok) {
    let best = null;
    for (const f of fallen) {
      const d = f.at.distanceTo(at);
      if (d <= reach && !f.done && ok(f)) { best = f; reach = d; }
    }
    return best;
  }

  class Medic {
    /** ctx: { scene, net, match, player, space(), ragdolls, conquest, hud, sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.fallen = new Map();   // ID → { id, at, age, doll, mark, helper (Bot), done }
      this.helper = null;        // wer mir gerade hilft: { id, left, age }
      this.mate = null;          // wem ich gerade helfe
      this.time = 0;
      this.box = document.getElementById('medic');
      this.label = this.box.querySelector('span');
      this.bar = this.box.querySelector('b');
      this.crossGeometry = [new THREE.BoxGeometry(0.62, 0.2, 0.12), new THREE.BoxGeometry(0.2, 0.62, 0.12)];
      this.crossMaterial = new THREE.MeshBasicMaterial({ color: 0xff5a6a, depthTest: false, transparent: true, opacity: 0.9, fog: false });
    }

    get me() {
      return this.ctx.net.peer && this.ctx.net.peer.id;
    }

    get active() {
      const { match } = this.ctx;
      return !!match.mode && match.real && !(match.ending > 0);
    }

    /** Sekunden, bis man mit der Leertaste neu einsteigen darf. */
    get left() {
      const { match } = this.ctx;
      if (match.byRounds) return 1e6;   // kein Wiedereinstieg in der Runde
      const { deathTime, skip } = match.mode === 'wave' ? { deathTime: match.deathTime(this.me), skip: FPS.CONFIG.milsim.skip } : match.fun ? FPS.CONFIG.milsim.fun : match.sim ? FPS.CONFIG.milsim : { deathTime: FPS.CONFIG.realism.deathTime, skip: CFG.skip };
      return match.dead - (deathTime - skip);
    }

    friend(a, b = this.me) {
      const { match } = this.ctx;
      return a !== b && match.teams && match.teamOf(a) === match.teamOf(b);
    }

    /** Jemand ist gefallen (auch man selbst). at: [x, y, z], doll: sein Ragdoll. */
    fell(id, [x, y, z], doll) {
      if (!this.active) return;
      this.drop(id);
      const at = new THREE.Vector3(x, this.ctx.space().ground(x, y + 0.5, z), z);   // aus dem Helikopter gefallen: am Boden
      const f = { id, at, age: 0, doll, mark: null, helper: null, done: false };
      if (this.friend(id)) {
        f.mark = new THREE.Group();
        for (const geometry of this.crossGeometry) f.mark.add(new THREE.Mesh(geometry, this.crossMaterial));
        f.mark.children.forEach((m) => { m.renderOrder = 996; });
        this.ctx.scene.add(f.mark);
      }
      this.fallen.set(id, f);
    }

    drop(id) {
      const f = this.fallen.get(id);
      if (f && f.mark) f.mark.removeFromParent();
      this.fallen.delete(id);
    }

    /** Gefallener Kamerad von id in der Nähe; free: nur solche, um die sich noch kein Bot kümmert. */
    near(id, at, reach, free = false) {
      return this.fallen.size ? closest(this.fallen.values(), at, reach, (f) => this.friend(f.id, id) && !(free && f.helper)) : null;
    }

    // ---------- Netz ----------
    receive(id, msg) {
      const { net, match } = this.ctx;
      if (msg.e === 'up') return this.up(id, msg.by);
      const own = this.fallen.get(this.me);
      const from = net.remotes.get(id);
      if (msg.to !== this.me || !this.active || !(match.dead > 0) || !own || !from || !this.friend(id) || from.target.distanceTo(own.at) > CFG.reach * 2.5) return;
      if (msg.n !== 1) this.helper = { id, left: CFG.time + 0.7, age: 0 };
      else if (this.helper && this.helper.id === id && this.helper.age > CFG.time * 0.7) {
        this.helper = null;
        match.revive(own.at);
        net.event({ e: 'up', by: id });
        this.up(this.me, id);
      }
    }

    /** id ist wieder auf den Beinen: Körper weg, Ticket zurück (zählt der Host). */
    up(id, by) {
      const { match, ragdolls, conquest, hud, sound } = this.ctx;
      const f = this.fallen.get(id);
      if (!f) return;
      this.drop(id);
      if (ragdolls.list.includes(f.doll)) ragdolls.remove(f.doll);
      conquest.refund(id);
      const name = (who) => (who === this.me ? 'You' : match.nameOf(who));
      match.log(`${name(by)} revived ${id === this.me ? 'you' : name(id)}`);
      if (id === this.me) match.announce('BACK ON YOUR FEET');
      if (id === this.me || by === this.me) sound.power();
      if (by !== this.me || !f.done) return;
      match.earn(1);
      if (conquest.active) this.ctx.net.score++;
      hud.registerHit({ points: 50, killed: false, head: false, kills: 0, label: ' MATE REVIVED' });
    }

    // ---------- Jeden Frame ----------
    /** Zu Fuß: F neben einem Gefallenen halten. */
    control(dt, input) {
      const f = this.active ? this.near(this.me, this.ctx.player.position, CFG.reach) : null;
      if (f) input.pressed.delete('KeyF');   // hat Vorrang vor MG und Geschütz
      if (!f || !input.keys.has('KeyF')) { this.mate = null; this.time = 0; return; }
      if (this.mate !== f) {
        this.mate = f;
        this.time = 0;
        this.ctx.net.event({ e: 'aid', to: f.id, n: 0 });
      }
      input.fire = input.firePressed = false;
      this.time += dt;
      if (this.time < CFG.time) return;
      f.done = true;
      this.ctx.net.event({ e: 'aid', to: f.id, n: 1 });
    }

    /** Am Todesbildschirm: Leertaste wartet nicht länger auf Hilfe. */
    wait(input) {
      const { match } = this.ctx;
      if (this.active && !this.helper && input.pressed.has('Space') && this.left <= 0) match.dead = 1e-6;
    }

    update(dt) {
      const { net, match, camera } = this.ctx;
      if (this.helper && ((this.helper.age += dt) > this.helper.left || !this.active)) this.helper = null;
      for (const f of [...this.fallen.values()]) {
        f.age += dt;
        const remote = net.remotes.get(f.id);
        const gone = f.id === this.me ? !(match.dead > 0) : !remote || (f.age > 1 && remote.target.y > -50);   // neu eingestiegen
        if (gone || !this.active) { this.drop(f.id); continue; }
        if (!f.mark) continue;
        const d = f.at.distanceTo(camera.position);
        f.mark.visible = !f.done && d < CFG.show;
        f.mark.position.copy(f.at).setY(f.at.y + 1.1 + Math.sin(f.age * 4) * 0.08);
        f.mark.quaternion.copy(camera.quaternion);
        f.mark.scale.setScalar(FPS.util.clamp(d / 16, 0.7, 3));
      }
      if (!this.active || match.dead > 0) { this.mate = null; this.time = 0; }
      this.show();
    }

    show() {
      const { match, player, net } = this.ctx;
      const key = FPS.keys.name;
      let text = '';
      if (this.active && match.dead > 0) {
        const own = this.fallen.get(this.me);
        let mate = Infinity;
        for (const [id, r] of net.remotes) if (own && r.target.y > -50 && this.friend(id)) mate = Math.min(mate, r.target.distanceTo(own.at));
        text = this.helper ? `${match.nameOf(this.helper.id)} IS REVIVING YOU`
          : `${mate < CFG.show ? `NEAREST MATE ${Math.round(mate)} m · ` : ''}${match.byRounds ? `OUT FOR THIS ROUND · ${key('Space')} NEXT CAMERA` : this.left <= 0 ? `${key('Space')} DEPLOY NOW` : `DEPLOY IN ${Math.ceil(this.left)} s`}`;
      } else if (this.active && !this.ctx.vehicles.mine) {
        const f = this.mate || this.near(this.me, player.position, CFG.reach);
        if (f && !f.done) text = this.mate ? `REVIVING ${match.nameOf(f.id)}` : `HOLD ${key('KeyF')} · REVIVE ${match.nameOf(f.id)}`;
        else if (match.sim) text = match.charge.prompt;
      }
      const progress = this.helper ? this.helper.age / CFG.time : this.mate ? this.time / CFG.time : match.sim ? match.charge.progress : 0;
      this.bar.style.width = `${Math.min(1, progress) * 100}%`;
      if (text === this.shown) return;
      this.shown = text;
      this.label.textContent = text;
      this.box.classList.toggle('hidden', !text);
      this.bar.parentElement.classList.toggle('hidden', !(this.helper || this.mate || progress > 0));
    }
  }

  {
    const at = (x) => new THREE.Vector3(x, 0, 0);
    const list = [{ id: 'far', at: at(9) }, { id: 'done', at: at(0.5), done: true }, { id: 'foe', at: at(1) }, { id: 'b', at: at(2) }, { id: 'a', at: at(1.5) }];
    const hit = closest(list, at(0), 3, (f) => f.id !== 'foe');
    console.assert(hit && hit.id === 'a' && closest(list, at(0), 1.2, (f) => f.id !== 'foe') === null, 'medic: closest');
  }

  FPS.Medic = Medic;
})();
