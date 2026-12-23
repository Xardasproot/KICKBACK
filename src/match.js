// Spielmodi im Raum: der Host startet ein Match, gespielt wird, bis einer das Ziel erreicht.
// Jeder zählt seine eigenen Punkte und schickt sie mit der Position mit; der Host entscheidet, wer gewonnen hat.
(() => {
  const LADDER = ['ar15', 'shotgun', 'sniper', 'rail', 'shotgun', 'sniper'].flatMap((id) => [id, id, id]);   // Gun Game: jede Stufe drei Kills
  const MODES = {
    dm: { name: 'DEATHMATCH', info: 'Free for all. First to 50 kills wins.', limit: 50, unit: ' kills' },
    koth: { name: 'KING OF THE HILL', info: 'Stand in the glowing zone to score. First to 180 seconds wins. Kills don\'t count.', limit: 180, unit: 's' },
    tdm: { name: 'TEAM DEATHMATCH', info: 'Red vs Blue, teams are shuffled by the host. First team to 80 kills wins. No friendly fire.', limit: 80, unit: ' kills', teams: true },
    gg: { name: 'GUN GAME', info: 'Every third kill gives you the next weapon: AR-15 → Super Shotgun → Sniper → Rail-Cannon → Shotgun → Sniper. First through the ladder wins.', limit: LADDER.length, unit: ' kills' },
    bomb: { name: 'HOT POTATO', info: 'One player carries a ticking bomb. Kick or touch someone to pass it on. When it blows, everyone else scores. First to 20. Guns only push.', limit: 20, unit: ' pts' },
    conq: { name: 'CONQUEST', info: 'Red vs Blue: capture flags, drive tanks and jeeps, call in air strikes. Every death costs a ticket, holding fewer flags bleeds them. After 20 minutes the team with more tickets wins. Realistic movement and damage.', limit: 0, time: 1200, unit: ' pts', map: 'valley', real: true, teams: true },
    brk: { name: 'BREAKTHROUGH', info: 'Red attacks, Blue defends. Take most flags of a sector to open the next one – taken flags stay taken. Red wins with the last flag, Blue wins when Red runs out of tickets or after 25 minutes. Great on FRONTLINE and IRON VALLEY.', limit: 0, time: 1500, unit: ' pts', map: 'frontline', real: true, teams: true },
    inf: { name: 'INFECTED', info: 'One player is infected and hunts with claws and hook. Whoever dies twice joins the hunt. Survive 5:00 to win.', limit: 0, unit: ' kills', teams: true },
    real: { name: 'TEAM BATTLE', info: 'Red vs Blue. Bullets fly, drop and go through walls. Armor, bleeding, stamina, counted magazines – and no crosshair or hit markers. 20 minutes, the team with more kills wins. Best on FRONTLINE.', limit: 0, time: 1200, unit: ' kills', map: 'frontline', real: true, sim: true, teams: true },
    mad: { name: 'MAYHEM', info: 'The war simulation without common sense: every weapon in the game unlocked, plus flamethrower, minigun, chicken cannon and a pocket nuke. A new war event every half minute. 20 minutes, the team with more kills wins.', limit: 0, time: 1200, unit: ' kills', map: 'frontline', real: true, sim: true, fun: true, teams: true }
  };
  MODES.wave = { name: 'LAST STAND', info: 'You and up to four squad mates hold a position against eight waves. Attackers come with smoke, artillery and body armor. Ammo, armor and support points between the waves, only a few reinforcements. War simulation rules. Solo vs bots.', limit: 0, unit: ' kills', map: 'frontline', real: true, sim: true, solo: true, teams: true };
  MODES.dead = { name: 'NIGHT OF THE DEAD', info: 'Ten waves of the undead at night. They have no guns, no fear and no pulse: shoot the head. Runners, exploding bloaters and brutes join in later. After every second wave a crate brings a weapon that is banned everywhere else. Solo with up to four squad mates.', limit: 0, unit: ' kills', map: 'city', real: true, sim: true, solo: true, teams: true, hold: true, undead: true };
  MODES.wave.hold = true;
  MODES.elim = { name: 'ONE LIFE', info: 'Red vs Blue in rounds. No respawn: whoever falls watches until the round is over, unless a mate revives them in time. Four minutes per round. First to 6 rounds wins, or whoever leads after 20 minutes. War simulation rules.', limit: 0, time: 1200, unit: ' kills', map: 'city', real: true, sim: true, teams: true, rounds: true };
  MODES.sab = { name: 'SABOTAGE', info: 'Rounds without respawn. Attackers plant a charge at ammo depot A or B, defenders stop them or defuse it. Teams swap roles every round. First to 6 rounds wins, or whoever leads after 20 minutes. War simulation rules.', limit: 0, time: 1200, unit: ' points', map: 'jungle', real: true, sim: true, teams: true, rounds: true };
  MODES.convoy = { name: 'CONVOY', info: 'Red escorts a supply truck across the whole map, Blue stops it. It drives with an escort, crawls without one and stops as long as a Blue soldier stands next to it. Two checkpoints add time. Ammo comes from the truck. War simulation rules.', limit: 0, unit: ' kills', map: 'valley', real: true, sim: true, teams: true };
  MODES.drill = { name: 'FIRING RANGE', info: 'Try every weapon of the war simulation in peace: targets from 15 to 300 m, moving targets and walls to shoot through. Every hit is reported with zone, armor, damage and distance. Arrow keys switch weapons. Solo vs bots.', limit: 0, unit: ' kills', map: 'range', real: true, sim: true, solo: true, teams: true };
  // ARMS RACE: Waffe pro Kill (jede Stufe drei), von brauchbar bis verrückt
  const RACE = ['ar15', 'ppsh', 'pump', 'garand', 'crossbow', 'mg42', 'revolver', 'flamer', 'blunder', 'tesla', 'cowgun', 'luger', 'davy'].flatMap((id) => [id, id, id]);
  MODES.race = { name: 'ARMS RACE', info: 'Free for all with war simulation ballistics. Every third kill hands you the next of 13 weapons, from the M4A1 through flamethrower and cow cannon to the pocket nuke. A knife kill also throws the victim back one step. First through the ladder wins.', limit: RACE.length, unit: ' kills', map: 'metro', real: true, sim: true, fun: true, calm: true };
  const REAL_WEAPONS = ['ar15', 'lmg', 'shotgun', 'sniper', 'rocket', 'deagle'];
  // Party-Regeln, die der Host in der Lobby einschaltet (als Buchstaben-String übers Netz)
  const RULES = { b: 'Big heads', l: 'Low gravity', i: 'Instagib (one hit kills)', h: 'Short match (half the score limit)', c: 'CHAOS (a new random rule every 35 s)', n: 'Night battle (flares and night vision)', f: 'Thick fog' };
  /** Wirkt diese Party-Regel in diesem Modus? Die Lobby zeigt nur solche. */
  const ruleFits = (rule, id) => {
    const { sim, real, limit, time } = MODES[id];
    if ('nf'.includes(rule)) return !!sim;
    if (rule === 'c') return !real;
    return rule !== 'h' || !!limit || !!time || ['brk', 'inf'].includes(id);
  };
  console.assert(ruleFits('c', 'dm') && !ruleFits('c', 'real') && ruleFits('n', 'mad') && !ruleFits('n', 'conq') && ruleFits('h', 'elim') && !ruleFits('h', 'wave'), 'match: ruleFits');
  const MAX_HP = 100;
  const MAX_DAMAGE = 250;   // trust boundary: Obergrenze pro Treffer; mehr als 100 HP braucht ohnehin keiner
  const MAX_KNOCK = 60;     // trust boundary: Obergrenze fürs Wegschleudern (m/s)
  const BANNER_TIME = 8;    // Sekunden Siegesanzeige, danach zurück in die Lobby
  const SPAWN_SAFE = 2;     // Sekunden unverwundbar nach dem Respawn (gegen Spawn-Camper)
  const WARN = [300, 60];   // bei so vielen Sekunden Restzeit gibt es eine Ansage
  const DEATH_TIME = 2;     // Sekunden Todesbildschirm
  const BASE_GRAVITY = FPS.CONFIG.player.gravity;
  const round = (v) => Math.round(v * 10) / 10;
  /** Richtung (vx, vz) in Bildschirmwinkel: 0 = vorne, positiv = im Uhrzeigersinn. yaw 0 schaut nach -z. */
  const screenAngle = (vx, vz, yaw) => Math.atan2(vx * Math.cos(yaw) - vz * Math.sin(yaw), -vx * Math.sin(yaw) - vz * Math.cos(yaw));
  console.assert(Math.abs(screenAngle(0, -5, 0)) < 1e-9 && Math.abs(screenAngle(5, 0, 0) - Math.PI / 2) < 1e-9
    && Math.abs(screenAngle(-5, 0, Math.PI / 2)) < 1e-9, 'match: screenAngle');

  // Medipacks: heilen, verschwinden bei allen und kommen nach PACK_TIME Sekunden wieder
  const PACK_HEAL = 50;
  const PACK_TIME = 20;

  // Power-ups: an jeder Stelle wechseln sich die drei Sorten ab
  const POWERS = [
    { id: 'dmg', name: 'DOUBLE DAMAGE', color: 0xff4757, time: 12 },
    { id: 'speed', name: 'SPEED', color: 0x35e8ff, time: 12 },
    { id: 'shield', name: '+100 SHIELD', color: 0xffd32a, time: 0 }
  ];
  const POWER_TIME = 25;   // Sekunden bis zum nächsten

  // Hot Potato: der Host führt die Bombe, alle anderen zeigen sie nur an
  const FUSE = 15;
  const BOMB_PAUSE = 3;

  // Womit jemand getroffen wurde, für Killfeed und Todesbildschirm
  const CAUSES = { kick: 'KICK', knife: 'KNIFE', bayonet: 'BAYONET', hook: 'HOOK', slam: 'SLAM', gunship: 'GUNSHIP', missile: 'MISSILE', gunrun: 'A-10 GUN RUN', mg: 'HEAVY MG', flak: 'FLAK', fort: 'FORTRESS GUN', slide: 'AVALANCHE', arty: 'ARTILLERY', cannon: 'HUMAN CANNONBALL', umine: 'UNDERGROUND MINE', zep: 'FALLING ZEPPELIN', bomb: 'BOMB', shell: 'TANK SHELL', frag: 'GRENADE', boing: 'BOING', tank: 'TANK', jeep: 'JEEP', sled: 'SNOWMOBILE', heli: 'HELICOPTER', veh: 'WRECK', fall: 'GRAVITY', infect: 'CLAWS', hot: 'HOT FEET', bleed: 'BLED OUT',
    fire: 'FIRE', ice: 'FREEZING WATER', cow: 'FALLING COW', barrel: 'FUEL DRUM', cart: 'MINE TRAIN', ski: 'SKI CRASH', dump: 'SHELL STORE', bloater: 'BLOATER', train: 'GHOST TRAIN', twister: 'TORNADO', nuke: 'NUCLEAR BLAST', water: 'DROWNED', left: 'LEFT BEHIND', bridge: 'LOW BRIDGE', piano: 'PIANO', napalm: 'NAPALM', fatman: 'NUCLEAR BLAST', grenade40: '40 MM GRENADE', claymore: 'CLAYMORE', drone: 'KAMIKAZE DRONE' };
  // Schwung des Ragdolls je nach Todesursache (m/s)
  const PUNCH = { ar15: 4.5, lmg: 5, deagle: 7, sniper: 12, mg: 8, shotgun: 6, kick: 3, hook: 3 };
  for (const [id, cfg] of Object.entries(FPS.CONFIG.weapons)) CAUSES[id] = cfg.name;
  const causeName = (w) => (Object.hasOwn(CAUSES, w) ? CAUSES[w] : '✖');

  const TEAMS = [{ name: 'RED', color: 0xff4757 }, { name: 'BLUE', color: 0x1e90ff }];
  const TEAM_MATS = TEAMS.map((t) => FPS.util.flat(t.color));
  const FIELD = [0x8a5f45, 0x4f6272];
  const FIELD_MATS = FIELD.map((color) => FPS.util.flat(color));   // REALISTIC: gedeckte Uniformen
  /** Auf Schneemaps weiß gefleckt; die Teamfarbe bleibt in den Flecken. */
  const snowSuit = (team) => FPS.viewmodelKit.camo([0xd3dade, FIELD[team], FIELD[team]], FIELD_MATS[team]);
  const INFECTED_MAT = FPS.util.flat(0x6fe03a, { emissive: 0x2c7a10 });

  // Wallhack-Killstreak: rote Silhouette ohne Tiefentest, liegt also über jeder Wand
  const XRAY_KILLS = 3;
  const XRAY_TIME = 8;
  const XRAY_GEO = new THREE.BoxGeometry(0.75, 1.85, 0.5).translate(0, 0.92, 0);
  const XRAY_MAT = new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });

  /** Tauscht Werte (auch verschachtelt) aus und liefert die alten in derselben Form zurück. */
  function swap(target, patch) {
    const old = {};
    for (const [key, value] of Object.entries(patch)) {
      if (value && typeof value === 'object') old[key] = swap(target[key], value);
      else { old[key] = target[key]; target[key] = value; }
    }
    return old;
  }
  {
    const t = { a: 1, b: { c: 2, d: 3 } };
    const old = swap(t, { b: { c: 9 } });
    console.assert(t.b.c === 9 && t.b.d === 3, 'match: swap');
    swap(t, old);
    console.assert(t.b.c === 2, 'match: swap back');
  }
  let normalMovement = null;
  /** Langsame Bewegung der ernsten Modi an- oder abschalten; sim: dazu die Kriegssimulation (nur Modus REALISTIC). */
  function setRealistic(on, sim = false, fun = false, stand = false) {
    FPS.stand = stand;
    if (on === FPS.realistic && sim === FPS.sim && fun === FPS.fun) return;
    if (FPS.realistic) swap(FPS.CONFIG.player, normalMovement);
    FPS.realistic = on;
    FPS.sim = sim;
    FPS.fun = fun;
    const { milsim } = FPS.CONFIG;
    if (on) normalMovement = swap(FPS.CONFIG.player, sim ? FPS.milsim.merge(FPS.CONFIG.realistic, fun ? milsim.fun.move : milsim.move) : FPS.CONFIG.realistic);
  }
  FPS.realistic = false;
  FPS.suppression = 0;   // 0..1: wie stark man gerade unter Beschuss steht (nur REALISTIC)

  /** Versorgungskiste des Modus REALISTIC. */
  function supplyCrate() {
    const crate = new THREE.Group();
    const part = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), FPS.util.flat(color)); m.position.set(x, y - 0.8, z); m.castShadow = true; crate.add(m); };
    part(1.1, 0.5, 0.65, 0x4d5a3c, 0, 0.25, 0);
    part(1.14, 0.08, 0.69, 0x3f4a30, 0, 0.5, 0);
    for (const x of [-0.4, 0.4]) part(0.08, 0.56, 0.72, 0x33363a, x, 0.28, 0);
    part(0.3, 0.08, 0.02, 0xd9d2c0, 0, 0.3, 0.34);
    part(0.08, 0.3, 0.02, 0xd9d2c0, 0, 0.3, 0.341);
    return crate;
  }

  class Match {
    /** Danach von game.js gesetzt: vehicles, conquest, tactics, medic, soldier. */
    constructor({ net, player, hud, sound, scene }) {
      Object.assign(this, { net, player, hud, sound, scene });
      this.packs = [];        // { mesh, timer, power?, turn } – Medipacks und Power-ups der Map, nur während eines Matches
      this.mode = null;       // null = kein Match (Solo oder freies Herumlaufen im Raum)
      this.rules = '';
      this.red = new Set();   // Team Deathmatch: IDs im roten Team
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
      this.hitDir = document.getElementById('hit-dir');
      this.dead = 0;
      this.bomb = null;       // Hot Potato: { to, time, held }
      this.onDeath = null;    // ({ at, velocity, head }) => Ragdoll des eigenen Körpers
      this.onRespawn = null;  // () => {} neues Leben
      this.onSim = null;      // () => {} Kriegssimulation wurde an- oder abgeschaltet
      this.onBoom = null;     // (Punkt) => {} Explosion der Bombe zeigen
      this.stats = { kills: 0, deaths: 0, kicks: 0, far: 0, best: 0 };
      this.allStats = new Map();
      this.tally = new Map();   // ID → [Kills, Tode] für die große Punktetafel
      this.gone = new Map();    // ID → Punkte derer, die gegangen sind: die zählen weiter fürs Team
      this.party = new FPS.Party(this);
      this.bombAlert = document.getElementById('bomb-alert');
      this.powerText = document.getElementById('power');
      this.damage = document.getElementById('damage');
      this.lowHp = document.getElementById('lowhp');
      this.beat = 0;

      // Leuchtender Ring für King of the Hill
      this.zone = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1, 48),
        new THREE.MeshBasicMaterial({ color: 0xffd32a, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
      );
      this.zone.rotation.x = -Math.PI / 2;
      this.zone.visible = false;
      scene.add(this.zone);

      // Bombe über dem Kopf des Trägers
      this.bombMesh = new THREE.Group();
      this.bombBody = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ color: 0x15181f, emissive: 0xff2020, emissiveIntensity: 0, flatShading: true }));
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 5), FPS.util.flat(0xc9a26b));
      fuse.position.y = 0.42;
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffd32a }));
      spark.position.y = 0.55;
      this.bombMesh.add(this.bombBody, fuse, spark);
      this.bombMesh.visible = false;
      scene.add(this.bombMesh);

      net.onEvent = (id, msg) => this.event(id, msg);
      net.onDrop = (id, score) => { this.gone.set(id, score); };
      // Host: wer während eines Matches dazukommt, steigt sofort ein (neues Team-Mitglied: Blau)
      net.onJoin = (id) => {
        if (this.mode && !this.ending && net.hosting && !FPS.isBot(id)) net.event({ e: 'start', g: this.mode, t: [...this.red], to: id });
      };
    }

    /** Gun Game: diese Waffe muss man gerade tragen (sonst null). */
    get forced() {
      const { steps } = this;
      return steps ? steps[Math.min(this.net.score, steps.length - 1)] : null;
    }

    /** Waffenleiter des Modus: Gun Game oder ARMS RACE. */
    get steps() { return this.mode === 'gg' ? LADDER : this.mode === 'race' ? RACE : null; }

    get real() {
      return !!this.mode && !!MODES[this.mode].real;
    }

    /** Kriegssimulation (Modus REALISTIC)? CONQUEST und BREAKTHROUGH sind nur real. */
    get sim() {
      return !!this.mode && !!MODES[this.mode].sim;
    }

    /** Chaos-Variante MAYHEM: sim gilt weiter, dazu alle Waffen und Kriegsereignisse. */
    get fun() {
      return !!this.mode && !!MODES[this.mode].fun;
    }

    /** Bitterernst: keine Trefferanzeigen, kein Killfeed. */
    get grim() {
      return this.sim && !this.fun;
    }

    /** Zwei Teams (Rot gegen Blau)? */
    get teams() {
      return !!this.mode && !!MODES[this.mode].teams;
    }

    /** Körperfarbe im Teammodus, sonst null (eigene Farbe). */
    bodyMaterial(id) {
      return this.party.infected(id) ? INFECTED_MAT : this.undead.is(id) ? this.undead.kind(id).mat : this.teams ? this.sim && FPS.MAPS[this.net.map].step === 'snow' ? snowSuit(this.teamOf(id)) : (this.sim ? FIELD_MATS : TEAM_MATS)[this.teamOf(id)] : null;
    }

    /** Schadensfaktor beim Getroffenen (id). */
    harm(id) {
      return this.real ? FPS.CONFIG.realism.damage : this.party.harm(id);
    }

    /** Infizierte haben keine Waffe: Linksklick schlägt zu. */
    get unarmed() {
      return !!this.net.peer && this.party.infected(this.net.peer.id);
    }

    applyGravity() {
      FPS.CONFIG.player.gravity = BASE_GRAVITY * (this.rules.includes('l') ? 0.4 : 1) * this.party.gravity;
    }

    /** Kill und Tod für die Punktetafel zählen. */
    count(by, victim) {
      for (const [id, k] of [[by, 0], [victim, 1]]) {
        if (!id) continue;
        if (!this.tally.has(id)) this.tally.set(id, [0, 0]);
        this.tally.get(id)[k]++;
      }
    }

    /** Sekunden bis zum Wiedereinstieg. Verteidiger in BREAKTHROUGH warten länger, sonst steht der Graben sofort wieder voll. */
    deathTime(id) {
      if (this.byRounds) return 1e6;   // bis onelife.js die nächste Runde aufstellt
      if (this.holds) return id === this.net.peer.id ? FPS.CONFIG.milsim.stand.death : 1e6;   // Bots holt laststand.js zurück
      if (this.sim) return (this.fun ? FPS.CONFIG.milsim.fun : FPS.CONFIG.milsim).deathTime;
      return this.real ? FPS.CONFIG.realism.deathTime + (this.conquest.push && this.teamOf(id) === 1 ? this.conquest.rate.hold : 0) : DEATH_TIME;
    }

    allowed(weapon) {
      if (this.sim) return FPS.milsim.PRIMARIES.includes(weapon) || FPS.milsim.SIDEARMS.includes(weapon) || (this.fun && FPS.milsim.CRAZY.includes(weapon));
      return !FPS.CONFIG.weapons[weapon].sim && (!this.real || REAL_WEAPONS.includes(weapon));
    }

    /** Wegschleudern: im Modus REALISTIC kaum. */
    soften(k) {
      return k.map((v) => round(v * (this.fun ? FPS.CONFIG.milsim.fun.push * this.party.push : this.real ? FPS.CONFIG.realism.push : this.party.push)));
    }

    /** Schwung, mit dem ein tödlich Getroffener (Player-Objekt) als Ragdoll wegfliegt: [x, y, z]. */
    fling(from, victim, cause) {
      const v = victim.velocity.clone().add(victim.knock);
      const remote = this.net.remotes.get(from);
      const shooter = remote ? remote.group.position : from && from === this.net.peer.id ? this.player.position : null;
      if (shooter) {
        const dir = victim.position.clone().sub(shooter).setY(0);
        if (dir.lengthSq() > 1e-4) v.addScaledVector(dir.normalize(), Object.hasOwn(PUNCH, cause) ? PUNCH[cause] : 0);
        v.y += 1.8;
      } else if (cause === 'bomb') v.y += 16;
      return v.clampLength(0, MAX_KNOCK).toArray().map(round);
    }

    nameOf(id) {
      const remote = this.net.remotes.get(id);
      return remote ? remote.name : 'Someone';
    }

    /** Nachrichten anderer Spieler. Start/Ende lässt das Netz nur vom Host durch. */
    event(id, msg) {
      const me = this.net.peer && this.net.peer.id;
      // Start mit "to": nur für einen Nachzügler gedacht, der Rest spielt weiter
      if (msg.e === 'start' && Object.hasOwn(MODES, msg.g) && (!msg.to || msg.to === me)) return this.start(msg.g, msg.t);
      if (msg.e === 'end' && this.mode && !this.ending) return this.end(String(msg.w || '?').slice(0, 16));
      if (msg.e === 'hit' && msg.to === me) {
        // Wegschleudern geht auch ohne Match – Freunde durch die Gegend schießen macht auch im Free Roam Spaß.
        if (Array.isArray(msg.k) && msg.k.length === 3 && msg.k.every(Number.isFinite)) this.knock(msg.k);
        if (this.mode && !this.ending && Number.isFinite(msg.d) && msg.d > 0) this.hurt(id, Math.min(msg.d, MAX_DAMAGE), msg.w, msg.n === 1, Number.isInteger(msg.n) && msg.n >= 1 && msg.n <= 5 ? msg.n : undefined);
        return;
      }
      if (msg.e === 'pack' && Number.isInteger(msg.n) && this.packs[msg.n]) this.usePack(this.packs[msg.n]);
      if (msg.e === 'stats' && Array.isArray(msg.a) && msg.a.length === 5 && msg.a.every((v) => Number.isInteger(v) && v >= 0 && v < 10000)) {
        const [kills, deaths, kicks, far, best] = msg.a;
        this.allStats.set(id, { name: this.nameOf(id), kills, deaths, kicks, far, best });
        if (this.ending > 0) this.showAwards();
      }
      if (this.mode === 'bomb' && !this.ending) {
        if (msg.e === 'bomb' && typeof msg.to === 'string' && Number.isFinite(msg.d)) this.setBomb(msg.to, msg.d);
        if (msg.e === 'boom' && typeof msg.to === 'string') this.boom(msg.to);
        if (msg.e === 'pass' && this.net.session.mode === 'host') this.passBomb(id, msg.to);
      }
      if (msg.e !== 'died' || !this.mode || this.ending) return;
      this.conquest.death(id);
      this.stand.death(id);
      this.party.fell(id);
      this.count(msg.by, id);
      const fallen = this.net.remotes.get(id);
      if (this.party.id === 'boom' && this.onBoom && fallen) this.onBoom(fallen.group.position.clone().setY(fallen.group.position.y + 1));
      if (this.grim) {   // Nebel des Krieges: gemeldet werden nur eigene Verluste, Abschüsse bestätigt niemand
        if (this.teamOf(id) === this.teamOf(me)) this.log(`${this.nameOf(id)} IS DOWN`);
        if (msg.by === me) this.scored(id, msg.w);
        return;
      }
      if (!msg.by) return this.log(`${this.nameOf(id)} ${msg.w === 'bomb' ? 'blew up' : `died · ${causeName(msg.w)}`}`);
      this.log(`${msg.by === me ? 'You' : this.nameOf(msg.by)} [${causeName(msg.w)}] ${this.nameOf(id)}`);
      this.firstBlood();
      if (msg.by === me) this.scored(id, msg.w);
    }

    /** Eigener Kill: Punkte, Gun-Game-Stufe, Multi-Kill-Ansage. */
    scored(victim, cause) {
      if (this.mode !== 'koth') this.net.score++;
      if (!this.grim) this.hud.registerHit({ points: 100, killed: true, head: false, label: ` ${victim === this.nemesis ? 'REVENGE ON' : cause === 'kick' ? 'KICKED' : !this.player.onGround ? 'AIR KILL' : 'KILLED'} ${this.nameOf(victim)}` });
      if (victim === this.nemesis) this.nemesis = null;
      if (this.party.id === 'vamp') this.hp = Math.min(MAX_HP * 2, this.hp + 60);
      if (this.grim) this.sound.killTick(); else this.sound.kill(false);   // ernst: nur ein kurzer, trockener Ton
      const shot = this.net.remotes.get(victim);
      this.stats.kills++;
      if (cause === 'kick') this.stats.kicks++;
      if (shot && Object.hasOwn(FPS.CONFIG.weapons, cause)) this.stats.far = Math.max(this.stats.far, Math.round(shot.group.position.distanceTo(this.player.position)));
      this.earn(1);
      if (this.hud.onKills) this.hud.onKills(1);   // Spieler-Kills zählen doppelt (einmal schon in registerHit): 5 Kills → Gunship
      if (this.steps && this.net.score < this.steps.length && this.onWeapon) this.onWeapon(this.forced);
      this.streak++;
      this.stats.best = Math.max(this.stats.best, this.streak);
      this.multi = this.since - this.lastKill < 4 ? this.multi + 1 : 1;
      this.lastKill = this.since;
      const text = this.streak === 10 ? 'UNSTOPPABLE' : this.streak === 5 ? 'RAMPAGE'
        : this.multi >= 4 ? 'MULTI KILL' : this.multi === 3 ? 'TRIPLE KILL' : this.multi === 2 ? 'DOUBLE KILL' : '';
      if (text && !this.grim) this.announce(text);
      // Killstreak WALLHACK: alle 3 Kills ohne Tod sieht man die Gegner kurz rot durch Wände
      if (!this.real && this.streak % XRAY_KILLS === 0) {
        this.xray = XRAY_TIME;
        if (!text) this.announce('WALLHACK');
      }
    }

    /** Punkte für Unterstützung (REALISTIC, CONQUEST). */
    earn(n) {
      if (this.real) this.tactics.earn(n);
    }

    /** Eigener Treffer hat ein Fahrzeug zerstört. */
    wrecked(v) {
      this.earn(2);
      this.hud.registerHit({ points: 150, killed: true, head: false, kills: 0, label: ` ${v.cfg.name} DESTROYED` });
      this.sound.kill(true);
    }

    /** Host: Match beenden. */
    finish(winner) {
      this.net.event({ e: 'end', w: winner });
      this.end(winner);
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
      this.sound.say(text);
    }

    /** Host: Spieler zufällig auf Rot/Blau verteilen. Liefert die IDs des roten Teams (geht mit dem Start raus). */
    pickTeams() {
      if (MODES[this.net.gameMode].hold) return this.stand.pickRed();
      if (this.net.gameMode === 'drill') return [this.net.peer.id];   // alle anderen sind Zielpuppen
      const ids = [this.net.peer.id, ...this.net.remotes.keys()].sort(() => Math.random() - 0.5);
      return this.net.gameMode === 'inf' ? ids.slice(0, Math.ceil(ids.length / 6)) : ids.filter((id, i) => i % 2 === 0);
    }

    /** 0 = Rot, 1 = Blau. Wer nach dem Start dazukommt, ist Blau. */
    teamOf(id) {
      return this.red.has(id) ? 0 : 1;
    }

    start(mode, red) {
      // trust boundary: Liste roter IDs vom Host, nur Strings
      this.red = new Set(Array.isArray(red) ? red.filter((id) => typeof id === 'string').slice(0, 32) : []);
      this.mode = mode;
      setRealistic(this.real, this.sim, this.fun, this.holds);
      if (this.onSim) this.onSim();
      this.hud.root.classList.toggle('real', this.real);
      this.rules = this.net.rules;
      this.net.score = 0;
      this.wasHot = null;
      this.held = this.since = this.ending = this.streak = this.multi = this.xray = 0;
      this.stats = { kills: 0, deaths: 0, kicks: 0, far: 0, best: 0 };
      this.allStats.clear();
      this.nemesis = this.power = this.bomb = null;
      this.bombWait = BOMB_PAUSE;
      this.lastKill = -99;
      this.warned = WARN.find((s) => s < this.left);
      this.blooded = false;
      this.party.reset();
      this.applyGravity();
      this.tally.clear();
      this.gone.clear();
      this.hud.reset();
      const zone = FPS.MAPS[this.net.map].zone;   // [x, z, Boden-y, Radius]
      this.zone.visible = mode === 'koth';
      if (zone) {
        this.zone.position.set(zone[0], zone[2] + 0.05, zone[1]);
        this.zone.scale.setScalar(zone[3]);
      }
      this.box.classList.remove('hidden');
      this.banner.classList.add('hidden');
      const rules = [...this.rules].filter((r) => ruleFits(r, mode)).map((r) => RULES[r].split(' (')[0].toUpperCase());
      this.log(`${MODES[mode].name}${rules.length ? ` + ${rules.join(' + ')}` : ''} – GO!`, true);
      if (this.steps && this.sim) {
        this.log(`EVERY THIRD KILL: NEXT WEAPON · KNIFE KILL (${FPS.keys.name('KeyV')}): VICTIM LOSES A KILL`);
        this.log('AMMO NEVER RUNS OUT · WOUNDS HEAL BY THEMSELVES · NO SUPPORT CALLS');
      } else if (this.fun) {
        this.log('ALL WEAPONS UNLOCKED · AMMO NEVER RUNS OUT · WOUNDS HEAL BY THEMSELVES');
        this.log(`A WAR EVENT EVERY HALF MINUTE · 3 – 0 SUPPORT CALLS · ${FPS.keys.name('KeyM')} MAP`);
      } else if (this.sim) {
        const key = FPS.keys.name;
        this.log(`${key('KeyZ')} PRONE · HOLD ${key('Space')} CLIMB · ${key('KeyR')} RELOAD · HOLD ${key('KeyH')} BANDAGE · ${key('KeyM')} MAP`);
        if (FPS.MAPS[this.net.map].skis) this.log(`${key('KeyK')} SKIS: LOOK DOWNHILL AND GO`);
        this.log('ALL KEYS: TAB → CONTROLS');
      } else if (MODES[mode].real) {   // die Tastenhilfe unten ist hier ausgeblendet
        const key = FPS.keys.name;
        this.log(`${key('KeyZ')} PRONE · HOLD ${key('Space')} CLIMB · ${key('KeyQ')} SPOT · ${key('KeyE')} VEHICLE · ${key('KeyM')} MAP`);
        this.log('ALL KEYS: TAB → CONTROLS');
      }
      this.clearPacks();
      const home = this.holds ? FPS.standAt(this.player.space.world) : null;
      this.packs = [...(FPS.MAPS[this.net.map].packs || []), ...(home ? [[home.x - 2, home.z, home.y]] : [])].map(([x, z, y]) => {
        const mesh = this.sim ? supplyCrate() : new THREE.Group();
        if (!this.sim) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), FPS.util.flat(0xffffff, { emissive: 0x335533 })));
        if (!this.sim) for (const [w, h] of [[0.7, 0.18], [0.18, 0.7]]) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.64), FPS.util.flat(0x2ed573, { emissive: 0x1a7a40 })));
        const { terrain, space } = this.player.space.world;   // ohne Höhe: auf dem Gelände
        mesh.position.set(x, 0.8 + (y ?? (terrain ? space.floor(x, z) : 0)), z);
        this.scene.add(mesh);
        return { mesh, timer: 0 };
      });
      (this.real ? [] : FPS.MAPS[this.net.map].powers || []).forEach(([x, z, y = 0], i) => {
        const mesh = new THREE.Group();
        for (const { color } of POWERS) {
          const gem = new THREE.Group();
          gem.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), FPS.util.flat(color, { emissive: color, emissiveIntensity: 0.6 })));
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 4, 12), FPS.util.flat(0xffffff, { emissive: color }));
          ring.rotation.x = 1.2;
          gem.add(ring);
          mesh.add(gem);
        }
        mesh.position.set(x, y + 1.1, z);
        this.scene.add(mesh);
        this.packs.push({ mesh, timer: 0, power: true, turn: i });
      });
      if (this.conquest.active) this.conquest.start(); else this.conquest.stop();
      if (this.holds) this.stand.start();
      if (this.byRounds) this.rounds.start();
      this.convoy.start();
      this.range.reset();
      this.respawn();
      if (this.forced && this.onWeapon) this.onWeapon(this.forced);
      if (this.onStart) this.onStart();
    }

    /** Stellung halten gegen Wellen (laststand.js)? */
    get holds() { return !!this.mode && !!MODES[this.mode].hold; }

    /** Riesige Maps: Brennpunkt { title, x, y, z }, um den sich die Bots sammeln. Wandert alle 100 s weiter, bei allen gleich (Uhr des Matches). */
    get hot() {
      const { hot } = FPS.MAPS[this.net.map] || {};
      if (!hot || !this.sim || !this.teams || this.holds || this.mode === 'sab' || this.mode === 'drill') return null;
      return hot[Math.floor(this.since / 100) % hot.length];
    }

    /** Faktor für Punktziel, Tickets und Spielzeit: „Short match“ halbiert. */
    get length() { return this.rules.includes('h') ? 0.5 : 1; }
    /** Restliche Spielzeit in Sekunden; Infinity in Modi ohne Uhr. Bei 0 gewinnt, wer führt; Gleichstand spielt weiter. */
    get left() { const { time } = MODES[this.mode]; return time ? Math.max(0, time * this.length - this.since) : Infinity; }
    /** Modus mit Runden ohne Wiedereinstieg (onelife.js)? */
    get byRounds() { return !!this.mode && !!MODES[this.mode].rounds; }

    /** Punktetafel oben rechts; end() zeigt sie als Endstand im Siegerbanner. */
    drawBoard(all = this.scores()) {
      const tag = (id) => (!this.teams ? '' : `[${this.mode === 'inf' ? (this.party.infected(id) ? '☣' : ' ') : TEAMS[this.teamOf(id)].name[0]}] `);
      // N: alle Spieler mit Kills und Toden, sonst nur die ersten sechs
      const board = (this.fullBoard ? 'PLAYER · SCORE · KILLS/DEATHS\n' : '') + all.slice(1).concat(all[0]).sort((a, b) => b.score - a.score).slice(0, this.fullBoard ? 32 : 6)
        .map((p, i) => `${i + 1}. ${p === all[0] ? '▶ ' : ''}${tag(p.id)}${p.name}  ${p.score}${this.fullBoard ? `  ${(this.tally.get(p.id) || [0, 0]).join('/')}` : ''}`).join('\n');
      if (board !== this.lastBoard) this.board.textContent = this.lastBoard = board;
    }

    /** Unter diesem Namen gewinnt man: Team oder eigener Name. */
    get side() {
      const me = this.net.peer && this.net.peer.id;
      if (this.mode === 'inf') return this.party.infected(me) ? 'INFECTED TEAM' : 'SURVIVOR TEAM';
      return this.teams ? `${TEAMS[this.teamOf(me)].name} TEAM` : this.scores()[0].name;
    }

    end(winner) {
      this.drawBoard();   // der letzte Kill gehört dazu
      this.ending = BANNER_TIME;
      this.winner = winner;
      this.bomb = null;
      const s = this.stats;
      this.allStats.set('me', { name: (this.net.session && this.net.session.name) || 'You', ...s });
      this.net.event({ e: 'stats', a: [s.kills, s.deaths, s.kicks, s.far, s.best] });
      this.progress = FPS.career.record(s, winner === this.side);
      this.showAwards();
      this.banner.classList.remove('hidden');
      this.sound.streakReady();
    }

    /** Siegerbanner mit Endstand und Auszeichnungen (textContent: Namen kommen von Mitspielern). */
    showAwards() {
      const all = [...this.allStats.values()];
      const top = (key) => all.reduce((a, b) => (b[key] > a[key] ? b : a));
      const awards = [
        ['kills', 'MVP', (v) => `${v} kills`],
        ['best', 'ON FIRE', (v) => `${v} in a row`, 2],
        ['far', 'EAGLE EYE', (v) => `${v} m kill`, 15],
        ['kicks', 'KICKBOXER', (v) => `${v} kick kills`],
        ['deaths', 'PUNCHING BAG', (v) => `${v} deaths`]
      ].filter(([key, , , min = 1]) => top(key)[key] >= min).map(([key, title, text]) => `★ ${title}: ${top(key).name} (${text(top(key)[key])})`);
      this.banner.textContent = `${this.winner} WINS`;
      for (const [text, name] of [[this.lastBoard || '', ''], [awards.join('\n'), 'awards'], ...(this.holds ? [[this.stand.report || '', 'awards']] : []), ...(this.sim ? [[this.soldier.summary, 'awards']] : []), [this.progress, 'awards']]) {
        const block = document.createElement('small');
        block.className = name;
        block.textContent = text;
        this.banner.appendChild(block);
      }
    }

    stop() {
      if (this.dead > 0) this.respawn();   // nicht unter der Map hängen bleiben
      this.clearPacks();
      this.board.textContent = this.lastBoard = '';   // leer = ausgeblendet (CSS :empty)
      this.mode = null;
      this.conquest.stop();
      setRealistic(false);
      if (this.onSim) this.onSim();
      this.hud.root.classList.remove('real');
      this.power = this.bomb = null;
      this.showBomb();
      this.powerText.classList.add('hidden');
      for (const remote of this.net.remotes.values()) remote.figure.setCrown(false);
      this.rules = '';
      this.net.score = 0;
      FPS.CONFIG.player.gravity = BASE_GRAVITY;
      this.zone.visible = false;
      this.box.classList.add('hidden');
      this.banner.classList.add('hidden');
    }

    clearPacks() {
      for (const { mesh } of this.packs) {
        this.scene.remove(mesh);
        mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      this.packs = [];
    }

    /** Medipacks drehen, wieder auftauchen lassen und einsammeln, wenn man verletzt drüberläuft. */
    updatePacks(dt) {
      const p = this.player.position;
      this.packs.forEach((pack, n) => {
        pack.timer -= dt;
        pack.mesh.visible = pack.timer <= 0;
        if (this.sim) return this.supply(pack, n);
        pack.mesh.rotation.y += dt * 2;
        const m = pack.mesh.position;
        if (pack.power) pack.mesh.children.forEach((gem, i) => { gem.visible = i === pack.turn % POWERS.length; });
        if (!pack.mesh.visible || (!pack.power && this.hp >= MAX_HP) || this.dead > 0) return;
        if (Math.hypot(p.x - m.x, p.z - m.z) > 1.2 || Math.abs(p.y + 0.8 - m.y) > 1.5) return;
        this.net.event({ e: 'pack', n });
        if (pack.power) {
          const power = POWERS[pack.turn % POWERS.length];
          this.usePack(pack);
          if (power.id === 'shield') this.hp = Math.min(MAX_HP * 2, this.hp + 100);
          else this.power = { ...power };
          this.announce(power.name);
          this.sound.power();
          return;
        }
        this.usePack(pack);
        this.hp = Math.min(MAX_HP, this.hp + PACK_HEAL);
        this.sound.select();
        this.hud.registerHit({ points: PACK_HEAL, killed: false, head: false, kills: 0, label: ' HP' });
      });
    }

    /** Versorgungskiste (REALISTIC): füllt Magazine, Verbände und Granaten auf. */
    supply(pack, n) {
      const p = this.player.position, m = pack.mesh.position;
      if (!pack.mesh.visible || this.dead > 0 || Math.hypot(p.x - m.x, p.z - m.z) > 1.6 || Math.abs(p.y + 0.8 - m.y) > 1.5 || !this.soldier.resupply()) return;
      this.net.event({ e: 'pack', n });
      this.usePack(pack);
    }

    /** Eingesammelt (von mir oder einem Mitspieler): verschwindet, beim Power-up kommt danach die nächste Sorte. */
    usePack(pack) {
      pack.timer = pack.power ? POWER_TIME : PACK_TIME;
      if (pack.power) pack.turn++;
    }

    /** Lauftempo-Faktor aus Power-up und Bombe. */
    get speedFactor() {
      const me = this.net.peer && this.net.peer.id;
      return this.party.speed * (this.fun ? this.mayhem.pace(this.player) : 1) * (this.unarmed ? 1.2 : 1) * (this.power && this.power.id === 'speed' ? 1.45 : 1) * (this.bomb && this.bomb.to === me ? 1.2 : 1);
    }

    // ---------- Hot Potato ----------
    setBomb(to, time) {
      const me = this.net.peer.id;
      const fresh = !this.bomb || this.bomb.to !== to;
      this.bomb = { to, time: Math.min(FUSE, Math.max(0, time)), held: fresh ? 0 : this.bomb.held, tick: fresh ? 0 : this.bomb.tick };
      if (!fresh) return;
      this.log(`${to === me ? 'You have' : `${this.nameOf(to)} has`} the bomb`);
      if (to === me) this.announce('BOMB!');
    }

    /** Host: Bombe vergeben und allen sagen. */
    giveBomb(to, time) {
      this.net.event({ e: 'bomb', to, d: Math.round(time * 10) / 10 });
      this.setBomb(to, time);
      this.bombSync = 1;
    }

    /** Host: Träger from gibt an to weiter. */
    passBomb(from, to) {
      if (!this.bomb || this.bomb.to !== from || (to !== this.net.peer.id && !this.net.remotes.has(to))) return;
      this.giveBomb(to, Math.max(this.bomb.time, 3));
    }

    /** Eigene Bombe an einen berührten oder getretenen Mitspieler loswerden. */
    tryPass(id) {
      const b = this.bomb;
      const me = this.net.peer.id;
      if (!b || b.to !== me || b.held < 0.7) return;
      b.held = 0.4;   // nicht jeden Frame senden, bis der Host antwortet
      if (this.net.session.mode === 'host') this.passBomb(me, id);
      else this.net.event({ e: 'pass', to: id });
    }

    boom(to) {
      const me = this.net.peer.id;
      const remote = this.net.remotes.get(to);
      const at = to === me ? this.player.position.clone() : remote && remote.group.position.clone();
      if (at && this.onBoom) this.onBoom(at.setY(at.y + 1));
      this.bomb = null;
      this.bombWait = BOMB_PAUSE;
      if (to === me) this.die(null, 'bomb');
      else this.net.score++;
    }

    updateBomb(dt) {
      const me = this.net.peer.id;
      if (this.net.session.mode === 'host') {
        const b = this.bomb;
        if (!b) {
          this.bombWait -= dt;
          const ids = [me, ...this.net.remotes.keys()];
          if (this.bombWait <= 0 && ids.length > 1) this.giveBomb(ids[Math.floor(Math.random() * ids.length)], FUSE);
        } else if (b.to !== me && !this.net.remotes.has(b.to)) {
          this.bomb = null;   // Träger hat den Raum verlassen
          this.bombWait = 1;
        } else if (b.time <= 0) {
          this.net.event({ e: 'boom', to: b.to });
          this.boom(b.to);
        } else if ((this.bombSync -= dt) <= 0) {
          this.giveBomb(b.to, b.time);   // einmal pro Sekunde: gleicht verlorene Pakete und Nachzügler aus
        }
      }
      const b = this.bomb;
      if (!b) return;
      b.time -= dt;
      b.held += dt;
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = Math.max(0.12, (b.time / FUSE) * 0.9);
        this.sound.tick(1 - Math.max(0, b.time) / FUSE);
      }
      if (b.to !== me || this.dead > 0) return;
      const p = this.player.position;
      for (const [id, remote] of this.net.remotes) {
        if (remote.group.position.distanceTo(p) < 1.7) { this.tryPass(id); break; }
      }
    }

    showBomb() {
      const b = this.bomb;
      const mine = !!b && b.to === this.net.peer?.id;
      const remote = b && !mine && this.net.remotes.get(b.to);
      this.bombMesh.visible = !!remote;
      if (remote) {
        this.bombMesh.position.copy(remote.group.position).setY(remote.group.position.y + 3.1);
        this.bombMesh.rotation.y += 0.05;
        this.bombBody.material.emissiveIntensity = b.tick > 0 && b.tick < 0.1 + b.time * 0.02 ? 1.6 : 0.1;
      }
      this.bombAlert.classList.toggle('hidden', !mine || this.dead > 0);
      if (mine) this.bombAlert.textContent = `YOU HAVE THE BOMB · ${Math.max(0, b.time).toFixed(1)} · KICK (${FPS.keys.name('KeyV')}) OR TOUCH SOMEONE`;
    }

    /** Startpunkt weit weg von Gegnern: zufällig aus der besseren Hälfte. */
    safest(spawns) {
      const me = this.net.peer?.id;
      const foes = [...this.net.remotes].filter(([id, r]) => r.target.y > -50 && !(this.teams && this.teamOf(id) === this.teamOf(me))).map(([, r]) => r.target);
      const rated = spawns.map((s) => [s, Math.min(60, ...foes.map((f) => Math.hypot(f.x - s[0], f.z - s[1])))]).sort((a, b) => b[1] - a[1]);
      return rated[Math.floor(Math.random() * Math.ceil(rated.length / 2))][0];
    }

    /** Riesenmap: Verstärkung kommt an einer eigenen Stellung nahe am Kampfgebiet an, wenn dort kein Gegner ist. Sonst null (= Hauptquartier). */
    forward(team) {
      const { hot, player } = this, { world } = player.space;
      if (!hot || this.since < 15) return null;   // Matchstart: vom Hauptquartier aus
      const foes = this.conquest.bodies().filter(([, , t]) => t !== team).map(([, at]) => at.clone().setY(at.y + 1.5));
      const free = world.posts.filter(([x, z, y, , side]) => {
        const d = Math.hypot(x - hot.x, z - hot.z), eye = new THREE.Vector3(x, y + 1.5, z);
        return side === team && d > 40 && d < 100 && player.fits(x, y + 0.05, z)
          && foes.every((f) => { const far = f.distanceTo(eye); return far > 32 && (far > 90 || world.space.blocked(eye, f)); });
      });
      if (!free.length) return null;
      const [x, z, y, yaw] = free[Math.floor(Math.random() * free.length)];
      return [x, z, yaw, y];
    }

    respawn() {
      const team = this.teamOf(this.net.peer?.id);   // ohne peer: der Raum ist weg, stop() räumt nur auf
      const map = FPS.MAPS[this.net.map];
      const spawns = map.sides && this.teams ? map.spawns.filter((_, i) => i % 2 === team) : map.spawns;
      FPS.CONFIG.arena.spawn = (this.conquest.active && this.conquest.spot(this.conquest.flags.find((f) => f.name === this.conquest.choice), team)) || (this.holds && this.stand.seat()) || (this.convoy.active && this.convoy.seat(team)) || this.forward(team) || this.safest(spawns);
      this.player.spawn();
      if (this.onRespawn) this.onRespawn();
      this.hp = MAX_HP;
      this.safe = SPAWN_SAFE;
      this.dead = 0;
      this.deathText.classList.add('hidden');
    }

    /** Von einem Kameraden wiederbelebt: aufstehen, wo man gefallen ist. */
    revive(at) {
      this.player.position.copy(at);
      this.player.velocity.set(0, 0, 0);
      this.player.knock.set(0, 0, 0);
      this.hp = this.sim ? FPS.CONFIG.milsim.reviveHp : FPS.CONFIG.revive.hp;
      if (this.sim) this.soldier.reset(this.hp);
      this.safe = SPAWN_SAFE;
      this.dead = 0;
      this.deathText.classList.add('hidden');
    }

    /** Treffer an einen Mitspieler schicken: Schaden nur im Match, Wegschleudern (k) immer. */
    send(id, d, head, k, cause, zone) {
      if (this.teams && this.teamOf(id) === this.teamOf(this.net.peer.id)) return;   // kein Friendly Fire
      if (this.vehicles.armored(id)) return;   // sitzt im Panzer: nur das Fahrzeug nimmt Schaden
      const live = this.mode && this.mode !== 'bomb' && !this.ending;   // Hot Potato: niemand verliert HP
      if (!live && !k) return;
      const seen = this.net.remotes.get(id);
      if (seen) seen.figure.flinch = 1;
      if (this.power && this.power.id === 'dmg') d *= 2;
      if (live) d = Math.min(MAX_DAMAGE, this.party.damage(d, cause, this.net.peer.id));
      if (live && d <= 0 && !k) return;
      if (k) k = this.soften(k);
      this.net.event({ e: 'hit', to: id, d: live ? Math.round(d * 10) / 10 : 0, k, w: cause, n: zone || (head ? 1 : undefined) });
      if (!live || this.grim) return;   // REALISTIC: keine Trefferbestätigung
      this.hud.registerHit({ points: Math.round(Math.min(d, MAX_HP)), killed: false, head, kills: 0 });
      this.sound.hit(head);
    }

    /** Eigener Kugeltreffer auf einen Mitspieler. damage und zone kommen nur aus der Kriegssimulation. */
    shoot(id, cfg, head, dir, damage, zone) {
      if (zone) this.soldier.tour.hits++;
      if (zone) return this.send(id, damage, head, this.pelletPush(cfg, dir), cfg.id, zone);
      const push = this.mode === 'bomb' || this.party.id === 'bounce' ? [dir.x * 9, 3, dir.z * 9].map(round) : undefined;
      this.send(id, cfg.damage * (head ? cfg.headMultiplier || 1 : 1), head, push, cfg.id);
    }

    /** Schub einer einzelnen Schrotkugel in der Kriegssimulation (nur Waffen mit push, siehe MAYHEM). */
    pelletPush(cfg, dir) { return cfg.push && cfg.pellets ? [dir.x * cfg.push.speed, cfg.push.lift, dir.z * cfg.push.speed].map((v) => v * 2 / cfg.pellets) : undefined; }

    /** Schrotladung: Schaden aller Kugeln in einer Nachricht, share = Anteil der Garbe, der getroffen hat. */
    pellets(id, cfg, damage, head, share, dir) {
      this.send(id, damage, head, share < 0.2 ? undefined : [dir.x * cfg.push.speed * share, cfg.push.lift * share, dir.z * cfg.push.speed * share].map(round), cfg.id);
    }

    kick(id, damage, k) {
      this.send(id, damage, false, k.map(round), this.unarmed ? 'infect' : 'kick');
      this.tryPass(id);
    }

    /** Greifhaken am Gegner: zieht ihn zu mir her. */
    pull(id, back) {
      this.send(id, 10, false, [back.x * 30, 9, back.z * 30].map(round), 'hook');
    }

    /** Eigene Explosion (Rail-Cannon, Slam): Schaden mit Abfall nach außen, alle im Radius fliegen weg. covered(Punkt) = hinter einer Wand sicher, direct = getroffenes Fahrzeug. */
    blast(point, cfg, damage, cause, covered = null, direct = null) {
      this.vehicles.blast(point, cfg, damage, cause, this.net.peer ? this.net.peer.id : 'solo', direct);
      for (const [id, remote] of this.net.remotes) {
        const dir = remote.group.position.clone().setY(remote.group.position.y + 1).sub(point);
        const distance = dir.length();
        if (distance > cfg.radius || (covered && covered(dir.clone().add(point)))) continue;
        const f = FPS.util.falloff(distance, cfg);
        dir.setY(0);
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
        dir.normalize();
        this.send(id, damage * f, false, [dir.x * cfg.launchSpeed * f, cfg.launchLift * f, dir.z * cfg.launchSpeed * f].map(round), cause);
      }
    }

    /** Von einer fremden Explosion weggeschleudert werden (der Spieler oder ein Bot). */
    knock([x, y, z], p = this.player) {
      const clamp = (v) => Math.max(-MAX_KNOCK, Math.min(MAX_KNOCK, v));
      p.knock.x += clamp(x);
      p.knock.z += clamp(z);
      p.velocity.y = Math.max(p.velocity.y, clamp(y));
      p.onGround = false;
      p.launched = true;
      p.airTime = 0;
      p.wall = null;
    }

    hurt(from, d, cause, head = false, zone = undefined) {
      if (this.safe > 0 || this.dead > 0 || (this.cheats && this.cheats.has('god')) || (d < 900 && this.vehicles.armored(this.net.peer.id))) return;
      this.lastZone = zone;
      if (cause === 'cryo') this.mayhem.chill(this.player);
      d *= this.shelter(this.player, cause);
      this.hp -= this.sim ? this.soldier.wound(d, zone, cause, from) : d * this.harm(this.net.peer.id);
      this.damage.style.opacity = 0.7;
      // Richtungsanzeige: Winkel zum Schützen relativ zur Blickrichtung (0 = vorne, im Uhrzeigersinn)
      const shooter = this.net.remotes.get(from);
      if (shooter && !this.grim) {
        const p = this.player.position;
        const vx = shooter.group.position.x - p.x;
        const vz = shooter.group.position.z - p.z;
        this.hitDir.style.transform = `translate(-50%, -50%) rotate(${screenAngle(vx, vz, this.player.yaw)}rad)`;
        this.hitDir.style.opacity = 1;
      }
      if (!this.grim) this.sound.hit(false);
      if (this.hp <= 0) this.fall(from, cause, head);
    }

    /** Keine Lebenspunkte mehr. */
    fall(from, cause, head = false) {
      if (!this.grim) {
        this.log(from ? `${this.nameOf(from)} [${causeName(cause)}] You` : `You died · ${causeName(cause)}`);
        if (from) this.firstBlood();
      }
      this.nemesis = from;
      this.die(from, cause, head);
    }

    /** Kriegssimulation: Wer liegt, bekommt weniger Splitter ab. */
    shelter(player, cause) {
      return this.real && player.prone && ['arty', 'frag', 'shell', 'rocket', 'strike'].includes(cause) ? FPS.CONFIG.realism.prone : 1;
    }

    /** ARMS RACE: wer erstochen wird, verliert eine Stufe. who: net oder ein Bot. */
    setback(who, from, cause) {
      if (this.mode !== 'race' || !from || (cause !== 'knife' && cause !== 'bayonet')) return;
      who.score = Math.max(0, who.score - 1);
      if (who === this.net && this.onWeapon) this.onWeapon(this.forced);
    }

    /** Eigener Tod; from = null, wenn die Bombe schuld war. */
    die(from, cause, head = false) {
      if (this.dead > 0) return;
      const velocity = this.fling(from, this.player, cause);
      const at = [...this.player.position.toArray(), this.player.yaw].map((v) => Math.round(v * 100) / 100);
      this.net.event({ e: 'died', by: from || undefined, w: cause, k: velocity, a: at, n: head ? 1 : undefined });
      this.conquest.death(this.net.peer.id);
      this.party.fell(this.net.peer.id);
      this.count(from, this.net.peer.id);
      this.setback(this.net, from, cause);
      this.stats.deaths++;
      this.power = null;
      this.streak = 0;
      // Todesbildschirm: kurz auf den Killer schauen, dann Respawn. Die eigene Figur verschwindet so lange unter der Map.
      this.dead = this.deathTime(this.net.peer.id);
      this.killer = from;
      this.deathAt = this.player.position.clone();
      this.corpse = this.onDeath ? this.onDeath({ at, velocity, head }) : null;
      this.player.knock.set(0, 0, 0);
      this.player.position.y = -60;
      this.player.velocity.set(0, 0, 0);
      this.deathText.textContent = from ? `KILLED BY ${this.nameOf(from)}${Object.hasOwn(CAUSES, cause) ? ` · ${CAUSES[cause]}` : ''}` : cause === 'bomb' ? 'BOOM!' : causeName(cause);
      if (this.grim) this.deathText.textContent = `KILLED IN ACTION${Object.hasOwn(CAUSES, cause) ? ` · ${from ? FPS.gun(cause)?.name || CAUSES[cause] : CAUSES[cause]}` : ''}`;
      if (this.sim) this.deathText.append(this.soldier.report(from, cause, this.lastZone, this.deathAt));
      this.deathText.classList.remove('hidden');
      this.party.burst(this.deathAt, (point, cfg, damage, why) => { if (this.onBoom) this.onBoom(point.clone()); this.blast(point, cfg, damage, why); });
    }

    /** Kamera während des Todesbildschirms: hinter dem eigenen Ragdoll, in Richtung Killer. */
    deathView(camera, skip, dt) {
      const mate = this.byRounds && this.dead < 1e6 - FPS.CONFIG.milsim.rounds.watch && this.rounds.watch(skip);
      if (mate) {   // ONE LIFE: einem Kameraden über die Schulter schauen
        const { x, y, z } = mate.group.position, yaw = mate.group.rotation.y;
        const eye = new THREE.Vector3(x, y + 1.7, z), back = new THREE.Vector3(Math.sin(yaw) * 2.6 + Math.cos(yaw) * 0.6, 0.5, Math.cos(yaw) * 2.6 - Math.sin(yaw) * 0.6);
        const far = this.player.space.blocked(eye, eye.clone().add(back)) ? 0.25 : 1;
        camera.position.copy(eye).addScaledVector(back, far);
        camera.lookAt(eye.x - Math.sin(yaw) * 12, eye.y - 0.6, eye.z - Math.cos(yaw) * 12);
        return;
      }
      const killer = this.grim ? null : this.net.remotes.get(this.killer);   // REALISTIC verrät nicht, woher der Schuss kam
      const body = this.corpse ? this.corpse.body.points.hipL : this.deathAt;
      const at = new THREE.Vector3(body.x, body.y, body.z);
      const to = killer && killer.group.position.y > -50 ? killer.group.position.clone().sub(at).setY(0) : new THREE.Vector3();
      const far = to.length();
      if (far < 0.1) to.set(0, 0, -1); else to.divideScalar(far);
      // Vom eigenen Auge weich hinter den Körper schweben und ihm folgen, statt hart umzuschneiden.
      const seat = at.clone().addScaledVector(to, -3.6).setY(Math.max(at.y, this.deathAt.y) + 2.6);
      const turn = camera.quaternion.clone();
      const ease = 1 - Math.exp(-6 * dt);
      camera.position.lerp(seat, camera.position.distanceTo(seat) > 25 ? 1 : ease);
      camera.lookAt(at.addScaledVector(to, Math.min(far, 5)).setY(at.y + 0.6));
      camera.quaternion.copy(turn.slerp(camera.quaternion, ease));
    }

    log(text, reset = false) {
      this.lines = reset ? [text] : [...(this.lines || []), text].slice(-4);   // Killfeed: die letzten 4 Meldungen
      this.feed.textContent = this.lines.join('\n');
    }

    /** Alle Spieler mit Punkten, eigene zuerst. */
    scores() {
      const me = { id: this.net.peer && this.net.peer.id, name: (this.net.session && this.net.session.name) || 'You', score: this.net.score };
      return [me, ...[...this.net.remotes].map(([id, r]) => ({ id, name: r.name, score: r.score }))];
    }

    update(dt) {
      this.damage.style.opacity = Math.max(0, (Number(this.damage.style.opacity) || 0) - dt * 1.5);
      this.hitDir.style.opacity = Math.max(0, (Number(this.hitDir.style.opacity) || 0) - dt * 0.8);
      // Big Heads: Köpfe (und Visier) der Mitspieler aufblasen – größere Trefferfläche
      const head = this.mode && (this.rules.includes('b') || this.party.id === 'heads') ? 2.4 : 1;
      const { size } = this.party;
      this.xray -= dt;
      const ownTeam = this.net.peer ? this.teamOf(this.net.peer.id) : 1;
      for (const [id, remote] of this.net.remotes) {
        if (!remote.xray) {
          remote.xray = new THREE.Mesh(XRAY_GEO, XRAY_MAT);
          remote.xray.renderOrder = 999;
          remote.xray.userData.xray = true;
          remote.group.add(remote.xray);
        }
        remote.group.scale.setScalar(size * this.undead.dress(id, remote));
        remote.xray.visible = !!this.mode && (this.xray > 0 || (this.party.last && this.unarmed)) && !(this.teams && this.teamOf(id) === ownTeam);
        remote.tag.visible = !this.real || this.teamOf(id) === ownTeam;   // Namen leuchten durch Wände und würden Gegner verraten
        // Team Deathmatch: Körper in Teamfarbe, sonst die eigene Farbe zurück
        const want = this.bodyMaterial(id) || remote.mainMat;
        if (want !== remote.wantMat) remote.figure.setMain(remote.wantMat = want);   // nur bei Wechsel: das Wärmebild tauscht Materialien auch
        remote.figure.head.scale.setScalar(head);
        remote.figure.setField(this.sim);
        remote.figure.hatSlot.visible = !remote.figure.field && !remote.undead;
        remote.figure.gun.visible = !this.party.infected(id) && !remote.undead;
      }
      this.hud.root.classList.toggle('unarmed', this.unarmed);
      this.showBomb();
      // Wenig Leben: roter Rand im Takt des Herzschlags
      const weak = this.mode && !this.ending && !(this.dead > 0) ? FPS.util.clamp(1 - this.hp / 40, 0, 1) : 0;
      this.beat -= dt;
      if (weak > 0 && this.beat <= 0) { this.beat = 1.05 - weak * 0.45; this.sound.heartbeat(); }
      this.lowHp.style.opacity = weak * (0.55 + 0.45 * Math.max(0, this.beat)) + FPS.suppression * 0.35;
      if (this.sim) this.lowHp.style.opacity = 0;   // den Rand malt soldier.js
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
      if (this.real && this.net.session && this.net.session.mode === 'host' && (this.tick = (this.tick || 0) - dt) <= 0) {   // Fahrpläne, Sturm und Nacht hängen an der Uhr
        this.tick = 3;
        this.net.event({ e: 'clock', t: Math.round(this.since * 100) / 100 });
      }
      const { hot } = this;
      if (hot !== this.wasHot && this.since > 3) { this.wasHot = hot; if (hot) this.announce(`HEAVY FIGHTING: ${hot.title}`); }
      this.safe -= dt;
      if (this.dead > 0) {
        if (!this.medic.helper) this.dead -= dt;   // solange jemand hilft, wartet der Respawn
        if (this.dead <= 0 && !this.stand.spent()) this.respawn();
      }
      this.updatePacks(dt);
      if (this.mode === 'bomb') this.updateBomb(dt);
      this.conquest.update(dt);
      this.party.update(dt);
      if (!this.mode || this.ending > 0) return;
      if (this.power && (this.power.time -= dt) <= 0) this.power = null;
      this.powerText.classList.toggle('hidden', !this.power);
      if (this.power) {
        this.powerText.textContent = `${this.power.name} ${Math.ceil(this.power.time)}`;
        this.powerText.style.color = `#${this.power.color.toString(16).padStart(6, '0')}`;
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
      const { teams } = this;
      let lead = all.reduce((a, b) => (b.score > a.score ? b : a));
      const teamScore = [0, 0];
      if (teams) {
        for (const p of all) teamScore[this.teamOf(p.id)] += p.score;
        for (const [id, score] of this.gone) if (!this.net.remotes.has(id)) teamScore[this.teamOf(id)] += score;
        const best = teamScore[0] >= teamScore[1] ? 0 : 1;
        lead = { name: `${TEAMS[best].name} TEAM`, score: teamScore[best] };
      }
      this.drawBoard(all);
      // Erst nach einer Sekunde prüfen: alte Punktstände aus dem letzten Match sind dann überschrieben.
      const limit = Math.ceil(cfg.limit * (this.steps ? 1 : this.length));   // Waffenleiter (GUN GAME, ARMS RACE): so viele Stufen, wie es Waffen gibt
      if (this.net.session.mode === 'host' && this.since > 1 && limit && lead.score >= limit) this.finish(lead.name);
      const left = Math.ceil(this.left);
      if (this.warned > left && left > 0) {
        this.warned = WARN.find((s) => s < left) || 0;
        this.announce(left > 60 ? `${Math.ceil(left / 60)} MINUTES LEFT` : 'ONE MINUTE LEFT');
      }
      if (left <= 0 && !this.byRounds && this.net.session.mode === 'host') {   // Runden entscheidet onelife.js
        const [red, blue] = this.mode === 'brk' ? [0, 1] : this.conquest.active ? this.conquest.tickets : teamScore;
        if (red !== blue) this.finish(`${TEAMS[red > blue ? 0 : 1].name} TEAM`);
      }
      // Wer allein führt, trägt die Krone
      const first = Math.max(...all.map((p) => p.score));
      const crowned = !teams && first > 0 && all.filter((p) => p.score === first).length === 1;
      for (const p of all.slice(1)) this.net.remotes.get(p.id).figure.setCrown(crowned && p.score === first);
      const myTeam = this.teamOf(all[0].id);
      const extra = this.mode === 'koth' ? (inZone ? ' · IN THE ZONE' : ' · GET TO THE ZONE')
        : this.steps ? ` · ${FPS.gun(this.forced).name}`
        : this.mode === 'bomb' && this.bomb ? ` · BOMB ${Math.max(0, Math.ceil(this.bomb.time))}s`
        : this.mode === 'conq' ? ` · YOU ARE ${TEAMS[myTeam].name}`
        : this.mode === 'brk' ? (myTeam ? ' · DEFEND THE SECTOR' : ' · ATTACK THE SECTOR')
        : this.mode === 'inf' ? ''
        : this.holds ? this.stand.text
        : this.byRounds ? this.rounds.text
        : this.convoy.active ? this.convoy.text
        : this.range.active ? this.range.text
        : teams ? ` · RED ${teamScore[0]} : ${teamScore[1]} BLUE${limit ? ` · FIRST TO ${limit}` : ''}${this.real ? '\n' : ' · '}YOU ARE ${TEAMS[myTeam].name}` : '';
      this.status.textContent = `${cfg.name} · YOU ${this.net.score}${limit && !teams ? `/${limit}` : ''}${cfg.unit}${extra}${left < Infinity ? ` · ${left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : this.byRounds ? 'LAST ROUND' : 'OVERTIME'}` : ''}${this.party.text}${this.safe > 0 ? ' · SPAWN PROTECTION' : ''}${this.xray > 0 ? ` · WALLHACK ${Math.ceil(this.xray)}s` : ''}`;
      this.hpBar.style.width = `${Math.min(100, Math.max(0, this.hp))}%`;
      this.hpBar.style.background = this.hp > MAX_HP ? '#ffd32a' : teams ? `#${this.bodyMaterial(all[0].id).color.getHexString()}` : '';
    }
  }

  FPS.MODES = MODES;
  FPS.RULES = RULES;
  FPS.ruleFits = ruleFits;
  FPS.Match = Object.assign(Match, { DEATH_TIME });
})();
