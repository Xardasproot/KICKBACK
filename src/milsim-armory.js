// Ego-Modelle, dritter Teil: Barrett M107, AS VAL, AA-12 und MG 42 (REALISTIC),
// dazu Kuhkanone, Feuerwerkswerfer und Laubbläser (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment, flat } = FPS.util;
  const { box, tube, plate, cone, bore, pin, grip, guard, rail, rings, anchor, arm } = FPS.viewmodelKit;
  const { irons, mag } = FPS.milsimKit;
  const STEEL = 0x3c4046, DARK = 0x2a2d31, BLACK = 0x17191e, POLY = 0x202226, WOOD = 0x7a4528, TAN = 0xa8936a, OLIVE = 0x4c5a35, BRASS = 0xe0b04a;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- Barrett M107 ----------
  FPS.viewmodels.amr = () => {
    const group = new THREE.Group();
    plate(group, TAN, 0.058, [[-0.345, 0.038], [-0.345, -0.038], [-0.32, -0.046], [0.13, -0.05], [0.176, -0.034], [0.176, 0.032], [0.16, 0.044], [-0.33, 0.044]], { b: 0.008 });
    plate(group, DARK, 0.05, [[-0.15, -0.04], [-0.15, -0.074], [-0.012, -0.074], [0.004, -0.062], [0.13, -0.062], [0.16, -0.04]]);
    plate(group, TAN, 0.05, [[-0.335, 0.034], [-0.335, -0.032], [-0.5, -0.026], [-0.525, -0.014], [-0.525, 0.032]], { b: 0.012 });   // Laufmantel
    for (let i = 0; i < 5; i++) pin(group, BLACK, 0.0515, 0.006, -0.37 - i * 0.031, 0.0085);
    box(group, BLACK, 0.0595, 0.004, 0.42, 0, -0.012, -0.08);
    rail(group, BLACK, 0.042, -0.34, 0.14, 0.03);
    cone(group, STEEL, 0.0155, 0.021, 0.52, 0, 0.012, -0.76);
    for (const z of [-0.6, -0.72, -0.84]) tube(group, DARK, 0.0205, 0.024, 0, 0.012, z);
    // Mündungsbremse in Pfeilform
    plate(group, BLACK, 0.05, [[-0.985, 0.036], [-0.985, -0.012], [-1.09, -0.016], [-1.1, -0.006], [-1.1, 0.03], [-1.09, 0.04]], { b: 0.008 });
    for (const side of [-1, 1]) for (const z of [-1.012, -1.056]) box(group, BLACK, 0.034, 0.046, 0.022, side * 0.03, 0.012, z, 0, side * 0.5);
    bore(group, 0.012, 0.012, -1.1);
    plate(group, TAN, 0.044, [[0.17, 0.034], [0.17, -0.026], [0.28, -0.034], [0.33, -0.1], [0.355, -0.104], [0.355, 0.034], [0.34, 0.042], [0.19, 0.042]], { b: 0.009 });
    plate(group, POLY, 0.054, [[0.351, 0.042], [0.376, 0.036], [0.38, -0.096], [0.351, -0.108]], { b: 0.007 });
    box(group, BLACK, 0.02, 0.05, 0.02, 0, -0.05, 0.25);                // Erdsporn
    grip(group, POLY, -0.056, 0.09, { h: 0.116 });
    guard(group, BLACK, -0.06, -0.012, 0.056);
    box(group, BLACK, 0.05, 0.022, 0.04, 0, -0.046, -0.3);
    for (const side of [-1, 1]) { tube(group, BLACK, 0.0075, 0.26, side * 0.024, -0.048, -0.44, 8); box(group, POLY, 0.02, 0.02, 0.026, side * 0.024, -0.048, -0.572); }   // Zweibein angeklappt
    box(group, BLACK, 0.004, 0.032, 0.1, 0.0285, 0.018, -0.06);
    for (const [y, z] of [[-0.03, -0.27], [-0.03, 0.14], [0.02, 0.15]]) pin(group, 0x6b7078, 0.06, y, z, 0.005);
    const magazine = mag(STEEL, { w: 0.044, d: 0.112, y: -0.055, z: -0.082, length: 0.136, tilt: 0.03 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.036, 0.016, 0.02, 0.042, 0.03, -0.16);
    group.add(charge);
    const scopeY = 0.128;
    const optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    rings(group, STEEL, scopeY, 0.053, -0.15, 0);
    arm(group, [0.012, -0.11, 0.09], [0.23, -0.42, 0.38]);
    arm(group, [-0.015, -0.055, -0.34], [-0.27, -0.44, 0.05]);
    return { group, parts: { magazine, charge }, optic, muzzle: anchor(group, 0, 0.012, -1.1), ejectPort: anchor(group, 0.05, 0.03, -0.06), hip: V(0.19, -0.2, -0.56), ads: V(0, -scopeY, -0.24) };
  };

  // ---------- AS VAL: Schalldämpfer bis zum Handschutz ----------
  FPS.viewmodels.val = () => {
    const group = new THREE.Group();
    plate(group, DARK, 0.046, [[-0.175, 0.032], [-0.175, -0.03], [-0.16, -0.036], [0.095, -0.038], [0.13, -0.022], [0.13, 0.032]]);
    plate(group, STEEL, 0.041, [[-0.16, 0.028], [-0.16, 0.046], [-0.145, 0.054], [0.095, 0.057], [0.122, 0.044], [0.13, 0.028]], { b: 0.011 });
    tube(group, BLACK, 0.028, 0.46, 0, 0.012, -0.43, 18);
    for (const z of [-0.36, -0.5, -0.65]) tube(group, DARK, 0.0295, 0.012, 0, 0.012, z, 18);
    bore(group, 0.0095, 0.012, -0.66);
    plate(group, WOOD, 0.055, [[-0.17, 0.018], [-0.17, -0.038], [-0.2, -0.05], [-0.31, -0.046], [-0.335, -0.028], [-0.335, 0.018]], { b: 0.012 });
    for (let i = 0; i < 4; i++) box(group, 0x5e3520, 0.0565, 0.026, 0.006, 0, -0.018, -0.22 - i * 0.026);
    grip(group, POLY, -0.03, 0.088);
    guard(group, BLACK, -0.036, -0.026, 0.056);
    // Klappschaft aus Draht
    plate(group, STEEL, 0.012, [[0.125, 0.024], [0.35, 0.03], [0.358, 0.022], [0.358, -0.07], [0.342, -0.076], [0.125, -0.022]], { b: 0.003, hole: [[0.142, 0.012], [0.342, 0.018], [0.342, -0.058], [0.142, -0.01]] });
    plate(group, POLY, 0.04, [[0.348, 0.036], [0.364, 0.034], [0.366, -0.078], [0.35, -0.084]], { b: 0.005 });
    plate(group, BLACK, 0.004, [[-0.06, 0.014], [0.06, 0.004], [0.066, -0.008], [0.05, -0.01], [-0.06, 0.004]], { b: 0.001, x: 0.0245 });
    for (const [y, z] of [[-0.022, -0.02], [-0.022, 0.07], [0.01, 0.112]]) pin(group, 0x6b7078, 0.048, y, z);
    const magazine = mag(DARK, { w: 0.03, d: 0.066, y: -0.026, z: -0.092, length: 0.18, tilt: 0.06, bend: 0.24 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.032, 0.012, 0.016, 0.034, 0.03, -0.12);
    group.add(charge);
    const sightY = 0.096;
    irons(group, sightY, 0.0, -0.3, { from: 0.054, front: 0.038 });
    arm(group, [0.012, -0.1, 0.09], [0.22, -0.4, 0.36]);
    arm(group, [-0.015, -0.06, -0.24], [-0.27, -0.42, 0.08]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.012, -0.68), ejectPort: anchor(group, 0.04, 0.03, -0.04), hip: V(0.17, -0.165, -0.48), ads: V(0, -sightY, -0.3) };
  };

  // ---------- AA-12 mit Trommel ----------
  FPS.viewmodels.aa12 = () => {
    const group = new THREE.Group();
    plate(group, POLY, 0.06, [[-0.3, 0.04], [-0.3, -0.018], [-0.265, -0.048], [0.06, -0.054], [0.23, -0.05], [0.27, -0.088], [0.322, -0.096], [0.322, 0.036], [0.3, 0.05], [-0.285, 0.05]], { b: 0.01 });
    for (const y of [0.028, -0.026]) box(group, BLACK, 0.0615, 0.005, 0.42, 0, y, -0.02);
    plate(group, DARK, 0.0625, [[-0.12, 0.018], [-0.12, -0.016], [0.02, -0.016], [0.03, 0.018]], { b: 0.002 });
    plate(group, BLACK, 0.056, [[0.318, 0.042], [0.34, 0.036], [0.342, -0.09], [0.318, -0.1]], { b: 0.007 });
    tube(group, STEEL, 0.019, 0.2, 0, 0.012, -0.39, 16);
    tube(group, BLACK, 0.0235, 0.05, 0, 0.012, -0.48, 16);
    bore(group, 0.0135, 0.012, -0.505);
    grip(group, POLY, -0.046, 0.1);
    grip(group, POLY, -0.04, -0.258, { rake: 0.06, d: 0.04, h: 0.1 });
    guard(group, BLACK, -0.05, -0.012, 0.066);
    plate(group, BLACK, 0.022, [[-0.21, 0.046], [-0.18, 0.104], [-0.17, 0.11], [0.12, 0.11], [0.13, 0.104], [0.16, 0.046]], { b: 0.005, hole: [[-0.185, 0.056], [-0.165, 0.092], [0.114, 0.092], [0.134, 0.056]] });   // Tragegriff
    for (const [y, z] of [[-0.036, 0.16], [0.01, 0.28], [-0.004, -0.27]]) pin(group, 0x6b7078, 0.062, y, z, 0.005);
    const magazine = new THREE.Group();
    const disc = (color, r, w, y = -0.14) => { const m = pin(magazine, color, w, y, -0.06, r); m.geometry.dispose(); m.geometry = new THREE.CylinderGeometry(r, r, w, 24); return m; };
    disc(DARK, 0.088, 0.062);
    disc(BLACK, 0.092, 0.02);
    disc(STEEL, 0.026, 0.07);
    box(magazine, DARK, 0.036, 0.05, 0.08, 0, -0.056, -0.06);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; pin(magazine, 0xa8322a, 0.066, -0.14 + Math.sin(a) * 0.056, -0.06 + Math.cos(a) * 0.056, 0.0105); }
    group.add(magazine);
    const sightY = 0.136;
    irons(group, sightY, 0.08, -0.29, { from: 0.108, front: 0.048, gap: 0.014, post: 0.007 });
    arm(group, [0.012, -0.105, 0.1], [0.23, -0.42, 0.38]);
    arm(group, [-0.012, -0.1, -0.26], [-0.27, -0.42, 0.08]);
    return { group, parts: { magazine }, muzzle: anchor(group, 0, 0.012, -0.51), ejectPort: anchor(group, 0.045, 0.02, -0.02), hip: V(0.18, -0.19, -0.46), ads: V(0, -sightY, -0.28) };
  };

  // ---------- MG 42 ----------
  FPS.viewmodels.mg42 = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.056, [[-0.175, 0.038], [-0.175, -0.032], [-0.16, -0.038], [0.1, -0.042], [0.15, -0.032], [0.172, -0.012], [0.172, 0.038]], { b: 0.007 });
    plate(group, DARK, 0.052, [[-0.17, 0.034], [-0.165, 0.054], [-0.15, 0.062], [0.095, 0.066], [0.13, 0.052], [0.14, 0.034]], { b: 0.01 });   // Deckel
    plate(group, STEEL, 0.046, [[-0.17, 0.034], [-0.17, -0.014], [-0.18, -0.02], [-0.67, -0.014], [-0.682, -0.004], [-0.682, 0.032], [-0.67, 0.042], [-0.18, 0.042]], { b: 0.012 });   // Laufmantel
    for (let i = 0; i < 8; i++) {   // Löcher im Mantel
      box(group, 0x0b0c0e, 0.0475, 0.017, 0.036, 0, 0.013, -0.215 - i * 0.057);
      box(group, 0x0b0c0e, 0.012, 0.004, 0.036, 0, 0.0415, -0.215 - i * 0.057);
    }
    tube(group, BLACK, 0.0135, 0.09, 0, 0.012, -0.71);
    cone(group, DARK, 0.027, 0.0165, 0.07, 0, 0.012, -0.77);
    bore(group, 0.02, 0.012, -0.805);
    plate(group, WOOD, 0.044, [[0.165, 0.028], [0.165, -0.028], [0.22, -0.032], [0.275, -0.076], [0.365, -0.1], [0.378, -0.094], [0.384, 0.012], [0.372, 0.018], [0.28, 0.008], [0.22, 0.02]], { b: 0.011 });
    plate(group, DARK, 0.048, [[0.162, 0.032], [0.162, -0.032], [0.18, -0.032], [0.18, 0.032]], { b: 0.004 });
    grip(group, WOOD, -0.036, 0.09, { w: 0.036 });
    guard(group, DARK, -0.04, -0.018, 0.058);
    box(group, DARK, 0.046, 0.02, 0.03, 0, -0.026, -0.62);
    for (const side of [-1, 1]) { tube(group, DARK, 0.0065, 0.32, side * 0.02, -0.03, -0.46, 8); box(group, DARK, 0.016, 0.016, 0.02, side * 0.02, -0.03, -0.3); }
    box(group, STEEL, 0.03, 0.014, 0.022, 0.036, 0.004, -0.02);         // Spannschieber
    const magazine = new THREE.Group();
    const disc = (color, r, w) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22).rotateZ(Math.PI / 2), flat(color)); m.position.set(-0.075, -0.05, -0.02); magazine.add(m); };
    disc(OLIVE, 0.066, 0.09);
    disc(0x3a4529, 0.069, 0.016);
    disc(BLACK, 0.018, 0.096);
    box(magazine, DARK, 0.03, 0.03, 0.07, -0.036, 0.008, -0.03);
    for (let i = 0; i < 6; i++) box(magazine, BRASS, 0.05, 0.012, 0.012, -0.052 + i * 0.012, 0.02 + i * 0.005, -0.03);
    group.add(magazine);
    const sightY = 0.112;
    irons(group, sightY, -0.1, -0.655, { from: 0.063, front: 0.04 });
    arm(group, [0.012, -0.1, 0.09], [0.23, -0.42, 0.38]);
    arm(group, [-0.02, -0.05, -0.2], [-0.28, -0.44, 0.1]);
    return { group, parts: { magazine }, muzzle: anchor(group, 0, 0.012, -0.82), ejectPort: anchor(group, 0.02, -0.06, 0.0), hip: V(0.18, -0.19, -0.5), ads: V(0, -sightY, -0.32) };
  };

  // ---------- Kuhkanone: Milchkanne als Lauf, die nächste Kuh sitzt schon oben ----------
  FPS.viewmodels.cowgun = () => {
    const group = new THREE.Group();
    tube(group, 0xb9c2cc, 0.12, 0.46, 0, 0, -0.1, 12);
    for (const z of [-0.34, -0.1, 0.12]) tube(group, 0x8b95a1, 0.126, 0.03, 0, 0, z, 12);
    tube(group, 0x8b95a1, 0.07, 0.12, 0, 0, 0.18, 12);
    const cow = new THREE.Group();
    box(cow, 0xf4f0e6, 0.12, 0.11, 0.12, 0, 0, 0);
    box(cow, 0xe8a0a0, 0.1, 0.055, 0.04, 0, -0.03, -0.07);
    for (const side of [-1, 1]) { box(cow, 0x17191e, 0.016, 0.022, 0.01, side * 0.036, 0.03, -0.062); box(cow, 0x2a2622, 0.05, 0.022, 0.03, side * 0.08, 0.03, 0.01); box(cow, 0xd9d2c0, 0.014, 0.04, 0.014, side * 0.045, 0.075, 0.01); }
    cow.position.set(0, 0.19, -0.12);
    group.add(cow);
    box(group, WOOD, 0.044, 0.12, 0.05, 0, -0.16, 0.08, 0.25);
    box(group, WOOD, 0.034, 0.09, 0.04, 0, -0.15, -0.2);
    arm(group, [0.012, -0.17, 0.08], [0.24, -0.46, 0.36]);
    arm(group, [-0.012, -0.17, -0.2], [-0.27, -0.46, 0.1]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0, -0.42), ejectPort: anchor(group, 0.1, 0, 0), hip: V(0.21, -0.2, -0.5), ads: V(0, -0.24, -0.42),
      reloadCues: [[0.1, 'moo'], [0.5, 'magIn'], [0.85, 'heavyLock']],
      animate({ reload, sinceShot }) { cow.visible = sinceShot > 0.35 && !(reload > 0 && reload < 0.5); cow.position.y = 0.19 - (1 - segment(sinceShot, 0.35, 0.7)) * 0.12; }
    };
  };

  // ---------- Bowlingbahn für unterwegs: die nächste Kugel liegt in der Rinne ----------
  FPS.viewmodels.bowling = () => {
    const group = new THREE.Group();
    box(group, WOOD, 0.2, 0.02, 0.56, 0, -0.04, -0.12);
    for (const side of [-1, 1]) { box(group, WOOD, 0.022, 0.07, 0.56, side * 0.1, -0.01, -0.12); box(group, 0xff4fd8, 0.024, 0.012, 0.56, side * 0.1, 0.03, -0.12); }
    for (const x of [-0.05, 0, 0.05]) box(group, 0xd9d2c0, 0.012, 0.004, 0.05, x, -0.028, -0.32);
    box(group, STEEL, 0.2, 0.09, 0.03, 0, 0, 0.16);
    const ball = new THREE.Group();
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), flat(0x35208f)));
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.0835, 16, 4, 0, Math.PI * 2, 1.4, 0.34), flat(0xff4fd8)));
    for (const [x, z] of [[-0.02, 0.05], [0.02, 0.05], [0, 0.075]]) box(ball, 0x111111, 0.014, 0.01, 0.014, x, 0.064, z - 0.03);
    group.add(ball);
    box(group, WOOD, 0.044, 0.12, 0.05, 0, -0.11, 0.08, 0.25);
    arm(group, [0.012, -0.12, 0.08], [0.24, -0.44, 0.36]);
    arm(group, [-0.05, -0.07, -0.22], [-0.27, -0.44, 0.1]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.04, -0.42), ejectPort: anchor(group, 0.1, 0, 0), hip: V(0.21, -0.19, -0.5), ads: V(0, -0.2, -0.42),
      reloadCues: [[0.15, 'bowl'], [0.5, 'bowl'], [0.85, 'heavyLock']],
      animate({ reload, ammo, sinceShot }) {
        const ready = segment(sinceShot, 0.3, 0.65);   // rollt von hinten nach
        ball.visible = ammo > 0 && ready > 0 && !(reload > 0 && reload < 0.5);
        ball.position.set(0, 0.055, 0.08 - ready * 0.16);
        ball.rotation.x = 0.5 - ready * 2;
      }
    };
  };

  // ---------- Hornissennest am Stiel: je leerer, desto weniger schwirrt herum ----------
  FPS.viewmodels.hornets = () => {
    const group = new THREE.Group();
    tube(group, WOOD, 0.017, 0.5, 0, -0.06, 0, 7);
    const nest = new THREE.Group();
    [[0.055, 0.1], [0.085, 0.05], [0.1, 0], [0.092, -0.05], [0.06, -0.095]].forEach(([r, y], i) => {
      const layer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, 0.055, 9), flat(i % 2 ? 0xb08d50 : 0xc9a86a));
      layer.position.y = y;
      nest.add(layer);
    });
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 9).rotateX(Math.PI / 2), flat(0x17191e));
    hole.position.set(0, -0.005, -0.094);
    nest.add(hole);
    nest.position.set(0, 0.03, -0.3);
    group.add(nest);
    const swarm = Array.from({ length: 6 }, () => {
      const bee = new THREE.Group();
      box(bee, 0xffc312, 0.012, 0.012, 0.022, 0, 0, 0);
      box(bee, 0x17191e, 0.013, 0.013, 0.006, 0, 0, 0.003);
      box(bee, 0xe8f4ff, 0.036, 0.002, 0.01, 0, 0.009, 0);
      group.add(bee);
      return bee;
    });
    arm(group, [0.012, -0.08, 0.12], [0.24, -0.42, 0.4]);
    arm(group, [-0.012, -0.07, -0.08], [-0.27, -0.44, 0.12]);
    let t = 0;
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.02, -0.42), ejectPort: anchor(group, 0.1, 0, 0), hip: V(0.2, -0.17, -0.44), ads: V(0, -0.2, -0.38),
      reloadCues: [[0.2, 'buzz'], [0.45, 'buzz'], [0.7, 'buzz'], [0.85, 'breakClose']],
      animate({ ammo, sinceShot }) {
        t += 0.05;
        nest.rotation.z = Math.sin(t * 9) * 0.05 * (1 - segment(sinceShot, 0, 0.4));
        swarm.forEach((bee, i) => {
          bee.visible = i * 3 < ammo;
          const a = t * (1.6 + i * 0.23) + i * 1.05;
          bee.position.set(Math.cos(a) * 0.15, 0.04 + Math.sin(a * 1.7 + i) * 0.09, -0.3 + Math.sin(a) * 0.13);
          bee.rotation.y = -a;
        });
      }
    };
  };

  // ---------- Feuerwerk: sechs bunte Rohre ----------
  FPS.viewmodels.firework = () => {
    const group = new THREE.Group();
    const COLORS = [0xff4757, 0xffd32a, 0x2ed573, 0x35e8ff, 0xa55eea, 0xff7a3d];
    COLORS.forEach((color, i) => {
      const a = i * Math.PI / 3, x = Math.cos(a) * 0.055, y = Math.sin(a) * 0.055;
      tube(group, color, 0.028, 0.46, x, y, -0.16, 9);
      tube(group, 0xf4f0e6, 0.03, 0.03, x, y, -0.3, 9);
      tube(group, BLACK, 0.022, 0.01, x, y, -0.392, 9);
    });
    box(group, WOOD, 0.05, 0.05, 0.34, 0, -0.09, 0.06);
    box(group, WOOD, 0.044, 0.11, 0.05, 0, -0.15, 0.12, 0.25);
    box(group, 0xf4f0e6, 0.004, 0.09, 0.004, 0.02, 0.09, 0.09, 0.4);         // Zündschnur
    arm(group, [0.012, -0.16, 0.12], [0.24, -0.44, 0.4]);
    arm(group, [-0.012, -0.12, -0.1], [-0.27, -0.44, 0.1]);
    return { group, parts: {}, muzzle: anchor(group, 0, 0, -0.42), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.18, -0.17, -0.46), ads: V(0, -0.17, -0.4), reloadCues: [[0.2, 'cloth'], [0.5, 'shellsIn'], [0.85, 'hiss']], animate() {} };
  };

  // ---------- Laubbläser ----------
  FPS.viewmodels.blower = () => {
    const group = new THREE.Group();
    box(group, 0xff7a3d, 0.13, 0.15, 0.22, 0, 0, 0.08);
    box(group, BLACK, 0.134, 0.03, 0.2, 0, -0.05, 0.08);
    tube(group, BLACK, 0.05, 0.03, 0, 0, 0.2, 12);
    tube(group, DARK, 0.045, 0.44, 0, 0, -0.22, 10);
    tube(group, DARK, 0.056, 0.14, 0, 0, -0.48, 10);
    box(group, BLACK, 0.028, 0.03, 0.17, 0, 0.12, 0.08);
    for (const z of [0.01, 0.15]) box(group, BLACK, 0.026, 0.05, 0.026, 0, 0.09, z);
    const fan = new THREE.Group();
    fan.position.set(0, 0, 0.215);
    for (let i = 0; i < 4; i++) box(fan, 0xf4f0e6, 0.08, 0.012, 0.004, 0, 0, 0, 0, 0, i * Math.PI / 4);
    group.add(fan);
    arm(group, [0, 0.12, 0.08], [0.3, -0.36, 0.38]);
    arm(group, [-0.012, -0.05, -0.2], [-0.27, -0.42, 0.1]);
    return { group, parts: {}, muzzle: anchor(group, 0, 0, -0.56), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.18, -0.2, -0.44), ads: V(0.02, -0.18, -0.4), reloadCues: [[0.2, 'hiss'], [0.8, 'charge']], animate({ sinceShot }) { fan.rotation.z += sinceShot < 0.2 ? 0.9 : 0.12; } };
  };
})();
