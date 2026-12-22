// Feuer im Modus MAYHEM: Flammenstrahl und brennende Stellen am Boden.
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
      const { range, angle, blow } = gun.flame;
      const { space } = world;
      const far = start.distanceTo(camera.position);
      if (blow) {   // Laubbläser: nur Luft
        if (far < 90) for (let i = 0; i < 3; i++) this.ctx.smoke.spawn(start.clone().addScaledVector(dir, rand(0, 1)), dir.clone().multiplyScalar(rand(22, 34)).add(new THREE.Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3))), { size: rand(0.1, 0.24), life: rand(0.2, 0.5), color: 0xe8edf2, opacity: 0.4 });
        if (by === 'me') this.ctx.player.velocity.addScaledVector(dir, -2.6);
      } else if (far < 90) for (let i = 0; i < 2; i++) this.puff(start.clone().addScaledVector(dir, rand(0, 1.4)), dir.clone().multiplyScalar(rand(26, 38)).add(new THREE.Vector3(rand(-2.4, 2.4), rand(-1.6, 2.4), rand(-2.4, 2.4))), rand(0.25, 0.7), rand(0.35, 0.65));
      if (by !== 'me') sound.flame(far);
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
        }
      } else if (typeof by === 'object') {
        for (const foe of this.ctx.bots().enemies(by)) {
          const f = inside(foe.at.clone().setY(foe.at.y + 1));
          if (f) this.ctx.bots().strike(by, foe, gun.damage * f, false, blow ? match.soften([dir.x * blow * f, 6 * f, dir.z * blow * f]) : undefined, gun.id, 5);
        }
      }
      if (blow) return;   // brennt nicht
      const id = by === 'me' ? net.peer.id : by.id || by;
      if (this.time - (this.last.get(id) ?? -9) < 0.25) return;
      this.last.set(id, this.time);
      const end = start.clone().addScaledVector(dir, reach * rand(0.7, 1));
      end.y = space.ground(end.x, end.y + 0.4, end.z);
      if (start.y - end.y < 9) this.add(end, id);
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
