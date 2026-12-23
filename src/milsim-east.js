// Ego-Modelle, fünfter Teil: PPSh-41, SWD, PKM, Armbrust und abgesägte Flinte (REALISTIC) – dazu Eisstrahler und Staubsauger (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, plate, cone, bore, pin, hider, grip, guard, rings, anchor, arm } = FPS.viewmodelKit;
  const { irons, mag, hands } = FPS.milsimKit;
  const STEEL = 0x3c4046, DARK = 0x2a2d31, BLACK = 0x17191e, POLY = 0x202226, WOOD = 0x8a4a28, WALNUT = 0x5e3520, OLIVE = 0x4c5a35, ICE = 0x9fe8ff, RED = 0xc0392b;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  FPS.viewmodels.ppsh = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.041, [[-0.18, 0.036], [-0.18, -0.008], [0.1, -0.008], [0.126, 0.006], [0.126, 0.03], [0.108, 0.046], [-0.17, 0.046]], { b: 0.012 });
    plate(group, STEEL, 0.039, [[-0.175, 0.034], [-0.175, -0.004], [-0.43, -0.008], [-0.468, 0.024], [-0.456, 0.044], [-0.185, 0.042]], { b: 0.011 });   // Laufmantel, vorn schräg
    for (let i = 0; i < 5; i++) {
      box(group, 0x0b0c0e, 0.0405, 0.012, 0.032, 0, 0.02, -0.21 - i * 0.045);
      box(group, 0x0b0c0e, 0.012, 0.004, 0.032, 0, 0.0425, -0.21 - i * 0.045);
    }
    tube(group, DARK, 0.0095, 0.05, 0, 0.014, -0.455);
    bore(group, 0.006, 0.014, -0.48);
    plate(group, WOOD, 0.043, [[-0.175, 0.002], [-0.18, -0.026], [-0.16, -0.036], [0.0, -0.046], [0.1, -0.042], [0.145, -0.05], [0.19, -0.07], [0.375, -0.138], [0.39, -0.134], [0.386, -0.022], [0.22, -0.006], [0.13, 0.008]], { b: 0.011 });
    plate(group, DARK, 0.046, [[0.384, -0.018], [0.396, -0.02], [0.4, -0.136], [0.386, -0.142]], { b: 0.004 });
    guard(group, DARK, -0.042, 0.006, 0.09);
    const magazine = new THREE.Group();
    tube(magazine, DARK, 0.071, 0.044, 0, -0.1, -0.12, 26);
    for (const z of [-0.142, -0.098]) tube(magazine, STEEL, 0.0735, 0.007, 0, -0.1, z, 26);
    tube(magazine, STEEL, 0.02, 0.054, 0, -0.1, -0.12, 14);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; tube(magazine, BLACK, 0.006, 0.0465, Math.cos(a) * 0.05, -0.1 + Math.sin(a) * 0.05, -0.12, 8); }
    box(magazine, STEEL, 0.03, 0.03, 0.042, 0, -0.03, -0.12);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.012, 0.016, 0.034, 0.02, -0.06);
    group.add(charge);
    const sightY = 0.076;
    irons(group, sightY, -0.1, -0.42, { from: 0.045, front: 0.042 });
    hands(group, [0.012, -0.075, 0.13], [-0.03, -0.09, -0.06]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.014, -0.48), ejectPort: anchor(group, 0.02, 0.05, -0.08), hip: V(0.17, -0.155, -0.46), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.svd = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.045, [[-0.21, 0.026], [-0.21, -0.026], [-0.19, -0.034], [0.1, -0.036], [0.132, -0.022], [0.132, 0.024]]);
    plate(group, DARK, 0.041, [[-0.17, 0.02], [-0.165, 0.042], [-0.15, 0.049], [0.085, 0.05], [0.115, 0.036], [0.13, 0.02]], { b: 0.011 });
    plate(group, WOOD, 0.049, [[-0.2, 0.034], [-0.2, -0.014], [-0.24, -0.024], [-0.43, -0.018], [-0.466, -0.004], [-0.466, 0.026], [-0.45, 0.036]], { b: 0.012 });
    for (let i = 0; i < 6; i++) box(group, 0x0b0c0e, 0.0505, 0.009, 0.024, 0, 0.018, -0.25 - i * 0.034);
    tube(group, DARK, 0.0085, 0.16, 0, 0.034, -0.53);
    plate(group, DARK, 0.024, [[-0.6, 0.046], [-0.6, -0.002], [-0.64, -0.002], [-0.635, 0.044]]);
    cone(group, DARK, 0.0095, 0.0115, 0.46, 0, 0.012, -0.69);
    plate(group, BLACK, 0.014, [[-0.86, 0.006], [-0.87, 0.05], [-0.885, 0.05], [-0.9, 0.006]], { b: 0.002 });   // Kornträger
    hider(group, BLACK, 0.012, -0.96, { r: 0.0145, length: 0.095 });
    // Skelettschaft aus Holz mit Griff
    plate(group, WOOD, 0.038, [
      [0.12, 0.016], [0.118, -0.034], [0.112, -0.05], [0.116, -0.09], [0.13, -0.138], [0.172, -0.138], [0.172, -0.104], [0.22, -0.108], [0.352, -0.138], [0.368, -0.132], [0.37, 0.0], [0.24, 0.008], [0.16, 0.016]
    ], { b: 0.009, hole: [[0.166, -0.032], [0.168, -0.078], [0.22, -0.082], [0.338, -0.106], [0.338, -0.028], [0.2, -0.02]] });
    plate(group, BLACK, 0.042, [[0.366, 0.004], [0.382, 0.0], [0.384, -0.13], [0.366, -0.138]], { b: 0.005 });
    plate(group, BLACK, 0.034, [[0.2, 0.004], [0.21, 0.026], [0.31, 0.024], [0.32, 0]], { b: 0.007 });   // Wangenauflage
    guard(group, DARK, -0.034, 0.03, 0.116);
    for (const [y, z] of [[-0.018, -0.17], [-0.02, 0.03], [-0.02, 0.1]]) pin(group, 0x6b7078, 0.047, y, z);
    const magazine = mag(DARK, { w: 0.03, d: 0.076, y: -0.026, z: -0.105, length: 0.112, tilt: 0.05, bend: 0.12 });
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.032, 0.013, 0.018, 0.034, 0.018, -0.08);
    group.add(charge);
    const scopeY = 0.112, optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    box(group, BLACK, 0.02, 0.012, 0.22, 0, 0.052, -0.07);
    rings(group, STEEL, scopeY, 0.056, -0.14, 0);
    hands(group, [0.012, -0.09, 0.12], [-0.015, -0.045, -0.34]);
    return { group, parts: { magazine, charge }, optic, muzzle: anchor(group, 0, 0.012, -1.01), ejectPort: anchor(group, 0.036, 0.02, -0.06), hip: V(0.18, -0.18, -0.54), ads: V(0, -scopeY, -0.25) };
  };

  FPS.viewmodels.pkm = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.053, [[-0.215, 0.038], [-0.215, -0.034], [-0.2, -0.042], [0.14, -0.048], [0.172, -0.032], [0.172, 0.036]]);
    plate(group, DARK, 0.05, [[-0.205, 0.032], [-0.2, 0.056], [-0.185, 0.064], [0.08, 0.068], [0.115, 0.052], [0.13, 0.032]], { b: 0.01 });
    for (const z of [-0.14, -0.04, 0.05]) box(group, STEEL, 0.0515, 0.018, 0.007, 0, 0.05, z);
    cone(group, STEEL, 0.0145, 0.018, 0.53, 0, 0.014, -0.465);
    for (const side of [-1, 1]) box(group, DARK, 0.004, 0.008, 0.26, side * 0.015, 0.014, -0.4);
    tube(group, DARK, 0.0115, 0.36, 0, -0.022, -0.38);
    plate(group, DARK, 0.03, [[-0.545, 0.032], [-0.545, -0.036], [-0.59, -0.036], [-0.585, 0.032]]);
    cone(group, BLACK, 0.0225, 0.0165, 0.075, 0, 0.014, -0.762);
    bore(group, 0.0155, 0.014, -0.8);
    box(group, DARK, 0.05, 0.02, 0.026, 0, -0.036, -0.57);
    for (const side of [-1, 1]) { tube(group, DARK, 0.0065, 0.28, side * 0.022, -0.042, -0.43, 8); box(group, DARK, 0.018, 0.01, 0.024, side * 0.022, -0.042, -0.29); }
    plate(group, WOOD, 0.042, [[0.168, 0.03], [0.168, -0.028], [0.2, -0.05], [0.235, -0.096], [0.355, -0.112], [0.372, -0.106], [0.372, 0.02], [0.24, 0.026]], { b: 0.01, hole: [[0.21, -0.008], [0.25, -0.07], [0.34, -0.082], [0.34, -0.006]] });   // Skelettschaft
    plate(group, DARK, 0.046, [[0.368, 0.026], [0.382, 0.022], [0.384, -0.106], [0.368, -0.114]], { b: 0.004 });
    grip(group, WOOD, -0.042, 0.124, { w: 0.036, h: 0.11 });
    guard(group, DARK, -0.046, 0.012, 0.092);
    for (const [y, z] of [[-0.028, -0.18], [-0.03, 0.03], [-0.01, 0.15]]) pin(group, 0x6b7078, 0.055, y, z);
    const magazine = new THREE.Group();
    plate(magazine, OLIVE, 0.086, [[-0.165, -0.046], [-0.168, -0.17], [-0.158, -0.18], [-0.002, -0.18], [0.008, -0.17], [0.006, -0.046]], { b: 0.007, x: 0.02 });
    for (const y of [-0.08, -0.14]) plate(magazine, 0x3e4a2b, 0.0885, [[-0.15, y + 0.005], [-0.15, y - 0.005], [-0.01, y - 0.005], [-0.01, y + 0.005]], { b: 0.001, x: 0.02 });
    box(magazine, BLACK, 0.09, 0.012, 0.176, 0.02, -0.05, -0.08);
    for (let i = 0; i < 5; i++) tube(magazine, 0xe0b04a, 0.007, 0.07, 0.044 + i * 0.001, -0.045 + i * 0.013, -0.08, 10);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.014, 0.026, 0.04, 0.0, 0.06);
    group.add(charge);
    const sightY = 0.112;
    irons(group, sightY, -0.12, -0.7, { from: 0.066, front: 0.028 });
    hands(group, [0.012, -0.1, 0.13], [-0.03, -0.09, 0.26]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.014, -0.8), ejectPort: anchor(group, -0.04, 0.0, -0.06), hip: V(0.18, -0.19, -0.48), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.crossbow = () => {
    const group = new THREE.Group();
    plate(group, POLY, 0.044, [[-0.43, -0.004], [-0.43, -0.036], [-0.36, -0.05], [-0.18, -0.05], [-0.15, -0.058], [0.1, -0.058], [0.16, -0.046], [0.2, -0.05], [0.26, -0.098], [0.318, -0.104], [0.318, 0.004], [0.24, 0.006], [0.19, -0.006]], { b: 0.009 });
    plate(group, BLACK, 0.05, [[0.314, 0.012], [0.334, 0.008], [0.336, -0.098], [0.314, -0.108]], { b: 0.006 });
    box(group, DARK, 0.026, 0.012, 0.44, 0, 0.0, -0.22);
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.0455, 0.02, 0.007, 0, -0.032, -0.2 - i * 0.03);
    plate(group, DARK, 0.034, [[-0.02, 0.0], [-0.012, 0.022], [0.05, 0.024], [0.075, 0.0]], { b: 0.004 });   // Schlossgehäuse
    grip(group, POLY, -0.05, 0.088, { h: 0.105 });
    guard(group, BLACK, -0.056, -0.028, 0.054);
    box(group, STEEL, 0.07, 0.03, 0.05, 0, -0.022, -0.42);
    for (const s of [-1, 1]) {   // Wurfarme
      for (const y of [-0.012, -0.028]) box(group, OLIVE, 0.21, 0.009, 0.028, s * 0.125, y, -0.395, 0, s * -0.42);
      const wheel = tube(group, STEEL, 0.021, 0.012, s * 0.218, -0.02, -0.352, 14);
      wheel.rotation.x = 0;
      const axle = tube(group, BLACK, 0.007, 0.03, s * 0.218, -0.02, -0.352, 8);
      axle.rotation.x = 0;
    }
    for (const s of [-1, 1]) box(group, STEEL, 0.009, 0.01, 0.075, s * 0.03, -0.026, -0.47);   // Fußbügel
    box(group, STEEL, 0.069, 0.01, 0.01, 0, -0.026, -0.505);
    const strings = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.004), FPS.util.flat(0xd9d2c0)); m.userData.side = s; group.add(m); return m; });
    const magazine = new THREE.Group();   // der Bolzen
    tube(magazine, 0x2f3338, 0.0055, 0.4, 0, 0, 0);
    cone(magazine, STEEL, 0.001, 0.0085, 0.04, 0, 0, -0.215, 6);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; box(magazine, 0xd9662b, 0.012, 0.002, 0.05, Math.cos(a) * 0.01, Math.sin(a) * 0.01, 0.17, 0, 0, a); }
    group.add(magazine);
    const sightY = 0.074;
    irons(group, sightY, 0.02, -0.42, { from: 0.022, front: 0.004 });
    hands(group, [0.012, -0.1, 0.09], [-0.015, -0.06, -0.24]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.014, -0.5), ejectPort: anchor(group, 0.03, 0.02, 0), hip: V(0.17, -0.16, -0.46), ads: V(0, -sightY, -0.3),
      reloadCues: [[0.12, 'cloth'], [0.46, 'magIn'], [0.84, 'boltClose']],
      animate({ reload, ammo, sinceShot }) {
        const drawn = reload > 0 ? segment(reload, 0.12, 0.46) : ammo ? 1 : 0;
        const nock = -0.34 + drawn * 0.36;   // Mitte der Sehne
        for (const m of strings) {
          const s = m.userData.side, dx = s * 0.218, dz = -0.35 - nock;
          m.position.set(dx / 2, 0.002, nock + dz / 2 + (reload > 0 || ammo ? 0 : Math.sin(sinceShot * 90) * 0.012 * Math.exp(-sinceShot * 9)));
          m.scale.x = Math.hypot(dx, dz);
          m.rotation.y = -Math.atan2(dz, dx);
        }
        magazine.visible = ammo > 0 || reload > 0.55;
        magazine.position.set(0, 0.014 + (1 - segment(reload, 0.58, 0.8)) * (ammo ? 0 : 0.16), -0.18);
      }
    };
  };

  FPS.viewmodels.coach = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.047, [[-0.054, 0.018], [-0.054, -0.032], [0.045, -0.036], [0.076, -0.024], [0.078, 0.004], [0.05, 0.024]], { b: 0.007 });
    plate(group, WALNUT, 0.036, [[0.056, 0.012], [0.05, -0.032], [0.062, -0.052], [0.076, -0.09], [0.092, -0.122], [0.126, -0.12], [0.134, -0.1], [0.116, -0.06], [0.1, -0.02], [0.084, 0.004]], { b: 0.011 });
    guard(group, BLACK, -0.034, -0.036, 0.05);
    pin(group, 0x6b7078, 0.049, -0.018, -0.04, 0.006);
    const barrels = new THREE.Group();
    barrels.position.set(0, -0.014, -0.05);
    for (const s of [-1, 1]) {
      tube(barrels, DARK, 0.016, 0.24, s * 0.0165, 0.026, -0.12, 18);
      bore(barrels, 0.0125, 0.026, -0.24, s * 0.0165);
    }
    box(barrels, DARK, 0.008, 0.008, 0.24, 0, 0.039, -0.12);            // Laufschiene
    plate(barrels, WALNUT, 0.05, [[-0.012, 0.014], [-0.012, -0.018], [-0.12, -0.018], [-0.152, -0.002], [-0.155, 0.014]], { b: 0.01 });
    box(barrels, 0xe0b04a, 0.006, 0.01, 0.006, 0, 0.047, -0.23);
    group.add(barrels);
    const shells = new THREE.Group();
    for (const s of [-1, 1]) tube(shells, RED, 0.012, 0.05, s * 0.0165, 0, 0);
    group.add(shells);
    const hammers = new THREE.Group();
    for (const s of [-1, 1]) plate(hammers, BLACK, 0.008, [[0.03, 0.01], [0.036, 0.03], [0.054, 0.042], [0.062, 0.04], [0.052, 0.026], [0.056, 0.01]], { b: 0.0015, x: s * 0.017 });
    group.add(hammers);
    const sightY = 0.044;
    hands(group, [0.01, -0.075, 0.1], [-0.015, -0.04, -0.13]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.012, -0.3), ejectPort: anchor(group, 0, 0.03, -0.02), hip: V(0.15, -0.13, -0.46), ads: V(0, -sightY, -0.36),
      reloadCues: [[0.14, 'breakOpen'], [0.6, 'shellsIn'], [0.86, 'breakClose']],
      animate({ reload }) {
        const open = segment(reload, 0.08, 0.2) * (1 - segment(reload, 0.78, 0.88));
        barrels.rotation.x = -open * 0.7;
        shells.visible = reload > 0.34 && reload < 0.7;
        shells.position.set(0, 0.03 + (1 - segment(reload, 0.36, 0.62)) * 0.12, 0.02 - segment(reload, 0.5, 0.66) * 0.07);
      }
    };
  };

  FPS.viewmodels.cryo = () => {
    const group = new THREE.Group();
    box(group, 0xd9dfe4, 0.09, 0.1, 0.34, 0, 0, 0.02);
    box(group, 0x3a78a8, 0.094, 0.03, 0.3, 0, -0.02, 0.02);
    tube(group, STEEL, 0.03, 0.3, 0, 0.01, -0.28, 8);
    for (let i = 0; i < 5; i++) tube(group, ICE, 0.046 - i * 0.003, 0.014, 0, 0.01, -0.2 - i * 0.05, 10);
    tube(group, 0xd9dfe4, 0.04, 0.05, 0, 0.01, -0.45, 10);
    box(group, BLACK, 0.044, 0.12, 0.05, 0, -0.1, 0.12, 0.3);
    const magazine = new THREE.Group();   // Kältetank
    tube(magazine, 0x3a78a8, 0.045, 0.2, 0, 0.1, 0.02, 10);
    tube(magazine, 0xd9dfe4, 0.03, 0.03, 0, 0.1, 0.13, 10);
    group.add(magazine);
    hands(group, [0.012, -0.11, 0.12], [-0.015, -0.06, -0.24]);
    return { group, parts: { magazine }, muzzle: anchor(group, 0, 0.01, -0.5), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.18, -0.2, -0.5), ads: V(0.02, -0.21, -0.48), reloadCues: [[0.2, 'hiss'], [0.8, 'magIn']] };
  };

  FPS.viewmodels.vacuum = () => {
    const group = new THREE.Group();
    tube(group, 0xd94f8a, 0.085, 0.22, 0, 0, 0.1, 12);
    tube(group, 0xf4f0e6, 0.088, 0.03, 0, 0, 0.04, 12);
    tube(group, BLACK, 0.06, 0.03, 0, 0, 0.225, 12);
    for (let i = 0; i < 7; i++) tube(group, i % 2 ? DARK : 0x4a515e, 0.034, 0.04, 0, 0, -0.03 - i * 0.04, 8);
    tube(group, 0xf4f0e6, 0.03, 0.14, 0, 0, -0.36, 8);
    box(group, 0xd94f8a, 0.24, 0.06, 0.09, 0, 0, -0.46);
    box(group, BLACK, 0.2, 0.04, 0.01, 0, 0, -0.506);
    box(group, BLACK, 0.028, 0.03, 0.17, 0, 0.12, 0.1);
    for (const z of [0.03, 0.17]) box(group, BLACK, 0.026, 0.05, 0.026, 0, 0.095, z);
    const bag = new THREE.Group();
    bag.position.set(0, -0.1, 0.12);
    box(bag, 0x6a5a48, 0.12, 0.12, 0.16, 0, 0, 0);
    group.add(bag);
    arm(group, [0, 0.12, 0.1], [0.3, -0.36, 0.4]);
    arm(group, [-0.012, -0.05, -0.3], [-0.27, -0.42, 0.05]);
    return { group, parts: {}, muzzle: anchor(group, 0, 0, -0.52), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.2, -0.27, -0.52), ads: V(0.02, -0.27, -0.5), reloadCues: [[0.2, 'hiss'], [0.8, 'charge']],
      animate({ sinceShot, time }) { bag.scale.setScalar(1 + (sinceShot < 0.15 ? 0.14 + Math.sin(time * 50) * 0.04 : 0)); } };
  };
})();
