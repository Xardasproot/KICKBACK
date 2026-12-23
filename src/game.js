// Setzt alle Module zusammen und treibt die Spielschleife.
(() => {
  const { rand } = FPS.util;
  const debug = new URLSearchParams(location.search).has('debug');

  // ---------- Renderer, Szenen, Kameras ----------
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FPS.CONFIG.camera.fov, 1, 0.08, 400);

  // Eigene Szene für die Waffe, damit sie nie in Wänden verschwindet.
  const viewScene = new THREE.Scene();
  const viewCamera = new THREE.PerspectiveCamera(FPS.CONFIG.camera.viewFov, 1, 0.02, 10);
  viewScene.add(new THREE.HemisphereLight(0xe6f2ff, 0x6a5560, 1.8));
  const viewSun = new THREE.DirectionalLight(0xfff0d0, 1.8);
  viewSun.position.set(1.5, 2, 1);
  viewScene.add(viewSun);
  viewScene.environment = FPS.viewmodelKit.studio(renderer);
  viewScene.environmentIntensity = 0.55;

  function resize() {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = viewCamera.aspect = width / height;
    camera.updateProjectionMatrix();
    viewCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  /** Grafik-Einstellungen aus dem Menü: { scale } = Anteil der Auflösung, { shadows } = Schattenauflösung (0 = aus). */
  function video({ scale, shadows }) {
    if (scale) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75) * scale);
      resize();
    }
    if (shadows !== undefined) {
      const { shadow } = world.sun;
      world.sun.castShadow = shadows > 0;
      if (shadows && shadow.mapSize.x !== shadows) {
        shadow.mapSize.set(shadows, shadows);
        if (shadow.map) { shadow.map.dispose(); shadow.map = null; }
      }
    }
  }

  // ---------- Module ----------
  const sound = new FPS.Sound();
  const world = new FPS.World(scene);
  const input = new FPS.Input(canvas);
  const rig = new FPS.CameraRig(camera);
  const player = new FPS.Player(world.space, sound, rig);
  const hud = new FPS.Hud();

  const { Debris, Smoke, Tracers, Decals, MuzzleFlash } = FPS.fx;
  const debris = new Debris(scene, 1800, { ground: (at) => world.space.ground(at.x, at.y, at.z) });
  const smoke = new Smoke(scene, 320);
  const tracers = new Tracers(scene);
  const decals = new Decals(scene);
  const flash = new MuzzleFlash();
  const casings = new Debris(viewScene, 40, { bounce: false });
  const gunSmoke = new Smoke(viewScene, 90);

  // Lichtblitz beim Schuss, einmal in der Welt und einmal an der Waffe.
  const worldFlash = new THREE.PointLight(0xffb347, 0, 18, 2);
  const viewFlash = new THREE.PointLight(0xffb347, 0, 3, 2);
  scene.add(worldFlash);
  viewScene.add(viewFlash);

  const ragdolls = new FPS.Ragdolls(scene, world.space);
  const targets = new FPS.Targets(scene, { debris, smoke, sound, colliders: world.colliders, ragdolls });
  const weapons = new FPS.WeaponSystem(viewScene, sound, { flash, casings, smoke: gunSmoke });

  const raycaster = new THREE.Raycaster();
  raycaster.far = 250;
  const aim = new THREE.Quaternion();
  let playing = false;
  let elapsed = 0;
  let smokeTimer = 0;
  let freeze = 0;          // verbleibender Hitstop in Sekunden
  const explosions = new FPS.Explosions(scene, { debris, smoke, decals, ragdolls, onSpawn: (at, cfg) => {
    if (!cfg.soft) world.breakables.blast(at, cfg.radius);
    if (match.sim) { soldier.blast(at, cfg.radius); match.hazards.near(at, cfg.radius); match.crows.noise(at, 1.6); }
    match.toys.near(at, cfg.radius);
    mountain.blast(at, cfg.radius);
  } });
  // Zerbrochene Wände und Bäume: Trümmer und Staub in der Farbe des Teils
  world.breakables.onBreak = (item, from) => {
    const near = item.at.distanceTo(camera.position);
    if (near > 160) return;
    const push = from ? item.at.clone().sub(from).setY(0).normalize().multiplyScalar(5) : new THREE.Vector3();
    const wall = item.kind === 'wall';
    for (let i = 0; i < (wall ? 16 : 8); i++) {
      const at = item.at.clone().add(new THREE.Vector3(rand(-1, 1) * item.size, rand(-1, 1.2), rand(-1, 1) * item.size));
      debris.spawn(at, push.clone().add(new THREE.Vector3(rand(-3, 3), rand(1, 7), rand(-3, 3))), rand(0.08, wall ? 0.4 : 0.2), item.color, rand(1.2, 2.6));
      if (wall && i % 3 === 0) smoke.spawn(at, new THREE.Vector3(rand(-1, 1), rand(0.4, 1.6), rand(-1, 1)), { size: rand(0.6, 1.3), life: rand(0.8, 1.8), color: 0xb5a994, opacity: 0.5, rise: 0.4 });
    }
    if (item.kind === 'ice') for (let i = 0; i < 3; i++) smoke.spawn(item.at.clone().add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1))), new THREE.Vector3(rand(-1, 1), rand(3, 6), rand(-1, 1)), { size: rand(0.5, 1.1), life: rand(0.5, 1), color: 0xdcebf2, opacity: 0.6, rise: -6 });   // Wasserfontäne
    sound.crumble(near, wall);
  };
  // Druckwellen von Supernova und Ragnarök: Ziele fliegen weg, Mitspieler im Radius sterben.
  const superBlast = (point, dir, cfg, direct) => {
    match.blast(point, cfg, 250, weapons.current.cfg.id);
    return targets.blast(point, dir, cfg, direct);
  };
  const singularities = new FPS.Singularities({
    scene, targets, blast: superBlast, world, debris, smoke, decals, explosions, sound, hud, rig, player, camera,
    solids: () => world.solids.concat(targets.hittables()),
    freeze: (seconds) => { freeze = Math.max(freeze, seconds); }
  });

  // Zeitlupe (RAGNARÖK-Finale): Echtzeit-Sekunden und Weltgeschwindigkeit.
  let slowTime = 0;
  let slowTotal = 1;
  let slowScale = 1;

  /** Punkt, auf den das Fadenkreuz gerade zeigt (für Ziellaser und Orbitallanze). */
  const aimRay = new THREE.Raycaster();
  const eyePosition = () => new THREE.Vector3(player.position.x, player.position.y + player.eye + rig.dip.x, player.position.z).add(player.side);
  function aimPoint() {
    rig.aimQuaternion(player, aim);
    const origin = eyePosition();
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(aim);
    aimRay.set(origin, direction);
    aimRay.far = 220;
    const hit = aimRay.intersectObjects(world.solids.concat(targets.hittables()), false)[0];
    if (hit) return hit.point.clone();
    // Blick in den Himmel: Punkt am Boden in Blickrichtung, weit draußen
    if (direction.y < -0.02) return origin.addScaledVector(direction, Math.min(220, origin.y / -direction.y));
    return origin.addScaledVector(direction.setY(0).normalize(), 150).setY(0);
  }

  const orbital = new FPS.Orbital({
    scene, targets, blast: superBlast, world, debris, smoke, decals, explosions, sound, hud, rig, player, camera,
    solids: () => world.solids.concat(targets.hittables()),
    groundSolids: () => world.solids,
    freeze: (seconds) => { freeze = Math.max(freeze, seconds); },
    slowmo: (seconds, scale) => { slowTime = slowTotal = seconds; slowScale = scale; },
    aimPoint: () => (playing ? aimPoint() : null)
  });

  // Supernova und Ragnarök der Mitspieler: dieselben Effekte noch einmal bei allen, ohne eigenen Schaden
  // (den Schaden macht der Schütze). Himmel-Abdunkeln und Rotfärbung mischt die Schleife selbst.
  const quietWorld = { setTint() {}, setDim() {} };
  const showOnly = (point, dir, cfg, direct) => {
    targets.blast(point, dir, cfg, direct);
    return { count: 0, points: 0 };
  };
  const remoteNova = new FPS.Singularities({ ...singularities.ctx, blast: showOnly, world: quietWorld });
  let lanceAim = null;   // Lanzenposition, die der Schütze laufend schickt
  const remoteOrbital = new FPS.Orbital({ ...orbital.ctx, blast: showOnly, world: quietWorld, aimPoint: () => lanceAim });
  let lanceTimer = 0;

  // MOONFALL: eigener Mond und die Kopie für den eines Mitspielers. Es gibt nur einen Mond zur Zeit.
  const moonfall = new FPS.Moonfall({
    ...orbital.ctx,
    warn: (text) => match.announce(text),
    blast: (point, dir, cfg, covered) => {
      match.blast(point, cfg, 400, 'moon', covered);
      return targets.blast(point, dir, cfg);
    }
  });
  const remoteMoon = new FPS.Moonfall({ ...moonfall.ctx, blast: showOnly });
  // BIG BANG: eigener und der eines Mitspielers. owner() zeigt, wen man dafür erwischen muss.
  const chest = (at) => at.clone().setY(at.y + 1);
  const bigbang = new FPS.BigBang({
    ...moonfall.ctx,
    owner: () => ({ at: chest(player.position), name: null }),
    blast: (point, dir, cfg, covered) => {
      match.blast(point, cfg, 1000, 'bigbang', covered);   // 1000: auch am Rand noch tödlich, der Getroffene deckelt selbst
      return targets.blast(point, dir, cfg);
    }
  });
  let bangFrom = null;   // Schütze des fremden Urknalls
  const remoteBang = new FPS.BigBang({
    ...bigbang.ctx,
    blast: showOnly,
    owner: () => { const r = net.remotes.get(bangFrom); return r ? { at: chest(r.group.position), name: match.nameOf(bangFrom) } : null; }
  });
  const skyBusy = () => [moonfall, remoteMoon, bigbang, remoteBang].some((s) => s.active);
  weapons.isBusy = (w) => (!!w.cfg.orbital && orbital.active) || (!!(w.cfg.moon || w.cfg.bang) && skyBusy());

  // ---------- Gunship-Killstreak ----------
  const gunship = new FPS.Gunship({ scene, camera, canvas, targets, world, debris, smoke, decals, explosions, tracers, sound, hud, player, match: () => match,
    hot: () => net.hittables((id) => !(match.real && match.teams && match.teamOf(id) === match.teamOf(net.peer.id))) });   // im Krieg glühen nur Gegner
  const missile = new FPS.Missile(gunship);   // Rakete: kleinere Killstreak auf dem Weg zum Gunship
  const streakNeeded = FPS.CONFIG.gunship.kills;
  let streak = 0;
  let missileUsed = false;   // eine Rakete pro Anlauf zum Gunship
  const missileReady = () => !missileUsed && streak >= FPS.Missile.KILLS;
  let mgUsed = false;        // ebenso ein MG pro Anlauf
  const mgReady = () => !mgUsed && streak >= FPS.CONFIG.turret.kills;
  let runUsed = false;       // und ein Gun Run
  const runReady = () => !runUsed && streak >= FPS.CONFIG.gunrun.kills;
  /** Alle Killstreaks untereinander; läuft jeden Frame, weil sich der Wallhack-Stand auch beim Tod ändert. */
  function showStreak() {
    if (match.real) return hud.setStreak(0, 1, tactics.text);
    const wallhack = !match.mode ? 'IN MATCHES'
      : match.xray > 0 ? `ON ${Math.ceil(match.xray)}s` : `${match.streak % 3} / 3`;
    const rocket = missileUsed ? 'USED' : missileReady() ? `READY – ${FPS.keys.name('KeyX')}` : `${streak} / ${FPS.Missile.KILLS}`;
    const run = runUsed ? 'USED' : tactics.placing ? 'LMB CONFIRM' : runReady() ? `READY – ${FPS.keys.name('KeyJ')}` : `${streak} / ${FPS.CONFIG.gunrun.kills}`;
    const mg = mgUsed ? 'USED' : mgReady() ? `READY – ${FPS.keys.name('KeyB')}` : `${streak} / ${FPS.CONFIG.turret.kills}`;
    const ship = streak >= streakNeeded ? `READY – ${FPS.keys.name('KeyG')}` : `${streak} / ${streakNeeded}`;
    hud.setStreak(streak, streakNeeded, `WALLHACK  ${wallhack}\nMISSILE   ${rocket}\nGUN RUN   ${run}\nHEAVY MG  ${mg}\nGUNSHIP   ${ship}`);
  }
  hud.onKills = (kills) => {
    if (match.real || gunship.active || missile.active || gunrun.busy || turrets.mounted || streak >= streakNeeded) return;   // Abschüsse aus Gunship, Rakete, A-10 und MG zählen nicht
    const before = missileReady() + runReady() + mgReady();
    streak = Math.min(streakNeeded, streak + kills);
    showStreak();
    if (streak >= streakNeeded || before < missileReady() + runReady() + mgReady()) sound.streakReady();
  };

  let airHush = 0;           // Sekunden, in denen Kills aus Gunship und Rakete noch eintreffen
  /** Gunship oder Rakete rufen und, solange sie fliegen, statt des Spielers steuern. Liefert true, wenn eins fliegt. */
  function gunshipFrame(dt, realDt) {
    showStreak();
    airHush = gunship.active || missile.active ? 1 : airHush - dt;
    if (match.unarmed) return false;
    if (match.real) {   // gerufen wird mit Funkpunkten (tactics.js); wer am Boden stirbt, verliert die Steuerung
      if (match.dead > 0) { gunship.exit(); missile.exit(); }
      if (gunship.active && input.pressed.has('KeyG')) gunship.exit();
      if (missile.active) missile.update(dt, input); else if (gunship.active) gunship.update(dt, input); else return false;
      hud.update(realDt, { weapons, player, camera, rig });
      return true;
    }
    if (match.dead > 0 && !gunship.active && !missile.active) return false;
    if (input.pressed.has('KeyG') && !missile.active) {
      if (gunship.active) {
        gunship.exit();
      } else if (streak >= streakNeeded) {
        streak = 0;
        missileUsed = mgUsed = runUsed = false;
        showStreak();
        weapons.cancelCharge();
        gunship.enter();
      }
    }
    if (missile.active) {
      missile.update(dt, input);
    } else if (input.pressed.has('KeyX') && !gunship.active && missileReady()) {
      missileUsed = true;
      showStreak();
      weapons.cancelCharge();
      missile.enter();
    } else if (gunship.active) {
      gunship.update(dt, input);
    } else return false;
    hud.update(realDt, { weapons, player, camera, rig });
    return true;
  }

  // ---------- Schuss ----------
  const muzzlePosition = () => weapons.current.model.muzzle.getWorldPosition(new THREE.Vector3());

  /** Schuss im Modus REALISTIC: die Kugeln fliegen (ballistics.js), hier nur Feuer und Rauch an der Mündung. */
  function simShot(weapon) {
    const { cfg } = weapon;
    rig.aimQuaternion(player, aim);
    const origin = eyePosition();
    const start = origin.clone().add(new THREE.Vector3(0.16 * (1 - weapons.ads), -0.13 * (1 - weapons.ads) - 0.05, -0.9).applyQuaternion(aim));
    const spread = weapons.spread(player);
    soldier.shot(weapon, origin, start, () => scatter(spread));
    if (match.fun && cfg.launch) player.launch(new THREE.Vector3(0, 0, -1).applyQuaternion(aim), cfg.launch);
    const big = cfg.flash > 1.5 || cfg.scope;
    worldFlash.color.set(0xffb347);
    viewFlash.color.copy(worldFlash.color);
    worldFlash.position.copy(start);
    worldFlash.intensity = cfg.quiet || cfg.hidden ? 6 : big ? 80 : 40;
    viewFlash.position.copy(muzzlePosition());
    viewFlash.intensity = cfg.quiet || cfg.hidden ? 0.6 : big ? 5 : 2.5;
    puffMuzzle(big ? 14 : 4, big ? 1.6 : 1);
    // Liegend wirbelt die Mündung Staub auf und verrät die Stellung
    if (player.prone && !cfg.quiet) smoke.spawn(start.clone().setY(player.position.y + 0.1), vec(rand(-1, 1), rand(0.3, 0.9), rand(-1, 1)), { size: rand(0.25, 0.5), life: rand(0.5, 1), color: 0xa8957a, opacity: 0.4, rise: 0.3 });
  }

  /** Granatwerfer unter dem Lauf (Aufsatz M203): fliegt wie die Granate des M79. */
  weapons.onLaunch = () => {
    rig.aimQuaternion(player, aim);
    const direction = scatter(0.006 + 0.02 * (1 - weapons.ads));
    const origin = new THREE.Vector3(player.position.x, player.position.y + player.eye + rig.dip.x, player.position.z);
    rig.addShot(FPS.gun('m79').recoil, 0.8, 0);
    projectiles.fire('grenade40', origin.addScaledVector(direction, 0.35), direction.clone().multiplyScalar(FPS.CONFIG.projectiles.grenade40.speed), 'me');
    sound.thump(0);
    puffMuzzle(6, 1.2);
  };

  weapons.onShot = (weapon, scale, heat) => {
    if (FPS.sim && weapon.cfg.velocity && !weapon.cfg.projectile) return simShot(weapon);
    const cfg = weapon.cfg;   // Werte samt Aufsätzen
    const sniper = cfg.id === 'sniper';
    const spread = weapons.spread(player);
    rig.aimQuaternion(player, aim);

    const direction = scatter(cfg.pellets ? 0 : spread);
    const origin = new THREE.Vector3(player.position.x, player.position.y + player.eye + rig.dip.x, player.position.z);

    scene.updateMatrixWorld();
    raycaster.set(origin, direction);
    const hit = raycaster.intersectObjects(world.solids.concat(targets.hittables(), net.hittables()), false)[0];
    const reach = cfg.explosion ? cfg.explosion.missDistance : 120;
    const end = hit ? hit.point.clone() : origin.clone().addScaledVector(direction, reach);

    // Leuchtspur beginnt ungefähr an der sichtbaren Mündung.
    const offset = new THREE.Vector3(0.16 * (1 - weapons.ads), -0.13 * (1 - weapons.ads) - 0.05, -0.9).applyQuaternion(aim);
    const start = origin.clone().add(offset);

    rig.addShot(cfg.recoil, scale * (1 - weapons.ads * (cfg.id === 'ar15' ? 0.25 : 0.1)), heat);

    if (cfg.projectile) {
      projectiles.fire(cfg.projectile, origin.clone().addScaledVector(direction, 0.35), direction.clone().multiplyScalar(FPS.CONFIG.projectiles[cfg.projectile].speed), 'me');
    } else if (cfg.orbital) {
      // RAGNARÖK: Uplink in den Himmel, die Lanze kommt am markierten Punkt herunter.
      orbital.fire(origin, aimPoint(), cfg.orbital, weapon.power);
    } else if (cfg.moon) {
      moonfall.fire(origin, aimPoint(), cfg.moon);
    } else if (cfg.bang) {
      bigbang.fire(aimPoint(), cfg.bang);
    } else if (cfg.singularity) {
      // Die Supernova verschießt ein fliegendes schwarzes Loch statt eines Strahls.
      singularities.fire(origin.clone().addScaledVector(direction, 1.8), direction, cfg.singularity, weapon.power);
    } else if (cfg.explosion) {
      fireRail(cfg, start, end, hit, direction);
    } else if (cfg.pellets) {
      firePellets(cfg, origin, start, direction, spread);
    } else {
      tracers.spawn(start, end, sniper ? 0.05 : 0.022, sniper ? 0.22 : 0.07);
      if (hit) resolveHit(hit, direction, cfg);
    }

    // Mitspieler sehen die Leuchtspur (Super-Waffen zeigen dort nur den Strahl).
    if (!cfg.projectile) net.event({ e: 'shot', a: [...start.toArray(), ...end.toArray()].map((v) => Math.round(v * 100) / 100), w: cfg.id, p: Math.round(weapon.power * 100) / 100 || 1, n: cfg.quiet ? 1 : undefined });

    if (match.real && !match.fun) { /* REALISTIC: der Rückstoß bleibt in der Kamera */ }
    else if (cfg.launch) player.launch(direction, cfg.launch);
    else player.applyKnockback(direction, cfg.recoil.knockback);

    const shotgun = cfg.id === 'shotgun';
    const rail = cfg.id === 'rail';
    const nova = cfg.id === 'nova';
    const ragnarok = !!(cfg.orbital || cfg.moon || cfg.bang);
    worldFlash.color.set(cfg.moon ? 0xffd98a : cfg.bang ? 0xd8b8ff : ragnarok ? 0xff3b1f : nova ? 0xb48cff : rail ? 0x6fe6ff : 0xffb347);
    viewFlash.color.copy(worldFlash.color);
    worldFlash.position.copy(origin).addScaledVector(direction, 1.2);
    worldFlash.intensity = cfg.quiet ? 8 : ragnarok ? 520 : nova ? 420 : rail ? 220 : sniper || shotgun ? 90 : 45;
    viewFlash.position.copy(muzzlePosition());
    viewFlash.intensity = ragnarok ? 16 : nova ? 14 : rail ? 9 : sniper || shotgun ? 5 : 2.5;

    if (ragnarok) {
      puffMuzzle(70, 3.6);
      hud.flash(0.6, 5);
    } else if (nova) puffMuzzle(60, 3.4);
    else if (rail) puffMuzzle(30, 2.6);
    else puffMuzzle(shotgun ? 22 : sniper ? 16 : 3, shotgun ? 1.9 : sniper ? 1.6 : 1);
  };

  /** Zufällige Richtung im Streukegel um die Zielrichtung (aim muss gesetzt sein). */
  function scatter(spread) {
    const angle = rand(0, Math.PI * 2);
    const radius = Math.tan(spread) * Math.sqrt(Math.random());
    return new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, -1).normalize().applyQuaternion(aim);
  }

  /** Schrotladung: jede Kugel hat ihren eigenen Strahl, Treffer werden pro Gegner zusammengezählt. */
  function firePellets(cfg, origin, start, forward, spread) {
    const solids = world.solids.concat(targets.hittables(), net.hittables());
    const players = new Map();
    const total = { points: 0, kills: 0, head: false, hit: false };
    for (let i = 0; i < cfg.pellets; i++) {
      const dir = scatter(spread);
      raycaster.set(origin, dir);
      const hit = raycaster.intersectObjects(solids, false)[0];
      tracers.spawn(start, hit ? hit.point : origin.clone().addScaledVector(dir, 60), 0.014, 0.07);
      if (!hit) continue;
      const [full, none] = cfg.falloff;
      const damage = cfg.damage * FPS.util.clamp(1 - (hit.distance - full) / (none - full), 0.1, 1);
      const { remote, head, target, toy } = hit.object.userData;
      if (toy) match.toys.shot(toy, net.peer && net.peer.id, dir, damage);
      else if (remote) {
        const sum = players.get(remote) || { damage: 0, count: 0, head: false };
        sum.damage += damage * (head ? cfg.headMultiplier : 1);
        sum.count++;
        sum.head = sum.head || !!head;
        players.set(remote, sum);
      } else if (target) {
        if (!target.alive) continue;   // schon von einer früheren Kugel erledigt
        const result = target.hit({ damage, point: hit.point, direction: dir, mesh: hit.object, weapon: cfg });
        total.hit = true;
        total.points += result.points;
        total.kills += result.killed ? 1 : 0;
        total.head = total.head || (result.killed && result.head);
      } else if (i % 2 === 0) impact(hit, false);
    }
    for (const [id, sum] of players) match.pellets(id, cfg, sum.damage, sum.head, sum.count / cfg.pellets, forward);
    if (total.hit) {
      hud.registerHit({ points: total.points, killed: total.kills > 0, head: total.head, kills: total.kills });
      sound.hit(total.head);
    }
  }

  /** Strahl, Schockwelle, Druckwelle, Aufblitzen und Freeze-Frame. */
  function fireRail(cfg, start, end, hit, direction) {
    const blast = cfg.explosion;
    tracers.spawn(start, end, 0.2, 0.4, 0x35e8ff);
    tracers.spawn(start, end, 0.07, 0.5, 0xffffff);
    const length = start.distanceTo(end);
    for (let d = 2.5; d < length; d += 1.6) {
      const at = start.clone().lerp(end, d / length);
      at.x += Math.cos(d * 2.4) * 0.22;
      at.y += Math.sin(d * 2.4) * 0.22;
      smoke.spawn(at, new THREE.Vector3(), { size: 0.09, life: 0.6, color: 0x35e8ff, opacity: 0.8, rise: 0.1 });
    }

    const normal = hit
      ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
      : direction.clone().negate();
    const direct = hit && hit.object.userData.target;
    const { count, points } = targets.blast(end, direction, blast, direct);
    match.blast(end, blast, 120, cfg.id);
    explosions.spawn(end, normal, blast);

    if (count) {
      hud.registerHit({ points, killed: true, head: true, kills: count, label: ` ${count}× BLOWN AWAY` });
      sound.hit(false);
    }
    const distance = end.distanceTo(camera.position);
    sound.explosion(distance);
    rig.addShake(blast.shake * Math.max(0, 1 - distance / 60));
    hud.flash(blast.flash);
    freeze = blast.hitstop;
  }

  function resolveHit(hit, direction, cfg) {
    const { remote, head, vehicle, toy } = hit.object.userData;
    if (toy) return match.toys.shot(toy, net.peer && net.peer.id, direction, cfg.damage);
    if (remote) return match.shoot(remote, cfg, !!head, direction);
    if (vehicle) vehicles.hit(vehicle, cfg.damage * vehicle.cfg.bullet, vehicles.me, cfg.id);
    const target = hit.object.userData.target;
    if (target) {
      const result = target.hit({ damage: cfg.damage, point: hit.point, direction, mesh: hit.object, weapon: cfg });
      hud.registerHit(result);
      sound.hit(result.head);
      for (let i = 0; i < 6; i++) {
        const velocity = new THREE.Vector3(rand(-2, 2), rand(0, 4), rand(-2, 2));
        debris.spawn(hit.point, velocity, rand(0.04, 0.08), hit.object.userData.color, rand(0.4, 0.8));
      }
      return;
    }
    impact(hit, cfg.id === 'sniper');
  }

  /** Farbe des Materials, das getroffen wurde: Splitter und Staub sehen aus wie Erde, Holz oder Putz. */
  const surface = new THREE.Color();
  function surfaceColor(hit) {
    const material = [].concat(hit.object.material)[hit.face.materialIndex] || hit.object.material;   // manche Bauteile haben mehrere
    if (material.vertexColors && world.terrain) surface.fromArray(world.terrain.tintAt(hit.point.x, hit.point.z)).lerp(new THREE.Color(0x6b5236), 0.5);
    else surface.copy(material.color);
    return surface.getHex();
  }

  /** Einschlag in Wand oder Boden: Loch, Splitter, Staub. */
  function impact(hit, big) {
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const { turret, vehicle } = hit.object.userData;
    if (!turret && !vehicle) decals.spawn(hit.point, normal, big ? 0.26 : 0.11);   // Schild und Fahrzeuge bewegen sich, Löcher blieben in der Luft stehen
    const metal = !!(turret || vehicle);
    const color = surfaceColor(hit);
    for (let i = 0; i < (big ? 24 : 7); i++) {
      const velocity = normal.clone().multiplyScalar(rand(1, big ? 7 : 4))
        .add(new THREE.Vector3(rand(-2, 2), rand(-1, 3), rand(-2, 2)));
      debris.spawn(hit.point, velocity, rand(0.025, big ? 0.11 : 0.06), metal || i % 4 === 0 ? 0xffd32a : color, rand(0.3, 0.9));
    }
    smoke.spawn(hit.point, normal.clone().multiplyScalar(1.5), { size: big ? 0.3 : 0.14, life: big ? 1 : 0.6, color });
  }

  function puffMuzzle(count, size) {
    const at = muzzlePosition();
    for (let i = 0; i < count; i++) {
      const velocity = new THREE.Vector3(rand(-0.25, 0.25), rand(-0.1, 0.3), rand(-0.9, -0.05)).multiplyScalar(size);
      gunSmoke.spawn(at, velocity, { size: rand(0.016, 0.034) * size, life: rand(0.45, 1.0), opacity: 0.45, rise: 1.5 });
    }
  }

  // ---------- Menü und Spielzustand ----------
  const net = new FPS.Net(scene, player);
  window.addEventListener('beforeunload', () => net.leave());   // Mitspieler sehen sofort, dass man weg ist

  /** Map wechseln: Welt, Ziele und Spieler neu aufstellen. Gäste starten am zweiten Spawn. */
  function loadMap(id) {
    turrets.clear();
    ragdolls.clear();
    projectiles.clear();
    ballistics.clear();
    fire.clear();
    mayhem.clear();
    equipment.clear();
    missions.clear();
    match.hazards.reset();
    vehicles.clear();
    tactics.reset();
    const map = FPS.MAPS[id];
    const spawn = net.session && net.session.mode === 'join' ? 1 : 0;
    FPS.CONFIG.arena.spawn = map.spawns[Math.min(spawn, map.spawns.length - 1)];
    world.load(id);
    camera.far = Math.max(400, scene.fog.far + 30);
    targets.load(map.targets);
    player.spawn();
    net.map = FPS.mayhemMap = id;
    turrets.reset();
    artillery.load();
    avalanche.load();
    mountain.load();
    vehicles.load();
    match.toys.load();
    tacmap.half = undefined;   // Karte neu malen
    bots.park();
    weather.load(map);
    night.load(map);
  }
  net.onMap = (id) => menu.pickMap(id, false);   // der Host gibt die Map vor

  const match = new FPS.Match({ net, player, hud, sound, scene });
  const fall = ({ at, velocity, head }) => {
    mirror.setGun(weapons.current ? weapons.current.cfg.id : 'ar15', net.paint);
    mirrorGun = '';
    return ragdolls.spawn(mirror, { at, head, velocity: vec(...velocity), material: match.bodyMaterial(net.peer.id) || undefined });
  };
  const killcam = new FPS.KillCam({ net, match, player, scene, hud, camera, tracers, sound, ragdolls, space: world.space, fall });
  match.onDeath = (args) => {
    const doll = fall(args);
    medic.fell(net.peer.id, args.at, doll);
    killcam.begin(match.killer, doll, args);
    return doll;
  };

  // Gunship im Multiplayer: Einschläge treffen Mitspieler, die anderen sehen die Explosion.
  const GUNSHIP_DAMAGE = { 25: 34, 40: 75, 105: 160, m: 250 };   // m = Rakete
  gunship.ctx.onImpact = (point, gun) => {
    const above = match.real && point.clone().setY(point.y + 0.6);
    match.blast(above || point, gun, match.real ? gun.damage : GUNSHIP_DAMAGE[gun.id], gun.id === 'm' ? 'missile' : 'gunship', above ? (body) => artillery.covered(above, body) : null);
    const at = point.toArray().map((v) => Math.round(v * 100) / 100);
    net.event({ e: 'shot', a: [...at, ...at], w: `gs${gun.id}` });
  };
  const gunshipGun = (w) => [...FPS.CONFIG.gunship.guns, FPS.Missile.GUN].find((g) => `gs${g.id}` === w);

  // Schüsse der Mitspieler: Leuchtspur, beim Rail-Cannon Explosion, Knall nach Entfernung.
  const matchEvent = net.onEvent;
  net.onEvent = (id, msg) => {
    const remote = net.remotes.get(id);
    if (msg.e === 'taunt') {
      if (remote) {
        remote.spin = 1;   // net.update dreht die Figur eine Sekunde lang
        sound.honk(remote.group.position.distanceTo(camera.position));
      }
      return;
    }
    if (msg.e === 'chat') return chat.receive(remote ? remote.name : 'Player', msg.n);
    if (msg.e === 'rope') return gadgets.remoteRope(id, msg.a, msg.d);
    if (msg.e === 'mg' || msg.e === 'mgu') return turrets.receive(id, msg);
    if (msg.e === 'broke') return net.session.mode === 'join' && world.breakables.receive(msg.a);
    if (msg.e === 'kick') {
      if (remote) remote.kick = 1;
      return;
    }
    if (msg.e === 'door' || msg.e === 'doors') return mountain.doors.receive(msg);
    if (msg.e === 'clock') {   // Uhr des Hosts: kleine Abweichung sanft, große sofort
      const off = net.session.mode === 'join' && match.real && Number.isFinite(msg.t) && msg.t >= 0 ? msg.t - match.since : 0;
      match.since += Math.abs(off) > 1 ? off : off * 0.4;
      return;
    }
    if (msg.e === 'ski') return mountain.skis.receive(id, msg);
    if (msg.e === 'power') return mountain.power.receive(msg);
    if (msg.e === 'dump') return mountain.dumps.receive(id, msg);
    if (msg.e === 'lens') return mountain.lights.receive(msg);
    if (msg.e === 'shell') return artillery.receive(msg);
    if (msg.e === 'proj' || msg.e === 'bang') return projectiles.receive(id, msg);
    if (msg.e === 'seat' || msg.e === 'veh' || msg.e === 'gun' || msg.e === 'vhit' || msg.e === 'vh') return vehicles.receive(id, msg);
    if (msg.e === 'a10') return gunrun.receive(id, msg);
    if (msg.e === 'spot' || msg.e === 'uav' || msg.e === 'air' || msg.e === 'plane') return tactics.receive(id, msg);
    if (msg.e === 'chaos' || msg.e === 'infect') return match.party.receive(msg);
    if (msg.e === 'round') return rounds.receive(msg);
    if (msg.e === 'bridge') return match.express.start();
    if (msg.e === 'convoy') return match.convoy.receive(msg);
    if (msg.e === 'drum') return Number.isInteger(msg.n) && match.hazards.receive(id, msg);
    if (msg.e === 'toy') return match.toys.receive(id, msg);
    if (msg.e === 'toys') return match.toys.order(msg);
    if (msg.e === 'charge') return charge.receive(id, msg);
    if (msg.e === 'crate' || msg.e === 'intel') return missions.receive(id, msg);
    if (msg.e === 'drone' || msg.e === 'dhit') return equipment.receive(id, msg);
    if (msg.e === 'aid' || msg.e === 'up') return medic.receive(id, msg);
    if (msg.e === 'flag') return conquest.active && conquest.receive(msg.a);
    if (msg.e === 'died' && remote) {
      if (id === bangFrom) remoteBang.cancel();
      // trust boundary: Lage und Schwung nur als endliche Zahlen
      const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
      const velocity = numbers(msg.k, 3) ? vec(...msg.k).clampLength(0, 60) : vec(0, 2, 0);
      const at = numbers(msg.a, 4) ? msg.a : [...remote.group.position.toArray(), remote.group.rotation.y];
      const doll = ragdolls.spawn(remote.figure, { at, velocity, head: msg.n === 1, material: remote.wantMat || remote.mainMat });
      medic.fell(id, at, doll);
      burst(vec(at[0], at[1], at[2]), remote.figure.tint[0].material.color);
    }
    if (msg.e === 'lance') {   // trust boundary: 3 endliche Zahlen
      if (Array.isArray(msg.a) && msg.a.length === 3 && msg.a.every(Number.isFinite)) lanceAim = vec(msg.a[0], msg.a[1], msg.a[2]);
      return;
    }
    if (msg.e !== 'shot') return matchEvent(id, msg);
    const a = msg.a;   // trust boundary: 6 endliche Zahlen, Strahl nicht länger als die Map
    if (!Array.isArray(a) || a.length !== 6 || !a.every(Number.isFinite)) return;
    const start = vec(a[0], a[1], a[2]);
    const end = vec(a[3], a[4], a[5]);
    if (start.distanceTo(end) > 300) return;
    const known = Object.hasOwn(FPS.milsim.GUNS, msg.w) ? msg.w : 'ar15';
    if (match.sim && FPS.milsim.GUNS[known].velocity) {   // fliegt hier als Kugel zum Ansehen mit, der Knall kommt nach der Entfernung
      if (known === 'mg' || known === 'flak' || known === 'fort') turrets.fired(id);
      return soldier.remoteShot(start, end.sub(start).normalize(), known, msg.n | 0, id);
    }
    const gun = gunshipGun(msg.w);
    if (gun) {   // Gunship-Einschlag eines Mitspielers
      const big = gun.id === '105' || gun.id === 'm';
      explosions.spawn(end, vec(0, 1, 0), { radius: gun.radius, shockwaveTime: big ? 0.8 : 0.4, debris: big ? 140 : 30 });
      sound.explosion(end.distanceTo(camera.position));
      return;
    }
    const cfg = Object.hasOwn(FPS.CONFIG.weapons, msg.w) ? FPS.CONFIG.weapons[msg.w] : FPS.CONFIG.weapons.ar15;
    killcam.shot(start, end, msg.w);
    if (killcam.on && !(cfg.singularity || cfg.orbital || cfg.moon || cfg.bang)) return;   // laufende Schüsse stören die Wiederholung
    nearMiss(start, end);
    if (end.distanceTo(camera.position) < 60) {   // Einschläge fremder Schüsse
      for (let i = 0; i < 3; i++) debris.spawn(end, vec(rand(-2, 2), rand(1, 4), rand(-2, 2)), rand(0.03, 0.06), 0x9a8f7c, rand(0.3, 0.7));
      smoke.spawn(end, vec(0, 1, 0), { size: 0.16, life: 0.6, color: 0xb9a98c });
    }
    if (msg.w === 'mg') {
      turrets.fired(id);
      tracers.spawn(start, end, 0.05, 0.09, 0xff8a3d);
      sound.turretShot(start.distanceTo(camera.position));
      return;
    }
    const power = Number.isFinite(msg.p) ? Math.min(1, Math.max(0.3, msg.p)) : 1;
    if (cfg.singularity) {
      const dir = end.clone().sub(start).normalize();
      remoteNova.fire(start.clone().addScaledVector(dir, 1.8), dir, cfg.singularity, power);
      sound.explosion(start.distanceTo(camera.position) + 20);
    } else if (cfg.orbital) {
      lanceAim = null;
      remoteOrbital.fire(start, end, cfg.orbital, power);
    } else if (cfg.moon) {
      remoteMoon.fire(start, end, cfg.moon);
    } else if (cfg.bang) {
      bangFrom = id;
      remoteBang.fire(end, cfg.bang);
    } else if (cfg.explosion) {
      tracers.spawn(start, end, 0.2, 0.4, 0x35e8ff);
      explosions.spawn(end, vec(0, 1, 0), cfg.explosion);
      sound.explosion(end.distanceTo(camera.position));
    } else if (cfg.pellets) {
      for (let i = 0; i < 8; i++) {
        const reach = start.distanceTo(end) * 0.09;
        tracers.spawn(start, end.clone().add(vec(rand(-reach, reach), rand(-reach, reach), rand(-reach, reach))), 0.02, 0.1, 0xff8a3d);
      }
      sound.distantShot(start.distanceTo(camera.position) * 0.7);
    } else if (msg.n === 1) {   // Schalldämpfer: keine Leuchtspur, nur aus der Nähe zu hören
      sound.distantShot(start.distanceTo(camera.position) * 4);
    } else {
      tracers.spawn(start, end, cfg.id === 'sniper' ? 0.05 : 0.03, cfg.id === 'sniper' ? 0.25 : 0.09, 0xff8a3d);
      sound.distantShot(start.distanceTo(camera.position));
    }
  };
  /** Fremder Schuss: Zischen und Unterdrückung, wenn er knapp vorbeigeht, dazu Staub am Einschlag. */
  const nearest = new THREE.Vector3();
  function nearMiss(start, end) {
    new THREE.Line3(start, end).closestPointToPoint(camera.position, true, nearest);
    const gap = nearest.distanceTo(camera.position);
    if (playing && gap < 3.5 && start.distanceTo(camera.position) > 6 && nearest.distanceTo(end) > 0.5) {
      sound.whizz(gap);
      if (match.real) {
        FPS.suppression = Math.min(1, FPS.suppression + 0.22);
        rig.addShake(0.12);
      }
    }
    if (end.distanceTo(camera.position) > 50) return;
    smoke.spawn(end, vec(rand(-0.6, 0.6), rand(0.6, 1.6), rand(-0.6, 0.6)), { size: rand(0.1, 0.2), life: rand(0.3, 0.7), color: 0xb9a98c });
    for (let i = 0; i < 3; i++) debris.spawn(end, vec(rand(-2, 2), rand(1, 4), rand(-2, 2)), rand(0.02, 0.06), 0x8a7a60, rand(0.3, 0.6));
  }
  match.onStart = () => {
    if (world.breakables.brokenIds.length) loadMap(net.map);   // Häuser und Bäume der letzten Runde wieder aufbauen
    projectiles.clear();
    ballistics.clear();
    fire.clear();
    mayhem.clear();
    equipment.clear();
    squad.clear();
    missions.clear();
    match.hazards.reset();
    if (match.fun && !vehicles.list.length && FPS.MAPS[net.map].madVehicles) {   // MAYHEM stellt auch auf Maps ohne Fahrzeuge welche hin
      for (const spec of FPS.MAPS[net.map].madVehicles) vehicles.add(spec);
      borrowed = true;
    }
    vehicles.reset();
    tactics.reset();
    turrets.reset();
    artillery.reset();
    match.toys.clear();
    match.toys.solid(match.toys.on);
    match.toys.hello();
    moonfall.reset();
    remoteMoon.reset();
    bigbang.reset();
    remoteBang.reset();
    ragdolls.clear();
    streak = 0;
    missileUsed = mgUsed = runUsed = false;
    if (!match.allowed(primary)) {
      weapons.select(primary = 'ar15');
      if (playing) hud.setWeapon(weapons.current.cfg);
    }
    menu.setMatch(true, (id) => match.allowed(id));
    if (net.hosting && bots.list.length) bots.start();
  };
  match.airborne = () => gunship.active || missile.active;
  match.onRespawn = () => {
    equip();
    deployed = playing;   // wer beim Einstieg im Menü ist, darf noch zu Ende wählen
    weapons.refill();
    tactics.refill();
    if (match.sim) soldier.reset();
    if (playing) hud.fadeIn();
  };
  match.onSim = () => {   // Kriegssimulation an oder aus: Waffenwerte, Anzeige und Auswahl umstellen
    if (match.sim) for (const mark of decals.items) mark.visible = false;   // Brandflecken des letzten Matches
    if (borrowed && !match.fun) { borrowed = false; loadMap(net.map); }   // geliehene Fahrzeuge verschwinden vor jedem anderen Modus
    else if (world.extra !== world.wants(net.map) || match.toys.on !== match.toys.wanted) loadMap(net.map);
    const shown = match.fun ? 2 : match.sim ? 1 : 0;
    if (shown === simShown) return;
    simShown = shown;
    hud.root.classList.toggle('fun', match.fun);
    weapons.refit();
    ballistics.clear();
    soldier.show(match.sim);
    menu.setSim(match.sim, match.fun);
    if (!match.allowed(primary)) primary = 'ar15';
    if (weapons.current) {
      weapons.select(primary);
      hud.setWeapon(weapons.current.cfg);
    }
  };
  match.onBoom = (at) => {   // Hot Potato: die Bombe geht hoch
    explosions.spawn(at, vec(0, 1, 0), { radius: 9, shockwaveTime: 0.7, debris: 140 });
    const distance = at.distanceTo(camera.position);
    sound.explosion(distance);
    rig.addShake(1.4 * Math.max(0, 1 - distance / 60));
  };
  match.onWeapon = (id) => {   // Gun Game: nächste Waffe sofort in die Hand
    weapons.select(id);
    if (playing) hud.setWeapon(weapons.current.cfg);
    sound.select();
  };
  match.onEnd = () => {
    menu.setMatch(false);
    menu.screen('lobby');
    if (document.pointerLockElement) document.exitPointerLock(); else setPlaying(false);
  };

  /** Zwischen Hauptwaffe (1) und Zweitwaffe (2) wechseln, Mausrad schaltet um. Gun Game gibt die Waffe vor. */
  let primary = 'ar15';
  let simShown = 0;         // 0 normal, 1 REALISTIC, 2 MAYHEM
  let borrowed = false;
  let sidearm = 'pistol';
  const secondary = () => (match.sim ? sidearm : 'deagle');   // in REALISTIC wählbar
  // Im Match kämpft man mit dem, womit man eingestiegen ist: Was man im Menü wählt, gilt ab dem nächsten Leben.
  let deployed = false;
  const unfitted = new Set();   // Waffen mit geänderten Aufsätzen
  const locked = () => !!match.mode && deployed && match.mode !== 'drill';
  function equip() {
    if (menu.selected && match.allowed(menu.selected)) { if (ownGun) ownGun = menu.selected; else primary = menu.selected; }
    sidearm = menu.side;
    FPS.milsim.role = menu.role;
    for (const id of unfitted) weapons.weapons[id].fit();
    unfitted.clear();
    weapons.select(match.forced || primary);
    if (playing) hud.setWeapon(weapons.current.cfg);
  }
  const choose = () => { if (!locked()) equip(); };
  function swapWeapon() {
    if (match.forced) return;
    const held = weapons.current.cfg.id;
    const next = input.pressed.has('Digit1') ? primary : input.pressed.has('Digit2') ? secondary()
      : input.pressed.has('Wheel') ? (held === secondary() ? primary : secondary()) : held;
    if (next === held) return;
    weapons.select(next);
    hud.setWeapon(weapons.current.cfg);
    sound.select();
  }

  /** Schweres MG (Stellung oder Fahrzeug) im Modus REALISTIC. */
  function heavyShot(origin, start, direction, skip) {
    const id = skip.cfg.id === 'flak' || skip.cfg.id === 'fort' ? skip.cfg.id : 'mg';   // skip: Stellung oder Fahrzeug
    ballistics.fire({ gun: FPS.gun(id), origin, dir: direction, by: 'me', start, skip });
    net.event({ e: 'shot', a: [...start.toArray(), ...start.clone().addScaledVector(direction, 100).toArray()].map((v) => Math.round(v * 100) / 100), w: id });
    worldFlash.color.set(0xffb347);
    worldFlash.position.copy(start);
    worldFlash.intensity = 60;
  }

  // Aufgestellte MGs. Schuss: eigene Schilde halten die Kugeln nicht auf, fremde schon.
  const turrets = new FPS.Turrets({
    scene, world, player, net, match, targets, sound, hud, rig, weapons, camera,
    eye: eyePosition,
    aim: () => new THREE.Vector3(0, 0, -1).applyQuaternion(rig.aimQuaternion(player, aim)),
    ready: () => (match.real ? tactics.can('mg') : mgReady()),
    used: () => { if (match.real) tactics.pay('mg'); else mgUsed = true; },
    dust: (at) => dustRing(at, 24, 5, 0.4),
    shoot: (origin, start, direction, turret) => {
      if (match.sim) return heavyShot(origin, start, direction, turret);
      raycaster.set(origin, direction);
      const solids = world.solids.filter((o) => o.userData.turret !== turret);
      const hit = raycaster.intersectObjects(solids.concat(targets.hittables(), net.hittables()), false)[0];
      const end = hit ? hit.point.clone() : origin.clone().addScaledVector(direction, 150);
      tracers.spawn(start, end, 0.045, 0.07);
      if (hit) resolveHit(hit, direction, { ...turret.cfg, id: 'mg' });
      const { burst: shell } = turret.cfg;
      if (shell && hit) {
        explosions.spawn(end, vec(0, 1, 0), shell);
        sound.explosion(end.distanceTo(camera.position) + 45);
        match.blast(end, shell, shell.damage, turret.cfg.id);
      }
      net.event({ e: 'shot', a: [...start.toArray(), ...end.toArray()].map((v) => Math.round(v * 100) / 100), w: 'mg' });
      worldFlash.color.set(0xffb347);
      worldFlash.position.copy(start);
      worldFlash.intensity = 60;
    }
  });

  const artillery = new FPS.Artillery({ scene, world, player, net, match, bots: () => bots, explosions, smoke, sound, hud, rig, weapons, camera });
  const projectiles = new FPS.Projectiles({ scene, world, net, match, player, bots: () => bots, explosions, smoke, debris, sound, rig, camera, grid: () => ballistics.grid, covered: (from, to) => world.space.blocked(from, to) });
  const vehicles = match.vehicles = new FPS.Vehicles({
    scene, world, net, match, player, bots: () => bots, projectiles, explosions, smoke, debris, sound, hud, rig, camera, weapons,
    shootMg: (origin, start, direction, vehicle) => {
      if (match.sim) return heavyShot(origin, start, direction, vehicle);
      raycaster.set(origin, direction);
      const hit = raycaster.intersectObjects(world.solids.filter((o) => o.userData.vehicle !== vehicle).concat(targets.hittables(), net.hittables()), false)[0];
      const end = hit ? hit.point.clone() : origin.clone().addScaledVector(direction, 200);
      tracers.spawn(start, end, 0.035, 0.07);
      if (hit) resolveHit(hit, direction, { id: 'mg', ...FPS.CONFIG.vehicles.mg });
      net.event({ e: 'shot', a: [...start.toArray(), ...end.toArray()].map((v) => Math.round(v * 100) / 100), w: 'mg' });
      worldFlash.color.set(0xffb347);
      worldFlash.position.copy(start);
      worldFlash.intensity = 50;
    }
  });
  const conquest = match.conquest = new FPS.Conquest({ scene, world, net, match, player, bots: () => bots, sound, hud });
  const gunrun = new FPS.GunRun({ scene, world, net, match, targets, artillery, explosions, debris, smoke, tracers, sound, rig, hud, camera });
  const tactics = match.tactics = new FPS.Tactics({
    scene, world, net, match, player, bots: () => bots, vehicles, artillery, projectiles, gunrun, sound, hud, camera, aimPoint,
    air: {
      busy: () => airHush > 0 || !!(turrets.mounted && turrets.mounted.mine),
      launch: (id) => { weapons.cancelCharge(); (id === 'gunship' ? gunship : missile).enter(); }
    },
    streak: { ready: runReady, spend: () => { runUsed = true; showStreak(); } },
    eye: eyePosition,
    aim: () => new THREE.Vector3(0, 0, -1).applyQuaternion(rig.aimQuaternion(player, aim))
  });
  const medic = match.medic = new FPS.Medic({ scene, net, match, player, vehicles, ragdolls, conquest, hud, sound, camera, space: () => world.space });
  const tacmap = new FPS.TacMap({ world, net, match, player, vehicles, tactics, medic, conquest, camera });
  const weather = new FPS.Weather({ scene, world, camera, sound, match });
  const bots = new FPS.Bots({ world, net, match, player, turrets, artillery, projectiles, vehicles, conquest, tactics, medic, sound, camera });

  // Kriegssimulation: eigene Wunden, Ausdauer und Anzeige, fliegende Kugeln (nur Modus REALISTIC)
  const ballistics = new FPS.Ballistics({
    world, net, match, player, camera, vehicles, tracers, sound, rig, bots: () => bots, impact, playing: () => playing,
    blood: (at, dir) => {
      for (let i = 0; i < 7; i++) debris.spawn(at, dir.clone().multiplyScalar(rand(0.5, 3)).add(vec(rand(-1.2, 1.2), rand(0, 1.8), rand(-1.2, 1.2))), rand(0.015, 0.035), 0x5e1512, rand(0.3, 0.7));
      smoke.spawn(at, dir.clone().multiplyScalar(0.8), { size: 0.13, life: 0.4, color: 0x6e1f1a, opacity: 0.55 });
    }
  });
  bots.ctx.ballistics = ballistics;
  Object.assign(ballistics.ctx, { explosions, projectiles: () => projectiles });
  const equipment = match.equipment = new FPS.Equipment({ scene, world, net, match, player, bots: () => bots, projectiles, tactics, sound, hud, camera, eye: eyePosition });
  const thermal = new FPS.Thermal({ world, net, match, weapons, canvas: renderer.domElement });
  const night = match.night = new FPS.Night({ scene, world, match, sound, player, camera, canvas: renderer.domElement });
  const missions = match.missions = bots.ctx.missions = new FPS.Missions({ scene, world, net, match, player, bots: () => bots, sound });
  let ownGun = null;   // NIGHT OF THE DEAD: die eigene Waffe, solange man eine geschenkte trägt
  const stand = match.stand = bots.ctx.stand = new FPS.LastStand({
    scene, world, net, match, player, bots: () => bots, artillery, projectiles, sound,
    gift: (id) => {
      if (!id && !ownGun) return;
      if (id) { ownGun = ownGun || primary; primary = id; match.log(`SPECIAL DELIVERY: ${FPS.gun(id).name} – FOR ONE WAVE`, true); } else { primary = ownGun; ownGun = null; }
      weapons.select(primary);
      if (playing) hud.setWeapon(weapons.current.cfg);
    }
  });
  const charge = match.charge = new FPS.Sabotage({ scene, world, net, match, player, bots: () => bots, artillery, sound, camera });
  match.range = new FPS.Range({ net, match, player, bots: () => bots, weapons, get soldier() { return soldier; }, sound, give: (id) => { weapons.select(primary = id); hud.setWeapon(weapons.current.cfg); } });
  match.convoy = new FPS.Convoy({ scene, world, net, match, player, bots: () => bots, sound, camera });
  const rounds = match.rounds = new FPS.OneLife({ net, match, player, bots: () => bots, sound, projectiles });
  const squad = match.squad = bots.ctx.squad = new FPS.Squad({ net, match, player, bots: () => bots, sound, aimPoint });
  // Modus MAYHEM: Feuer und Kriegsereignisse
  const fire = bots.ctx.fire = projectiles.ctx.fire = new FPS.Fire({ world, net, match, player, bots: () => bots, smoke, sound, camera, tracers });
  const mayhem = match.mayhem = new FPS.Mayhem({
    scene, world, net, match, player, bots: () => bots, artillery, projectiles, fire, smoke, explosions, sound, hud, rig, camera, weapons,
    give: (id) => { weapons.select(id); if (playing) hud.setWeapon(weapons.current.cfg); }
  });
  match.undead = new FPS.Undead({ match, player, bots: () => bots, camera, sound, explosions, mayhem });
  sound.ear = camera;
  match.senses = new FPS.Senses({ world, net, match, player, get soldier() { return soldier; }, sound, camera });
  artillery.onSpecial = (at, sort) => {
    if (sort === 'STAR') return night.star(at);
    sound.place(at, () => sound.thump(at.distanceTo(camera.position)));
    projectiles.cloud(at, 1.8);
  };
  const avalanche = new FPS.Avalanche({ scene, world, player, match, artillery, mayhem, smoke, debris, sound, rig, camera });
  const mountain = match.mountain = new FPS.Mountain({ scene, world, net, match, player, smoke, sound, rig, camera, bots: () => bots, explosions, mayhem, artillery: () => artillery });
  const frost = new FPS.Frost({ scene, world, net, match, player, soldier: () => soldier, weapons, smoke, camera });
  match.crows = new FPS.Crows({ scene, world, net, match, player, bots: () => bots, sound, camera });
  match.express = new FPS.Express({ world, match, net, player, bots: () => bots, smoke, sound, rig });
  match.hazards = new FPS.Hazards({ world, net, match, player, bots: () => bots, explosions, fire, mayhem, sound, camera });
  match.toys = new FPS.FrontlineFun({ scene, world, net, match, player, bots: () => bots, artillery, mayhem, explosions, smoke, debris, fire, sound, rig, camera, tactics });
  const soldier = match.soldier = weapons.soldier = new FPS.Soldier({
    net, match, player, weapons, rig, sound, hud, camera, world, tactics, ballistics, fire, main: () => primary, side: secondary,
    range: () => {
      rig.aimQuaternion(player, aim);
      const at = eyePosition(), dir = new THREE.Vector3(0, 0, -1).applyQuaternion(aim);
      for (let d = 0; d < 600; d += 30) {
        const hit = ballistics.cast({ at, by: null, skip: null }, dir, 30);
        if (hit) return d + hit.distance;
        at.addScaledVector(dir, 30);
      }
      return 600;
    }
  });

  const menu = new FPS.Menu({
    sound, input, video,
    onBots: (count, level) => bots.setup(count, level),
    onFit: (id) => { unfitted.add(id); choose(); },
    onGear: choose,
    note: () => (!locked() || match.forced ? '' : match.dead > 0 ? 'Pick your gear for the next life.' : `You keep your ${FPS.gun(primary).name} until you die. What you pick here counts from your next life.`),
    net,
    onMap: loadMap,
    onMatch: (mode) => {
      const red = match.pickTeams();   // nur für Team Deathmatch gebraucht, schadet sonst nicht
      net.event({ e: 'start', g: mode, t: red });
      match.start(mode, red);
    },
    onStop: () => {   // Host bricht das Match ab: Gäste sehen kurz den Endstand, dann die Lobby
      net.event({ e: 'end', w: 'NOBODY' });
      match.stop();
      match.onEnd();
    },
    onSelect: () => {
      sound.unlock();
      choose();
      sound.select();
    },
    onStart: async () => {
      sound.unlock();
      choose();
      if (debug) {
        setPlaying(true);
        return;
      }
      const ok = await input.lock();
      // Direkt nach ESC sperrt der Browser die Maus etwa eine Sekunde lang nicht.
      if (!ok) menu.message('Could not capture the mouse yet – please click again.');
    }
  });

  const gadgets = new FPS.Gadgets({
    scene, viewScene, player, net, match, targets, world, sound, hud, rig,
    eye: eyePosition,
    aim: () => new THREE.Vector3(0, 0, -1).applyQuaternion(rig.aimQuaternion(player, aim)),
    dust: (at) => { for (let i = 0; i < 12; i++) smoke.spawn(at, new THREE.Vector3(rand(-2, 2), rand(0, 2), rand(-2, 2)), { size: rand(0.15, 0.3), life: rand(0.3, 0.6), color: 0xd9dde5 }); },
    freeze: (seconds) => { freeze = Math.max(freeze, seconds); }
  });
  const cheats = match.cheats = new FPS.Cheats({ net, match, player, weapons, gadgets, tactics, vehicles, bots, giveStreak: () => hud.onKills(streakNeeded) });
  const rearm = new FPS.Rearm({ menu, match });
  const chat = new FPS.Chat({ net, input, sound, playing: () => playing });
  const matchJoin = net.onJoin;
  net.onJoin = (id) => {
    matchJoin(id);
    if (!net.session.local && !FPS.isBot(id)) chat.line(`${net.remotes.get(id).name} joined`);
  };

  // Eigene Figur neben dem Menü: zeigt Hut, Farbe und Waffe
  const mirror = new FPS.Figure(FPS.PLAYER_COLORS[0]);
  const mirrorScene = new THREE.Scene();
  mirrorScene.add(new THREE.HemisphereLight(0xe6f2ff, 0x6a5560, 2.6), mirror.root);
  const mirrorSun = new THREE.DirectionalLight(0xfff0d0, 3);
  mirrorSun.position.set(-1.5, 3, -3);
  mirrorScene.add(mirrorSun);
  const mirrorCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  menu.onLook = (hat, color) => {
    net.hat = hat;
    net.color = color;
    mirror.setHat(FPS.HAT_IDS[hat]);
    mirrorGun = '';   // Farbe und Waffe setzt das nächste Bild
  };
  let mirrorGun = '';
  menu.applyLook();

  function setPlaying(value) {
    playing = value;
    if (!value) player.hook = null;
    if (!value) {
      weapons.cancelCharge();
      gunship.exit();
      missile.exit();
      turrets.dismount();
      turrets.cancel();
      artillery.leave();
      tactics.placing = null;
      tacmap.big = false;
    }
    if (value) deployed = true;
    menu.show(!value);
    hud.show(value);
    if (value) hud.setWeapon(weapons.current.cfg);
  }

  input.onLockChange = setPlaying;
  net.onLost = () => {
    setPlaying(false);
    if (document.pointerLockElement) document.exitPointerLock();
    menu.quit('The host left – the room is closed.');
  };
  document.addEventListener('pointerlockerror', () => menu.message('Could not capture the mouse – please click again.'));

  // Staub und Funken an der Wand, solange man daran entlangläuft.
  let wallDust = 0;
  function wallEffects(dt) {
    const wall = player.wall;
    if (!wall) return;
    wallDust -= dt;
    if (wallDust > 0) return;
    wallDust = 0.035;
    const at = new THREE.Vector3(wall.point.x, player.position.y + rand(0.2, 1.4), wall.point.z);
    const back = new THREE.Vector3(-wall.tx * rand(1, 4), rand(0.3, 1.6), -wall.tz * rand(1, 4)).addScaledVector(new THREE.Vector3(wall.nx, 0, wall.nz), rand(0.3, 1.2));
    smoke.spawn(at, back, { size: rand(0.1, 0.2), life: rand(0.35, 0.7), color: 0xd9dde5, opacity: 0.55, rise: 0.4 });
    if (Math.random() < 0.5) debris.spawn(at, back.clone().multiplyScalar(1.6), rand(0.03, 0.06), Math.random() < 0.5 ? 0xffd32a : 0xff9a3d, rand(0.25, 0.5));
  }

  // ---------- Movement-Effekte ----------
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);

  /** Mitspieler stirbt: ein paar Splitter in seiner Farbe, der Körper fällt als Ragdoll. */
  function burst(at, color) {
    for (let i = 0; i < 14; i++) {
      const from = vec(at.x + rand(-0.3, 0.3), at.y + rand(0.3, 1.8), at.z + rand(-0.3, 0.3));
      debris.spawn(from, vec(rand(-6, 6), rand(2, 10), rand(-6, 6)), rand(0.05, 0.13), i % 4 ? color.getHex() : 0xf1c9a5, rand(0.8, 1.6));
    }
    smoke.spawn(vec(at.x, at.y + 1, at.z), vec(0, 1, 0), { size: 1.2, life: 0.8, color: 0xffffff, opacity: 0.6 });
    sound.hit(true);
  }

  // Hupe (T): die eigene Figur dreht sich bei den anderen, alle hören es.
  let honkCooldown = 0;
  function honk(dt) {
    honkCooldown -= dt;
    if (!input.pressed.has('KeyT') || honkCooldown > 0) return;
    honkCooldown = 1.2;
    sound.honk(0);
    net.event({ e: 'taunt' });
  }

  function dustRing(at, count, speed, size) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.1, 0.1);
      const c = Math.cos(a);
      const s = Math.sin(a);
      smoke.spawn(vec(at.x + c * 0.4, at.y + 0.1, at.z + s * 0.4), vec(c * speed * rand(0.6, 1.2), rand(0.4, 1.8), s * speed * rand(0.6, 1.2)),
        { size: rand(0.6, 1.1) * size, life: rand(0.45, 0.9), color: 0xcfd3da, opacity: 0.55, rise: 0.3 });
    }
  }

  player.onEvent = (name, data) => {
    const p = player.position;
    if (name === 'dash') {
      for (let i = 0; i < 16; i++) {
        smoke.spawn(vec(p.x + rand(-0.4, 0.4), p.y + rand(0.2, 1.6), p.z + rand(-0.4, 0.4)),
          vec(-data.x * rand(3, 9), rand(-0.5, 0.5), -data.z * rand(3, 9)),
          { size: rand(0.08, 0.2), life: rand(0.2, 0.45), color: 0x8be9ff, opacity: 0.55, rise: 0 });
      }
    } else if (name === 'slam') {
      const cfg = FPS.CONFIG.player.move.slam;
      const strength = Math.min(1.3, data.speed / cfg.speed);
      dustRing(p, 44, 11 * strength, 0.45);
      for (let i = 0; i < 36; i++) {
        const a = rand(0, Math.PI * 2);
        debris.spawn(vec(p.x, p.y + 0.1, p.z), vec(Math.cos(a) * rand(3, 10), rand(3, 9), Math.sin(a) * rand(3, 10)),
          rand(0.04, 0.14), i % 3 ? 0x9aa7b8 : 0xffd32a, rand(0.5, 1.2));
      }
      decals.spawn(vec(p.x, p.y + 0.01, p.z), vec(0, 1, 0), 1.6);
      const { count, points } = targets.blast(vec(p.x, p.y + 0.5, p.z), vec(0, -1, 0), cfg, null);
      match.blast(vec(p.x, p.y + 0.5, p.z), cfg, 45 * strength, 'slam');
      if (count) {
        hud.registerHit({ points, killed: true, head: false, kills: count, label: ` ${count}× SLAM` });
        sound.hit(false);
      }
      rig.addShake(cfg.shake * strength);
      rig.fovKick = Math.max(rig.fovKick, 10);
    } else if (name === 'pad') {
      dustRing(p, 18, 4, 0.3);
      for (let i = 0; i < 20; i++) {
        const a = rand(0, Math.PI * 2);
        smoke.spawn(vec(p.x + Math.cos(a) * 0.8, p.y + 0.2, p.z + Math.sin(a) * 0.8), vec(Math.cos(a) * 0.5, rand(6, 12), Math.sin(a) * 0.5),
          { size: rand(0.06, 0.14), life: rand(0.3, 0.6), color: 0x8be9ff, opacity: 0.7, rise: 0 });
      }
    } else if (name === 'doubleJump') {
      dustRing(p, 14, 3, 0.25);
    } else if (name === 'slide' && data.boost > 0) {
      dustRing(p, 10, 2.5, 0.25);
    }
  };

  // Funken und Staub unter den Füßen, solange man slidet.
  let slideDust = 0;
  function slideEffects(dt) {
    if (!player.sliding) return;
    slideDust -= dt;
    if (slideDust > 0) return;
    slideDust = 0.03;
    const p = player.position;
    const v = player.velocity;
    const at = vec(p.x + rand(-0.25, 0.25), p.y + 0.05, p.z + rand(-0.25, 0.25));
    const back = vec(-v.x * 0.25 + rand(-1, 1), rand(0.3, 1.2), -v.z * 0.25 + rand(-1, 1));
    smoke.spawn(at, back, { size: rand(0.12, 0.24), life: rand(0.3, 0.6), color: 0xd9dde5, opacity: 0.45, rise: 0.4 });
    if (Math.random() < 0.6) debris.spawn(at, back.clone().multiplyScalar(1.5).setY(rand(1, 3)), rand(0.02, 0.05), Math.random() < 0.5 ? 0xffd32a : 0xff9a3d, rand(0.2, 0.4));
  }

  /** Boost-Ringe und Aufwinde der Map. */
  let gateCooldown = 0;
  function boosts(dt) {
    const p = player.position;
    const mv = FPS.CONFIG.player.move;
    gateCooldown -= dt;
    for (const gate of world.gates) {
      const along = gate.axis === 'x' ? p.x - gate.x : p.z - gate.z;
      const side = gate.axis === 'x' ? p.z - gate.z : p.x - gate.x;
      if (gateCooldown > 0 || Math.abs(along) > 1.1 || Math.hypot(side, p.y + 0.9 - gate.y) > gate.radius) continue;
      gateCooldown = 0.5;
      gate.flash = 1;
      player.boost(mv.gateSpeed);
      sound.gate();
    }
    for (const vent of world.vents) {
      if (Math.hypot(p.x - vent.x, p.z - vent.z) > vent.radius || p.y > vent.top) continue;
      player.velocity.y = FPS.util.damp(player.velocity.y, mv.ventSpeed, 5, dt);
      if (player.onGround) player.velocity.y = 6;
      player.onGround = player.launched = player.slamming = false;
      player.jumpsLeft = mv.airJumps;
    }
  }

  // ---------- Schleife ----------
  const gravity = new THREE.Vector3();
  const inverse = new THREE.Quaternion();

  function update(dt) {
    // Zeitlupe: die Welt läuft langsamer, am Ende gleitet das Tempo zurück. Umsehen bleibt normal schnell.
    const realDt = dt;   // HUD (Aufblitzen, Anzeigen) läuft in Echtzeit weiter
    if (cheats.allowed) dt *= cheats.time;
    if (slowTime > 0) {
      slowTime -= dt;
      const back = FPS.util.smooth(FPS.util.clamp(1 - slowTime / (slowTotal * 0.4), 0, 1));
      dt *= THREE.MathUtils.lerp(slowScale, 1, back);
    }
    // Hitstop: die Welt steht kurz still. Eingaben bleiben für danach erhalten.
    if (freeze > 0) {
      freeze -= dt;
      // Umsehen geht auch im Hitstop weiter. Sonst sammelt sich die Mausbewegung an
      // und wird danach auf einmal angewendet – die Kamera würde ruckartig wegspringen.
      if (playing) {
        rig.look(player, input.dx, input.dy, FPS.CONFIG.player.sensitivity * (camera.fov / FPS.CONFIG.camera.fov));
        rig.apply(player, rig.lastFov || FPS.CONFIG.camera.fov);
      }
      input.dx = input.dy = 0;
      return;
    }
    elapsed += dt;
    FPS.suppression = Math.max(0, FPS.suppression - dt * (match.sim ? FPS.CONFIG.milsim.suppression.decay : 0.55));
    world.update(dt);
    world.follow(camera.position); world.glow(camera.position);
    // Gegen Bots hält das Menü das Spiel an
    const paused = !playing && net.session && net.session.local && match.mode && !(match.ending > 0);
    gadgets.update(dt);
    if (!paused) {
      turrets.update(dt);
      artillery.update(dt);
      projectiles.update(dt);
      ballistics.update(dt);
      ragdolls.update(dt);
      world.breakables.update(dt, net.session && !net.session.local && net.session.mode === 'host' ? (ids) => net.event({ e: 'broke', a: ids }) : null);
    }
    chat.update();
    weather.update(dt, playing);
    targets.update(dt, player.position);
    if (weapons.current) {   // vor der ersten Waffenwahl gibt es noch keine
      net.weapon = weapons.current.cfg.id;
      net.paint = (FPS.sim && FPS.attachments.paint(net.weapon)) || undefined;
      net.loading = weapons.current.reloading > 0;
    }
    if (!paused) {
      bots.update(dt);
      net.update(dt);
      vehicles.update(dt);
      vehicles.place();
      match.update(dt);
      soldier.update(dt);
      equipment.update(dt);
      missions.update(dt);
      stand.update(dt);
      rounds.update(dt);
      match.charge.update(dt);
      match.convoy.update(dt);
      match.hazards.update(dt);
      match.toys.update(dt);
      match.express.update(dt);
      match.crows.update(dt);
      avalanche.update(dt);
      mountain.update(dt, playing);
      frost.update(dt);
      match.senses.update(dt);
      match.range.update(dt);
      fire.update(dt);
      mayhem.update(dt);
      tactics.update(dt);
      medic.update(dt);
    }
    killcam.update(paused ? 0 : dt, playing);
    singularities.update(dt);
    orbital.update(dt);
    remoteNova.update(dt);
    remoteOrbital.update(dt);
    moonfall.update(dt);
    remoteMoon.update(dt);
    if (match.dead > 0) bigbang.cancel();
    if (!net.remotes.has(bangFrom)) remoteBang.cancel();
    bigbang.update(dt);
    remoteBang.update(dt);
    night.update(dt, playing);
    thermal.update(dt, playing);
    world.setDim(Math.max(singularities.dim, remoteNova.dim, night.dim, moonfall.dim, remoteMoon.dim, bigbang.dim, remoteBang.dim));
    world.setTint(Math.max(orbital.tint, remoteOrbital.tint, moonfall.tint, remoteMoon.tint));
    // Eigene Lanze: Position an die Mitspieler, damit ihre Kopie mitzieht
    lanceTimer -= dt;
    if (orbital.state === 'beam' && lanceTimer <= 0) {
      lanceTimer = 0.1;
      net.event({ e: 'lance', a: orbital.point.toArray().map((v) => Math.round(v * 100) / 100) });
    }
    hud.pull = Math.max(singularities.pullAmount, remoteNova.pullAmount);
    hud.orbital = moonfall.status || remoteMoon.status || bigbang.status || remoteBang.status || orbital.status;

    if (playing) rearm.update(input);
    if (playing && gunshipFrame(dt, realDt)) {
      // Das Gunship steuert die Kamera, der Spieler wartet am Boden.
    } else if (playing && match.dead > 0) {
      player.hook = null;
      if (conquest.active) conquest.pick(input);
      medic.wait(input);
      if (!killcam.frame(dt, input.pressed.has('Space'))) match.deathView(camera, input.pressed.has('Space'), realDt);   // Todesbildschirm: keine Steuerung, Blick auf den Killer
      input.dx = input.dy = 0;
    } else if (playing && equipment.frame(dt, input, camera)) {
      hud.update(realDt, { weapons, player, camera, rig });
    } else if (playing && vehicles.frame(dt, input, camera)) {
      hud.update(realDt, { weapons, player, camera, rig });
    } else if (playing && turrets.frame(dt, input, camera)) {
      // Am aufgestellten MG: umsehen und feuern, kein Laufen.
      hud.update(realDt, { weapons, player, camera, rig });
    } else if (playing && artillery.frame(dt, input, camera)) {
      hud.update(realDt, { weapons, player, camera, rig });
    } else if (playing) {
      const adsSens = THREE.MathUtils.lerp(1, FPS.CONFIG.player.adsSensitivity, weapons.ads);
      rig.look(player, input.dx, input.dy, FPS.CONFIG.player.sensitivity * adsSens * (camera.fov / FPS.CONFIG.camera.fov));
      const current = weapons.current;
      const slow = current.charging ? current.cfg.charge.slow : 1;
      if (match.unarmed) {   // Infizierte: nur Klauen und Haken
        if (input.fire) input.pressed.add('KeyV');
        input.fire = input.firePressed = input.aim = false;
        for (const key of ['KeyF', 'KeyG', 'KeyH', 'KeyX', 'KeyB', 'KeyR']) input.pressed.delete(key);
      }
      vehicles.control(input);
      if (vehicles.list.length) vehicles.pushOut(player);
      if (match.fun) mayhem.control(dt, input);
      match.range.control(input);
      if (match.sim) soldier.control(dt, input);
      else player.lie(dt, input);
      equipment.control(input);
      squad.control(input);
      night.control(input);
      tactics.control(dt, input);
      if (!cheats.frame(dt, input)) player.update(dt, input, weapons.ads > 0.5, (current.cfg.moveSpeedFactor || 1) * slow * match.speedFactor * (match.sim ? soldier.pace : player.prone ? (match.real ? FPS.CONFIG.milsim.proneSpeed : 2.4) / FPS.CONFIG.player.speed : 1));
      player.usePads();
      boosts(dt);
      gadgets.control(dt, input);
      swapWeapon();
      match.toys.control(input);
      medic.control(dt, input);
      mountain.control(input, dt);
      match.charge.control(dt, input);
      turrets.control(input);
      artillery.control(input);
      weapons.update(dt, input, player);
      honk(dt);
      if (!match.sim) rig.breathAmount = (weapons.current.cfg.breath || 0) * FPS.util.smooth(weapons.ads);
      rig.update(dt, player);

      // Aufladen der Supernova: Bild wackelt immer stärker, das Sichtfeld zieht sich zusammen.
      const chargeCfg = weapons.current.cfg.charge;
      const charge = weapons.chargeFraction;
      if (chargeCfg && charge > 0) rig.trauma = Math.max(rig.trauma, charge * charge * chargeCfg.shake);
      const pullFov = chargeCfg ? charge * charge * chargeCfg.fovPull : 0;

      // RAGNARÖK: beim Aufladen zeigt ein Laser auf das Ziel, der Himmel färbt sich rot.
      if ((weapons.current.cfg.orbital || weapons.current.cfg.moon || weapons.current.cfg.bang) && weapons.current.charging) {
        rig.aimQuaternion(player, aim);
        const ads = weapons.ads;
        const from = eyePosition().add(new THREE.Vector3(0.16 * (1 - ads), -0.13 * (1 - ads) - 0.08, -0.9).applyQuaternion(aim));
        orbital.designate(from, aimPoint(), charge);
        orbital.chargeTint = weapons.current.cfg.bang ? 0 : charge * 0.35;
      } else {
        orbital.designate(null);
        orbital.chargeTint = 0;
      }

      const ads = FPS.util.smooth(weapons.ads);
      // Tempo weitet das Sichtfeld (beim Zielen nur wenig).
      const mv = FPS.CONFIG.player.move;
      const speedFov = (player.speedBlend * mv.speedFov + player.slideBlend * mv.slide.fov) * (1 - ads * 0.8);
      rig.apply(player, THREE.MathUtils.lerp(FPS.CONFIG.camera.fov, weapons.current.cfg.adsFov, ads) + player.wallBlend * FPS.CONFIG.player.wallrun.fov + speedFov - pullFov);
      artillery.settle(dt, camera);
      wallEffects(dt);
      slideEffects(dt);
      viewCamera.fov = FPS.CONFIG.camera.viewFov - ads * 8 + rig.fovShown * 0.4;
      viewCamera.updateProjectionMatrix();
      hud.update(realDt, { weapons, player, camera, rig });

      // Nach einer Salve raucht der Lauf noch nach.
      smokeTimer -= dt;
      const weapon = weapons.current;
      if (smokeTimer <= 0 && weapon.sinceShot > 0.1 && weapon.sinceShot < 1.2 && !weapons.scoped) {
        smokeTimer = 0.07;
        puffMuzzle(1, 0.7);
      }

      // Dampf aus der offenen Kernkammer beim Nachladen.
      if (weapon.model.venting && weapon.reloading > 0) {
        const at = weapon.model.ventPoint.getWorldPosition(new THREE.Vector3());
        const velocity = new THREE.Vector3(rand(-0.3, 0.3), rand(0.1, 0.4), rand(-0.2, 0.2));
        gunSmoke.spawn(at, velocity, { size: rand(0.012, 0.028), life: rand(0.3, 0.7), opacity: 0.35, rise: 2 });
      }
    } else {
      // Kamerafahrt durch die Arena hinter dem Menü.
      const t = elapsed * 0.09 + 1.2;
      const wide = FPS.CONFIG.arena.half / 45;
      camera.position.set(Math.cos(t) * 40 * wide, 17 * wide, Math.sin(t) * 40 * wide);
      camera.lookAt(0, 1.5, -3);
      // Kriegssimulation: Uniform, Ausrüstung und Kriegswaffe statt Hut und Spielerfarbe, wie im Match
      const war = !!FPS.MODES[net.gameMode].real;
      const own = menu.selected || (weapons.current && weapons.current.cfg.id);
      const gun = war ? (FPS.milsim.PRIMARIES.includes(own) ? own : 'ar15') : own || 'shotgun';
      if (gun + war !== mirrorGun) {
        mirrorGun = gun + war;
        mirror.setGun(gun, war ? net.paint : null, war);
        mirror.setMain(FPS.util.flat(war ? 0x5b6048 : FPS.PLAYER_COLORS[net.color]));
      }
      mirror.setField(war);
      mirror.root.rotation.y = Math.sin(elapsed * 0.6) * 0.7;
      mirror.animate(dt, { pitch: -0.15 });
      camera.fov = 70;
      camera.updateProjectionMatrix();
    }

    match.fullBoard = playing && input.down('KeyN');
    if (playing) conquest.mark(camera);
    tacmap.update(realDt, input, playing);

    // Schwerkraft für Partikel an der Waffe: Welt-Unten in Kamerakoordinaten.
    gravity.set(0, -1, 0).applyQuaternion(inverse.copy(camera.quaternion).invert());
    debris.update(dt);
    smoke.update(dt);
    tracers.update(dt);
    explosions.update(dt);
    flash.update(dt);
    casings.update(dt, gravity);
    gunSmoke.update(dt, gravity);
    worldFlash.intensity *= Math.exp(-28 * dt);
    viewFlash.intensity *= Math.exp(-28 * dt);

    input.endFrame();
  }

  // Weltbild für die Linse des Zielfernrohrs (Kopie des fertigen Bildes vor der Waffe)
  const buffer = new THREE.Vector2();
  let lensImage = null;
  const sunAt = new THREE.Vector3();
  function prepareGlass() {
    const glass = FPS.glass.shared;
    renderer.getDrawingBufferSize(buffer);
    glass.uSize.value.copy(buffer);
    // Sonne: Lage im Bild; Reflexe nur, wenn sie vor der Kamera steht
    sunAt.copy(world.sunOffset).normalize().multiplyScalar(100).add(camera.position).project(camera);
    const reach = Math.hypot(sunAt.x, sunAt.y);
    glass.uSun.value.set(sunAt.x, sunAt.y, sunAt.z < 1 ? Math.max(0, 1 - reach / 2.4) * (1 - world.dim) : 0);
    if (!weapons.current.model.optic || weapons.ads < 0.02) return;
    if (!lensImage || lensImage.image.width !== buffer.x || lensImage.image.height !== buffer.y) {
      if (lensImage) lensImage.dispose();
      lensImage = glass.uScene.value = new THREE.FramebufferTexture(buffer.x, buffer.y);
    }
    renderer.copyFramebufferToTexture(lensImage);
  }

  /** Figur neben dem Menü (nur wenn daneben Platz ist). */
  function renderMirror() {
    if (menu.root.classList.contains('hidden') || menu.home.classList.contains('hidden') || window.innerWidth < 900) return;
    mirrorCamera.aspect = camera.aspect;
    mirrorCamera.position.set(0, 1.35, -5.4);
    mirrorCamera.lookAt(0, 1.05, 0);
    // Figur aus der Bildmitte nach rechts schieben
    mirrorCamera.setViewOffset(window.innerWidth, window.innerHeight, -window.innerWidth * 0.27, 0, window.innerWidth, window.innerHeight);
    renderer.clearDepth();
    renderer.render(mirrorScene, mirrorCamera);
  }

  function render() {
    renderer.clear();
    renderer.render(scene, camera);
    if (!playing) renderMirror();
    if (playing && !thermal.on && !gunship.active && !missile.active && !turrets.mounted && !vehicles.mine && !match.unarmed && !artillery.active && !equipment.mine && !(match.dead > 0)) {
      prepareGlass();
      renderer.clearDepth();
      renderer.render(viewScene, viewCamera);
    }
  }

  // FPS-Anzeige: Mittel über eine halbe Sekunde
  const fpsText = document.getElementById('fps');
  let frames = 0;
  let framesSince = performance.now();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    frames++;
    if (now - framesSince > 500) {
      fpsText.textContent = `${Math.round(frames * 1000 / (now - framesSince))} FPS`;
      frames = 0;
      framesSince = now;
    }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (debug && FPS.debug && FPS.debug.paused) return;   // Testzugang: Schleife anhalten, step() treibt dann allein
    update(dt);
    render();
  });

  setPlaying(false);

  // Testzugang: index.html?debug startet ohne Pointer Lock.
  if (debug) {
    FPS.debug = {
      input, player, weapons, rig, targets, camera, hud, world, singularities, orbital, moonfall, remoteMoon, bigbang, remoteBang, net, match, menu,
      get slowTime() { return slowTime; },
      gunship,
      missile,
      gadgets,
      turrets,
      artillery,
      projectiles, vehicles, conquest, tactics, gunrun, medic, tacmap,
      bots,
      ballistics, soldier,
      ragdolls, killcam,
      chat,
      mirror,
      renderer,
      giveStreak() { hud.onKills(streakNeeded); },
      get freeze() { return freeze; },
      render,
      step(frames = 1, dt = 1 / 60) {
        for (let i = 0; i < frames; i++) update(dt);
        render();
      }
    };
  }
})();
