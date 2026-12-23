// Aufsätze: verändern die Werte einer Waffe (Faktoren auf Pfade in config.js) und bauen sichtbare Teile ans Modell.
(() => {
  const { box, tube } = FPS.viewmodelKit;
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

  // ---------- Sichtbare Teile ---------- (Lage je Waffe; Super-Waffen zeigen ihre Aufsätze nicht)
  // mag: x, y, z, Breite, Tiefe, Neigung, Höhe des großen Magazins
  const MOUNTS = {
    ar15: { sight: [0, 0.122, -0.13, 0.06], mag: [0, -0.225, -0.155, 0.05, 0.075, 0.34], stock: [0, -0.03, 0.235, 0.066, 0.05, 0.1], side: [0.048, 0.004, -0.42] },
    sniper: { sight: [0, 0.115, -0.075, 0.05], mag: [0, -0.165, -0.1, 0.052, 0.087, 0], stock: [0, -0.06, 0.24, 0.074, 0.06, 0.1], side: [0.045, -0.02, -0.3] },
    deagle: { sight: [0, 0.112, -0.05, 0.043], mag: [0, -0.155, 0.061, 0.044, 0.07, 0], stock: [0, -0.112, 0.053, 0.05, 0.03, 0.07], side: [0, -0.034, -0.16] },
    lmg: { sight: [0, 0.135, -0.1, 0.05], mag: [-0.035, -0.2, -0.1, 0.126, 0.156, 0], stock: [0, -0.02, 0.25, 0.068, 0.06, 0.12], side: [0.046, 0.0, -0.4] },
    ak: { sight: [0, 0.092, -0.19, 0.045], mag: [0, -0.2, -0.165, 0.042, 0.078, 0.45], stock: [0, -0.04, 0.27, 0.06, 0.05, 0.1], side: [0.045, 0.0, -0.36] },
    famas: { sight: [0, 0.118, 0.06, 0.04], mag: [0, -0.18, 0.126, 0.04, 0.072, -0.06], stock: [0, -0.02, 0.24, 0.07, 0.06, 0.1], side: [0.04, -0.01, -0.26] },
    smg: { sight: [0, 0.102, 0.05, 0.036], mag: [0, -0.22, -0.16, 0.032, 0.05, 0.3], stock: [0, 0.012, 0.26, 0.056, 0.03, 0.08], side: [0.04, 0.0, -0.28] },
    dmr: { sight: [0, 0.12, -0.075, 0.05], mag: [0, -0.16, -0.113, 0.048, 0.092, -0.06], stock: [0, -0.03, 0.27, 0.064, 0.06, 0.1], side: [0.045, 0.0, -0.42] },
    pistol: { sight: [0, 0.058, 0.0, 0.026], mag: [0, -0.143, 0.057, 0.036, 0.06, 0], stock: [0, -0.1, 0.048, 0.04, 0.03, 0.06], side: [0, -0.036, -0.12] },
    pump: { sight: [0, 0.076, 0.02, 0.032], stock: [0, -0.05, 0.26, 0.056, 0.05, 0.1], mag: [0, -0.03, 0.02, 0.05, 0.05, 0] },
    scar: { sight: [0, 0.108, 0.0, 0.045], mag: [0, -0.18, -0.115, 0.044, 0.09, -0.08], stock: [0, -0.02, 0.25, 0.056, 0.05, 0.1], side: [0.045, 0.0, -0.3] },
    kar: { sight: [0, 0.066, -0.18, 0.036], mag: [0, -0.034, -0.035, 0.04, 0.08, 0], stock: [0, -0.085, 0.27, 0.056, 0.06, 0.1], side: [0.04, 0.0, -0.44] },
    p90: { sight: [0, 0.118, -0.12, 0.03], mag: [0, 0.05, 0.02, 0.044, 0.07, 0], stock: [0, -0.02, 0.21, 0.064, 0.05, 0.08], side: [0.038, -0.005, -0.22] },
    amr: { sight: [0, 0.128, -0.075, 0.05], mag: [0, -0.2, -0.08, 0.056, 0.136, 0], stock: [0, -0.03, 0.27, 0.064, 0.06, 0.1], side: [0.045, 0.0, -0.4] },
    val: { sight: [0, 0.096, -0.05, 0.045], mag: [0, -0.22, -0.13, 0.042, 0.076, 0.3], stock: [0, 0.012, 0.25, 0.056, 0.03, 0.08], side: [0.045, -0.02, -0.26] },
    aa12: { sight: [0, 0.136, -0.05, 0.045], stock: [0, -0.02, 0.24, 0.074, 0.05, 0.08], mag: [0, -0.245, -0.06, 0.05, 0.05, 0] },
    mg42: { sight: [0, 0.112, -0.14, 0.045], stock: [0, -0.03, 0.27, 0.056, 0.06, 0.1], side: [0.045, 0.0, -0.4], mag: [-0.075, -0.1, -0.02, 0.092, 0.09, 0] },
    garand: { sight: [0, 0.076, 0.0, 0.036], mag: [0, -0.036, -0.035, 0.04, 0.08, 0], stock: [0, -0.085, 0.27, 0.056, 0.06, 0.1], side: [0.04, 0.0, -0.4] },
    stg: { sight: [0, 0.098, -0.02, 0.045], mag: [0, -0.24, -0.16, 0.04, 0.072, 0.35], stock: [0, -0.03, 0.27, 0.056, 0.06, 0.1], side: [0.04, 0.0, -0.3] },
    bar: { sight: [0, 0.1, 0.0, 0.045], mag: [0, -0.19, -0.1, 0.042, 0.09, 0], stock: [0, -0.04, 0.29, 0.056, 0.06, 0.1], side: [0.045, 0.0, -0.36] },
    mp40: { sight: [0, 0.078, -0.02, 0.036], mag: [0, -0.23, -0.12, 0.032, 0.042, 0], stock: [0, -0.02, 0.27, 0.06, 0.03, 0.08], side: [0.04, 0.0, -0.22] },
    thompson: { sight: [0, 0.09, 0.0, 0.036], mag: [0, -0.21, -0.08, 0.032, 0.056, 0], stock: [0, -0.045, 0.3, 0.056, 0.06, 0.1], side: [0.04, 0.0, -0.28] },
    ppsh: { sight: [0, 0.076, 0.0, 0.036], mag: [0, -0.18, -0.13, 0.05, 0.05, 0], stock: [0, -0.065, 0.28, 0.056, 0.06, 0.1], side: [0.04, 0.0, -0.26] },
    svd: { sight: [0, 0.112, -0.07, 0.05], mag: [0, -0.13, -0.113, 0.036, 0.082, 0.16], stock: [0, -0.06, 0.29, 0.056, 0.06, 0.1], side: [0.045, 0.0, -0.36] },
    pkm: { sight: [0, 0.112, -0.02, 0.045], mag: [0.02, -0.19, -0.08, 0.094, 0.17, 0], stock: [0, -0.01, 0.28, 0.056, 0.06, 0.1], side: [0.045, 0.0, -0.36] },
    crossbow: { sight: [0, 0.074, 0.0, 0.036], stock: [0, -0.03, 0.24, 0.056, 0.05, 0.1], mag: [0, -0.05, -0.1, 0.038, 0.06, 0], side: [0.04, -0.012, -0.24] },
    coach: { sight: [0, 0.044, 0.0, 0.026], stock: [0, -0.1, 0.1, 0.042, 0.03, 0.058], mag: [0, -0.024, -0.11, 0.053, 0.05, 0, 0.022], side: [0.0, -0.04, -0.13] },
    luger: { sight: [0, 0.054, 0.0, 0.026], mag: [0, -0.134, 0.08, 0.03, 0.044, -0.42], stock: [0, -0.1, 0.066, 0.042, 0.03, 0.058], side: [0, -0.02, -0.1] },
    revolver: { sight: [0, 0.07, 0.02, 0.028], mag: [0, -0.018, 0.0, 0.066, 0.05, 0, 0.012], stock: [0, -0.1, 0.085, 0.044, 0.03, 0.056], side: [0, -0.012, -0.17] },
    g18: { sight: [0, 0.056, 0.0, 0.026], mag: [0, -0.215, 0.082, 0.028, 0.044, -0.24], stock: [0, -0.1, 0.048, 0.04, 0.03, 0.06], side: [0, -0.034, -0.11] },
    m79: { sight: [0, 0.085, -0.1, 0.036], stock: [0, -0.085, 0.28, 0.056, 0.06, 0.1], mag: [0, 0.015, -0.2, 0.08, 0.05, 0] },
    rocket: { sight: [0, 0.15, -0.22, 0.056], stock: [0, -0.055, 0.2, 0.108, 0.055, 0.12], mag: [0, 0.02, -0.5, 0.05, 0.05, 0] },
    shotgun: { sight: [0, 0.128, 0.03, 0.05], stock: [0, -0.05, 0.27, 0.07, 0.05, 0.1] }
  };
  const STEEL = 0x5b6472;
  const BLACK = 0x15181f;
  const BUILD = {
    zoom: (kit, [x, y, z, r]) => {
      const ring = (radius, depth, color) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 28, 1, true), FPS.util.flat(color, { side: THREE.DoubleSide }));
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(x, y, z);
        kit.body.add(mesh);
      };
      ring(r, 0.045, BLACK);
      ring(r + 0.004, 0.012, 0x35e8ff);
      box(kit.body, BLACK, 0.024, 0.03, 0.035, x, y - r - 0.01, z);
    },
    quick: (kit, [x, y, z, r]) => { for (const side of [-1, 1]) box(kit.body, 0x3dff7a, 0.006, 0.03, 0.03, x + side * (r + 0.008), y, z - 0.05); },
    silencer: (kit) => {
      tube(kit.muzzle, BLACK, 0.031, 0.2, 0, 0, -0.08);
      for (const z of [0, -0.16]) tube(kit.muzzle, STEEL, 0.033, 0.012, 0, 0, z);
      return 0.19;
    },
    comp: (kit) => {
      box(kit.muzzle, STEEL, 0.056, 0.05, 0.08, 0, 0, -0.03);
      for (let i = 0; i < 3; i++) box(kit.muzzle, 0xff7a3d, 0.058, 0.03, 0.008, 0, 0.004, -0.008 - i * 0.022);
      return 0.08;
    },
    barrel: (kit) => {
      tube(kit.muzzle, STEEL, 0.018, 0.2, 0, 0, -0.08);
      tube(kit.muzzle, BLACK, 0.024, 0.03, 0, 0, -0.175);
      return 0.2;
    },
    choke: (kit) => {
      box(kit.muzzle, BLACK, 0.118, 0.118, 0.05, 0, 0, 0.01);
      box(kit.muzzle, 0xffb52e, 0.122, 0.122, 0.01, 0, 0, 0);
      return 0.03;
    },
    ext: (kit, m) => box(kit.mag, 0x33373d, m[3], m[6] ?? 0.08, m[4], m[0], m[1] - 0.02, m[2], m[5]),
    fast: (kit, m) => { for (const side of [-1, 1]) box(kit.mag, 0xff7a3d, 0.008, 0.06, 0.03, m[0] + side * 0.028, m[1], m[2], m[5]); },
    magnum: (kit, m) => box(kit.mag, 0xd93636, m[3] + 0.002, 0.02, m[4] + 0.002, m[0], m[1] + 0.03, m[2], m[5]),
    light: (kit, [x, y, z, w, h, d]) => box(kit.body, 0x35e8ff, w, 0.012, d, x, y, z),
    heavy: (kit, [x, y, z, w, h, d]) => box(kit.body, BLACK, w + 0.012, h + 0.03, d, x, y, z),
    finder: (kit, [x, y, z, r]) => {
      box(kit.body, 0x4a4f3c, 0.05, 0.045, 0.1, x, y + r + 0.026, z);
      for (const e of [-1, 1]) tube(kit.body, BLACK, 0.012, 0.012, x + e * 0.013, y + r + 0.026, z - 0.054);
      box(kit.body, BLACK, 0.026, 0.02, 0.05, x, y + r, z);
    },
    thermal: (kit, [x, y, z, r]) => {
      box(kit.body, 0x3d4233, 0.07, 0.075, 0.13, x, y + r + 0.02, z);
      tube(kit.body, BLACK, 0.03, 0.03, x, y + r + 0.022, z - 0.08);
      box(kit.body, 0x5c1f3a, 0.036, 0.036, 0.004, x, y + r + 0.022, z - 0.0965);
      box(kit.body, BLACK, 0.05, 0.045, 0.03, x, y + r + 0.022, z + 0.075);
      box(kit.body, STEEL, 0.02, 0.02, 0.03, x + 0.042, y + r + 0.03, z);
    },
    bayonet: (kit) => {
      box(kit.muzzle, BLACK, 0.024, 0.04, 0.05, 0, -0.02, 0.01);
      box(kit.muzzle, 0xb9c0c8, 0.007, 0.026, 0.2, 0, -0.032, -0.11);
      box(kit.muzzle, 0xb9c0c8, 0.006, 0.014, 0.05, 0, -0.029, -0.23);
      return 0;
    },
    slug: (kit, m) => box(kit.mag, 0x9aa3ad, m[3] + 0.002, 0.022, m[4] + 0.002, m[0], m[1] + 0.03, m[2], m[5]),
    tracer: (kit, m) => box(kit.mag, 0xff6a2a, m[3] + 0.002, 0.014, m[4] + 0.002, m[0], m[1] + 0.03, m[2], m[5]),
    hider: (kit) => {
      tube(kit.muzzle, BLACK, 0.02, 0.05, 0, 0, -0.01);
      for (let i = 0; i < 3; i++) box(kit.muzzle, BLACK, 0.007, 0.007, 0.055, Math.cos(i * 2.09 + 0.5) * 0.015, Math.sin(i * 2.09 + 0.5) * 0.015, -0.055);
      return 0.075;
    },
    cheek: (kit, [x, y, z, w, h, d]) => {
      box(kit.body, 0x3a3128, w * 0.8, 0.035, d * 1.5, x, y + h / 2 + 0.035, z - d * 0.2);
      box(kit.body, BLACK, w * 0.84, 0.012, 0.02, x, y + h / 2 + 0.03, z - d * 0.2);
    },
    ap: (kit, m) => box(kit.mag, 0x20242c, m[3] + 0.002, 0.022, m[4] + 0.002, m[0], m[1] + 0.03, m[2], m[5]),
    hollow: (kit, m) => box(kit.mag, 0xb8732e, m[3] + 0.002, 0.022, m[4] + 0.002, m[0], m[1] + 0.03, m[2], m[5]),
    grip: (kit, m, side) => {
      box(kit.body, BLACK, 0.034, 0.06, 0.06, 0, side[1] - 0.024, side[2] + 0.02);
      box(kit.body, 0x24282f, 0.032, 0.1, 0.036, 0, side[1] - 0.1, side[2] + 0.024, -0.16);
    },
    bipod: (kit, m, side) => {
      box(kit.body, BLACK, 0.034, 0.06, 0.03, 0, side[1] - 0.024, side[2] - 0.06);
      for (const e of [-1, 1]) box(kit.body, STEEL, 0.012, 0.2, 0.012, e * 0.05, side[1] - 0.14, side[2] - 0.07, 0.12, 0, e * 0.32);
    },
    launcher: (kit, m, side) => {
      tube(kit.body, 0x262a31, 0.026, 0.27, 0, side[1] - 0.062, side[2] + 0.03);
      tube(kit.body, BLACK, 0.029, 0.02, 0, side[1] - 0.062, side[2] - 0.1);
      box(kit.body, 0x3a404b, 0.034, 0.05, 0.08, 0, side[1] - 0.055, side[2] + 0.17);
      box(kit.body, BLACK, 0.008, 0.03, 0.012, 0, side[1] - 0.095, side[2] + 0.19, 0.3);
    },
    torch: (kit, m, side) => {
      tube(kit.body, BLACK, 0.017, 0.11, side[0] * 0.5, side[1] - 0.052, side[2]);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
      lens.position.set(side[0] * 0.5, side[1] - 0.052, side[2] - 0.0565);
      lens.rotation.y = Math.PI;
      kit.body.add(lens);
    },
    laser: (kit, m, side) => {
      box(kit.body, BLACK, 0.026, 0.026, 0.08, ...side);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.004), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
      lens.position.set(side[0], side[1], side[2] - 0.042);
      kit.body.add(lens);
    }
  };

  /** Baut die sichtbaren Teile neu ans Modell und schiebt die Mündung nach vorn. */
  function dress(model, weapon, ids) {
    const mounts = MOUNTS[weapon];
    if (!mounts) return;
    model.group.userData.paint = FPS.sim && chosen[weapon].paint ? PAINTS[chosen[weapon].paint].colors : null;
    model.muzzleHome ??= model.muzzle.position.clone();
    for (const part of model.extras || []) {
      part.removeFromParent();
      part.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const kit = { body: new THREE.Group(), mag: new THREE.Group(), muzzle: new THREE.Group() };
    model.group.add(kit.body);
    (model.parts.magazine || model.group).add(kit.mag);
    kit.muzzle.position.copy(model.muzzleHome);
    model.muzzle.parent.add(kit.muzzle);
    model.extras = Object.values(kit);
    model.muzzle.position.copy(model.muzzleHome);
    for (const id of ids) {
      const { slot } = PARTS[id];
      if (slot !== 'muzzle' && !mounts[slot === 'under' ? 'side' : slot]) continue;
      const longer = BUILD[id](kit, mounts[slot], mounts.side || [0.04, 0, -0.35]);
      if (slot === 'muzzle') model.muzzle.position.z -= longer;
    }
  }

  // Selbsttest: Faktoren wirken, Grundwerte bleiben, jeder Pfad existiert bei jeder Waffe, für die der Aufsatz gedacht ist.
  {
    const base = FPS.CONFIG.weapons.ar15;
    const out = apply(base, ['barrel', 'ext', 'heavy']);
    console.assert(Math.abs(out.damage - base.damage * 1.3) < 1e-9 && out.magSize === 48 && out.moveSpeedFactor < 0.9 && base.magSize === 30 && !base.moveSpeedFactor, 'attachments: apply');
    console.assert(changes(base, apply(base, ['barrel'])).join() === '+30% DAMAGE,true,+40% AIM TIME,false', 'attachments: changes');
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
    paint: (weapon) => chosen[weapon].paint || null, paintable: (weapon) => FPS.sim && !!MOUNTS[weapon],
    list: (weapon) => Object.keys(SLOTS).map((slot) => chosen[weapon][slot]).filter((id) => id && (FPS.sim || !PARTS[id].war))
  };
})();
