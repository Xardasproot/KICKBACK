// Ego-Modelle, vierter Teil: Waffen des Zweiten Weltkriegs (REALISTIC) – M1 Garand, StG 44, BAR, MP 40, Thompson, P08 –
// dazu Donnerbüchse und Teslagewehr (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, plate, cone, bore, pin, grip, guard, anchor, arm } = FPS.viewmodelKit;
  const { irons, mag } = FPS.milsimKit;
  const STEEL = 0x3c4046, DARK = 0x2a2d31, BLACK = 0x17191e, WOOD = 0x7a4528, WALNUT = 0x5e3520, BRASS = 0xe0b04a, BAKELITE = 0x2c221d;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hands = (group, at, fore) => { arm(group, at, [at[0] + 0.21, -0.41, at[2] + 0.28]); arm(group, fore, [-0.27, -0.42, fore[2] + 0.34]); };

  Object.assign(FPS.milsimKit, { hands });

  FPS.viewmodels.garand = () => {
    const group = new THREE.Group();
    plate(group, WALNUT, 0.048, [
      [-0.335, 0.008], [-0.335, -0.034], [-0.12, -0.048], [0.06, -0.05], [0.115, -0.04], [0.15, -0.056], [0.19, -0.07], [0.35, -0.148], [0.364, -0.144], [0.36, -0.022], [0.2, -0.008], [0.12, 0.008], [0.085, 0.014]
    ], { b: 0.011 });
    plate(group, WALNUT, 0.04, [[-0.13, 0.004], [-0.13, 0.036], [-0.14, 0.043], [-0.325, 0.043], [-0.335, 0.036], [-0.335, 0.004]], { b: 0.012 });
    plate(group, WALNUT, 0.038, [[-0.352, -0.014], [-0.352, 0.036], [-0.362, 0.043], [-0.51, 0.04], [-0.52, 0.032], [-0.52, -0.012]], { b: 0.012 });
    plate(group, DARK, 0.049, [[-0.333, 0.044], [-0.333, -0.032], [-0.354, -0.028], [-0.354, 0.044]], { b: 0.012 });
    plate(group, STEEL, 0.042, [[-0.13, 0.0], [-0.13, 0.034], [-0.118, 0.042], [-0.09, 0.044], [-0.085, 0.036], [0.01, 0.036], [0.02, 0.046], [0.06, 0.044], [0.09, 0.02], [0.092, 0]], { b: 0.007 });
    tube(group, BLACK, 0.012, 0.09, 0, 0.032, -0.036);                  // Verschluss
    tube(group, STEEL, 0.0105, 0.28, 0, 0.026, -0.63);
    tube(group, DARK, 0.0135, 0.19, 0, 0.0, -0.61);
    cone(group, STEEL, 0.011, 0.0145, 0.02, 0, 0, -0.714);
    for (const z of [-0.54, -0.69]) plate(group, DARK, 0.024, [[z - 0.012, 0.038], [z - 0.012, -0.01], [z + 0.012, -0.01], [z + 0.012, 0.038]]);
    bore(group, 0.0065, 0.026, -0.77);
    box(group, STEEL, 0.006, 0.012, 0.34, 0.024, 0.008, -0.23);         // Spannstange
    plate(group, DARK, 0.05, [[0.358, -0.02], [0.37, -0.022], [0.376, -0.146], [0.36, -0.15]], { b: 0.004 });
    guard(group, DARK, -0.048, 0.016, 0.09);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.026, 0.013, 0.02, 0.032, 0.026, -0.04);
    box(charge, STEEL, 0.006, 0.02, 0.06, 0.024, 0.02, -0.05);
    group.add(charge);
    const magazine = new THREE.Group();   // Ladestreifen mit acht Schuss, von oben
    for (let i = 0; i < 4; i++) for (const x of [-0.008, 0.008]) tube(magazine, BRASS, 0.0062, 0.062, x, i * 0.013, 0);
    group.add(magazine);
    const sightY = 0.076;
    irons(group, sightY, 0.034, -0.7, { gap: 0.009, post: 0.005, from: 0.046, front: 0.036 });
    hands(group, [0.012, -0.07, 0.12], [-0.015, -0.06, -0.3]);
    return {
      group, parts: { charge }, muzzle: anchor(group, 0, 0.026, -0.78), ejectPort: anchor(group, 0.03, 0.05, -0.02), hip: V(0.17, -0.15, -0.5), ads: V(0, -sightY, -0.3),
      reloadCues: [[0.12, 'boltOpen'], [0.6, 'shellsIn'], [0.86, 'boltClose']],
      animate({ reload }) {
        magazine.visible = reload > 0.22 && reload < 0.72;
        magazine.position.set(0, 0.2 - segment(reload, 0.24, 0.5) * 0.13 - segment(reload, 0.54, 0.7) * 0.06, -0.03);
        charge.position.z = segment(reload, 0.06, 0.14) * (1 - segment(reload, 0.84, 0.88)) * 0.07;
      }
    };
  };

  FPS.viewmodels.stg = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.046, [[-0.19, 0.03], [-0.19, -0.028], [-0.17, -0.036], [0.125, -0.038], [0.152, -0.022], [0.152, 0.026], [0.13, 0.038], [-0.178, 0.038]], { b: 0.01 });
    plate(group, STEEL, 0.039, [[-0.16, -0.03], [-0.16, -0.058], [-0.066, -0.058], [-0.052, -0.05], [0.105, -0.05], [0.135, -0.03]]);
    box(group, DARK, 0.0475, 0.005, 0.28, 0, 0.012, -0.02);
    plate(group, STEEL, 0.041, [[-0.185, 0.026], [-0.185, -0.022], [-0.2, -0.028], [-0.37, -0.022], [-0.385, -0.01], [-0.385, 0.022]], { b: 0.012 });
    for (let i = 0; i < 4; i++) box(group, 0x0b0c0e, 0.0425, 0.009, 0.026, 0, -0.002, -0.225 - i * 0.041);
    tube(group, DARK, 0.0105, 0.26, 0, 0.004, -0.49);
    tube(group, DARK, 0.0115, 0.32, 0, 0.034, -0.34);
    plate(group, DARK, 0.022, [[-0.475, 0.046], [-0.475, -0.008], [-0.53, -0.008], [-0.526, 0.036], [-0.515, 0.048]]);
    tube(group, DARK, 0.0135, 0.022, 0, 0.004, -0.606);
    bore(group, 0.007, 0.004, -0.62);
    plate(group, WOOD, 0.041, [[0.148, 0.022], [0.148, -0.036], [0.19, -0.046], [0.33, -0.104], [0.37, -0.112], [0.378, -0.104], [0.378, -0.002], [0.22, 0.016]], { b: 0.01 });
    plate(group, DARK, 0.044, [[0.374, 0.002], [0.386, 0.0], [0.388, -0.108], [0.374, -0.114]], { b: 0.003 });
    grip(group, WOOD, -0.036, 0.09, { w: 0.036, d: 0.044, h: 0.108 });
    guard(group, DARK, -0.048, -0.024, 0.06);
    for (const [y, z] of [[-0.036, 0.0], [-0.036, 0.076], [-0.044, -0.144]]) pin(group, 0x6b7078, 0.042, y, z);
    const magazine = mag(DARK, { w: 0.028, d: 0.062, y: -0.044, z: -0.113, length: 0.228, tilt: 0.09, bend: 0.4 });
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.034, 0.012, 0.014, -0.036, 0.022, -0.1);
    group.add(charge);
    const sightY = 0.098;
    irons(group, sightY, -0.08, -0.5, { from: 0.038, front: 0.046 });
    hands(group, [0.012, -0.095, 0.1], [-0.015, -0.05, -0.28]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.004, -0.62), ejectPort: anchor(group, 0.035, 0.02, -0.05), hip: V(0.17, -0.165, -0.48), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.bar = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.05, [[-0.2, 0.034], [-0.2, -0.038], [-0.05, -0.042], [0.09, -0.046], [0.15, -0.038], [0.165, -0.014], [0.165, 0.024], [0.14, 0.042], [-0.19, 0.042]], { b: 0.008 });
    plate(group, WALNUT, 0.055, [[-0.195, 0.02], [-0.195, -0.034], [-0.42, -0.034], [-0.445, -0.02], [-0.445, 0.02]], { b: 0.012 });
    for (let i = 0; i < 4; i++) box(group, 0x4a2918, 0.0565, 0.005, 0.18, 0, -0.022 + i * 0.01, -0.32);
    cone(group, STEEL, 0.012, 0.0155, 0.64, 0, 0.018, -0.51);
    tube(group, DARK, 0.0115, 0.24, 0, -0.012, -0.55);
    plate(group, DARK, 0.026, [[-0.63, 0.034], [-0.63, -0.026], [-0.675, -0.026], [-0.67, 0.034]]);
    tube(group, DARK, 0.019, 0.08, 0, 0.018, -0.865);
    bore(group, 0.0125, 0.018, -0.905);
    box(group, DARK, 0.044, 0.018, 0.026, 0, -0.004, -0.825);
    for (const side of [-1, 1]) { tube(group, DARK, 0.0065, 0.3, side * 0.024, -0.018, -0.69, 8); box(group, DARK, 0.022, 0.008, 0.026, side * 0.026, -0.018, -0.545); }
    plate(group, WALNUT, 0.044, [[0.158, 0.018], [0.158, -0.04], [0.2, -0.052], [0.27, -0.062], [0.4, -0.116], [0.416, -0.11], [0.416, 0.006], [0.26, 0.012]], { b: 0.011 });
    plate(group, DARK, 0.047, [[0.412, 0.01], [0.424, 0.008], [0.428, -0.112], [0.412, -0.12]], { b: 0.004 });
    grip(group, WALNUT, -0.038, 0.12, { w: 0.036, h: 0.108 });
    guard(group, DARK, -0.044, 0.006, 0.09);
    box(group, BLACK, 0.004, 0.024, 0.07, 0.0245, 0.018, -0.05);
    for (const [y, z] of [[-0.026, -0.16], [-0.03, 0.04], [0.0, 0.13]]) pin(group, 0x6b7078, 0.052, y, z);
    const magazine = mag(DARK, { w: 0.03, d: 0.078, y: -0.036, z: -0.1, length: 0.15 });
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.028, 0.014, 0.022, -0.036, 0.02, -0.06);
    group.add(charge);
    const sightY = 0.1;
    irons(group, sightY, -0.04, -0.8, { from: 0.042, front: 0.03 });
    hands(group, [0.012, -0.095, 0.13], [-0.015, -0.06, -0.32]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.018, -0.91), ejectPort: anchor(group, 0.036, 0.02, -0.04), hip: V(0.18, -0.175, -0.48), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.mp40 = () => {
    const group = new THREE.Group();
    tube(group, DARK, 0.0225, 0.33, 0, 0.012, -0.025, 18);
    tube(group, STEEL, 0.0245, 0.024, 0, 0.012, 0.13, 18);
    cone(group, STEEL, 0.018, 0.0235, 0.03, 0, 0.012, -0.2, 18);
    plate(group, BAKELITE, 0.036, [[-0.165, 0.0], [-0.165, -0.03], [-0.1, -0.038], [0.1, -0.044], [0.142, -0.028], [0.152, 0]], { b: 0.007 });
    plate(group, STEEL, 0.031, [[-0.148, 0.004], [-0.148, -0.064], [-0.094, -0.064], [-0.09, 0.004]]);
    cone(group, STEEL, 0.0105, 0.0135, 0.21, 0, 0.012, -0.31);
    tube(group, DARK, 0.0135, 0.016, 0, 0.012, -0.41);
    bore(group, 0.0065, 0.012, -0.42);
    plate(group, BAKELITE, 0.012, [[-0.21, 0.006], [-0.21, -0.018], [-0.35, -0.014], [-0.372, -0.004], [-0.36, 0.006]], { b: 0.003 });   // Auflageschiene
    grip(group, BAKELITE, -0.034, 0.104, { w: 0.033, d: 0.042, h: 0.108 });
    guard(group, DARK, -0.04, -0.012, 0.076);
    for (const side of [-1, 1]) plate(group, STEEL, 0.006, [[0.12, -0.012], [0.12, -0.03], [0.39, -0.036], [0.39, -0.022]], { b: 0.0015, x: side * 0.0195 });
    pin(group, DARK, 0.048, -0.02, 0.13, 0.011);
    plate(group, STEEL, 0.042, [[0.384, 0.016], [0.392, 0.018], [0.402, -0.086], [0.392, -0.09], [0.38, -0.05]], { b: 0.003 });
    const magazine = mag(STEEL, { w: 0.022, d: 0.034, y: -0.05, z: -0.12, length: 0.18 });
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.011, 0.012, -0.034, 0.018, -0.04);
    group.add(charge);
    const sightY = 0.078;
    irons(group, sightY, -0.06, -0.39, { from: 0.032, front: 0.022 });
    hands(group, [0.012, -0.09, 0.11], [-0.012, -0.12, -0.13]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.012, -0.42), ejectPort: anchor(group, 0.03, 0.02, -0.06), hip: V(0.16, -0.155, -0.46), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.thompson = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.041, [[-0.172, 0.03], [-0.172, -0.026], [0.12, -0.03], [0.158, -0.016], [0.174, 0.008], [0.172, 0.026], [0.155, 0.038], [-0.162, 0.038]], { b: 0.007 });
    plate(group, STEEL, 0.035, [[-0.115, -0.024], [-0.115, -0.046], [0.108, -0.048], [0.145, -0.024]]);
    cone(group, STEEL, 0.0115, 0.0155, 0.24, 0, 0.018, -0.29);
    for (let i = 0; i < 10; i++) tube(group, DARK, 0.0185, 0.005, 0, 0.018, -0.185 - i * 0.0135);   // Kühlrippen
    tube(group, DARK, 0.0165, 0.06, 0, 0.018, -0.42);
    for (let i = 0; i < 3; i++) box(group, 0x0b0c0e, 0.02, 0.004, 0.006, 0, 0.034, -0.41 - i * 0.012);
    bore(group, 0.0085, 0.018, -0.45);
    plate(group, WALNUT, 0.047, [[-0.165, 0.008], [-0.165, -0.026], [-0.19, -0.038], [-0.32, -0.034], [-0.35, -0.016], [-0.35, 0.006]], { b: 0.012 });
    grip(group, WALNUT, -0.036, 0.084, { w: 0.036, d: 0.044, h: 0.108 });
    guard(group, DARK, -0.046, -0.034, 0.054);
    plate(group, WALNUT, 0.042, [[0.155, 0.01], [0.15, -0.026], [0.2, -0.05], [0.395, -0.134], [0.41, -0.13], [0.41, -0.024], [0.24, 0.0]], { b: 0.011 });
    plate(group, DARK, 0.045, [[0.406, -0.02], [0.418, -0.022], [0.422, -0.132], [0.406, -0.138]], { b: 0.004 });
    for (const [y, z] of [[-0.036, -0.02], [-0.036, 0.09], [0.0, 0.14]]) pin(group, 0x6b7078, 0.043, y, z);
    const magazine = mag(DARK, { w: 0.022, d: 0.044, y: -0.036, z: -0.08, length: 0.175 });
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.032, 0.012, 0.016, 0.034, 0.026, -0.06);
    group.add(charge);
    const sightY = 0.09;
    irons(group, sightY, -0.04, -0.4, { from: 0.038, front: 0.032 });
    hands(group, [0.012, -0.09, 0.09], [-0.015, -0.055, -0.27]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.018, -0.45), ejectPort: anchor(group, 0.032, 0.03, -0.04), hip: V(0.17, -0.16, -0.46), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.luger = () => {
    const group = new THREE.Group();
    const back = [[0.1, -0.126], [0.106, -0.112], [0.092, -0.076], [0.07, -0.034], [0.078, -0.006], [0.07, 0.01]];
    plate(group, DARK, 0.029, [[-0.1, 0.01], [-0.1, -0.01], [-0.09, -0.018], [-0.02, -0.022], [0.004, -0.026], [0.016, -0.056], [0.034, -0.096], [0.046, -0.128], ...back], { b: 0.005 });
    plate(group, WALNUT, 0.036, [[0.018, -0.032], [0.028, -0.062], [0.044, -0.098], [0.052, -0.12], [0.094, -0.118], [0.082, -0.078], [0.062, -0.036]], { b: 0.007 });
    guard(group, DARK, -0.018, -0.062, 0.014, 0.036);
    tube(group, DARK, 0.0135, 0.06, 0, 0.018, -0.075, 16);
    cone(group, STEEL, 0.008, 0.0115, 0.12, 0, 0.018, -0.165);
    tube(group, STEEL, 0.0095, 0.014, 0, 0.018, -0.22);
    bore(group, 0.0055, 0.018, -0.228);
    plate(group, DARK, 0.026, [[-0.05, 0.006], [-0.05, 0.026], [0.04, 0.022], [0.07, 0.006]], { b: 0.003 });
    const slide = new THREE.Group();   // Kniegelenk
    plate(slide, STEEL, 0.02, [[-0.045, 0.02], [-0.045, 0.034], [0.03, 0.036], [0.06, 0.026], [0.062, 0.014]], { b: 0.003 });
    for (const side of [-1, 1]) { const knob = tube(slide, STEEL, 0.0125, 0.009, side * 0.0165, 0.029, 0.026, 14); knob.rotation.set(0, 0, Math.PI / 2); }
    group.add(slide);
    const magazine = mag(BLACK, { w: 0.02, d: 0.03, y: -0.03, z: 0.032, length: 0.108, tilt: -0.42 });
    group.add(magazine);
    const sightY = 0.054;
    irons(group, sightY, 0.052, -0.215, { gap: 0.007, post: 0.004, from: 0.03, front: 0.026, ears: false });
    arm(group, [0.01, -0.078, 0.05], [0.2, -0.42, 0.42]);
    arm(group, [-0.032, -0.088, 0.03], [-0.25, -0.42, 0.32]);
    return {
      group, parts: { magazine }, muzzle: anchor(group, 0, 0.018, -0.235), ejectPort: anchor(group, 0.0, 0.05, 0.0), hip: V(0.15, -0.13, -0.48), ads: V(0, -sightY, -0.38),
      animate({ reload, ammo, sinceShot }) {
        magazine.position.y = -segment(reload, 0.16, 0.32) * (1 - segment(reload, 0.5, 0.66)) * 0.3;
        const open = ammo === 0 && !(reload > 0.82) ? 1 : 1 - segment(sinceShot, 0, 0.11);
        slide.position.set(0, open * 0.03, open * 0.03);
        slide.rotation.x = -open * 0.5;
      }
    };
  };

  // ---------- MAYHEM ----------
  FPS.viewmodels.blunder = () => {
    const group = new THREE.Group();
    box(group, WOOD, 0.056, 0.06, 0.42, 0, -0.026, -0.08);
    tube(group, BRASS, 0.026, 0.42, 0, 0.022, -0.26, 10);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.028, 0.18, 14, 1, true).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: BRASS, metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide, flatShading: true }));
    horn.position.set(0, 0.022, -0.55);
    group.add(horn);
    box(group, WOOD, 0.048, 0.08, 0.16, 0, -0.055, 0.17, 0.3);
    box(group, WOOD, 0.05, 0.12, 0.12, 0, -0.1, 0.28, 0.12);
    const hammer = new THREE.Group();
    hammer.position.set(0.034, 0.02, 0.05);
    box(hammer, STEEL, 0.012, 0.055, 0.016, 0, 0.028, 0);
    group.add(hammer);
    const spoon = new THREE.Group();   // Munition: Besteck
    box(spoon, 0xc9d2da, 0.006, 0.006, 0.12, 0, 0, 0);
    box(spoon, 0xc9d2da, 0.026, 0.008, 0.036, 0, 0, -0.07);
    group.add(spoon);
    hands(group, [0.012, -0.08, 0.14], [-0.015, -0.06, -0.2]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.022, -0.65), ejectPort: anchor(group, 0.04, 0.03, 0), hip: V(0.17, -0.16, -0.46), ads: V(0.02, -0.11, -0.32),
      reloadCues: [[0.3, 'shellsIn'], [0.55, 'shellsIn'], [0.88, 'charge']],
      animate({ reload, sinceShot }) {
        hammer.rotation.x = reload > 0 ? 0.7 * segment(reload, 0.8, 0.9) : sinceShot < 0.2 ? 0 : 0.7;
        spoon.visible = reload > 0.1 && reload < 0.75;
        spoon.position.set(0, 0.03, -0.95 + ((reload * 4) % 1) * 0.4);
      }
    };
  };

  FPS.viewmodels.tesla = () => {
    const group = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ color: 0x7fe8ff });
    box(group, 0x4a3a30, 0.07, 0.09, 0.32, 0, -0.01, 0.04);
    box(group, BRASS, 0.074, 0.02, 0.3, 0, 0.04, 0.04);
    tube(group, 0xb8693a, 0.022, 0.5, 0, 0.01, -0.3, 9);
    for (let i = 0; i < 6; i++) { const coil = new THREE.Mesh(new THREE.TorusGeometry(0.048 - i * 0.003, 0.009, 6, 14), FPS.util.flat(0xb8693a)); coil.position.set(0, 0.01, -0.18 - i * 0.055); group.add(coil); }
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 1), glow);
    ball.position.set(0, 0.01, -0.58);
    group.add(ball);
    const jars = [-0.05, 0.05].map((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 9), glow); m.position.set(x, 0.03, -0.1); group.add(m); return m; });
    box(group, WOOD, 0.044, 0.11, 0.05, 0, -0.1, 0.1, 0.28);
    box(group, WOOD, 0.05, 0.1, 0.14, 0, -0.03, 0.28, 0.1);
    hands(group, [0.012, -0.1, 0.11], [-0.03, -0.06, -0.2]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.01, -0.62), ejectPort: anchor(group, 0.04, 0.03, 0), hip: V(0.18, -0.17, -0.46), ads: V(0.02, -0.12, -0.32),
      animate({ reload, sinceShot }) {
        ball.scale.setScalar(1 + 0.6 * Math.max(0, 1 - sinceShot * 6) * Math.random());
        for (const jar of jars) jar.scale.y = reload > 0 ? 0.2 + 0.8 * reload : 1;
      }
    };
  };
})();
