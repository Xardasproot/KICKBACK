// Ego-Modelle der Waffen, die es nur im Modus REALISTIC gibt: AKM, FAMAS, MP5, MK14, M590 und M17. Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, plate, cone, bore, pin, hider, grip, guard, sweep, rail, rings, anchor, sights, arm } = FPS.viewmodelKit;

  const STEEL = 0x3c4046;
  const DARK = 0x2a2d31;
  const BLACK = 0x17191e;
  const POLY = 0x202226;
  const WOOD = 0x8a4b2a;
  const DARKWOOD = 0x6b3820;
  const TAN = 0x9c8a68;
  const BRASS = 0xe0b04a;
  const SHELL = 0xb8322c;
  const white = () => new THREE.MeshBasicMaterial({ color: 0xe8f0d8 });

  /** Offene Visierung: Kimme (zwei Backen) bei zr, Korn bei zf, beide auf Höhe y. from / front: Oberkante der Waffe darunter, darauf stehen sie. */
  function irons(group, y, zr, zf, { gap = 0.011, post = 0.005, from = 0.05, front = from, ears = true } = {}) {
    const rear = sights(group);
    for (const side of [-1, 1]) box(rear, BLACK, 0.012, 0.018, 0.012, side * (gap + 0.006), y - 0.004, zr);
    box(rear, BLACK, 0.046, 0.012, 0.014, 0, y - 0.017, zr);
    plate(rear, BLACK, 0.022, [[zr - 0.028, from - 0.004], [zr - 0.007, y - 0.012], [zr + 0.007, y - 0.012], [zr + 0.018, from - 0.004]], { b: 0.003 });
    box(group, BLACK, post, 0.03, 0.006, 0, y - 0.015, zf);
    if (ears) {   // Kornschutz
      for (const side of [-1, 1]) box(group, BLACK, 0.004, 0.034, 0.01, side * 0.019, y - 0.012, zf);
      box(group, BLACK, 0.042, 0.007, 0.014, 0, y - 0.028, zf);
    }
    plate(group, BLACK, 0.018, [[zf - 0.012, front - 0.006], [zf - 0.008, y - 0.026], [zf + 0.009, y - 0.026], [zf + 0.024, front - 0.006]], { b: 0.003 });
  }

  /** Lochkimme: Ring dicht am Auge. */
  function ring(group, y, z, radius) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.22, 6, 20), FPS.util.flat(BLACK));
    mesh.position.set(0, y, z);
    (z > -0.2 ? sights(group) : group).add(mesh);
  }

  /** Magazin als eigene Gruppe. */
  const mag = (color, shape) => { const g = new THREE.Group(); sweep(g, color, shape); return g; };

  /** Schlitten einer Pistole: Profil, Riffelung, Auswurffenster, Visier mit drei weißen Punkten. */
  function pistolSlide(slide, color, sightY, { w = 0.033, front = -0.185, back = 0.045 } = {}) {
    plate(slide, color, w, [[front, 0.009], [front, 0.034], [front + 0.008, 0.044], [back - 0.006, 0.044], [back, 0.036], [back, 0.009]], { b: 0.0055 });
    for (let i = 0; i < 5; i++) plate(slide, DARK, w + 0.0016, [[back - 0.01 - i * 0.008, 0.014], [back - 0.013 - i * 0.008, 0.036], [back - 0.0155 - i * 0.008, 0.036], [back - 0.0125 - i * 0.008, 0.014]], { b: 0.0005 });
    for (let i = 0; i < 3; i++) plate(slide, DARK, w + 0.0016, [[front + 0.034 - i * 0.008, 0.014], [front + 0.031 - i * 0.008, 0.032], [front + 0.0285 - i * 0.008, 0.032], [front + 0.0315 - i * 0.008, 0.014]], { b: 0.0005 });
    box(slide, 0x4c5157, w * 0.72, 0.014, 0.046, 0.0065, 0.0385, -0.055);   // Lauf im Auswurffenster
    const dot = (x, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), white()); m.position.set(x, sightY - 0.004, z); slide.add(m); };
    box(slide, BLACK, 0.03, 0.007, 0.014, 0, 0.0455, back - 0.013);
    for (const side of [-1, 1]) { box(slide, BLACK, 0.009, 0.014, 0.01, side * 0.0105, sightY - 0.006, back - 0.011); dot(side * 0.0105, back - 0.005); }
    box(slide, BLACK, 0.005, 0.016, 0.01, 0, sightY - 0.007, front + 0.016);
    dot(0, front + 0.022);
  }

  /** Griffstück einer Pistole aus einem Stück, Griffmitte bei (-0.07, 0.035). */
  const pistolFrame = (group, color, w = 0.033, front = -0.155) => plate(group, color, w, [
    [front, 0.012], [front, -0.01], [front + 0.006, -0.018], [-0.05, -0.02], [0.002, -0.022], [0.006, -0.042], [0.012, -0.056], [0.013, -0.072], [0.02, -0.088], [0.021, -0.104], [0.028, -0.128],
    [0.08, -0.128], [0.08, -0.11], [0.068, -0.07], [0.056, -0.034], [0.066, -0.008], [0.05, 0.006], [0.044, 0.012]
  ], { b: 0.007 });

  FPS.milsimKit = { irons, ring, mag, pistolSlide, pistolFrame };

  // ---------- AKM ----------
  FPS.viewmodels.ak = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.054, [[-0.2, 0.03], [-0.2, -0.026], [-0.17, -0.038], [0.105, -0.038], [0.13, -0.028], [0.13, 0.028]]);
    plate(group, DARK, 0.048, [[-0.155, 0.024], [-0.155, 0.05], [-0.14, 0.055], [0.1, 0.058], [0.122, 0.046], [0.13, 0.024]], { b: 0.012 });   // Deckel
    for (let i = 0; i < 4; i++) box(group, DARK, 0.0495, 0.02, 0.006, 0, 0.038, -0.1 + i * 0.05);
    plate(group, WOOD, 0.058, [[-0.2, 0.014], [-0.2, -0.028], [-0.24, -0.04], [-0.36, -0.036], [-0.392, -0.022], [-0.392, 0.014]], { b: 0.011 });   // Handschutz
    plate(group, WOOD, 0.044, [[-0.205, 0.02], [-0.205, 0.056], [-0.38, 0.056], [-0.392, 0.046], [-0.392, 0.02]], { b: 0.013 });
    plate(group, DARK, 0.06, [[-0.388, 0.05], [-0.388, -0.026], [-0.402, -0.026], [-0.402, 0.05]], { b: 0.008 });
    tube(group, DARK, 0.0105, 0.36, 0, 0.004, -0.56);                   // Lauf
    tube(group, DARK, 0.0105, 0.12, 0, 0.042, -0.45);                   // Gasrohr
    plate(group, BLACK, 0.024, [[-0.49, 0.056], [-0.496, -0.01], [-0.535, -0.01], [-0.525, 0.046], [-0.51, 0.058]]);
    tube(group, STEEL, 0.0035, 0.32, 0, -0.016, -0.55, 6);              // Putzstock
    cone(group, BLACK, 0.017, 0.0145, 0.05, 0, 0.004, -0.745);
    bore(group, 0.009, 0.004, -0.77);
    plate(group, WOOD, 0.04, [[0.125, 0.022], [0.125, -0.032], [0.165, -0.042], [0.25, -0.078], [0.355, -0.138], [0.372, -0.136], [0.37, -0.012], [0.2, 0.008]], { b: 0.01 });   // Schaft
    plate(group, BLACK, 0.042, [[0.366, -0.01], [0.38, -0.012], [0.384, -0.138], [0.366, -0.14]], { b: 0.003 });
    grip(group, DARKWOOD, -0.03, 0.072, { w: 0.036, d: 0.044 });
    guard(group, BLACK, -0.036, -0.045, 0.036);
    plate(group, BLACK, 0.004, [[-0.07, 0.014], [0.06, 0.006], [0.066, -0.006], [0.05, -0.008], [-0.07, 0.004]], { b: 0.001, x: 0.0285 });   // Sicherungshebel
    for (const [y, z] of [[-0.02, -0.16], [-0.024, 0.02], [-0.024, 0.09], [0.012, 0.11]]) pin(group, 0x6b7078, 0.056, y, z);
    const magazine = mag(0x4a3a30, { w: 0.03, d: 0.07, y: -0.024, z: -0.118, length: 0.25, tilt: 0.06, bend: 0.62 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.04, 0.011, 0.014, 0.04, 0.026, -0.12);
    box(charge, STEEL, 0.006, 0.014, 0.05, 0.026, 0.026, -0.14);
    group.add(charge);
    const sightY = 0.092;
    irons(group, sightY, -0.17, -0.66, { from: 0.03, front: 0.012 });
    arm(group, [0.012, -0.095, 0.075], [0.22, -0.4, 0.34]);
    arm(group, [-0.015, -0.05, -0.3], [-0.27, -0.42, 0.05]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.004, -0.77), ejectPort: anchor(group, 0.04, 0.025, -0.05), hip: new THREE.Vector3(0.17, -0.165, -0.56), ads: new THREE.Vector3(0, -sightY, -0.24) };
  };

  // ---------- FAMAS: Magazin hinter dem Griff, langer Tragebügel ----------
  FPS.viewmodels.famas = () => {
    const group = new THREE.Group();
    plate(group, POLY, 0.056, [[-0.105, 0.034], [-0.105, -0.05], [-0.08, -0.064], [0.18, -0.07], [0.3, -0.1], [0.332, -0.094], [0.332, 0.026], [0.27, 0.044], [-0.08, 0.042]], { b: 0.01 });
    plate(group, DARK, 0.05, [[-0.095, 0.03], [-0.095, -0.058], [-0.28, -0.052], [-0.318, -0.028], [-0.318, 0.02], [-0.3, 0.03]], { b: 0.01 });   // Handschutz
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.0515, 0.034, 0.007, 0, -0.018, -0.16 - i * 0.032);
    plate(group, BLACK, 0.058, [[0.328, 0.03], [0.344, 0.024], [0.346, -0.09], [0.328, -0.098]], { b: 0.006 });
    plate(group, BLACK, 0.04, [[0.16, 0.036], [0.18, 0.052], [0.29, 0.046], [0.31, 0.03]], { b: 0.006 });   // Wangenauflage
    tube(group, STEEL, 0.012, 0.24, 0, 0, -0.42);
    for (const z of [-0.4, -0.425, -0.45]) tube(group, DARK, 0.0155, 0.009, 0, 0, z);
    hider(group, BLACK, 0, -0.562, { r: 0.0185, length: 0.074 });
    // Tragebügel
    plate(group, DARK, 0.03, [[-0.302, 0.022], [-0.285, 0.09], [-0.27, 0.098], [0.135, 0.098], [0.152, 0.09], [0.175, 0.036]], { b: 0.004, hole: [[-0.268, 0.034], [-0.256, 0.076], [0.128, 0.076], [0.142, 0.046]] });
    for (const side of [-1, 1]) box(group, BLACK, 0.006, 0.022, 0.4, side * 0.0165, 0.104, -0.07);
    box(group, BLACK, 0.03, 0.02, 0.03, 0, -0.056, -0.27);
    for (const side of [-1, 1]) tube(group, BLACK, 0.006, 0.2, side * 0.029, -0.052, -0.19, 8);   // angeklapptes Zweibein
    grip(group, POLY, -0.05, -0.052, { h: 0.112 });
    guard(group, BLACK, -0.054, -0.172, -0.072, 0.046);
    box(group, BLACK, 0.0575, 0.024, 0.066, 0, 0.012, 0.11);            // Auswurffenster
    for (const [y, z] of [[-0.03, 0.03], [-0.05, 0.24], [0.02, -0.02]]) pin(group, 0x6b7078, 0.058, y, z);
    const magazine = mag(STEEL, { w: 0.028, d: 0.062, y: -0.045, z: 0.126, length: 0.148, tilt: 0.02, bend: 0.1 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.02, 0.034, 0.02, 0, 0.048, -0.2);
    group.add(charge);
    const sightY = 0.118;
    ring(group, sightY, 0.1, 0.013);
    box(group, BLACK, 0.022, 0.014, 0.016, 0, 0.099, 0.1);
    box(group, BLACK, 0.005, 0.03, 0.006, 0, sightY - 0.015, -0.26);
    arm(group, [0.012, -0.115, -0.05], [0.22, -0.42, 0.28]);
    arm(group, [-0.015, -0.075, -0.22], [-0.27, -0.42, 0.1]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.0, -0.6), ejectPort: anchor(group, 0.04, 0.02, 0.13), hip: new THREE.Vector3(0.17, -0.17, -0.5), ads: new THREE.Vector3(0, -sightY, -0.3) };
  };

  // ---------- MP5 ----------
  FPS.viewmodels.smg = () => {
    const group = new THREE.Group();
    plate(group, DARK, 0.044, [[-0.22, 0.056], [-0.22, 0.0], [0.122, 0.0], [0.132, 0.012], [0.132, 0.054], [0.118, 0.066], [-0.205, 0.066]], { b: 0.013 });
    box(group, BLACK, 0.0455, 0.004, 0.3, 0, 0.03, -0.05);              // Sicke
    tube(group, DARK, 0.0165, 0.18, 0, 0.05, -0.29);                    // Spannrohr
    tube(group, BLACK, 0.0175, 0.012, 0, 0.05, -0.382);
    plate(group, POLY, 0.043, [[-0.1, 0.006], [-0.1, -0.028], [-0.055, -0.035], [0.085, -0.035], [0.124, -0.012], [0.124, 0.006]], { b: 0.006 });
    plate(group, DARK, 0.034, [[-0.166, 0.006], [-0.166, -0.046], [-0.104, -0.046], [-0.1, 0.006]]);   // Magazinschacht
    plate(group, POLY, 0.054, [[-0.212, 0.034], [-0.212, -0.012], [-0.236, -0.03], [-0.345, -0.027], [-0.372, -0.01], [-0.372, 0.034]], { b: 0.012 });   // Handschutz
    for (let i = 0; i < 5; i++) box(group, BLACK, 0.0555, 0.026, 0.006, 0, 0.004, -0.25 - i * 0.022);
    tube(group, STEEL, 0.0105, 0.1, 0, 0.022, -0.41);
    tube(group, STEEL, 0.0135, 0.012, 0, 0.022, -0.436);
    bore(group, 0.006, 0.022, -0.46);
    for (const side of [-1, 1]) box(group, STEEL, 0.007, 0.014, 0.22, side * 0.02, 0.014, 0.21);   // Schubstütze
    box(group, BLACK, 0.048, 0.05, 0.02, 0, 0.03, 0.134);
    plate(group, POLY, 0.045, [[0.312, 0.04], [0.328, 0.044], [0.342, -0.05], [0.336, -0.07], [0.318, -0.062], [0.31, -0.02]], { b: 0.006 });
    grip(group, POLY, -0.026, 0.038);
    guard(group, POLY, -0.033, -0.064, 0.008);
    box(group, 0xc0392b, 0.0445, 0.005, 0.005, 0, -0.012, 0.05);        // Feuerwahl
    box(group, BLACK, 0.004, 0.018, 0.05, 0.0215, 0.038, -0.05);
    const magazine = mag(STEEL, { w: 0.022, d: 0.042, y: -0.03, z: -0.135, length: 0.228, tilt: 0.05, bend: 0.32 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.03, 0.012, 0.012, -0.028, 0.054, -0.3, 0, 0, -0.35);
    group.add(charge);
    const sightY = 0.102;
    plate(group, BLACK, 0.026, [[0.066, 0.06], [0.074, 0.086], [0.106, 0.086], [0.114, 0.06]], { b: 0.004 });
    ring(group, sightY, 0.09, 0.012);
    ring(group, sightY, -0.35, 0.021);                                  // runder Kornschutz
    box(group, BLACK, 0.004, 0.02, 0.006, 0, sightY - 0.01, -0.35);
    plate(group, BLACK, 0.016, [[-0.33, 0.058], [-0.343, 0.083], [-0.357, 0.083], [-0.37, 0.058]], { b: 0.003 });
    arm(group, [0.012, -0.095, 0.045], [0.22, -0.4, 0.32]);
    arm(group, [-0.012, -0.03, -0.29], [-0.26, -0.42, 0.05]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.022, -0.46), ejectPort: anchor(group, 0.035, 0.035, -0.04), hip: new THREE.Vector3(0.16, -0.165, -0.5), ads: new THREE.Vector3(0, -sightY, -0.3) };
  };

  // ---------- MK14 mit Zielfernrohr ----------
  FPS.viewmodels.dmr = () => {
    const group = new THREE.Group();
    plate(group, TAN, 0.054, [[-0.505, 0.02], [-0.505, -0.02], [-0.47, -0.034], [-0.22, -0.042], [-0.18, -0.054], [0.06, -0.054], [0.1, -0.034], [0.1, 0.014], [-0.2, 0.024]], { b: 0.009 });
    plate(group, DARK, 0.044, [[-0.21, 0.01], [-0.21, 0.04], [-0.2, 0.046], [0.085, 0.046], [0.112, 0.03], [0.112, 0]], { b: 0.008 });
    rail(group, BLACK, 0.044, -0.205, 0.08);
    for (let i = 0; i < 5; i++) box(group, BLACK, 0.0555, 0.014, 0.03, 0, -0.004, -0.27 - i * 0.046);
    cone(group, STEEL, 0.0115, 0.014, 0.36, 0, 0.014, -0.66);
    plate(group, DARK, 0.028, [[-0.53, 0.034], [-0.53, -0.018], [-0.575, -0.018], [-0.57, 0.03]]);   // Gasblock
    hider(group, BLACK, 0.014, -0.878, { r: 0.019, length: 0.1 });
    plate(group, TAN, 0.046, [[0.095, 0.016], [0.095, -0.028], [0.165, -0.034], [0.21, -0.094], [0.33, -0.11], [0.345, -0.104], [0.345, 0.014], [0.2, 0.022]], { b: 0.01 });
    plate(group, BLACK, 0.038, [[0.16, 0.016], [0.172, 0.042], [0.29, 0.042], [0.302, 0.014]], { b: 0.008 });   // Wangenauflage
    plate(group, POLY, 0.05, [[0.341, 0.02], [0.358, 0.016], [0.36, -0.1], [0.341, -0.112]], { b: 0.006 });
    grip(group, POLY, -0.044, 0.062, { h: 0.12 });
    guard(group, BLACK, -0.052, -0.058, 0.022);
    for (const [y, z] of [[-0.02, -0.2], [-0.03, 0.05], [-0.04, 0.24]]) pin(group, 0x6b7078, 0.056, y, z);
    const magazine = mag(STEEL, { w: 0.034, d: 0.078, y: -0.044, z: -0.112, length: 0.138, tilt: 0.03, bend: 0.06 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.034, 0.014, 0.018, 0.034, 0.03, -0.18);
    group.add(charge);
    const scopeY = 0.12;
    const optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    rings(group, STEEL, scopeY, 0.055, -0.15, 0);
    arm(group, [0.012, -0.11, 0.06], [0.23, -0.42, 0.36]);
    arm(group, [-0.015, -0.055, -0.38], [-0.27, -0.44, 0.05]);
    return { group, parts: { magazine, charge }, optic, muzzle: anchor(group, 0, 0.014, -0.93), ejectPort: anchor(group, 0.045, 0.035, -0.06), hip: new THREE.Vector3(0.18, -0.185, -0.56), ads: new THREE.Vector3(0, -scopeY, -0.27) };
  };

  // ---------- M590: Vorderschaft repetiert, Patronen einzeln ----------
  FPS.viewmodels.pump = () => {
    const group = new THREE.Group();
    plate(group, DARK, 0.046, [[-0.125, 0.038], [-0.125, -0.03], [-0.11, -0.036], [0.08, -0.038], [0.124, -0.02], [0.124, 0.02], [0.098, 0.044], [-0.112, 0.046]], { b: 0.01 });
    tube(group, STEEL, 0.0155, 0.56, 0, 0.026, -0.39);
    tube(group, DARK, 0.0205, 0.24, 0, 0.026, -0.25);                   // Hitzeschutz
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) box(group, BLACK, 0.004, 0.008, 0.022, side * 0.0195, 0.03, -0.16 - i * 0.034);
    tube(group, DARK, 0.0145, 0.46, 0, -0.012, -0.34);                  // Magazinrohr
    tube(group, BLACK, 0.0175, 0.03, 0, -0.012, -0.575);
    plate(group, BLACK, 0.03, [[-0.525, 0.046], [-0.525, -0.028], [-0.545, -0.028], [-0.545, 0.046]], { b: 0.006 });
    bore(group, 0.0115, 0.026, -0.67);
    plate(group, POLY, 0.042, [[0.115, 0.018], [0.112, -0.028], [0.15, -0.054], [0.185, -0.06], [0.24, -0.082], [0.355, -0.136], [0.366, -0.13], [0.366, -0.012], [0.22, -0.002], [0.16, 0.002]], { b: 0.01 });
    plate(group, BLACK, 0.046, [[0.362, -0.008], [0.382, -0.012], [0.384, -0.13], [0.362, -0.138]], { b: 0.006 });
    guard(group, BLACK, -0.034, -0.012, 0.072);
    box(group, BLACK, 0.006, 0.05, 0.12, -0.0255, 0.012, 0.0);
    for (let i = 0; i < 4; i++) {   // Patronenhalter
      const s = tube(group, SHELL, 0.0095, 0.048, -0.036, 0.022, -0.042 + i * 0.026);
      s.rotation.x = 0;
      const base = tube(group, BRASS, 0.0098, 0.014, -0.036, -0.004, -0.042 + i * 0.026);
      base.rotation.x = 0;
    }
    box(group, BLACK, 0.004, 0.022, 0.07, 0.0225, 0.016, -0.03);        // Auswurffenster
    const slide = new THREE.Group();
    tube(slide, POLY, 0.029, 0.17, 0, -0.012, -0.32, 12);
    for (let i = 0; i < 6; i++) tube(slide, BLACK, 0.0308, 0.009, 0, -0.012, -0.255 - i * 0.026, 12);
    const hand = new THREE.Group();
    arm(hand, [-0.012, -0.045, -0.32], [-0.27, -0.42, 0.06]);
    slide.add(hand);
    group.add(slide);
    const shell = new THREE.Group();
    tube(shell, SHELL, 0.011, 0.05, 0, 0, 0);
    tube(shell, BRASS, 0.0115, 0.014, 0, 0, 0.03);
    group.add(shell);
    const sightY = 0.076;
    ring(group, sightY, 0.06, 0.015);
    plate(group, BLACK, 0.02, [[0.034, 0.04], [0.05, 0.06], [0.07, 0.06], [0.084, 0.04]], { b: 0.003 });
    plate(group, BLACK, 0.006, [[-0.628, 0.038], [-0.634, sightY - 0.001], [-0.644, sightY - 0.001], [-0.655, 0.038]], { b: 0.001 });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), white());
    bead.position.set(0, sightY, -0.636);
    group.add(bead);
    arm(group, [0.012, -0.075, 0.12], [0.22, -0.4, 0.38]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.026, -0.69), ejectPort: anchor(group, 0.035, 0.02, -0.02),
      hip: new THREE.Vector3(0.17, -0.165, -0.52), ads: new THREE.Vector3(0, -sightY, -0.24),
      reloadCues: [[0.55, 'shellsIn']],
      animate({ reload, sinceShot }) {
        const pumped = segment(sinceShot, 0.18, 0.34) * (1 - segment(sinceShot, 0.42, 0.6));
        slide.position.z = pumped * 0.1;
        // Linke Hand holt eine Patrone und schiebt sie von unten ins Rohr
        const reach = reload > 0 ? segment(reload, 0, 0.3) * (1 - segment(reload, 0.75, 1)) : 0;
        hand.position.set(0, -reach * 0.1, reach * 0.24);
        shell.visible = reload > 0.15 && reload < 0.72;
        shell.position.set(0, -0.12 + segment(reload, 0.2, 0.55) * 0.075, 0.0 - segment(reload, 0.5, 0.72) * 0.09);
      }
    };
  };

  // ---------- M17 ----------
  FPS.viewmodels.pistol = () => {
    const group = new THREE.Group();
    pistolFrame(group, TAN);
    for (const side of [-1, 1]) box(group, 0x857552, 0.003, 0.062, 0.034, side * 0.0165, -0.078, 0.044, -0.28);   // Griffschale
    for (let i = 0; i < 3; i++) box(group, DARK, 0.026, 0.004, 0.009, 0, -0.019, -0.14 + i * 0.02);   // Schiene
    guard(group, TAN, -0.018, -0.068, 0.01, 0.038);
    box(group, DARK, 0.035, 0.006, 0.024, 0, 0.002, -0.01);
    const slide = new THREE.Group();
    group.add(slide);
    const sightY = 0.058;
    pistolSlide(slide, TAN, sightY);
    tube(group, STEEL, 0.0095, 0.02, 0, 0.026, -0.184);
    bore(group, 0.006, 0.026, -0.194);
    const magazine = mag(STEEL, { w: 0.022, d: 0.036, y: -0.02, z: 0.032, length: 0.112, tilt: -0.24 });
    box(magazine, BLACK, 0.034, 0.012, 0.058, 0, -0.133, 0.056);
    group.add(magazine);
    arm(group, [0.01, -0.078, 0.045], [0.2, -0.42, 0.42]);
    arm(group, [-0.032, -0.088, 0.02], [-0.25, -0.42, 0.32]);
    return {
      group, parts: { magazine }, muzzle: anchor(group, 0, 0.026, -0.2), ejectPort: anchor(group, 0.025, 0.045, -0.055),
      hip: new THREE.Vector3(0.15, -0.13, -0.48), ads: new THREE.Vector3(0, -sightY, -0.38),
      animate({ reload, ammo, sinceShot }) {
        magazine.position.y = -segment(reload, 0.16, 0.32) * (1 - segment(reload, 0.5, 0.66)) * 0.3;
        const open = reload > 0 ? (ammo === 0 ? 1 - segment(reload, 0.8, 0.85) : 0) : ammo === 0 ? 1 : 0;
        slide.position.z = Math.max(open * 0.04, Math.max(0, 0.08 - sinceShot) * 0.6);
      }
    };
  };
})();
