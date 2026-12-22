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
    proneSpeed: 0.8,      // m/s im Liegen
    proneEye: 0.36,
    proneHeight: 0.6,
    lean: { reach: 0.44, tilt: 0.2 },

    stamina: { sprint: 0.075, jump: 0.13, mantle: 0.1, recover: 0.085, rest: 0.6, breath: 0.17 },   // Anteil pro Sekunde oder Aktion; rest = Pause vor dem Erholen (s)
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
  const PRIMARIES = ['ar15', 'ak', 'famas', 'smg', 'dmr', 'sniper', 'lmg', 'pump', 'rocket'];
  const SIDEARMS = ['pistol', 'deagle'];
  // Fest eingebaute MGs auf der Map
  const HMG = { id: 'mg', name: 'M2 .50 CAL', kind: 'EMPLACEMENT', caliber: '.50 BMG', velocity: 890, drag: 0.0005, damage: 120, pen: 100, wall: 1.3, tracer: 3, loud: 1.6, zero: 100, spread: { ads: 0.0022 } };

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

  const ready = { mg: HMG };
  const base = FPS.CONFIG.weapons;
  for (const [id, patch] of Object.entries(GUNS)) {
    const own = Object.hasOwn(base, id);
    // Neue Waffen gibt es nur im Modus REALISTIC (sim: true sperrt sie überall sonst)
    ready[id] = merge(own ? base[id] : patch.side ? base.deagle : base.ar15, { ...patch, id });
    if (!own) base[id] = { ...ready[id], sim: true };
  }

  /** Werte einer Waffe, passend zum laufenden Modus. */
  FPS.gun = (id) => (FPS.sim && Object.hasOwn(ready, id) ? ready[id] : base[id]);

  const byColor = new Map();
  for (const [name, { resist, colors }] of Object.entries(CONFIG.materials)) for (const color of colors) byColor.set(color, { name, resist });
  /** Material eines Bauteils; null = Erde und Fels, da kommt nichts durch. */
  const materialOf = (mesh) => (mesh.material && mesh.material.color && !mesh.material.vertexColors ? byColor.get(mesh.material.color.getHex()) || null : null);

  FPS.milsim = { GUNS: ready, PRIMARIES, SIDEARMS, HMG, materialOf, merge };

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
