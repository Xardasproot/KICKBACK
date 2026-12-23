// Alle Werte der Kriegssimulation im Modus REALISTIC (match.sim). Kein anderer Modus liest diese Datei.
// Die Grundwerte in config.js bleiben unberührt: FPS.gun(id) liefert im Modus REALISTIC die Werte von hier, sonst die alten.
(() => {
  FPS.sim = false;   // schaltet match.js mit dem Modus REALISTIC um

  const CONFIG = FPS.CONFIG.milsim = {
    deathTime: 14,        // Sekunden bis zum Wiedereinstieg …
    skip: 6,              // … frühestens nach so vielen mit der Leertaste
    reviveHp: 35,         // Leben nach dem Wiederbeleben
    gravity: 9.81,        // Fall der Geschosse
    soundSpeed: 343,      // m/s: so spät kommt der Knall

    // Ergänzt CONFIG.realistic: noch etwas schwerfälliger
    move: { speed: 3.1, jumpVelocity: 4.6, adsSpeedFactor: 0.5, move: { sprint: 5.4, crouchSpeed: 0.55, mantle: { time: 0.85, exitSpeed: 1 } } },
    // Modus MAYHEM: schnellere Beine, kurzer Tod, kräftiges Wegschleudern
    fun: { deathTime: 4, skip: 1.5, push: 0.7, move: { speed: 5.2, jumpVelocity: 6.6, adsSpeedFactor: 0.7, move: { sprint: 8.6, crouchSpeed: 0.6, mantle: { time: 0.4, exitSpeed: 3 } } } },
    // Modus ONE LIFE (onelife.js): Siege bis zum Ende, Sekunden je Runde, Pause, Ruhe nach dem Aufstellen
    rounds: { wins: 6, time: 240, pause: 6, settle: 4, watch: 4 },
    // Treibstofffass (hazards.js): back = Sekunden, bis es wieder steht; burn = so lange brennt der Boden
    drum: { radius: 6.5, launchSpeed: 17, launchLift: 9, shockwaveTime: 0.4, debris: 34, damage: 135, back: 80, burn: 7 },
    // Modus CONVOY (convoy.js): Sekunden am Start und je Etappe, Dauer der reinen Fahrt, Reichweite von Begleitung und Blockade
    convoy: { time: 580, bonus: 260, ride: 480, creep: 0.45, escort: 9, block: 7, supply: 30, behind: 16, ahead: 85 },
    // Modus SABOTAGE (sabotage.js): Sekunden zum Legen, Entschärfen und bis zur Explosion
    sabotage: { plant: 4, defuse: 6, fuse: 40, reach: 2.8, points: 2 },
    // Messer: behind = Schaden von hinten, charge = Bajonett aus dem Lauf
    knife: { range: 1.9, damage: 70, blade: 120, behind: 200, charge: 160, reach: 2.6, cooldown: 0.85, stamina: 0.09 },
    // Heißer Lauf: heat je Schuss, cool je Sekunde; ab limit klemmt die Waffe mit chance × Überschuss je Schuss
    barrel: { heat: 0.0075, cool: 0.032, limit: 0.6, chance: 0.045, clear: 1.3 },
    // Modus LAST STAND (laststand.js): Zeiten in Sekunden, Strecken in Metern; fall = so lange hält die leere Stellung, back = Kameraden kehren zurück
    stand: { mates: 4, lives: 4, first: 25, pause: 22, points: 3, radius: 8, fall: 20, near: 38, far: 62, refill: 3, back: 35, death: 7, plate: 2.6 },
    // Aufträge (missions.js): Zeiten in Sekunden, reach = so nah zum Aufheben
    missions: {
      reach: 2.2,
      drop: { first: 45, every: 75, fall: 13, height: 60, stay: 70, points: 2 },
      intel: { first: 25, pause: 30, idle: 25, points: 3, radius: 9 }
    },
    equipment: { claymores: 2, drone: { cost: 2, battery: 24, speed: 13, boost: 27 } },
    proneSpeed: 0.8,      // m/s im Liegen
    proneEye: 0.36,
    proneHeight: 0.6,
    lean: { reach: 0.44, tilt: 0.2 },

    stamina: { sprint: 0.0625, jump: 0.11, mantle: 0.085, recover: 0.085, rest: 0.6, breath: 0.17 },   // Anteil pro Sekunde oder Aktion; rest = Pause vor dem Erholen (s)
    // Schwanken der Waffe (Radiant). Faktoren je Haltung; tired/arm/hurt kommen dazu, breath = Luft angehalten
    sway: { base: 0.0026, crouch: 0.62, prone: 0.22, bipod: 0.5, tired: 2.6, arm: 1.9, move: 2.2, suppressed: 0.006, breath: 0.12 },
    // Rückstoß-Faktoren je Haltung
    recoil: { crouch: 0.82, prone: 0.58, bipod: 0.5, move: 1.25, arm: 1.35, hip: 1.35 },
    suppression: { radius: 4.5, gain: 0.2, decay: 0.24 },

    // Trefferzonen: 1 Kopf, 2 Brust (Platte), 3 Arm, 4 Bein, 5 Bauch. blunt = Anteil des Schadens, wenn Helm oder Platte hält
    zones: { 1: { damage: 4, armor: 'helmet', blunt: 0.5 }, 2: { damage: 1, armor: 'plate', blunt: 0.24 }, 3: { damage: 0.42 }, 4: { damage: 0.5 }, 5: { damage: 0.95 } },
    armor: { plate: 34, helmet: 15, wear: 0.55 },   // Stärke gegen pen; wear = Verschleiß pro Treffer
    bleed: { threshold: 11, rate: 0.02, max: 3.2 },              // ab so viel Schaden blutet es, HP/s pro Schadenspunkt
    limb: 16,             // so viel Schaden an Arm oder Bein behindert
    heal: { bandages: 4, kits: 1, bandageTime: 3, kitTime: 6, kitHp: 45, kitMax: 85 },

    // Durchschlag: Widerstand pro Meter, gemessen in Metern Holz. Zuordnung über die Farbe des Bauteils.
    materials: {
      wood: { resist: 1, colors: [0x8a6a45, 0x6d5236, 0x4c3a27, 0x4a3a2a, 0x6b4630, 0x8a5a34, 0x7a5230] },
      plaster: { resist: 1.6, colors: [0xb8ab90, 0xd9d2c0, 0xc9bda0] },
      brick: { resist: 3.4, colors: [0x9a5a45] },
      sandbag: { resist: 2.6, colors: [0xb9a678, 0xc4b286, 0xad9a6c] },
      metal: { resist: 26, colors: [0x4a5058, 0x33363a, 0x7a4a2c, 0x4d5a3c, 0x3a404b, 0x5b6472] }
    }
  };

  // ---------- Waffen ----------
  // velocity m/s, drag = Geschwindigkeitsverlust pro Meter, damage = Brusttreffer ohne Weste an der Mündung,
  // pen = Durchschlag gegen Platten, wall = Meter Holz, modes = Feuermodi, reloadTime taktisch / reloadEmpty leer, mags = Magazine am Mann,
  // zero = Visier eingeschossen auf (m), pattern = Rückstoßmuster [hoch, seitlich] pro Schuss (danach wiederholen sich die letzten sechs)
  const RIFLE = [[1.5, 0.1], [1.2, -0.25], [1.1, 0.35], [1, 0.5], [1, 0.3], [0.9, -0.2], [0.85, -0.6], [0.8, -0.7], [0.85, -0.3], [0.8, 0.3], [0.8, 0.7], [0.8, 0.5]];
  const GUNS = {
    ar15: {
      name: 'M4A1', kind: 'ASSAULT RIFLE', caliber: '5.56 × 45', velocity: 905, drag: 0.0012, damage: 58, pen: 38, wall: 0.34, modes: ['auto', 'semi'], mags: 7, weight: 3.4, zero: 100,
      info: 'The all-rounder. Flat trajectory, easy to control, light enough to run with.',
      fireInterval: 0.075, reloadTime: 2.2, reloadEmpty: 3, adsTime: 0.28, adsFov: 46, handling: 1, flash: 1.1, loud: 1,
      spread: { base: 0.03, ads: 0.0006, perShot: 0.0004, max: 0.004, recover: 0.02, move: 0.012, air: 0.08 },
      recoil: { pitch: 0.0125, yaw: 0.0065, escalation: 0, permanent: 0.72, recover: 7, shake: 0.3, fovKick: 2 }, pattern: RIFLE
    },
    ak: {
      name: 'AKM', kind: 'ASSAULT RIFLE', caliber: '7.62 × 39', velocity: 715, drag: 0.00135, damage: 72, pen: 45, wall: 0.5, modes: ['auto', 'semi'], mags: 6, weight: 3.9, zero: 100,
      info: 'Hits harder and goes through brick walls. Kicks up and to the right, drops more over distance.',
      fireInterval: 0.1, reloadTime: 2.6, reloadEmpty: 3.6, adsTime: 0.31, adsFov: 50, magSize: 30, handling: 1.08, flash: 1.5, loud: 1.15,
      spread: { base: 0.034, ads: 0.0011, perShot: 0.0006, max: 0.006, recover: 0.02, move: 0.014, air: 0.08 },
      recoil: { pitch: 0.0195, yaw: 0.01, escalation: 0, permanent: 0.75, recover: 6.5, shake: 0.42, fovKick: 2.6 },
      pattern: [[1.5, 0.3], [1.25, 0.5], [1.15, 0.7], [1, 0.6], [1, 0.8], [0.9, 0.3], [0.9, -0.3], [0.85, -0.6], [0.9, 0.2], [0.85, 0.7], [0.85, 0.5], [0.9, 0.1]]
    },
    famas: {
      name: 'FAMAS G2', kind: 'BULLPUP RIFLE', caliber: '5.56 × 45', velocity: 925, drag: 0.0012, damage: 58, pen: 39, wall: 0.34, modes: ['burst', 'auto', 'semi'], mags: 7, weight: 3.8, zero: 100,
      info: 'Three-round bursts at 1000 rounds a minute – over before the muzzle climbs. Empties fast on full auto.',
      fireInterval: 0.06, burstPause: 0.24, reloadTime: 2.8, reloadEmpty: 3.7, adsTime: 0.26, adsFov: 48, magSize: 25, handling: 0.92, flash: 1.1, loud: 1,
      spread: { base: 0.028, ads: 0.0007, perShot: 0.0005, max: 0.005, recover: 0.02, move: 0.011, air: 0.08 },
      recoil: { pitch: 0.0135, yaw: 0.009, escalation: 0, permanent: 0.7, recover: 7, shake: 0.32, fovKick: 2 },
      pattern: [[0.7, 0], [0.8, 0.2], [1.1, -0.2], [1.5, 0.6], [1.4, 0.8], [1.3, -0.4], [1.2, -0.9], [1.1, -0.5], [1.1, 0.6], [1.1, 0.9]]
    },
    smg: {
      name: 'MP5A3', kind: 'SUBMACHINE GUN', caliber: '9 × 19', velocity: 400, drag: 0.0024, damage: 38, pen: 11, wall: 0.12, modes: ['auto', 'burst', 'semi'], mags: 7, weight: 3, zero: 50,
      info: 'Fast, light and tame: the trench weapon. Plates stop it – aim for the belly, legs or head.',
      fireInterval: 0.075, burstPause: 0.2, reloadTime: 2, reloadEmpty: 2.9, adsTime: 0.2, adsFov: 56, magSize: 30, handling: 0.72, flash: 0.8, loud: 0.7,
      spread: { base: 0.021, ads: 0.0016, perShot: 0.0005, max: 0.006, recover: 0.03, move: 0.007, air: 0.07 },
      recoil: { pitch: 0.007, yaw: 0.005, escalation: 0, permanent: 0.7, recover: 8, shake: 0.2, fovKick: 1.4 }, pattern: RIFLE
    },
    dmr: {
      name: 'MK14 EBR', kind: 'MARKSMAN RIFLE', caliber: '7.62 × 51', velocity: 850, drag: 0.0009, damage: 92, pen: 58, wall: 0.72, modes: ['semi'], mags: 6, weight: 5.1, zero: 150,
      info: 'Semi-automatic with a 4 × scope. Two hits through a plate, one without. Follow-up shots need patience.',
      fireInterval: 0.15, reloadTime: 2.8, reloadEmpty: 3.7, adsTime: 0.4, adsFov: 21, magSize: 20, handling: 1.3, flash: 1.6, loud: 1.3, scope: true, vignette: 0.9,
      spread: { base: 0.045, ads: 0.0003, perShot: 0.0012, max: 0.004, recover: 0.008, move: 0.02, air: 0.1 },
      recoil: { pitch: 0.036, yaw: 0.013, escalation: 0, permanent: 0.55, recover: 5, shake: 0.55, fovKick: 3.4 }, pattern: [[1, 0.2], [1, -0.4], [1, 0.5], [1, -0.2]],
      viewKick: { back: 0.14, up: 0.03, rise: 0.3, roll: 0.12, side: 0.02, ads: { back: 0.25, rise: 0.4, shift: 0.45 } }
    },
    sniper: {
      name: 'AWM', kind: 'SNIPER RIFLE', caliber: '.338 LAPUA', velocity: 900, drag: 0.0005, damage: 165, pen: 96, wall: 1.2, modes: ['bolt'], mags: 5, weight: 6.9, zero: 200,
      info: 'Bolt action. Goes through plates and most walls. Useless without a steady rest – lie down and hold your breath.',
      fireInterval: 1.6, reloadTime: 3.2, reloadEmpty: 4.1, adsTime: 0.52, adsFov: 13, handling: 1.6, loud: 1.6, scope: true,
      spread: { base: 0.07, ads: 0.0001, perShot: 0.02, max: 0.03, recover: 0.04, move: 0.03, air: 0.12 },
      recoil: { pitch: 0.09, yaw: 0.02, permanent: 0.35, recover: 3.2, shake: 0.9, fovKick: 7, roll: 0.04, knockback: 0 }, pattern: [[1, 0.3]]
    },
    lmg: {
      name: 'M249', kind: 'LIGHT MACHINE GUN', caliber: '5.56 × 45', velocity: 900, drag: 0.0012, damage: 58, pen: 38, wall: 0.34, modes: ['auto'], mags: 3, weight: 7.9, zero: 100, tracer: 4, bipod: true,
      info: '100-round belt. Barely usable standing up, a wall of lead when you lie down with the bipod out.',
      fireInterval: 0.08, reloadTime: 6, reloadEmpty: 6.8, adsTime: 0.55, adsFov: 54, handling: 1.7, loud: 1.1,
      spread: { base: 0.055, ads: 0.0014, perShot: 0.0005, max: 0.008, recover: 0.015, move: 0.03, air: 0.12 },
      recoil: { pitch: 0.017, yaw: 0.014, escalation: 0, permanent: 0.68, recover: 6, shake: 0.4, fovKick: 2 }, pattern: RIFLE
    },
    pump: {
      name: 'M590', kind: 'SHOTGUN', caliber: '12 GA 00 BUCK', velocity: 400, drag: 0.0075, damage: 27, pen: 7, wall: 0.07, modes: ['pump'], mags: 24, weight: 3.3, zero: 25, tracer: 0,
      info: 'Nine pellets, eight shells. Decides every trench corner. Loads shell by shell – fire any time to stop loading.',
      fireInterval: 0.8, reloadTime: 0.62, reloadEmpty: 0.62, shells: true, cycleRate: 1.9, adsTime: 0.26, adsFov: 58, magSize: 8, handling: 0.95, flash: 2.6, loud: 1.35, pellets: 9, headMultiplier: 1.5,
      spread: { base: 0.034, ads: 0.022, perShot: 0, max: 0.01, recover: 0.1, move: 0.006, air: 0.03 },
      recoil: { pitch: 0.062, yaw: 0.02, escalation: 0, permanent: 0.4, recover: 5, shake: 0.75, fovKick: 5, roll: 0.03 }, pattern: [[1, 0.2]],
      viewKick: { back: 0.17, up: 0.03, rise: 0.4, roll: 0.14, side: 0.02 }
    },
    rocket: {
      name: 'AT4', kind: 'ANTI-TANK', caliber: '84 MM HEAT', modes: ['semi'], mags: 3, weight: 6.7, zero: 0,
      info: 'For bunkers, machine gun nests and groups. Three rockets, long reload, and everyone sees the smoke.',
      reloadTime: 5, reloadEmpty: 5, autoReloadDelay: 0, adsTime: 0.5, handling: 1.6, velocity: 58, pen: 0, wall: 0, drag: 0, loud: 1.5
    },
    pistol: {
      name: 'M17', kind: 'SIDEARM', caliber: '9 × 19', velocity: 375, drag: 0.0024, damage: 36, pen: 10, wall: 0.1, modes: ['semi'], mags: 4, weight: 0.9, zero: 25, side: true,
      info: 'Light, 17 rounds, quick on target. Better than reloading.',
      fireInterval: 0.13, reloadTime: 1.5, reloadEmpty: 2.1, adsTime: 0.16, adsFov: 60, magSize: 17, handling: 0.55, flash: 0.8, loud: 0.7,
      spread: { base: 0.024, ads: 0.0028, perShot: 0.002, max: 0.012, recover: 0.02, move: 0.008, air: 0.05 },
      recoil: { pitch: 0.021, yaw: 0.009, escalation: 0, maxHeat: 14, permanent: 0.35, recover: 8, shake: 0.28, fovKick: 2, roll: 0.02 }, pattern: [[1, 0.2], [1, -0.3], [1.1, 0.4], [1.1, -0.2]],
      viewKick: { back: 0.07, up: 0.016, rise: 0.24, roll: 0.07, side: 0.012 }
    },
    deagle: {
      name: 'DESERT EAGLE', kind: 'SIDEARM', caliber: '.50 AE', velocity: 460, drag: 0.0026, damage: 66, pen: 20, wall: 0.25, modes: ['semi'], mags: 3, weight: 2, zero: 25, side: true,
      info: 'Seven heavy rounds, brutal kick. Cracks helmets, not plates.',
      fireInterval: 0.24, reloadTime: 1.9, reloadEmpty: 2.6, adsTime: 0.22, handling: 0.75, loud: 1.2,
      spread: { base: 0.032, ads: 0.0032, perShot: 0.004, max: 0.02, recover: 0.02, move: 0.012, air: 0.06 },
      recoil: { pitch: 0.062, yaw: 0.02, permanent: 0.3, recover: 6, shake: 0.55, fovKick: 4 }, pattern: [[1, 0.3], [1, -0.3]]
    }
  };
  Object.assign(GUNS, {
    scar: {
      name: 'SCAR-H', kind: 'BATTLE RIFLE', caliber: '7.62 × 51', velocity: 800, drag: 0.001, damage: 88, pen: 56, wall: 0.68, modes: ['auto', 'semi'], mags: 6, weight: 4.6, zero: 100,
      info: 'Full-size cartridge on full auto. Two hits, plate or not – if you can hold it down. Only 20 rounds.',
      fireInterval: 0.105, reloadTime: 2.6, reloadEmpty: 3.5, adsTime: 0.34, adsFov: 45, magSize: 20, handling: 1.2, flash: 1.7, loud: 1.3,
      spread: { base: 0.04, ads: 0.0007, perShot: 0.0009, max: 0.007, recover: 0.018, move: 0.016, air: 0.09 },
      recoil: { pitch: 0.026, yaw: 0.012, escalation: 0, permanent: 0.74, recover: 6, shake: 0.5, fovKick: 3 },
      pattern: [[1.5, 0.2], [1.3, -0.4], [1.2, -0.7], [1.1, 0.3], [1.1, 0.8], [1, 0.9], [1, -0.2], [1, -0.8], [1, -0.4]]
    },
    kar: {
      name: 'KAR98K', kind: 'BOLT ACTION', caliber: '7.92 × 57', velocity: 760, drag: 0.0009, damage: 128, pen: 62, wall: 0.85, modes: ['bolt'], mags: 9, weight: 3.9, zero: 100, boltUnscopeDelay: 0.35,
      info: 'Iron sights, five rounds, one shot per second. Chest hits kill. Lighter and quicker than the AWM.',
      fireInterval: 1.15, reloadTime: 2.5, reloadEmpty: 2.9, adsTime: 0.3, adsFov: 42, magSize: 5, handling: 1.1, flash: 1.9, loud: 1.4,
      spread: { base: 0.05, ads: 0.0004, perShot: 0.01, max: 0.02, recover: 0.04, move: 0.02, air: 0.1 },
      recoil: { pitch: 0.06, yaw: 0.016, escalation: 0, permanent: 0.4, recover: 4, shake: 0.7, fovKick: 5, roll: 0.03 }, pattern: [[1, 0.3], [1, -0.2]],
      viewKick: { back: 0.16, up: 0.03, rise: 0.34, roll: 0.12, side: 0.02 }
    },
    p90: {
      name: 'P90', kind: 'PERSONAL DEFENSE', caliber: '5.7 × 28', velocity: 715, drag: 0.0021, damage: 35, pen: 24, wall: 0.16, modes: ['auto', 'semi'], mags: 5, weight: 2.8, zero: 75,
      info: '50 rounds and a red dot. Barely kicks, eats plates slowly, empties before you notice.',
      fireInterval: 0.067, reloadTime: 2.7, reloadEmpty: 3.3, adsTime: 0.21, adsFov: 55, magSize: 50, handling: 0.75, flash: 0.8, loud: 0.8,
      spread: { base: 0.022, ads: 0.0014, perShot: 0.0004, max: 0.006, recover: 0.03, move: 0.008, air: 0.07 },
      recoil: { pitch: 0.0068, yaw: 0.006, escalation: 0, permanent: 0.7, recover: 8, shake: 0.2, fovKick: 1.4 }, pattern: RIFLE
    },
    amr: {
      name: 'BARRETT M107', kind: 'ANTI-MATERIAL RIFLE', caliber: '.50 BMG', velocity: 853, drag: 0.0004, damage: 260, pen: 150, wall: 2.6, modes: ['semi'], mags: 5, weight: 12.9, zero: 300, tracer: 0, bipod: true, vehicle: 0.55,
      info: 'Five rounds that go through walls, trucks and light armor. Hurts tanks a little, too. Slow, and it weighs as much as a bicycle – lie down.',
      fireInterval: 1.15, slam: 0.32, reloadTime: 4.2, reloadEmpty: 5.4, adsTime: 0.7, adsFov: 15, magSize: 5, handling: 2.1, flash: 3, loud: 2, scope: true, vignette: 0.9,
      spread: { base: 0.09, ads: 0.0002, perShot: 0.006, max: 0.03, recover: 0.02, move: 0.04, air: 0.15 },
      recoil: { pitch: 0.1, yaw: 0.03, escalation: 0, permanent: 0.45, recover: 3, shake: 1.2, fovKick: 8, roll: 0.05 }, pattern: [[1, 0.3], [1.1, -0.3]],
      viewKick: { back: 0.24, up: 0.05, rise: 0.5, roll: 0.16, side: 0.03, ads: { back: 0.3, rise: 0.4, shift: 0.45 } }
    },
    val: {
      name: 'AS VAL', kind: 'SILENT RIFLE', caliber: '9 × 39 SUBSONIC', velocity: 295, drag: 0.0011, damage: 66, pen: 42, wall: 0.4, modes: ['auto', 'semi'], mags: 6, weight: 2.5, zero: 50, tracer: 0, quiet: true,
      info: 'Subsonic and suppressed: nobody hears where it came from, and it still goes through plates. Drops like a stone past 100 m.',
      fireInterval: 0.067, reloadTime: 2.2, reloadEmpty: 3, adsTime: 0.24, adsFov: 50, magSize: 20, handling: 0.82, flash: 0.05, loud: 0.22,
      spread: { base: 0.026, ads: 0.0012, perShot: 0.0005, max: 0.006, recover: 0.025, move: 0.01, air: 0.07 },
      recoil: { pitch: 0.0135, yaw: 0.008, escalation: 0, permanent: 0.7, recover: 7, shake: 0.26, fovKick: 1.6 }, pattern: RIFLE
    },
    aa12: {
      name: 'AA-12', kind: 'AUTOMATIC SHOTGUN', caliber: '12 GA 00 BUCK', velocity: 400, drag: 0.0075, damage: 24, pen: 7, wall: 0.07, modes: ['auto', 'semi'], mags: 3, weight: 6.8, zero: 25, tracer: 0,
      info: 'Five loads of buckshot a second from a drum. Clears a house room by room, then takes forever to reload.',
      fireInterval: 0.2, reloadTime: 4.2, reloadEmpty: 5, adsTime: 0.36, adsFov: 58, magSize: 20, handling: 1.35, flash: 2.2, loud: 1.3, pellets: 8, headMultiplier: 1.5,
      spread: { base: 0.042, ads: 0.03, perShot: 0.002, max: 0.02, recover: 0.06, move: 0.008, air: 0.03 },
      recoil: { pitch: 0.03, yaw: 0.016, escalation: 0, permanent: 0.5, recover: 5, shake: 0.6, fovKick: 3.5, roll: 0.02 }, pattern: [[1, 0.2], [1, -0.3], [0.9, 0.4], [0.9, -0.2]],
      viewKick: { back: 0.11, up: 0.02, rise: 0.22, roll: 0.09, side: 0.02 }
    },
    mg42: {
      name: 'MG 42', kind: 'GENERAL PURPOSE MG', caliber: '7.92 × 57', velocity: 755, drag: 0.0009, damage: 82, pen: 54, wall: 0.7, modes: ['auto'], mags: 4, weight: 11.6, zero: 100, tracer: 4, bipod: true,
      info: '1200 rounds a minute – it sounds like tearing cloth. The belt is empty after three seconds. Never fire it standing.',
      fireInterval: 0.05, reloadTime: 5, reloadEmpty: 5.8, adsTime: 0.62, adsFov: 54, magSize: 75, handling: 1.95, flash: 1.9, loud: 1.4,
      spread: { base: 0.065, ads: 0.0024, perShot: 0.0006, max: 0.012, recover: 0.014, move: 0.035, air: 0.14 },
      recoil: { pitch: 0.017, yaw: 0.017, escalation: 0, permanent: 0.7, recover: 6, shake: 0.5, fovKick: 2.4 }, pattern: RIFLE
    },
    garand: {
      name: 'M1 GARAND', kind: 'BATTLE RIFLE', caliber: '.30-06', velocity: 853, drag: 0.0009, damage: 104, pen: 56, wall: 0.72, modes: ['semi'], mags: 9, weight: 4.3, zero: 100, ping: true,
      info: 'Eight rounds as fast as you can pull. Then the clip flies out with a ping – and everyone nearby knows you are empty.',
      fireInterval: 0.19, reloadTime: 2.4, reloadEmpty: 1.9, adsTime: 0.3, adsFov: 44, magSize: 8, handling: 1.12, flash: 1.6, loud: 1.4,
      spread: { base: 0.04, ads: 0.0006, perShot: 0.0016, max: 0.008, recover: 0.012, move: 0.018, air: 0.1 },
      recoil: { pitch: 0.036, yaw: 0.014, escalation: 0, permanent: 0.5, recover: 5, shake: 0.55, fovKick: 3.6, roll: 0.02 }, pattern: [[1, 0.3], [1, -0.4], [1, 0.4], [1, -0.2]],
      viewKick: { back: 0.13, up: 0.025, rise: 0.28, roll: 0.11, side: 0.02 }
    },
    stg: {
      name: 'STG 44', kind: 'ASSAULT RIFLE', caliber: '7.92 × 33', velocity: 685, drag: 0.0015, damage: 62, pen: 33, wall: 0.4, modes: ['auto', 'semi'], mags: 6, weight: 5.1, zero: 75,
      info: 'The first of its kind. Heavy, slow to fire and very easy to keep on target.',
      fireInterval: 0.115, reloadTime: 2.6, reloadEmpty: 3.4, adsTime: 0.3, adsFov: 50, magSize: 30, handling: 1.1, flash: 1.1, loud: 1.05,
      spread: { base: 0.032, ads: 0.001, perShot: 0.0005, max: 0.006, recover: 0.025, move: 0.013, air: 0.09 },
      recoil: { pitch: 0.0135, yaw: 0.0075, escalation: 0, permanent: 0.7, recover: 7, shake: 0.3, fovKick: 1.8 }, pattern: RIFLE
    },
    bar: {
      name: 'M1918 BAR', kind: 'AUTOMATIC RIFLE', caliber: '.30-06', velocity: 860, drag: 0.0009, damage: 96, pen: 56, wall: 0.72, modes: ['auto', 'semi'], mags: 7, weight: 8.8, zero: 100, tracer: 4, bipod: true,
      info: 'Full power, full auto, only twenty rounds. Two hits end any argument. Kicks hard without the bipod.',
      fireInterval: 0.12, reloadTime: 2.8, reloadEmpty: 3.6, adsTime: 0.46, adsFov: 50, magSize: 20, handling: 1.6, flash: 1.7, loud: 1.4,
      spread: { base: 0.05, ads: 0.001, perShot: 0.0008, max: 0.01, recover: 0.018, move: 0.024, air: 0.12 },
      recoil: { pitch: 0.024, yaw: 0.014, escalation: 0, permanent: 0.65, recover: 6, shake: 0.5, fovKick: 2.8 }, pattern: RIFLE
    },
    mp40: {
      name: 'MP 40', kind: 'SUBMACHINE GUN', caliber: '9 × 19 PARA', velocity: 380, drag: 0.0024, damage: 41, pen: 11, wall: 0.12, modes: ['auto'], mags: 6, weight: 4, zero: 50,
      info: 'Slow, soft and steady – barely moves in long bursts. For trenches and stairwells.',
      fireInterval: 0.115, reloadTime: 2.2, reloadEmpty: 3, adsTime: 0.21, adsFov: 56, magSize: 32, handling: 0.8, flash: 0.8, loud: 0.75,
      spread: { base: 0.022, ads: 0.0018, perShot: 0.0004, max: 0.005, recover: 0.03, move: 0.007, air: 0.07 },
      recoil: { pitch: 0.0068, yaw: 0.004, escalation: 0, permanent: 0.7, recover: 8, shake: 0.2, fovKick: 1.2 }, pattern: RIFLE
    },
    thompson: {
      name: 'M1 THOMPSON', kind: 'SUBMACHINE GUN', caliber: '.45 ACP', velocity: 285, drag: 0.0021, damage: 53, pen: 12, wall: 0.14, modes: ['auto', 'semi'], mags: 6, weight: 4.8, zero: 40,
      info: 'Fat, slow bullets that hit like a hammer up close and fall short past 80 m.',
      fireInterval: 0.086, reloadTime: 2.3, reloadEmpty: 3.1, adsTime: 0.25, adsFov: 56, magSize: 30, handling: 0.95, flash: 0.9, loud: 0.85,
      spread: { base: 0.024, ads: 0.0024, perShot: 0.0006, max: 0.008, recover: 0.026, move: 0.008, air: 0.07 },
      recoil: { pitch: 0.011, yaw: 0.0065, escalation: 0, permanent: 0.7, recover: 7, shake: 0.28, fovKick: 1.6 }, pattern: RIFLE
    },
    luger: {
      name: 'P08 LUGER', kind: 'SIDEARM', caliber: '9 × 19 PARA', velocity: 350, drag: 0.0024, damage: 40, pen: 10, wall: 0.1, modes: ['semi'], mags: 5, weight: 0.9, zero: 25, side: true,
      info: 'Eight rounds and the best trigger of its time. Very precise for a pistol.',
      fireInterval: 0.14, reloadTime: 1.6, reloadEmpty: 2.2, adsTime: 0.16, adsFov: 58, magSize: 8, handling: 0.55, flash: 0.8, loud: 0.7,
      spread: { base: 0.022, ads: 0.0016, perShot: 0.002, max: 0.012, recover: 0.02, move: 0.008, air: 0.05 },
      recoil: { pitch: 0.02, yaw: 0.007, escalation: 0, maxHeat: 14, permanent: 0.35, recover: 8, shake: 0.26, fovKick: 1.8, roll: 0.02 }, pattern: [[1, 0.2], [1, -0.3]],
      viewKick: { back: 0.06, up: 0.014, rise: 0.22, roll: 0.06, side: 0.012 }
    },
    ppsh: {
      name: 'PPSH-41', kind: 'SUBMACHINE GUN', caliber: '7.62 × 25', velocity: 488, drag: 0.0026, damage: 38, pen: 17, wall: 0.16, modes: ['auto', 'semi'], mags: 4, weight: 5.3, zero: 50,
      info: 'Seventy-one rounds in a drum and a thousand a minute. Buzzes like a hornet. The drum takes ages to change.',
      fireInterval: 0.062, reloadTime: 3.6, reloadEmpty: 4.3, adsTime: 0.26, adsFov: 56, magSize: 71, handling: 1.02, flash: 1, loud: 0.9,
      spread: { base: 0.028, ads: 0.0026, perShot: 0.0005, max: 0.012, recover: 0.022, move: 0.009, air: 0.08 },
      recoil: { pitch: 0.0075, yaw: 0.0065, escalation: 0, permanent: 0.7, recover: 8, shake: 0.24, fovKick: 1.3 }, pattern: RIFLE
    },
    svd: {
      name: 'SVD DRAGUNOV', kind: 'MARKSMAN RIFLE', caliber: '7.62 × 54 R', velocity: 830, drag: 0.0008, damage: 106, pen: 60, wall: 0.76, modes: ['semi'], mags: 7, weight: 4.4, zero: 150,
      info: 'Lighter and harder hitting than the MK14, but only ten rounds and it climbs. One chest hit without a plate kills.',
      fireInterval: 0.24, reloadTime: 2.6, reloadEmpty: 3.4, adsTime: 0.36, adsFov: 19, magSize: 10, handling: 1.2, flash: 1.7, loud: 1.4, scope: true, vignette: 0.9,
      spread: { base: 0.045, ads: 0.0004, perShot: 0.0018, max: 0.006, recover: 0.008, move: 0.02, air: 0.1 },
      recoil: { pitch: 0.046, yaw: 0.015, escalation: 0, permanent: 0.6, recover: 4.5, shake: 0.6, fovKick: 3.8 }, pattern: [[1, 0.3], [1, 0.4], [1, -0.4], [1, 0.2]],
      viewKick: { back: 0.15, up: 0.03, rise: 0.32, roll: 0.12, side: 0.02, ads: { back: 0.25, rise: 0.4, shift: 0.45 } }
    },
    pkm: {
      name: 'PKM', kind: 'GENERAL PURPOSE MG', caliber: '7.62 × 54 R', velocity: 825, drag: 0.0009, damage: 88, pen: 56, wall: 0.72, modes: ['auto'], mags: 3, weight: 9.2, zero: 100, tracer: 4, bipod: true,
      info: 'Slower than the MG 42 and far easier to hold. A hundred rounds that go through walls and the men behind them.',
      fireInterval: 0.09, reloadTime: 5.8, reloadEmpty: 6.6, adsTime: 0.56, adsFov: 54, magSize: 100, handling: 1.78, flash: 1.7, loud: 1.35,
      spread: { base: 0.06, ads: 0.0016, perShot: 0.0005, max: 0.009, recover: 0.015, move: 0.032, air: 0.13 },
      recoil: { pitch: 0.021, yaw: 0.014, escalation: 0, permanent: 0.68, recover: 6, shake: 0.45, fovKick: 2.3 }, pattern: RIFLE
    },
    crossbow: {
      sound: 'bowstring', name: 'CROSSBOW', kind: 'SILENT', caliber: 'BROADHEAD BOLT', velocity: 112, drag: 0.0012, damage: 150, pen: 54, wall: 0.1, modes: ['semi'], mags: 14, weight: 3.4, zero: 30, tracer: 0, quiet: true,
      info: 'No flash, no bang – nobody knows you exist. One bolt kills. Aim well above anyone further than 40 m, then crank again.',
      fireInterval: 0.3, reloadTime: 3.1, reloadEmpty: 3.1, adsTime: 0.28, adsFov: 46, magSize: 1, handling: 1, flash: 0.01, loud: 0.16,
      spread: { base: 0.03, ads: 0.0008, perShot: 0, max: 0.01, recover: 0.05, move: 0.012, air: 0.07 },
      recoil: { pitch: 0.012, yaw: 0.005, escalation: 0, permanent: 0.2, recover: 7, shake: 0.18, fovKick: 1.4 }, pattern: [[1, 0.2]],
      viewKick: { back: 0.05, up: 0.01, rise: 0.08, roll: 0.05, side: 0.01 }
    },
    coach: {
      name: 'SAWED-OFF', kind: 'SIDEARM', caliber: '12 GA 00 BUCK', velocity: 380, drag: 0.009, damage: 25, pen: 6, wall: 0.06, modes: ['semi'], mags: 9, weight: 2, zero: 15, side: true, tracer: 0, pellets: 9, headMultiplier: 1.5,
      info: 'Two barrels, no stock, no range. The last argument in a trench – then you need both hands to reload.',
      fireInterval: 0.18, reloadTime: 2.6, reloadEmpty: 2.6, adsTime: 0.2, adsFov: 62, magSize: 2, handling: 0.75, flash: 3, loud: 1.4,
      spread: { base: 0.066, ads: 0.052, perShot: 0.004, max: 0.02, recover: 0.06, move: 0.006, air: 0.03 },
      recoil: { pitch: 0.085, yaw: 0.03, escalation: 0, permanent: 0.4, recover: 4.5, shake: 0.9, fovKick: 6, roll: 0.04 }, pattern: [[1, 0.3], [1, -0.3]],
      viewKick: { back: 0.18, up: 0.04, rise: 0.5, roll: 0.18, side: 0.03 }
    },
    m79: {
      sound: 'thump', near: 14, reach: 120, name: 'M79', kind: 'GRENADE LAUNCHER', caliber: '40 × 46 MM', modes: ['semi'], projectile: 'grenade40', mags: 11, weight: 2.9, zero: 0,
      info: 'One 40 mm grenade at a time, in a high arc. Clears trenches from above. Arms at any range – mind your own feet.',
      fireInterval: 0.4, reloadTime: 2.6, reloadEmpty: 2.6, autoReloadDelay: 0, adsTime: 0.28, adsFov: 60, magSize: 1, handling: 0.95, flash: 1.4, velocity: 76, pen: 0, wall: 0, drag: 0, damage: 95, loud: 0.8,
      spread: { base: 0.03, ads: 0.003, perShot: 0, max: 0.01, recover: 0.05, move: 0.01, air: 0.05 },
      recoil: { pitch: 0.05, yaw: 0.012, escalation: 0, permanent: 0.3, recover: 5, shake: 0.5, fovKick: 4, roll: 0.02 }, pattern: [[1, 0.2]]
    },
    revolver: {
      name: '.44 MAGNUM', kind: 'SIDEARM', caliber: '.44 MAG', velocity: 440, drag: 0.0024, damage: 60, pen: 17, wall: 0.2, modes: ['semi'], mags: 4, weight: 1.4, zero: 25, side: true,
      info: 'Six rounds, dead accurate, slow to reload. Goes through helmets.',
      fireInterval: 0.32, reloadTime: 2.7, reloadEmpty: 2.7, adsTime: 0.19, adsFov: 52, magSize: 6, handling: 0.65, flash: 1.6, loud: 1.1,
      spread: { base: 0.026, ads: 0.0016, perShot: 0.003, max: 0.015, recover: 0.02, move: 0.01, air: 0.06 },
      recoil: { pitch: 0.05, yaw: 0.014, permanent: 0.3, recover: 6, shake: 0.5, fovKick: 3.5 }, pattern: [[1, 0.3], [1, -0.3]]
    },
    g18: {
      name: 'GLOCK 18', kind: 'MACHINE PISTOL', caliber: '9 × 19', velocity: 360, drag: 0.0025, damage: 34, pen: 9, wall: 0.1, modes: ['auto', 'semi'], mags: 3, weight: 0.9, zero: 25, side: true,
      info: '33 rounds at 1200 a minute from one hand. A last resort that works at arm\'s length and nowhere else.',
      fireInterval: 0.05, reloadTime: 1.7, reloadEmpty: 2.3, adsTime: 0.16, adsFov: 60, magSize: 33, handling: 0.55, flash: 0.8, loud: 0.7,
      spread: { base: 0.03, ads: 0.004, perShot: 0.0016, max: 0.024, recover: 0.03, move: 0.01, air: 0.06 },
      recoil: { pitch: 0.017, yaw: 0.012, escalation: 0, maxHeat: 14, permanent: 0.6, recover: 7, shake: 0.26, fovKick: 1.8, roll: 0.02 }, pattern: [[1.2, 0.3], [1.1, -0.5], [1, 0.6], [1, 0.4], [1, -0.6], [1, -0.4]],
      viewKick: { back: 0.05, up: 0.012, rise: 0.18, roll: 0.06, side: 0.012 }
    }
  });

  // Nur im Modus MAYHEM: fünf neue und die Super-Waffen des normalen Spiels. crazy sperrt sie in REALISTIC.
  const FUN = {
    shotgun: { name: 'SUPER SHOTGUN', kind: 'ARCADE CLASSIC', info: 'Four barrels, two at a time. Things leave the trench.', caliber: '4 BORE', velocity: 380, drag: 0.006, damage: 26, pen: 12, wall: 0.1, modes: ['semi'], mags: 30, weight: 5, zero: 25, loud: 1.5, handling: 0.9, reloadEmpty: 1.45, pattern: [[1, 0.2]] },
    rail: { name: 'RAIL-CANNON', kind: 'ARCADE CLASSIC', info: 'A trench becomes a crater.', caliber: '', modes: ['semi'], mags: 20, weight: 9, zero: 0, handling: 1.2, pattern: [[1, 0]] },
    nova: { name: 'SUPERNOVA', kind: 'ARCADE CLASSIC', info: 'Brings a black hole to a gunfight.', caliber: '', modes: ['semi'], mags: 20, weight: 9, zero: 0, handling: 1.2, pattern: [[1, 0]] },
    ragnarok: { name: 'RAGNARÖK', kind: 'ARCADE CLASSIC', info: 'Orbital lance and meteors. Sorry, neighbours.', caliber: '', modes: ['semi'], mags: 20, weight: 9, zero: 0, handling: 1.2, pattern: [[1, 0]] },
    minigun: {
      name: 'M134 MINIGUN', kind: 'WAR CRIME', caliber: '7.62 × 51', velocity: 830, drag: 0.001, damage: 44, pen: 46, wall: 0.6, modes: ['auto'], mags: 9, weight: 10, zero: 80, tracer: 2,
      info: '500 rounds, 1800 a minute, carried by hand. Aiming is a suggestion.',
      fireInterval: 0.033, reloadTime: 4.5, reloadEmpty: 4.5, adsTime: 0.4, adsFov: 62, magSize: 500, handling: 1.2, flash: 1.6, loud: 1.1,
      spread: { base: 0.03, ads: 0.013, perShot: 0.0002, max: 0.01, recover: 0.02, move: 0.012, air: 0.05 },
      recoil: { pitch: 0.0045, yaw: 0.005, escalation: 0, permanent: 0.5, recover: 8, shake: 0.24, fovKick: 1 }, pattern: RIFLE,
      viewKick: { back: 0.02, up: 0.006, rise: 0.05, roll: 0.03, side: 0.008 }
    },
    flamer: {
      sound: 'flame', name: 'M2 FLAMETHROWER', kind: 'WAR CRIME', caliber: 'NAPALM', velocity: 26, drag: 0, damage: 11, pen: 0, wall: 0, modes: ['auto'], mags: 9, weight: 8, zero: 0, flame: { range: 17, angle: 0.17 }, reach: 15,
      info: 'Turns trenches into ovens. The ground keeps burning – also under you.',
      fireInterval: 0.06, reloadTime: 3, reloadEmpty: 3, adsTime: 0.25, adsFov: 68, magSize: 150, handling: 1, flash: 0.01, loud: 0.3,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.0006, yaw: 0.0006, escalation: 0, permanent: 0.2, recover: 9, shake: 0.05, fovKick: 0.2 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: 0.004, up: 0.002, rise: 0.01, roll: 0.01, side: 0.004 }
    },
    blunder: {
      name: 'CUTLERY CANNON', kind: 'KITCHENWARE', caliber: '18 FORKS', velocity: 120, drag: 0.004, damage: 40, pen: 20, wall: 0, modes: ['semi'], mags: 20, weight: 4, zero: 0, pellets: 18, tracer: 1, reach: 25,
      push: FPS.CONFIG.weapons.shotgun.push, launch: FPS.CONFIG.weapons.shotgun.launch,
      info: 'A blunderbuss full of forks. Whoever stands in front leaves the map, and so does the shooter.',
      fireInterval: 0.5, reloadTime: 1.4, reloadEmpty: 1.4, adsTime: 0.25, adsFov: 64, magSize: 1, handling: 0.9, flash: 4, loud: 1.7,
      spread: { base: 0.1, ads: 0.075, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.08, yaw: 0.03, escalation: 0, permanent: 0.2, recover: 5, shake: 1.2, fovKick: 8 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: 0.26, up: 0.05, rise: 0.6, roll: 0.2, side: 0.03 }
    },
    tesla: {
      sound: 'zapGun', name: 'TESLA COIL', kind: 'BAD SCIENCE', caliber: '1.21 GIGAWATTS', velocity: 200, drag: 0, damage: 58, pen: 0, wall: 0, modes: ['auto'], mags: 9, weight: 7, zero: 0, flame: { range: 32, angle: 0.2, jumps: 3, leap: 11 }, reach: 28,
      info: 'Lightning finds its target by itself and jumps on to three more. Do not stand together.',
      fireInterval: 0.32, reloadTime: 2.4, reloadEmpty: 2.4, adsTime: 0.25, adsFov: 66, magSize: 24, handling: 1, flash: 0.6, loud: 0.8,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.006, yaw: 0.006, escalation: 0, permanent: 0.2, recover: 9, shake: 0.3, fovKick: 1.4 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: 0.03, up: 0.01, rise: 0.05, roll: 0.05, side: 0.01 }
    },
    cryo: {
      sound: 'hiss', name: 'CRYO GUN', kind: 'BAD SCIENCE', caliber: 'LIQUID NITROGEN', velocity: 30, drag: 0, damage: 4, pen: 0, wall: 0, modes: ['auto'], mags: 9, weight: 5, zero: 0, flame: { range: 19, angle: 0.24, cold: true }, reach: 15,
      info: 'Freezes soldiers where they stand. A second of ice and they can only watch you walk up with the knife.',
      fireInterval: 0.1, reloadTime: 2.2, reloadEmpty: 2.2, adsTime: 0.22, adsFov: 68, magSize: 50, handling: 0.9, flash: 0.01, loud: 0.5,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.002, yaw: 0.002, escalation: 0, permanent: 0.2, recover: 9, shake: 0.06, fovKick: 0.3 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: 0.006, up: 0.002, rise: 0.01, roll: 0.01, side: 0.004 }
    },
    vacuum: {
      sound: 'flame', name: 'WAR VACUUM', kind: 'HOUSEHOLD', caliber: 'BAGLESS', velocity: 30, drag: 0, damage: 3, pen: 0, wall: 0, modes: ['auto'], mags: 9, weight: 3, zero: 0, flame: { range: 26, angle: 0.26, blow: -17 }, reach: 20,
      info: 'Sucks soldiers out of their cover and right in front of your knife. Also pulls you along.',
      fireInterval: 0.09, reloadTime: 2, reloadEmpty: 2, adsTime: 0.2, adsFov: 70, magSize: 60, handling: 0.8, flash: 0.01, loud: 0.5,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.001, yaw: 0.001, escalation: 0, permanent: 0.2, recover: 9, shake: 0.06, fovKick: 0.2 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: -0.004, up: 0.002, rise: 0.01, roll: 0.01, side: 0.004 }
    },
    cowgun: {
      sound: 'moo', near: 10, reach: 80, name: 'BOVINE BALLISTICS', kind: 'LIVESTOCK', caliber: '1 COW', velocity: 38, drag: 0, pen: 0, wall: 0, projectile: 'cowgun', modes: ['semi'], mags: 20, weight: 7, zero: 0, damage: 230,
      info: 'Launches a full-grown cow. Aim high, listen to it fly, feel bad for a moment.',
      fireInterval: 0.9, reloadTime: 2.6, reloadEmpty: 2.6, adsTime: 0.3, adsFov: 62, magSize: 3, handling: 1.1, flash: 0.01, loud: 0.8,
      spread: { base: 0.02, ads: 0.008, perShot: 0, max: 0.01, recover: 0.05, move: 0.01, air: 0.04 },
      recoil: { pitch: 0.07, yaw: 0.02, escalation: 0, permanent: 0.2, recover: 5, shake: 0.8, fovKick: 5, knockback: 5 }, pattern: [[1, 0.2]]
    },
    bowling: {
      sound: 'bowl', near: 8, reach: 45, name: 'STRIKE!', kind: 'SPORTING GOODS', caliber: '16 LBS', velocity: 24, drag: 0, pen: 0, wall: 0, projectile: 'bowling', modes: ['semi'], mags: 20, weight: 7, zero: 0, damage: 190,
      info: 'A bowling ball that never stops rolling. Trenches and hallways are lanes, soldiers are pins.',
      fireInterval: 0.7, reloadTime: 2.4, reloadEmpty: 2.4, adsTime: 0.25, adsFov: 64, magSize: 3, handling: 1.05, flash: 0.01, loud: 0.6,
      spread: { base: 0.02, ads: 0.006, perShot: 0, max: 0.01, recover: 0.05, move: 0.01, air: 0.04 },
      recoil: { pitch: 0.05, yaw: 0.015, escalation: 0, permanent: 0.2, recover: 5, shake: 0.6, fovKick: 4 }, pattern: [[1, 0.2]]
    },
    hornets: {
      sound: 'buzz', reach: 40, name: 'HORNET\'S NEST', kind: 'WILDLIFE', caliber: '20 HORNETS', velocity: 16, drag: 0, pen: 0, wall: 0, projectile: 'hornet', modes: ['auto'], mags: 9, weight: 2, zero: 0, damage: 34,
      info: 'Shake it and point it away from you. Hornets find soldiers on their own, even around corners.',
      fireInterval: 0.15, reloadTime: 2.4, reloadEmpty: 2.4, adsTime: 0.2, adsFov: 68, magSize: 20, handling: 0.8, flash: 0.01, loud: 0.4,
      spread: { base: 0.12, ads: 0.07, perShot: 0, max: 0.05, recover: 0.05, move: 0.01, air: 0.04 },
      recoil: { pitch: 0.006, yaw: 0.008, escalation: 0, permanent: 0.2, recover: 8, shake: 0.12, fovKick: 0.6 }, pattern: [[1, 0.6], [1, -0.6]]
    },
    firework: {
      sound: 'whizz', near: 10, reach: 90, name: 'NEW YEAR\'S EVE', kind: 'PYROTECHNICS', caliber: '6 ROCKETS', velocity: 34, drag: 0, pen: 0, wall: 0, projectile: 'firework', modes: ['auto'], mags: 20, weight: 4, zero: 0, damage: 120,
      info: 'Six rockets that fly wherever they like. Very pretty, very illegal.',
      fireInterval: 0.16, reloadTime: 2.4, reloadEmpty: 2.4, adsTime: 0.22, adsFov: 64, magSize: 6, handling: 0.9, flash: 0.6, loud: 0.8,
      spread: { base: 0.05, ads: 0.03, perShot: 0.004, max: 0.03, recover: 0.05, move: 0.01, air: 0.04 },
      recoil: { pitch: 0.02, yaw: 0.02, escalation: 0, permanent: 0.2, recover: 6, shake: 0.3, fovKick: 2 }, pattern: [[1, 0.5], [1, -0.5]]
    },
    blower: {
      sound: 'flame', name: 'LEAF BLOWER 9000', kind: 'GARDEN TOOL', caliber: 'AIR', velocity: 30, drag: 0, damage: 1.5, pen: 0, wall: 0, modes: ['auto'], mags: 9, weight: 3, zero: 0, flame: { range: 20, angle: 0.3, blow: 19 }, reach: 14,
      info: 'Does no damage worth mentioning. Blows soldiers off roofs – and you across the map if you aim at the ground.',
      fireInterval: 0.09, reloadTime: 2, reloadEmpty: 2, adsTime: 0.2, adsFov: 70, magSize: 60, handling: 0.8, flash: 0.01, loud: 0.5,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.005, air: 0.02 },
      recoil: { pitch: 0.001, yaw: 0.001, escalation: 0, permanent: 0.2, recover: 9, shake: 0.06, fovKick: 0.2 }, pattern: [[1, 0.2], [1, -0.2]],
      viewKick: { back: 0.004, up: 0.002, rise: 0.01, roll: 0.01, side: 0.004 }
    },
    chicken: {
      sound: 'cluck', reach: 60, name: 'EGGSTERMINATOR', kind: 'POULTRY', caliber: '1 CHICKEN', velocity: 24, drag: 0, pen: 0, wall: 0, projectile: 'chicken', modes: ['semi'], mags: 20, weight: 4, zero: 0, damage: 110,
      info: 'Fires angry chickens. They run to the nearest enemy and explode. No, really.',
      fireInterval: 0.5, reloadTime: 2.2, reloadEmpty: 2.2, adsTime: 0.2, adsFov: 64, magSize: 4, handling: 0.8, flash: 0.01, loud: 0.4,
      spread: { base: 0.02, ads: 0.01, perShot: 0, max: 0.01, recover: 0.05, move: 0.01, air: 0.04 },
      recoil: { pitch: 0.03, yaw: 0.01, escalation: 0, permanent: 0.2, recover: 6, shake: 0.3, fovKick: 2 }, pattern: [[1, 0.2]]
    },
    mgl: {
      sound: 'thump', near: 12, reach: 110, name: 'M32 MGL', kind: 'GRENADE LAUNCHER', caliber: '6 × 40 MM', velocity: 76, drag: 0, pen: 0, wall: 0, projectile: 'grenade40', modes: ['semi'], mags: 12, weight: 5.3, zero: 0, damage: 95,
      info: 'Six grenades in three seconds. Diplomacy.',
      fireInterval: 0.42, reloadTime: 3.6, reloadEmpty: 3.6, adsTime: 0.25, adsFov: 62, magSize: 6, handling: 0.9, flash: 1.2, loud: 0.8,
      spread: { base: 0.03, ads: 0.006, perShot: 0.004, max: 0.02, recover: 0.05, move: 0.01, air: 0.05 },
      recoil: { pitch: 0.035, yaw: 0.01, escalation: 0, permanent: 0.3, recover: 6, shake: 0.4, fovKick: 3 }, pattern: [[1, 0.2], [1, -0.3]]
    },
    davy: {
      sound: 'thump', near: 45, reach: 130, name: 'DAVY CROCKETT', kind: 'TACTICAL NUKE', caliber: '20 TONS TNT', velocity: 44, drag: 0, pen: 0, wall: 0, projectile: 'davy', modes: ['semi'], mags: 20, weight: 12, zero: 0, damage: 320,
      info: 'A real thing from 1961. Fire it far away. Further. No, further than that.',
      fireInterval: 1, reloadTime: 6, reloadEmpty: 6, adsTime: 0.45, adsFov: 58, magSize: 1, handling: 1.4, flash: 3, loud: 1.6,
      spread: { base: 0.02, ads: 0.004, perShot: 0, max: 0.01, recover: 0.05, move: 0.01, air: 0.05 },
      recoil: { pitch: 0.12, yaw: 0.02, escalation: 0, permanent: 0.2, recover: 3, shake: 1, fovKick: 9, roll: 0.04 }, pattern: [[1, 0.2]]
    }
  };
  for (const [id, gun] of Object.entries(FUN)) GUNS[id] = { ...gun, crazy: true };

  // Geschosse mit Flugbahn, die nur diese Waffen verschießen (walk: läuft auf Gegner zu, trip: zündet, wenn ein Gegner so nah kommt)
  Object.assign(FPS.CONFIG.projectiles, {
    grenade40: { speed: 76, gravity: 13, radius: 5.5, damage: 95, vehicle: 120, life: 8, launchSpeed: 16, launchLift: 9, shockwaveTime: 0.35, debris: 40, cover: true },
    claymore: { speed: 0, gravity: 14, radius: 6, damage: 170, vehicle: 150, fuse: 900, trip: 2.6, launchSpeed: 18, launchLift: 9, shockwaveTime: 0.35, debris: 40, cover: true, soft: true },
    chicken: { speed: 24, gravity: 14, radius: 5, damage: 110, vehicle: 150, fuse: 14, walk: 8.5, launchSpeed: 20, launchLift: 13, shockwaveTime: 0.35, debris: 40, soft: true },
    davy: { speed: 44, gravity: 9, radius: 26, damage: 320, vehicle: 900, life: 12, atom: 1, launchSpeed: 40, launchLift: 26, shockwaveTime: 1.2, debris: 160 },
    cowgun: { speed: 38, gravity: 13, radius: 7, damage: 230, vehicle: 500, life: 10, launchSpeed: 30, launchLift: 19, shockwaveTime: 0.45, debris: 60 },
    firework: { speed: 34, gravity: 0.5, radius: 6, damage: 120, vehicle: 120, life: 2.2, trail: true, wobble: 7, sparks: true, launchSpeed: 22, launchLift: 15, shockwaveTime: 0.4, debris: 20 },
    // keep: rollt fast ohne Verlust, arm: ab wann trip gilt, seek: so schnell dreht es auf Gegner ein, sting: kein Knall
    bowling: { speed: 24, gravity: 16, radius: 3.6, damage: 190, vehicle: 200, fuse: 9, keep: 0.998, trip: 1.7, arm: 0.01, launchSpeed: 26, launchLift: 15, shockwaveTime: 0.3, debris: 20 },
    hornet: { speed: 16, gravity: 0, radius: 1.5, damage: 34, vehicle: 4, life: 5, seek: 4, wobble: 1.6, sting: true, launchSpeed: 3, launchLift: 1.5, shockwaveTime: 0.2, debris: 0 },
    // Rufe des Modus MAYHEM
    piano: { speed: 0, gravity: 16, radius: 7, damage: 260, vehicle: 500, life: 12, launchSpeed: 24, launchLift: 16, shockwaveTime: 0.5, debris: 90 },
    napalm: { speed: 0, gravity: 14, radius: 4.5, damage: 60, vehicle: 60, life: 12, launchSpeed: 6, launchLift: 4, shockwaveTime: 0.4, debris: 20, burn: true },
    fatman: { speed: 0, gravity: 1.2, radius: 48, damage: 899, vehicle: 900, life: 20, atom: 2.4, launchSpeed: 50, launchLift: 34, shockwaveTime: 1.4, debris: 160, cover: true },
    drone: { speed: 0, gravity: 0, radius: 6, damage: 170, vehicle: 380, life: 9, launchSpeed: 18, launchLift: 10, shockwaveTime: 0.4, debris: 60, cover: true }
  });

  const PRIMARIES = ['ar15', 'ak', 'famas', 'scar', 'smg', 'p90', 'val', 'dmr', 'svd', 'sniper', 'amr', 'lmg', 'pkm', 'pump', 'aa12', 'crossbow', 'garand', 'kar', 'stg', 'mp40', 'thompson', 'ppsh', 'bar', 'mg42', 'm79', 'rocket'];
  const SIDEARMS = ['pistol', 'revolver', 'deagle', 'g18', 'luger', 'coach'];
  const CRAZY = Object.keys(FUN);
  // Fest eingebaute MGs auf der Map
  const HMG = { id: 'mg', name: 'M2 .50 CAL', kind: 'EMPLACEMENT', caliber: '.50 BMG', velocity: 890, drag: 0.0005, damage: 120, pen: 100, wall: 1.3, tracer: 3, loud: 1.6, zero: 100, spread: { ads: 0.0022 } };

  const FLAK = { ...HMG, id: 'flak', name: '37 MM FLAK', caliber: '37 mm', velocity: 820, damage: 90, pen: 0, wall: 0, tracer: 1, loud: 2, burst: FPS.CONFIG.flak.burst, spread: { ads: 0.006 } };

  const FORT = { ...HMG, id: 'fort', name: '75 MM FORTRESS GUN', caliber: '75 mm', velocity: 560, damage: 260, pen: 0, wall: 0, tracer: 1, loud: 2.6, burst: FPS.CONFIG.fort.burst, vehicle: 1, spread: { ads: 0.0012 } };

  /** Kopie von base mit überschriebenen (auch verschachtelten) Werten. Listen werden ersetzt. */
  function merge(base, patch) {
    const out = structuredClone(base);
    const blend = (to, from) => {
      for (const [key, value] of Object.entries(from)) {
        if (value && typeof value === 'object' && !Array.isArray(value) && to[key]) blend(to[key], value);
        else to[key] = structuredClone(value);
      }
    };
    blend(out, patch);
    return out;
  }

  const ready = { mg: HMG, flak: FLAK, fort: FORT };
  const base = FPS.CONFIG.weapons;
  for (const [id, patch] of Object.entries(GUNS)) {
    const own = Object.hasOwn(base, id);
    // Neue Waffen gibt es nur im Modus REALISTIC (sim: true sperrt sie überall sonst)
    ready[id] = merge(own ? base[id] : patch.side ? base.deagle : base.ar15, { ...patch, id });
    if (!own) base[id] = { ...ready[id], sim: true };
  }

  /** Werte einer Waffe, passend zum laufenden Modus. */
  FPS.gun = (id) => (FPS.sim && Object.hasOwn(ready, id) ? ready[id] : base[id]);

  FPS.fun = false;     // Modus MAYHEM, schaltet ebenfalls match.js

  const byColor = new Map();
  for (const [name, { resist, colors }] of Object.entries(CONFIG.materials)) for (const color of colors) byColor.set(color, { name, resist });
  /** Material eines Bauteils; null = Erde und Fels, da kommt nichts durch. */
  const materialOf = (mesh) => (mesh.material && mesh.material.color && !mesh.material.vertexColors ? byColor.get(mesh.material.color.getHex()) || null : null);

  // ---------- Rollen: eine wählt man in der Waffenauswahl, NONE sind die Werte ohne Rolle ----------
  const NONE = { mags: 0, frags: 0, bandages: 0, kits: 0, claymores: 0, drone: 0, points: 0, cost: 0, treat: 1, stamina: 1, sway: 1, suppress: 1, recoil: 1, quiet: 1 };
  const ROLES = {
    rifleman: { name: 'RIFLEMAN', info: '2 more magazines, 2 more grenades', mags: 2, frags: 2 },
    medic: { name: 'MEDIC', info: 'bandages twice as fast, 3 medkits, 8 bandages', bandages: 4, kits: 2, treat: 0.5 },
    engineer: { name: 'ENGINEER', info: '5 claymores, drone costs 1 point', claymores: 3, drone: 1 },
    scout: { name: 'SCOUT', info: 'steady hands, long breath, harder to notice', stamina: 0.65, sway: 0.65, quiet: 1.7 },
    gunner: { name: 'GUNNER', info: 'less recoil, keeps calm under fire', recoil: 0.78, suppress: 0.45 },
    officer: { name: 'OFFICER', info: 'starts with 2 support points, calls cost 1 less', points: 2, cost: 1 }
  };
  for (const id of Object.keys(ROLES)) ROLES[id] = { ...NONE, ...ROLES[id], id };

  FPS.milsim = { ROLES, role: ROLES.rifleman, GUNS: ready, PRIMARIES, SIDEARMS, CRAZY, HMG, FLAK, materialOf, merge };

  // Selbsttest: alte Waffen unverändert, neue vollständig, FPS.gun schaltet mit dem Modus um.
  {
    console.assert(base.ar15.damage === 26 && !base.ar15.velocity && base.ak.sim && base.pistol.sim && !base.deagle.sim, 'milsim: base weapons untouched');
    for (const id of [...PRIMARIES, ...SIDEARMS]) {
      const g = ready[id];
      console.assert([g.velocity, g.pen, g.magSize, g.mags, g.reloadTime, g.reloadEmpty, g.weight, g.recoil.pitch, g.spread.ads].every(Number.isFinite) && g.modes.length && g.id === id, `milsim: ${id} complete`);
    }
    FPS.sim = true;
    console.assert(FPS.gun('ar15').name === 'M4A1' && FPS.gun('mg') === HMG, 'milsim: gun on');
    FPS.sim = false;
    console.assert(FPS.gun('ar15').name === 'AR-15', 'milsim: gun off');
  }
})();
