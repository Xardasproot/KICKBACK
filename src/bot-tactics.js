// Wie Bots im Modus REALISTIC zu Fuß kämpfen: Entdecken braucht Zeit, dann Deckung suchen, auftauchen und feuern,
// niederhalten, flankieren, verbinden, zurückfallen. Alle anderen Modi benutzen weiter live() und fight() aus bots.js.
(() => {
  const { rand, clamp, damp } = FPS.util;
  const CFG = FPS.CONFIG.milsim;
  const SIGHT = 170;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const GUNS = ['ar15', 'lmg', 'ak', 'dmr', 'smg', 'famas', 'pump', 'scar', 'sniper', 'kar', 'p90', 'mg42', 'val', 'aa12', 'ak', 'ar15', 'svd', 'pkm'];
  const OLD = ['garand', 'kar', 'stg', 'mp40', 'thompson', 'bar', 'mg42', 'garand', 'stg', 'kar', 'ppsh'];   // auf Maps mit old: Waffen des Zweiten Weltkriegs
  const FUN = ['minigun', 'ak', 'shotgun', 'mgl', 'cowgun', 'firework', 'flamer', 'rail', 'chicken', 'scar', 'pump', 'rocket', 'lmg', 'davy', 'p90', 'tesla', 'blunder', 'cryo', 'vacuum', 'bowling', 'hornets'];   // MAYHEM

  /** Sekunden, bis ein Gegner auffällt. */
  function noticeTime(distance, react, { height, moving, fired, aside }) {
    let t = react * 0.6 + (distance / 70) ** 1.6;
    if (height < 0.9) t *= 2.8; else if (height < 1.5) t *= 1.5;
    if (moving) t /= 1.6;
    if (fired) t /= 3;
    return aside ? t * 1.8 : t;
  }

  class BotTactics {
    constructor(bots) {
      this.bots = bots;
      this.ctx = bots.ctx;
      this.fired = new Map();   // ID → match.since des letzten Schusses
      this.called = [-9, -9];   // letzte Meldung je Team
    }

    reset() {
      this.fired.clear();
      this.called = [-9, -9];
    }

    /** Zustand eines frischen Lebens (Teil von Bot.reset). */
    static fresh() {
      return { notice: new Map(), sup: 0, threat: null, threatTime: 0, sure: 0, cover: null, coverTry: 0, up: false, peek: 0, treat: 0, wind: 1, flank: 0 };
    }

    // ---------- Wahrnehmen ----------
    /** Schuss gehört: Feinde des Schützen wissen ungefähr, wo er steht. */
    hear(by, at, loud, flash = true) {
      const { match } = this.ctx;
      if (flash) this.fired.set(by, match.since);   // Mündungsfeuer verrät den Schützen
      for (const bot of this.bots.list) {
        if (bot.dead > 0 || bot.id === by || this.bots.friends(bot.id, by)) continue;
        const d = bot.player.position.distanceTo(at);
        if (d > 110 * loud || bot.target || bot.threatTime > 3) continue;
        this.warn(bot, at.clone().add(new THREE.Vector3(rand(-1, 1) * d * 0.12, 0, rand(-1, 1) * d * 0.12)), 5);
      }
    }

    warn(bot, at, time) {
      bot.threat = at;
      bot.threatTime = Math.max(bot.threatTime, time);
    }

    /** Kugel fliegt knapp vorbei. */
    suppress(bot, power, from) {
      bot.sup = Math.min(1, bot.sup + power);
      if (!bot.target && bot.threatTime < 4) this.warn(bot, from.clone(), 7);
    }

    look(bot, step) {
      const range = this.bots.sight(bot, SIGHT);
      const { match } = this.ctx;
      const p = bot.player;
      let best = null, least = Infinity;
      for (const foe of this.bots.enemies(bot)) {
        const d = foe.at.distanceTo(p.position);
        let n = bot.notice.get(foe.id) || 0;
        const facing = Math.abs(wrap(Math.atan2(p.position.x - foe.at.x, p.position.z - foe.at.z) - p.yaw));
        const known = bot.target && bot.target.id === foe.id;
        const seen = d < range && (facing < 1.15 || d < 5 || known) && this.bots.canSee(bot, foe);
        if (seen) {
          const mover = foe.body;
          n += step / noticeTime(d, this.bots.level.react, { height: foe.height, moving: mover.speed > 2, fired: match.since - (this.fired.get(foe.id) ?? -99) < 2 || !!mover.torch, aside: facing > 0.6 }) / (d > 12 && match.night.dark && match.mountain.lights.lit(foe.at, (a, b) => this.bots.nav.blocked(a, b)) ? 0.5 : 1 + (d > 12 ? match.night.dark * 2.5 : 0) + (d > 5 && match.mountain.power.out(foe.at) && !mover.torch ? 2.5 : 0)) / (foe.me ? FPS.milsim.role.quiet : 1) / (match.senses.boxed(foe.id) ? 6 : 1);
        } else n -= step * 0.25;
        bot.notice.set(foe.id, clamp(n, 0, 1.4));
        if (seen && n >= 1 && d < least) { best = foe; least = d; }
      }
      if (best) {
        if (!bot.target || bot.target.id !== best.id) bot.seen = 0;
        bot.headOnly = this.bots.nav.blocked(bot.eye, { x: best.at.x, y: best.at.y + best.height * 0.62, z: best.at.z });
        this.warn(bot, best.at.clone(), 12);
        bot.sure = 5;
        this.call(bot, best);
      }
      bot.target = best;
    }

    /** Kameraden in Rufweite wissen Bescheid; ist der Spieler im selben Team, bekommt er die Meldung. */
    call(bot, foe) {
      const { match, net } = this.ctx;
      for (const mate of this.bots.list) {
        if (mate !== bot && mate.dead <= 0 && !mate.target && mate.threatTime < 2 && this.bots.friends(mate.id, bot.id) && mate.player.position.distanceTo(bot.player.position) < 35) this.warn(mate, foe.at.clone(), 8);
      }
      const team = match.teamOf(bot.id);
      if (match.since - this.called[team] < 5) return;
      this.called[team] = match.since;
      this.bots.relay(bot, { e: 'spot', to: foe.id });   // Gäste im selben Team bekommen dieselbe Meldung
      if (!this.bots.friends(bot.id, net.peer.id) || match.dead > 0) return;
      match.soldier.contact(foe.at, bot.name.toUpperCase());
    }

    // ---------- Deckung ----------
    /** Knoten in der Nähe, an dem man geduckt nicht zu treffen ist, am liebsten mit Schussfeld im Stehen. */
    findCover(bot, retreat) {
      const { nav } = this.bots;
      const p = bot.player.position;
      const threat = { x: bot.threat.x, y: bot.threat.y + 1.5, z: bot.threat.z };
      const away = p.distanceTo(bot.threat);
      let best = null, least = Infinity;
      for (let i = 0; i < 26; i++) {
        const a = rand(0, Math.PI * 2), r = i === 0 ? 0 : 2 + Math.sqrt(Math.random()) * 20;
        const node = nav.near(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
        if (node === undefined || node < 0) continue;
        const at = nav.at(node);
        if (!nav.blocked(threat, { x: at.x, y: at.y + 0.9, z: at.z })) continue;
        const field = !nav.blocked(threat, { x: at.x, y: at.y + 1.6, z: at.z });
        const far = Math.hypot(at.x - bot.threat.x, at.z - bot.threat.z);
        const cost = at.distanceTo(p) + (field || retreat ? 0 : 14) + (retreat ? (away - far) * 0.8 : Math.max(0, 14 - far) * 2) + rand(0, 3)
          + (this.bots.list.some((b) => b !== bot && b.cover && b.cover.at.distanceTo(at) < 1.6) ? 12 : 0);
        if (cost < least) { least = cost; best = { node, at, field }; }
      }
      return best;
    }

    /** Weg zu einem Knoten einschlagen. */
    go(bot, node, goal) {
      const { nav } = this.bots;
      const p = bot.player.position;
      const path = nav.path(nav.near(p.x, p.y, p.z), node);
      if (!path) return false;
      Object.assign(bot, { path, step: 1, goal: { at: node, ...goal } });
      return true;
    }

    /** Über die Seite an den Gegner heran, während Kameraden ihn beschäftigen. */
    flankMove(bot) {
      const { nav } = this.bots;
      const p = bot.player.position;
      const to = bot.threat.clone().sub(p).setY(0);
      const d = to.length();
      const busy = this.bots.list.some((b) => b !== bot && b.dead <= 0 && b.threatTime > 0 && !b.flank && this.bots.friends(b.id, bot.id) && b.player.position.distanceTo(p) < 50);
      if (!busy || d < 15 || d > 110) return false;
      to.divideScalar(d);
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = bot.threat.x - to.x * 8 - to.z * side * 24, z = bot.threat.z - to.z * 8 + to.x * side * 24;
      const half = FPS.CONFIG.arena.half - 3;
      return this.go(bot, nav.near(clamp(x, -half, half), this.bots.ground(x, z), clamp(z, -half, half)), { flank: true });
    }

    // ---------- Ein Frame ----------
    live(bot, dt) {
      const { match, vehicles, medic } = this.ctx;
      const { bots } = this;
      const { input, body } = bot;
      const p = bot.player;
      const gun = FPS.gun(bot.weapon);
      bot.sup = Math.max(0, bot.sup - dt * 0.26);
      bot.threatTime -= dt;
      bot.sure -= dt;
      bot.coverTry -= dt;
      bot.flank = Math.max(0, bot.flank - dt);
      if (bot.threatTime <= 0) bot.threat = null;

      body.hp = bot.hp;
      body.update(dt);
      bot.hp = body.hp;
      if (bot.hp <= 0) return bots.die(bot, body.foe, body.cause || 'bleed');

      const { target } = bot;
      const need = body.need;
      const weak = bot.hp < 45 || !!need;
      const shaken = bot.sup > 0.45;
      if (bot.sup > 0.7) this.ctx.squad.radio(bot, 'TAKING FIRE'); else if (need) this.ctx.squad.radio(bot, 'I AM HIT');

      // Kamerad gefallen und gerade nicht unter Feuer: hin
      if (!target && !shaken && !weak && bot.goal && !bot.goal.aid && !bot.climbing && medic.near(bot.id, p.position, FPS.CONFIG.revive.help, true)) { bot.goal = bot.cover = null; }

      // Deckung suchen
      if (bot.threat && !bot.cover && bot.coverTry <= 0 && !bots.busy && p.onGround && !bot.flank && !(bot.goal && bot.goal.press && !weak) && !(bot.goal && bot.goal.aid && !shaken) && (target || shaken || weak || bot.ammo <= 0)) {
        bots.busy = true;
        bot.coverTry = rand(1.5, 3);
        const spot = this.findCover(bot, weak);
        if (spot && this.go(bot, spot.node, { cover: true })) {
          bot.cover = { ...spot, time: 0, stay: rand(7, 15) };
          bot.up = false;
          bot.peek = rand(0.3, 0.9);
          if (weak && bot.smokes > 0 && bot.threat.distanceTo(p.position) > 22 && spot.at.distanceTo(p.position) > 5) {   // Rückzug im Rauch
            bot.smokes--;
            bots.toss(bot, 'smoke', p.position.clone().lerp(bot.threat, 9 / bot.threat.distanceTo(p.position)));
          }
        }
      }
      if (bot.cover && !bot.threat && !need && !(bot.reload > 0)) bot.cover = bot.goal = null;   // Lage ruhig: weiter

      // Neuer Auftrag
      if (bot.goal && bot.goal.hurry !== undefined && (bot.goal.hurry -= dt) <= 0 && !bot.climbing) bot.goal = null;
      if (!bot.goal && !bots.busy && p.onGround) {
        bots.busy = true;
        const goal = this.ctx.squad.goal(bot) || this.ctx.stand.goal(bot) || match.charge.goal(bot) || match.convoy.goal(bot) || this.ctx.missions.goal(bot) || bots.choose(bot);
        if (this.go(bot, goal.at, goal)) bot.wait = goal.wait || 0;
        else if (++bot.stuck > 5) return bots.spawn(bot);
      }

      const arrived = bot.goal && bot.path && bot.step >= bot.path.length;
      const hidden = bot.cover && arrived;
      const close = target && target.at.distanceTo(p.position) < 14;
      let dir = null;
      bot.climbing = false;
      if (arrived && bot.goal.flank) bot.goal = null;
      else if (arrived && !bot.cover) bots.arrive(bot, dt);
      else if (!arrived && bot.path && bot.goal && !(bot.treat > 0)) dir = bots.follow(bot, input);
      if (bot.ride) return;

      // Kontakt unterwegs ohne Deckung: kurz stehen und schießen, dann weiter; der Schrotschütze geht ran
      const moveOn = bot.cover || (bot.goal && bot.goal.press) || bot.flank > 0 || (bot.weapon === 'pump' && !close) || (match.since + bots.list.indexOf(bot) * 1.7) % 5 > 2.6;
      if (dir && target && !bot.climbing && !moveOn) dir = null;

      let low = !!(bot.goal && bot.goal.aid && arrived);
      if (hidden) low = this.hold(bot, dt, need) || low;
      else if (!dir && (target || shaken)) low = true;

      // Verbinden: in Deckung oder wenn niemand schießt
      if (need && !target && !dir && (hidden || !bot.threat)) {
        low = true;
        bot.treat += dt;
        if (bot.treat >= (need === 'kit' ? CFG.heal.kitTime : CFG.heal.bandageTime)) {
          body.treat(need);
          bot.hp = body.hp;
          bot.treat = 0;
        }
      } else bot.treat = 0;

      // Nachladen
      if (!(bot.reload > 0) && (bot.ammo <= 0 || (!target && bot.ammo < gun.magSize * 0.4))) {
        bot.reload = gun.shells ? gun.reloadTime * (gun.magSize - Math.max(0, bot.ammo)) : bot.ammo > 0 ? gun.reloadTime : gun.reloadEmpty;
        this.ctx.squad.radio(bot, gun.weight > 7 ? 'CHANGING BELT, COVER ME' : 'RELOADING');
      }

      this.posture(bot, dt, low, dir);
      if (target) this.engage(bot, dt, gun, dir);
      else if (bot.threat && bot.up && hidden && bot.sure > -3 && gun.modes[0] !== 'bolt' && gun.modes[0] !== 'pump') this.pin(bot, dt, gun);
      else if (dir) bots.turn(bot, Math.atan2(-dir.x, -dir.z), 0, dt, bot.climbing ? 14 : 5);
      else if (bot.threat) bots.turn(bot, Math.atan2(p.position.x - bot.threat.x, p.position.z - bot.threat.z), 0, dt, 4);
      if (!target && bot.threat && bot.sure > 0) bots.lobFrag(bot, { at: bot.threat }, dt);

      let sprint = false;
      if (dir) {
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        input.walk.forward = -(sin * dir.x + cos * dir.z);
        input.walk.strafe = cos * dir.x - sin * dir.z;
        sprint = !target && !body.legHurt && !low && (bot.wind > 0.5 || (bot.running && bot.wind > 0));
        if (sprint) input.keys.add('ShiftLeft');
      }
      bot.running = sprint;
      bot.wind = clamp(bot.wind + dt * (sprint ? -CFG.stamina.sprint : CFG.stamina.recover), 0, 1);
      bots.unstick(bot, dt, !!dir, input);
      if (vehicles.list.length) vehicles.pushOut(p);
      const pace = p.prone ? CFG.proneSpeed / FPS.CONFIG.player.speed : clamp(1.04 - gun.weight * 0.022, 0.8, 1) * (body.legHurt ? 0.6 : 1);
      p.update(dt, input, !!target, (gun.moveSpeedFactor || 1) * pace);
    }

    /** In Deckung: ducken und auftauchen im Wechsel, nach einer Weile angreifen. Liefert true, wenn er unten bleibt. */
    hold(bot, dt, need) {
      const { cover } = bot;
      cover.time += dt;
      bot.peek -= dt;
      const busy = bot.reload > 0 || need || bot.sup > 0.7;
      if (busy) { bot.up = false; bot.peek = Math.max(bot.peek, 0.3); }
      else if (bot.peek <= 0) {
        bot.up = !bot.up;
        bot.peek = bot.up ? rand(1.8, 4) : rand(0.6, 1.7) + bot.sup * 2.5;
      }
      if (cover.time > cover.stay && !busy && !bot.target) {   // nicht ewig warten: flankieren oder zum Auftrag zurück
        bot.cover = bot.goal = null;
        bot.coverTry = 4;
        if (bot.threat && Math.random() < 0.6 && !this.bots.busy) {
          this.bots.busy = true;
          if (this.flankMove(bot)) bot.flank = 14;
        }
        return false;
      }
      return !bot.up;
    }

    /** Stehen, ducken oder liegen: so tief wie möglich, solange man den Gegner noch sieht. */
    posture(bot, dt, low, dir) {
      const p = bot.player;
      const { nav } = this.bots;
      if ((bot.poseTime = (bot.poseTime || 0) - dt) <= 0) {
        bot.poseTime = 0.6;
        const { target } = bot;
        const sees = (h) => target && !nav.blocked({ x: p.position.x, y: p.position.y + h, z: p.position.z }, { x: target.at.x, y: target.at.y + target.eye, z: target.at.z });
        const far = target && target.at.distanceTo(p.position) > 38;
        bot.flat = !dir && !bot.turret && p.onGround && (bot.cover ? false : (bot.sup > 0.55 && !bot.target) || (far && sees(CFG.proneEye)));
        bot.duck = !bot.flat && !dir && target && sees(1.05);
      }
      const flat = !!bot.flat && !dir;
      if (flat && !p.prone) p.prone = true;
      if (!flat && p.prone && p.canStand()) p.prone = false;
      p.proneBlend = damp(p.proneBlend, p.prone ? 1 : 0, 7, dt);
      if (!p.prone && (low || bot.duck || this.bots.ctx.match.express.duck(p)) && !bot.climbing) bot.input.keys.add('KeyC');
    }

    // ---------- Schießen ----------
    /** Zielfehler: wird mit der Zeit kleiner, unter Beschuss, im Laufen und mit verletztem Arm größer. */
    wobble(bot, dt, scale) {
      const p = bot.player;
      if ((bot.errTime -= dt) > 0) return;
      bot.errTime = rand(0.25, 0.5);
      const pose = p.prone ? 0.6 : p.crouchBlend > 0.5 ? 0.8 : 1;
      const size = this.bots.level.error * 0.55 * scale * pose * (1 - 0.6 * clamp(bot.seen / 3, 0, 1)) * (1 + bot.sup * 2) * (1 + Math.min(1, p.speed / 4)) * (bot.body.armHurt ? 1.6 : 1);
      bot.errX = (rand(-1, 1) + rand(-1, 1)) * size;
      bot.errY = (rand(-1, 1) + rand(-1, 1)) * size * 0.6;
    }

    /** arc: Geschoss mit Flugbahn (Granate, Huhn), sonst zeigt der Lauf gerade hin. */
    aimAt(bot, x, y, z, dt, arc = null) {
      const eye = bot.eye;
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
      const d = Math.hypot(dx, dz);
      return { d, off: this.bots.turn(bot, Math.atan2(-dx, -dz) + bot.errX, (arc && arc.speed ? FPS.lob(d, dy - 0.8, arc.speed, arc.gravity) : Math.atan2(dy, d)) + bot.errY, dt, this.bots.level.turn * 0.8) };
    }

    engage(bot, dt, gun, dir) {
      const foe = bot.target;
      const p = bot.player;
      bot.seen += dt;
      this.wobble(bot, dt, gun.scope ? 0.6 : 1);
      // Vorhalt: wo ist der Gegner, wenn die Kugel ankommt?
      const mover = foe.body;
      const flight = foe.at.distanceTo(p.position) / (gun.velocity || 400);
      const aimY = foe.at.y + (foe.height < 0.9 ? 0.3 : bot.headOnly ? foe.eye : foe.height * 0.62);
      const { d, off } = this.aimAt(bot, foe.at.x + mover.velocity.x * flight, aimY, foe.at.z + mover.velocity.z * flight, dt, FPS.CONFIG.projectiles[gun.projectile]);
      bot.claw = (bot.claw || 0) - dt;
      if (d < 1.7 && bot.claw <= 0 && bot.seen > 0.3 && off < 0.6 && !this.bots.ctx.match.fun) {   // Nahkampf
        bot.claw = 1.3;
        this.bots.tell(bot, { e: 'kick' });
        this.bots.strike(bot, foe, CFG.knife.damage, false, undefined, 'knife');
      }
      this.bots.lobFrag(bot, foe, dt);
      if ((gun.pellets && d > 38) || d > gun.reach || d < gun.near) return;
      const steady = this.bots.level.react * (gun.scope ? 2 : 1);
      if (bot.seen < steady || off > clamp(0.5 / d, 0.008, 0.07) || (dir && d > 25 && !bot.flank)) { bot.trigger = 0; return; }
      this.pull(bot, dt, gun, d);
    }

    /** Niederhalten: kurze Feuerstöße auf die Stelle, an der der Gegner zuletzt war. */
    pin(bot, dt, gun) {
      const { threat } = bot;
      this.wobble(bot, dt, 2.2);
      const { d, off } = this.aimAt(bot, threat.x, threat.y + 1.1, threat.z, dt);
      const near = this.bots.mateNear(bot, threat, 6);
      if (gun.projectile || gun.reach || gun.explosion) return;   // Granaten und Flammen nur auf Sicht
      if (off < 0.06 && !near && !this.bots.nav.blocked(bot.eye, { x: threat.x, y: threat.y + 1.7, z: threat.z })) this.pull(bot, dt, gun, d);
    }

    /** Abzug: Feuerstöße nach Entfernung, Einzelfeuer in der Ferne. */
    pull(bot, dt, gun, d) {
      if (bot.reload > 0 || bot.treat > 0 || bot.ammo <= 0 || bot.cooldown > 0) return;
      const auto = gun.modes[0] === 'auto' || gun.modes[0] === 'burst';
      if (!(bot.trigger > 0)) bot.trigger = !auto ? 1 : gun.bipod ? Math.round(rand(6, 14)) : d > 75 ? 1 : d > 30 ? Math.round(rand(2, 4)) : Math.round(rand(4, 8));
      bot.trigger--;
      bot.ammo--;
      bot.cooldown = gun.fireInterval;
      if (bot.trigger <= 0) bot.cooldown += gun.modes[0] === 'bolt' ? rand(0.4, 1) : gun.modes[0] === 'pump' ? rand(0.1, 0.3) : auto ? rand(0.35, 0.9) : rand(0.35, 0.8);
      this.bots.shoot(bot, gun, bot.weapon, bot.eye, null, d);
      bot.player.pitch += gun.recoil.pitch * rand(0.25, 0.5);
    }
  }

  // Selbsttest: nah fällt man schnell auf, weit weg und liegend spät, Mündungsfeuer verrät.
  {
    const still = { height: 1.8, moving: false, fired: false, aside: false };
    const near = noticeTime(15, 0.42, still), far = noticeTime(120, 0.42, still);
    console.assert(near < 0.6 && far > 2 && noticeTime(120, 0.42, { ...still, height: 0.6 }) > far * 2 && noticeTime(120, 0.42, { ...still, fired: true }) < far / 2, 'bot-tactics: noticeTime');
  }

  BotTactics.GUNS = GUNS;
  BotTactics.OLD = OLD;
  BotTactics.FUN = FUN;
  FPS.BotTactics = BotTactics;
})();
