// Gefahren der Kriegsmaps: Treibstofffässer (world.barrel) und das Meer (MAPS[..].sea). Beides gibt es nur auf Maps der Kriegssimulation.
// Getroffen meldet der Schütze; Kettenreaktion und Schaden rechnet jeder für sich, der lokale Host auch für Bots.
(() => {
  const CFG = FPS.CONFIG.milsim.drum;
  const { rand } = FPS.util;

  class Hazards {
    /** ctx: { world, net, match, player, bots(), explosions, fire, mayhem, sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.wet = 0;
    }

    get list() { return this.ctx.world.barrels; }

    /** Neue Runde, neues Match: alle Fässer stehen wieder. */
    reset() { for (const b of this.list) if (!b.live) this.restore(b); else b.fuse = 0; }

    restore(b) {
      const { world } = this.ctx;
      Object.assign(b, { live: true, fuse: 0, by: null });
      b.mesh.visible = true;
      world.colliders.push(b.box);
      world.solids.push(b.mesh);
      world.space.dirty();
    }

    /** Eigene Kugel oder die eines Bots trifft ein Fass. */
    shot(b, by) {
      if (!b.live || b.fuse > 0) return;
      this.light(b, by, 0.02);
      this.ctx.net.event({ e: 'drum', n: this.list.indexOf(b) });
    }
    receive(id, msg) { const b = this.list[msg.n]; if (b && b.live && this.ctx.match.sim) this.light(b, id, 0.01); }

    light(b, by, time) { if (b.fuse > 0) return; b.fuse = time; b.by = by; }

    /** Irgendwo knallt es: Fässer in der Nähe gehen mit hoch. */
    near(point, radius) {
      for (const b of this.list) if (b.live && b.at.distanceTo(point) < Math.max(1.5, radius * 0.7)) this.light(b, this.owner, rand(0.12, 0.4));
    }

    burst(b) {
      const { world, explosions, fire, mayhem, sound, camera } = this.ctx;
      b.live = false;
      b.back = CFG.back;
      b.mesh.visible = false;
      world.colliders.splice(world.colliders.indexOf(b.box), 1);
      world.solids.splice(world.solids.indexOf(b.mesh), 1);
      world.space.dirty();
      this.owner = b.by;   // die Kette zählt für den, der sie ausgelöst hat
      explosions.spawn(b.at, new THREE.Vector3(0, 1, 0), CFG);
      this.owner = null;
      sound.place(b.at, () => sound.explosion(b.at.distanceTo(camera.position)));
      mayhem.zap(b.at, CFG, CFG.damage, 'barrel', b.by);
      fire.add(b.at.clone().setY(b.at.y - 0.55), b.by || 'wild', CFG.burn);
    }

    update(dt) {
      const { match, player, net } = this.ctx;
      for (const b of this.list) {
        if (b.fuse > 0 && (b.fuse -= dt) <= 0) this.burst(b);
        else if (!b.live && (b.back -= dt) <= 0) this.restore(b);
      }
      const { sea, moving } = FPS.MAPS[this.ctx.world.mapId] || {};
      if (sea === undefined || !match.mode || (this.wet -= dt) > 0) return;
      this.wet = 0.2;
      const cause = moving ? 'left' : 'water';   // vom Zug gefallen oder über Bord
      if (!(match.dead > 0) && player.position.y < sea - 0.6) match.hurt(null, 400, cause);
      if (net.session && net.session.local) for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && bot.player.position.y < sea - 0.6 && bot.player.position.y > -50) this.ctx.bots().hurt(bot, null, 400, cause);
    }
  }

  FPS.Hazards = Hazards;
})();
