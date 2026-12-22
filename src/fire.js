// Feuer im Modus MAYHEM: Flammenstrahl und brennende Stellen am Boden. Dazu Luft (blow, negativ = saugt) und Kälte (cold).
// Alle sehen dieselben Brände; ob er brennt, rechnet jeder Getroffene selbst (der lokale Host auch für Bots).
(() => {
  const { rand } = FPS.util;
  const MAX = 22;            // brennende Stellen gleichzeitig, sonst reicht der Partikelvorrat nicht
  const REACH = 1.9;
  const TICK = 0.4;
  const DAMAGE = 7;
  const COLORS = [0xfff0a0, 0xffb52e, 0xff7a1a, 0xe0401a];

  class Fire {
    /** ctx: { world, net, match, player, bots(), smoke, sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.patches = [];      // { at, life, by (ID), puff }
      this.tick = 0;
      this.last = new Map();  // Schütze → Zeit der letzten Brandstelle
      this.time = 0;
    }

    clear() { this.patches = []; this.last.clear(); }

    add(at, by, life = 6) {
      const old = this.patches.find((p) => p.at.distanceTo(at) < 1.2);
      if (old) { old.life = Math.max(old.life, life); old.by = by; return; }
      this.patches.push({ at: at.clone(), life, by, puff: 0 });
      if (this.patches.length > MAX) this.patches.shift();
    }

    puff(at, velocity, size, life) {
      this.ctx.smoke.spawn(at, velocity, { size, life, color: COLORS[Math.floor(Math.random() * COLORS.length)], opacity: 0.85, rise: 2.4 });
    }

    /** Ein Stoß aus dem Flammenwerfer. by: 'me', ein Bot oder die ID eines Mitspielers (nur ansehen). */
    jet(start, dir, gun, by) {
      const { world, net, match, sound, camera } = this.ctx;
      const { range, angle, blow, jumps, cold } = gun.flame;
      if (jumps) return this.arc(start, dir, gun, by);
      const { space } = world;
      const far = start.distanceTo(camera.position);
      const frost = (at, velocity, size) => this.ctx.smoke.spawn(at, velocity, { size, life: 0.6, color: Math.random() < 0.5 ? 0xe8fbff : 0x9fe8ff, opacity: 0.6, rise: 0 });
      if (cold) {
        if (far < 90) for (let i = 0; i < 3; i++) frost(start.clone().addScaledVector(dir, rand(0, 1)), dir.clone().multiplyScalar(rand(18, 28)).add(new THREE.Vector3(rand(-2.4, 2.4), rand(-2.4, 2.4), rand(-2.4, 2.4))), rand(0.2, 0.6));
      } else if (blow < 0) {   // Staubsauger: Luft strömt zum Rohr
        if (far < 90) for (let i = 0; i < 3; i++) this.ctx.smoke.spawn(start.clone().addScaledVector(dir, rand(5, 13)).add(new THREE.Vector3(rand(-2, 2), rand(-1, 2), rand(-2, 2))), dir.clone().multiplyScalar(-rand(16, 24)), { size: rand(0.1, 0.3), life: 0.45, color: 0xd9d2c0, opacity: 0.4, rise: 0 });
        if (by === 'me') this.ctx.player.velocity.addScaledVector(dir, 1.6);
      } else if (blow) {   // Laubbläser: nur Luft
        if (far < 90) for (let i = 0; i < 3; i++) this.ctx.smoke.spawn(start.clone().addScaledVector(dir, rand(0, 1)), dir.clone().multiplyScalar(rand(22, 34)).add(new THREE.Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3))), { size: rand(0.1, 0.24), life: rand(0.2, 0.5), color: 0xe8edf2, opacity: 0.4 });
        if (by === 'me') this.ctx.player.velocity.addScaledVector(dir, -2.6);
      } else if (far < 90) for (let i = 0; i < 2; i++) this.puff(start.clone().addScaledVector(dir, rand(0, 1.4)), dir.clone().multiplyScalar(rand(26, 38)).add(new THREE.Vector3(rand(-2.4, 2.4), rand(-1.6, 2.4), rand(-2.4, 2.4))), rand(0.25, 0.7), rand(0.35, 0.65));
      if (by !== 'me') sound.place(start, () => sound.flame(far));
      let reach = range;
      while (reach > 2 && space.blocked(start, start.clone().addScaledVector(dir, reach))) reach -= 1.5;

      const inside = (at) => {   // Punkt im Kegel und nicht hinter einer Wand?
        const to = at.clone().sub(start);
        const d = to.length();
        return d < range && (d < 1.5 || to.angleTo(dir) < angle) && !space.blocked(start, at) ? 1 - d / range * 0.5 : 0;
      };
      if (by === 'me') {
        for (const [id, remote] of net.remotes) {
          const f = inside(remote.group.position.clone().setY(remote.group.position.y + 1));
          if (f && blow) match.send(id, gun.damage, false, [dir.x * blow * f, Math.max(3, dir.y * blow * f + 5), dir.z * blow * f].map((v) => Math.round(v * 10) / 10), gun.id);
          else if (f) match.shoot(id, gun, false, dir, gun.damage * f, 5);
          if (f && cold) frost(remote.group.position.clone().setY(remote.group.position.y + rand(0.3, 1.6)), new THREE.Vector3(rand(-1, 1), 0.5, rand(-1, 1)), 0.7);
        }
      } else if (typeof by === 'object') {
        for (const foe of this.ctx.bots().enemies(by)) {
          const f = inside(foe.at.clone().setY(foe.at.y + 1));
          if (f) this.ctx.bots().strike(by, foe, gun.damage * f, false, blow ? match.soften([dir.x * blow * f, 6 * f, dir.z * blow * f]) : undefined, gun.id, 5);
        }
      }
      if (blow || cold) return;   // brennt nicht
      const id = by === 'me' ? net.peer.id : by.id || by;
      if (this.time - (this.last.get(id) ?? -9) < 0.25) return;
      this.last.set(id, this.time);
      const end = start.clone().addScaledVector(dir, reach * rand(0.7, 1));
      end.y = space.ground(end.x, end.y + 0.4, end.z);
      if (start.y - end.y < 9) this.add(end, id);
    }

    /** Teslagewehr: Blitz auf den nächsten Gegner im Kegel, von dort weiter zu den nächsten. */
    arc(start, dir, gun, by) {
      const { net, match, player, tracers, sound, camera, world } = this.ctx;
      const { range, angle, jumps, leap } = gun.flame;
      const me = net.peer.id, id = by === 'me' ? me : by.id || by;
      if (by !== 'me') sound.place(start, () => sound.zapGun(start.distanceTo(camera.position)));
      const chest = (p) => p.clone().setY(p.y + 1.1);
      let foes;
      if (typeof by === 'object') foes = this.ctx.bots().enemies(by).map((foe) => ({ at: chest(foe.at), foe }));
      else {   // bei fremden Schützen nur fürs Bild
        foes = [...net.remotes].filter(([k, r]) => k !== id && r.target.y > -50 && (!match.teams || match.teamOf(k) !== match.teamOf(id))).map(([k, r]) => ({ at: chest(r.group.position), id: k }));
        if (by !== 'me' && !(match.dead > 0) && (!match.teams || match.teamOf(me) !== match.teamOf(id))) foes.push({ at: chest(player.position), id: me });
      }
      let from = start;
      for (let n = 0; n <= jumps; n++) {
        const reach = n ? leap : range;
        const next = foes.filter((f) => { const to = f.at.clone().sub(from); return to.length() < reach && (n || to.length() < 2 || to.angleTo(dir) < angle) && !world.space.blocked(from, f.at); }).sort((a, b) => a.at.distanceTo(from) - b.at.distanceTo(from))[0];
        if (!next) { if (!n) this.bolt(start, start.clone().addScaledVector(dir, range * 0.7)); return; }
        this.bolt(from, next.at);
        const damage = gun.damage * (1 - n * 0.15);
        if (by === 'me') match.shoot(next.id, gun, false, dir, damage, 5);
        else if (next.foe) this.ctx.bots().strike(by, next.foe, damage, false, undefined, gun.id, 5);
        foes.splice(foes.indexOf(next), 1);
        from = next.at;
      }
    }

    /** Gezackter Blitz. */
    bolt(a, b) {
      const n = Math.max(3, Math.ceil(a.distanceTo(b) / 2.2));
      let last = a;
      for (let i = 1; i <= n; i++) {
        const at = a.clone().lerp(b, i / n);
        if (i < n) at.add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5)));
        this.ctx.tracers.spawn(last, at, 0.05, 0.14, i % 2 ? 0x9ff2ff : 0xffffff);
        last = at;
      }
    }

    update(dt) {
      this.time += dt;
      const { camera, net, match, player } = this.ctx;
      for (const p of this.patches) {
        p.life -= dt;
        if ((p.puff -= dt) > 0 || p.at.distanceTo(camera.position) > 110) continue;
        p.puff = 0.1;
        this.puff(p.at.clone().add(new THREE.Vector3(rand(-1.2, 1.2), 0.15, rand(-1.2, 1.2))), new THREE.Vector3(0, rand(0.6, 2), 0), rand(0.25, 0.6) * Math.min(1, p.life), rand(0.4, 0.8));
      }
      this.patches = this.patches.filter((p) => p.life > 0);
      if ((this.tick -= dt) > 0 || !this.patches.length || !match.mode || match.ending > 0) return;
      this.tick = TICK;
      const me = net.peer.id;
      const burning = (id, at) => this.patches.find((p) => Math.hypot(p.at.x - at.x, p.at.z - at.z) < REACH && Math.abs(p.at.y - at.y) < 1.6 && (p.by === id || p.by === 'wild' || !match.teams || match.teamOf(p.by) !== match.teamOf(id)));
      const mine = !(match.dead > 0) && burning(me, player.position);
      if (mine) match.hurt(mine.by === me ? null : mine.by, DAMAGE, 'fire');
      if (!net.session || !net.session.local) return;
      for (const bot of this.ctx.bots().list) {
        const hot = !(bot.dead > 0) && burning(bot.id, bot.player.position);
        if (hot) this.ctx.bots().hurt(bot, hot.by === bot.id ? null : hot.by, DAMAGE, 'fire');
      }
    }
  }

  FPS.Fire = Fire;
})();
