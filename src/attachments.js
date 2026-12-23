// Aufsätze: verändern die Werte einer Waffe (Faktoren auf Pfade in config.js). Wie sie aussehen, steht in attachment-models.js.
(() => {
  const SIM = ['ak', 'famas', 'smg', 'dmr', 'pistol', 'scar', 'kar', 'p90', 'revolver', 'g18', 'amr', 'val', 'aa12', 'mg42', 'garand', 'stg', 'bar', 'mp40', 'thompson', 'luger', 'ppsh', 'svd', 'pkm', 'crossbow', 'coach'];   // gibt es nur im Modus REALISTIC
  const LIGHT = ['ar15', 'sniper', 'deagle', 'lmg', ...SIM];
  const NORMAL = ['ar15', 'shotgun', 'sniper', 'deagle', 'lmg', 'rocket', ...SIM, 'pump', 'm79'];
  const ALL = Object.keys(FPS.CONFIG.weapons);

  const { GUNS } = FPS.milsim;
  const RIFLES = ['ar15', 'ak', 'famas', 'dmr', 'scar', 'kar', 'garand', 'stg', 'svd', 'val', 'smg', 'thompson', 'ppsh', 'mp40', 'p90', 'bar', 'aa12'];
  const LONG = ['ar15', 'sniper', 'ak', 'famas', 'dmr', 'scar', 'kar', 'amr', 'garand', 'stg', 'svd', 'val', 'lmg', 'mg42', 'bar', 'pkm'];

  const SLOTS = { sight: 'SIGHT', muzzle: 'MUZZLE', mag: 'MAGAZINE', stock: 'STOCK', under: 'UNDERBARREL' };
  // Anstriche der Kriegswaffen, nur Optik: Grundfarbe und zwei Flecken
  const PAINTS = {
    winter: { name: 'WINTER', colors: [0xc9d0d5, 0x8d99a2, 0x59646c] },
    forest: { name: 'WOODLAND', colors: [0x4c5a36, 0x2e3a26, 0x7a6a48] },
    desert: { name: 'DESERT', colors: [0x94805c, 0x6f5d3e, 0xab9874] },
    night: { name: 'NIGHT OPS', colors: [0x252a31, 0x171a20, 0x39414c] },
    rust: { name: 'VETERAN', colors: [0x57514a, 0x6e4027, 0x393734] }
  };

  // war: nur in der Kriegssimulation. set: fester Wert statt Faktor.
  // mods: Faktor pro Wert. Fehlt der Wert in der Waffe (z. B. moveSpeedFactor), gilt 1 als Ausgangswert.
  const PARTS = {
    zoom: { slot: 'sight', name: 'HIGH ZOOM', info: 'Much closer, slower to raise.', for: LIGHT, mods: { adsFov: 0.55, adsTime: 1.3 } },
    quick: { slot: 'sight', name: 'QUICK SIGHT', info: 'Up in an instant, less zoom.', for: NORMAL, mods: { adsFov: 1.2, adsTime: 0.55 } },
    silencer: { slot: 'muzzle', name: 'SUPPRESSOR', info: 'Quiet, and other players see no tracer.', plus: 'SILENT, NO TRACER', for: LIGHT, set: { quiet: true }, mods: { damage: 0.88, 'recoil.pitch': 0.85, 'viewKick.rise': 0.85 } },
    comp: { slot: 'muzzle', name: 'COMPENSATOR', info: 'Tames the recoil, worse from the hip.', for: LIGHT, mods: { 'recoil.pitch': 0.6, 'recoil.yaw': 0.6, 'viewKick.rise': 0.65, 'spread.perShot': 0.75, 'spread.base': 1.3 } },
    barrel: { slot: 'muzzle', name: 'LONG BARREL', info: 'Hits harder, slower to aim.', for: LIGHT, mods: { damage: 1.3, 'spread.ads': 0.7, adsTime: 1.4 } },
    choke: { slot: 'muzzle', name: 'CHOKE', info: 'Tight pattern with more range, slower reload.', for: ['shotgun'], mods: { 'spread.base': 0.6, 'spread.ads': 0.5, 'falloff.0': 1.5, 'falloff.1': 1.4, reloadTime: 1.2 } },
    ext: { slot: 'mag', name: 'EXTENDED', info: 'More rounds, slower reload.', for: LIGHT, mods: { magSize: 1.6, reloadTime: 1.3, moveSpeedFactor: 0.96 } },
    fast: { slot: 'mag', name: 'QUICK LOADER', info: 'Reloads much faster, slower to aim.', for: ALL, mods: { reloadTime: 0.6, adsTime: 1.25 } },
    magnum: { slot: 'mag', name: 'MAGNUM ROUNDS', info: 'More damage and kick, fewer rounds.', for: LIGHT, mods: { damage: 1.3, 'recoil.pitch': 1.35, 'viewKick.rise': 1.2, magSize: 0.7 } },
    shells: { slot: 'mag', name: 'MAGNUM SHELLS', info: 'More damage, and you fly even further. Slower reload.', plus: 'FLY FURTHER', for: ['shotgun'], mods: { damage: 1.3, 'launch.impulse': 1.25, 'push.lift': 1.3, reloadTime: 1.35 } },
    light: { slot: 'stock', name: 'LIGHT STOCK', info: 'Run and aim faster, more recoil.', for: ALL, mods: { moveSpeedFactor: 1.1, adsTime: 0.7, 'recoil.pitch': 1.25 } },
    heavy: { slot: 'stock', name: 'HEAVY STOCK', info: 'Less recoil, slower on your feet.', for: ALL, mods: { 'recoil.pitch': 0.65, 'recoil.yaw': 0.65, 'spread.perShot': 0.8, moveSpeedFactor: 0.93 } },
    laser: { slot: 'stock', name: 'LASER GRIP', info: 'Accurate from the hip and on the move, slower to aim.', plus: 'STEADY ON THE MOVE', for: LIGHT, mods: { 'spread.base': 0.4, 'spread.move': 0.6, 'spread.air': 0.6, adsTime: 1.2 } },
    finder: { slot: 'sight', war: true, name: 'RANGEFINDER', info: 'Aim to read the distance. The sight dials in the bullet drop for it.', plus: 'READS RANGE, SETS ZERO', for: LONG, set: { finder: true }, mods: { adsTime: 1.35 } },
    thermal: { slot: 'sight', war: true, name: 'THERMAL SIGHT', info: 'Aim and bodies glow white – through blizzard, smoke and darkness. Slow to raise.', plus: 'SEES BODY HEAT', for: LONG, set: { thermal: true }, mods: { adsFov: 0.75, adsTime: 1.6, moveSpeedFactor: 0.97 } },
    bayonet: { slot: 'muzzle', war: true, name: 'BAYONET', info: 'Stabs further and harder, even without a run-up.', plus: 'LONG, DEADLY STAB', for: ['ar15', 'ak', 'kar', 'garand', 'stg', 'svd', 'pump'], set: { bayonet: true }, mods: { adsTime: 1.1 } },
    ap: { slot: 'mag', war: true, name: 'AP ROUNDS', info: 'Go through nearly twice as much wood, brick and sheet metal.', for: LONG.concat('smg', 'p90', 'ppsh'), mods: { wall: 1.8, damage: 0.88 } },
    hollow: { slot: 'mag', war: true, name: 'HOLLOW POINT', info: 'Terrible wounds, but any plank stops them.', for: LONG.concat('smg', 'mp40', 'thompson', 'p90', 'ppsh', 'pistol', 'deagle', 'luger', 'revolver', 'g18'), mods: { wall: 0.35, damage: 1.2 } },
    slug: { slot: 'mag', war: true, name: 'SLUGS', info: 'One heavy lead slug instead of buckshot. Reaches across a valley and through planks, but you have to aim.', plus: 'ONE SLUG, FAR REACH', for: ['pump', 'aa12', 'coach'], set: { pellets: 1, caliber: '12 GA SLUG' }, mods: { damage: 3.6, pen: 5.2, wall: 3.5, drag: 0.35, 'spread.base': 0.5, 'spread.ads': 0.12, 'recoil.pitch': 1.15 } },
    tracer: { slot: 'mag', war: true, name: 'TRACER BELT', info: 'Every round glows. Keeps heads down twice as well – and draws a line back to you.', plus: 'PINS ENEMIES DOWN', minus: 'EVERYBODY SEES THE LINE', for: ['ar15', 'ak', 'scar', 'famas', 'stg', 'lmg', 'mg42', 'bar', 'pkm'], set: { tracer: 1, pin: 2 }, mods: {} },
    hider: { slot: 'muzzle', war: true, name: 'FLASH HIDER', info: 'Hardly any muzzle flash, so shots do not give you away as easily. Just as loud.', plus: 'HARD TO SPOT WHEN FIRING', for: LONG.filter((id) => id !== 'val').concat('smg', 'mp40', 'thompson', 'ppsh', 'p90'), set: { hidden: true }, mods: { 'recoil.pitch': 0.94 } },
    cheek: { slot: 'stock', war: true, name: 'CHEEK REST', info: 'Holds the sight picture still. Heavier to swing around.', plus: 'HALF THE SWAY', for: LONG.filter((id) => id !== 'lmg'), set: { steady: 0.5 }, mods: { adsTime: 1.15 } },
    grip: { slot: 'under', war: true, name: 'FOREGRIP', info: 'Keeps the muzzle from wandering, a bit slower to aim.', for: RIFLES, mods: { 'recoil.yaw': 0.55, 'recoil.pitch': 0.85, adsTime: 1.12 } },
    bipod: { slot: 'under', war: true, name: 'BIPOD', info: 'Hardly any kick when lying down or resting on cover, awkward standing up.', plus: 'ROCK STEADY WHEN RESTED', minus: 'KICKS HARD STANDING', for: LONG.filter((id) => !GUNS[id].bipod), set: { bipod: true }, mods: { moveSpeedFactor: 0.96 } },
    launcher: { slot: 'under', war: true, name: 'M203 LAUNCHER', info: 'Three 40 mm grenades under the barrel. Switch to it with the fire mode key. Heavy.', plus: '3 GRENADES – FIRE MODE KEY', for: ['ar15', 'ak', 'scar', 'famas', 'stg'], set: { launcher: 3 }, mods: { adsTime: 1.3, moveSpeedFactor: 0.94, 'spread.base': 1.15 } },
    torch: { slot: 'under', war: true, name: 'TACTICAL LIGHT', info: 'Switch it with L. Lights up tunnels, but everybody sees where you are.', plus: 'LIGHTS THE DARK', minus: 'GIVES YOU AWAY', for: RIFLES.concat('pump', 'lmg'), set: { torch: true }, mods: {} }
  };

  /** Aufsätze einer Waffe für einen Platz. */
  const fits = (weapon, slot) => Object.keys(PARTS).filter((id) => PARTS[id].slot === slot && PARTS[id].for.includes(weapon));
  const options = (weapon, slot) => fits(weapon, slot).filter((id) => FPS.sim || !PARTS[id].war);

  /** Neue Waffenwerte aus Grundwerten und Aufsätzen; die Grundwerte bleiben unberührt. */
  function apply(base, ids) {
    const cfg = structuredClone(base);
    for (const id of ids) {
      Object.assign(cfg, PARTS[id].set);
      for (const [path, factor] of Object.entries(PARTS[id].mods)) {
        const keys = path.split('.');
        const last = keys.pop();
        const owner = keys.reduce((o, key) => o[key], cfg);
        owner[last] = (owner[last] ?? 1) * factor;
      }
    }
    if (cfg.launcher) cfg.modes.push('gl');   // eigener Feuermodus
    cfg.magSize = Math.max(1, Math.round(cfg.magSize));
    if (cfg.reloadEmpty) cfg.reloadEmpty *= cfg.reloadTime / base.reloadTime;
    return cfg;
  }

  // ---------- Auswahl pro Waffe, im Browser gemerkt ----------
  const chosen = {};   // Waffe → { Platz: Aufsatz }
  for (const weapon of ALL) {
    chosen[weapon] = {};
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(`kickback.parts.${weapon}`)); } catch (err) { /* kein Speicher oder kaputter Eintrag */ }
    for (const slot of Object.keys(SLOTS)) {
      if (saved && fits(weapon, slot).includes(saved[slot])) chosen[weapon][slot] = saved[slot];
    }
    if (saved && Object.hasOwn(PAINTS, saved.paint)) chosen[weapon].paint = saved.paint;
  }

  /** id = null: Platz leer lassen. */
  function choose(weapon, slot, id) {
    if (id) chosen[weapon][slot] = id; else delete chosen[weapon][slot];
    try { localStorage.setItem(`kickback.parts.${weapon}`, JSON.stringify(chosen[weapon])); } catch (err) { /* kein Speicher verfügbar */ }
  }

  // ---------- Vergleichswerte fürs Menü: [Name, Wert, Einheit, mehr ist besser] ----------
  const stats = (cfg) => [
    ['DAMAGE', cfg.damage * (cfg.pellets || 1), '', true],
    ['ROUNDS', cfg.magSize, '', true],
    ['RELOAD TIME', cfg.reloadTime, ' s', false],
    ['RECOIL', cfg.recoil.pitch * 100, '', false],
    ['HIP SPREAD', cfg.spread.base * 100, '', false],
    ['AIM TIME', cfg.adsTime, ' s', false],
    ['ZOOM', FPS.CONFIG.camera.fov / cfg.adsFov, '×', true],
    ['MOVE SPEED', (cfg.moveSpeedFactor || 1) * 100, '%', true],
    ...(cfg.falloff ? [['RANGE', cfg.falloff[0], ' m', true]] : []),
    ...(cfg.wall ? [['WALL PIERCING', cfg.wall * 100, ' cm', true]] : [])
  ];

  /** Unterschiede zweier Waffen in Worten: [Text, gut?], Vorteile zuerst. */
  function changes(before, after) {
    const old = stats(before);
    return stats(after).map(([name, value, , more], i) => [name, value / old[i][1] - 1, more])
      .filter(([, change]) => Math.abs(change) >= 0.005)
      .map(([name, change, more]) => [`${change > 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}% ${name}`, (change > 0) === more])
      .sort((a, b) => b[1] - a[1]);
  }

  /** Sichtbare Teile und Anstrich am Modell (attachment-models.js). */
  function dress(model, weapon, ids) {
    model.group.userData.paint = FPS.sim && chosen[weapon].paint ? PAINTS[chosen[weapon].paint].colors : null;
    FPS.attachmentModels.dress(model, weapon, ids, PARTS);
  }

  // Selbsttest: Faktoren wirken, Grundwerte bleiben, jeder Pfad existiert bei jeder Waffe, für die der Aufsatz gedacht ist.
  {
    const base = FPS.CONFIG.weapons.ar15;
    const out = apply(base, ['barrel', 'ext', 'heavy']);
    console.assert(Math.abs(out.damage - base.damage * 1.3) < 1e-9 && out.magSize === 48 && out.moveSpeedFactor < 0.9 && base.magSize === 30 && !base.moveSpeedFactor, 'attachments: apply');
    console.assert(changes(base, apply(base, ['barrel'])).join() === '+30% DAMAGE,true,+40% AIM TIME,false', 'attachments: changes');
    console.assert(Object.keys(PARTS).every((id) => FPS.attachmentModels.known.has(id)), 'attachments: jeder Aufsatz hat ein Modell');
    for (const [id, part] of Object.entries(PARTS)) {
      for (const weapon of part.for) {
        for (const path of Object.keys(part.mods)) {
          const value = path.split('.').reduce((o, key) => o?.[key], part.war ? GUNS[weapon].wall && { ...FPS.CONFIG.weapons[weapon], ...GUNS[weapon] } : FPS.CONFIG.weapons[weapon]);
          console.assert(Number.isFinite(value) || path === 'moveSpeedFactor', `attachments: ${id} → ${weapon}.${path}`);
        }
      }
    }
  }

  FPS.attachments = { SLOTS, PARTS, options, apply, choose, stats, changes, dress, PAINTS,
    paint: (weapon) => chosen[weapon].paint || null, paintable: (weapon) => FPS.sim && !!FPS.attachmentModels.MOUNTS[weapon],
    list: (weapon) => Object.keys(SLOTS).map((slot) => chosen[weapon][slot]).filter((id) => id && (FPS.sim || !PARTS[id].war))
  };
})();
