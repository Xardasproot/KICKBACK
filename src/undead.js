// REALISTIC: NIGHT OF THE DEAD – LAST STAND (laststand.js) bei Nacht gegen Untote: keine Waffen, keine Deckung, keine Angst.
// Vier Sorten. Treffer in den Körper halten sie kaum auf, Kopftreffer schon.
(() => {
  const { flat, rand } = FPS.util;
  // body/head: Schadensfaktor · speed: Anteil der normalen Laufgeschwindigkeit · claw: Schaden pro Hieb · push: wirft um
  const KINDS = {
    walker: { body: 0.55, head: 3, speed: 0.74, claw: 24, size: 1, skin: 0x74845c, eyes: 0xffe08a },
    runner: { body: 1.1, head: 3, speed: 1.12, claw: 14, size: 0.94, skin: 0x8f6a58, eyes: 0xff5a3a, sprint: true },
    bloater: { body: 0.6, head: 1.2, speed: 0.62, claw: 18, size: 1.18, skin: 0xa8b545, eyes: 0xd8ff5a, blast: { radius: 5.5, launchSpeed: 13, launchLift: 7, shockwaveTime: 0.4, debris: 40 }, damage: 105 },
    brute: { body: 0.13, head: 0.42, speed: 0.7, claw: 58, size: 1.42, skin: 0x5d4d63, eyes: 0xff2a2a, push: 14 }
  };
  for (const kind of Object.values(KINDS)) kind.mat = flat(kind.skin);
  const EYES = Object.fromEntries(Object.entries(KINDS).map(([id, k]) => [id, new THREE.MeshBasicMaterial({ color: k.eyes })]));
  const EYE = new THREE.BoxGeometry(0.07, 0.04, 0.03);
  const REACH = 1.9;

  /** Schaden an einem Untoten: d = Schaden der Kugel am Ziel, zone 1 = Kopf, ohne Zone = Explosion, Feuer oder Messer. */
  const wound = (kind, d, zone, cause) => d * (zone === 1 ? kind.head : zone || cause === 'fire' ? kind.body : cause === 'knife' || cause === 'bayonet' ? 1.5 * kind.body : Math.min(1, kind.body * 2));
  console.assert(wound(KINDS.walker, 38, 1) > 100 && wound(KINDS.walker, 62, 2) < 50 && wound(KINDS.brute, 100, 1) < 50 && wound(KINDS.brute, 120) < 60, 'undead: wound');

  class Undead {
    /** ctx: { match, player, bots(), camera, sound, explosions, mayhem } */
    constructor(ctx) {
      this.ctx = ctx;
    }

    get active() { const { mode } = this.ctx.match; return !!mode && !!FPS.MODES[mode].undead; }
    is(id) { return this.active && this.ctx.match.teamOf(id) === 0; }
    kind(id) { return KINDS[this.ctx.bots().byId(id)?.kind] || KINDS.walker; }

    /** Aussehen: Haut, Größe, leuchtende Augen, leere Hände. */
    dress(id, remote) {
      const dead = this.is(id);
      const name = dead ? this.ctx.bots().byId(id)?.kind || 'walker' : null;
      if (remote.undead === name) return dead ? KINDS[name].size : 1;
      remote.undead = name;
      if (!remote.eyes) remote.eyes = [-0.075, 0.075].map((x) => { const m = new THREE.Mesh(EYE); m.position.set(x, 0.165, -0.235); m.userData.zone = 1; remote.figure.head.add(m); return m; });
      for (const eye of remote.eyes) { eye.visible = dead; if (dead) eye.material = EYES[name]; }
      return dead ? KINDS[name].size : 1;
    }

    hurt(bot, damage, zone, cause) { bot.hp -= wound(this.kind(bot.id), damage, zone, cause); }

    /** Untote spüren den nächsten Lebenden, auch durch Wände. */
    look(bot) {
      let best = null, least = Infinity;
      for (const foe of this.ctx.bots().enemies(bot)) {
        const d = foe.at.distanceTo(bot.player.position);
        if (d < least) { best = foe; least = d; }
      }
      bot.target = best;
    }

    /** Ein Frame: hin zum Nächsten und zuschlagen. */
    live(bot, dt) {
      const bots = this.ctx.bots();
      const { nav } = bots;
      const { input, target } = bot;
      const p = bot.player;
      const kind = this.kind(bot.id);
      bot.claw = (bot.claw || 0) - dt;
      bot.repath = (bot.repath || 0) - dt;
      if ((bot.groan = (bot.groan ?? rand(0, 6)) - dt) <= 0) { bot.groan = rand(4, 10); this.ctx.sound.groan(p.position.distanceTo(this.ctx.camera.position), kind.size); }
      let dir = null;
      bot.climbing = false;
      if (target) {
        const to = target.at.clone().sub(p.position), rise = to.y, d = to.length();
        to.setY(0).normalize();
        const reach = REACH * kind.size;
        if (d < 8 && Math.abs(rise) < 1.2 && bots.safeStep(p.position, to)) dir = d > reach * 0.6 ? to : null;
        else {
          if ((bot.repath <= 0 || !bot.path) && !bots.busy && p.onGround) {
            bots.busy = true;
            bot.repath = rand(1.5, 3);
            bot.path = nav.path(nav.near(p.position.x, p.position.y, p.position.z), nav.near(target.at.x, target.at.y, target.at.z));
            bot.step = 1;
            if (!bot.path && ++bot.stuck > 5) return bots.spawn(bot);
          }
          if (bot.path && bot.step < bot.path.length) dir = bots.follow(bot, input);
        }
        if (d < reach && bot.claw <= 0) {
          bot.claw = rand(1, 1.4);
          bots.tell(bot, { e: 'kick' });
          bots.strike(bot, target, kind.claw, false, kind.push ? [to.x * kind.push, 4, to.z * kind.push] : undefined, 'infect');
        }
        const look = dir || to;
        if (!bot.climbing) bots.turn(bot, Math.atan2(-look.x, -look.z), Math.sin(this.ctx.match.since * 1.7 + p.position.x) * 0.12, dt, 6);
      }
      if (dir) {
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        input.walk.forward = -(sin * dir.x + cos * dir.z);
        input.walk.strafe = cos * dir.x - sin * dir.z;
        if (kind.sprint) input.keys.add('ShiftLeft');
      }
      bots.unstick(bot, dt, !!dir, input);
      p.update(dt, input, false, kind.speed);
    }

    /** Blähbauch gefallen: platzt und reißt alle mit, auch andere Untote. */
    burst(bot) {
      const kind = this.is(bot.id) && this.kind(bot.id);
      if (!kind || !kind.blast) return;
      const at = bot.player.position.clone().setY(bot.player.position.y + 1);
      this.ctx.explosions.spawn(at, new THREE.Vector3(0, 1, 0), kind.blast);
      this.ctx.sound.explosion(at.distanceTo(this.ctx.camera.position));
      this.ctx.mayhem.zap(at, kind.blast, kind.damage, 'bloater');
    }
  }

  Undead.KINDS = KINDS;
  FPS.Undead = Undead;
})();
