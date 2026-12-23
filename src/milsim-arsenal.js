// Ego-Modelle, zweiter Teil: SCAR-H, Kar98k, P90, M79, Revolver und Glock 18 (REALISTIC),
// dazu Minigun, Flammenwerfer, Hühnerkanone, M32 und Mini-Atombombe (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment, flat } = FPS.util;
  const { box, tube, plate, cone, bore, pin, hider, grip, guard, rail, anchor, arm } = FPS.viewmodelKit;
  const { irons, ring, mag, pistolSlide, pistolFrame } = FPS.milsimKit;

  const STEEL = 0x3c4046;
  const DARK = 0x2a2d31;
  const BLACK = 0x17191e;
  const POLY = 0x202226;
  const WOOD = 0x7a4528;
  const TAN = 0xa8936a;
  const OLIVE = 0x4c5a35;
  const BRASS = 0xe0b04a;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mesh = (parent, geometry, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, flat(color));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const drop = (reload) => segment(reload, 0.16, 0.34) * (1 - segment(reload, 0.48, 0.66));

  // ---------- SCAR-H ----------
  FPS.viewmodels.scar = () => {
    const group = new THREE.Group();
    plate(group, TAN, 0.054, [[-0.345, 0.046], [-0.345, -0.016], [-0.33, -0.026], [0.1, -0.028], [0.128, -0.012], [0.128, 0.046], [0.114, 0.054], [-0.33, 0.054]], { b: 0.009 });
    rail(group, BLACK, 0.052, -0.34, 0.11);
    plate(group, POLY, 0.045, [[-0.162, -0.022], [-0.162, -0.062], [-0.062, -0.066], [-0.05, -0.05], [0.074, -0.05], [0.112, -0.022]], { b: 0.006 });
    for (const side of [-1, 1]) {
      box(group, DARK, 0.01, 0.018, 0.17, side * 0.029, 0.004, -0.245);  // Seitenschiene
      for (let i = 0; i < 6; i++) box(group, BLACK, 0.004, 0.02, 0.008, side * 0.0335, 0.004, -0.18 - i * 0.026);
    }
    rail(group, BLACK, -0.037, -0.33, -0.18, 0.024);
    box(group, BLACK, 0.004, 0.022, 0.08, 0.0265, 0.028, -0.06);        // Auswurffenster
    box(group, BLACK, 0.0555, 0.005, 0.2, 0, 0.026, -0.18);             // Schlitz des Spannhebels
    tube(group, BLACK, 0.0125, 0.26, 0, 0.012, -0.46);
    plate(group, BLACK, 0.03, [[-0.35, 0.05], [-0.35, -0.012], [-0.395, -0.012], [-0.388, 0.04], [-0.375, 0.052]]);   // Gasblock
    hider(group, BLACK, 0.012, -0.612, { r: 0.018, length: 0.072 });
    box(group, DARK, 0.048, 0.054, 0.02, 0, 0.012, 0.136);              // Scharnier
    plate(group, TAN, 0.044, [[0.142, 0.042], [0.142, -0.018], [0.18, -0.03], [0.215, -0.086], [0.305, -0.096], [0.318, -0.09], [0.318, 0.034], [0.3, 0.04], [0.28, 0.054], [0.175, 0.054]], { b: 0.01 });
    plate(group, BLACK, 0.0455, [[0.2, -0.024], [0.228, -0.066], [0.29, -0.072], [0.29, -0.024]], { b: 0.002 });
    plate(group, POLY, 0.05, [[0.314, 0.036], [0.334, 0.032], [0.338, -0.09], [0.314, -0.1]], { b: 0.006 });
    grip(group, POLY, -0.044, 0.052, { h: 0.112 });
    guard(group, POLY, -0.048, -0.06, 0.018);
    for (const [y, z] of [[-0.036, 0.0], [-0.036, 0.06], [-0.012, -0.32], [-0.012, 0.11]]) pin(group, 0x6b7078, 0.055, y, z);
    const magazine = mag(STEEL, { w: 0.034, d: 0.08, y: -0.05, z: -0.112, length: 0.148, tilt: 0.05, bend: 0.08 });
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, BLACK, 0.036, 0.013, 0.016, -0.042, 0.026, -0.22);
    group.add(charge);
    const sightY = 0.108;
    irons(group, sightY, 0.03, -0.5, { from: 0.062, front: 0.02 });
    arm(group, [0.012, -0.105, 0.05], [0.22, -0.4, 0.34]);
    arm(group, [-0.015, -0.06, -0.26], [-0.27, -0.42, 0.08]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.012, -0.65), ejectPort: anchor(group, 0.04, 0.02, -0.06), hip: V(0.17, -0.17, -0.52), ads: V(0, -sightY, -0.3) };
  };

  // ---------- Kar98k: Kammerstängel von Hand, Ladestreifen ----------
  FPS.viewmodels.kar = () => {
    const group = new THREE.Group();
    plate(group, WOOD, 0.047, [
      [-0.555, 0.012], [-0.56, -0.012], [-0.54, -0.022], [-0.3, -0.034], [-0.09, -0.046], [0.06, -0.046], [0.115, -0.038], [0.15, -0.054], [0.185, -0.066], [0.36, -0.148], [0.374, -0.144], [0.37, -0.02], [0.2, -0.008], [0.12, 0.006], [0.06, 0.012]
    ], { b: 0.011 });
    plate(group, WOOD, 0.036, [[-0.17, 0.006], [-0.17, 0.032], [-0.18, 0.038], [-0.545, 0.034], [-0.555, 0.006]], { b: 0.012 });
    cone(group, STEEL, 0.0105, 0.014, 0.6, 0, 0.02, -0.5);
    tube(group, STEEL, 0.0125, 0.014, 0, 0.02, -0.79);
    bore(group, 0.0065, 0.02, -0.8);
    tube(group, STEEL, 0.0045, 0.1, 0, -0.006, -0.6, 8);                // Putzstock
    tube(group, DARK, 0.0205, 0.21, 0, 0.018, -0.055, 16);              // Hülse
    box(group, DARK, 0.036, 0.016, 0.03, 0, 0.032, -0.09);
    for (const [z, y] of [[-0.34, -0.036], [-0.53, -0.026]]) plate(group, DARK, 0.051, [[z - 0.008, 0.04], [z - 0.008, y], [z + 0.008, y], [z + 0.008, 0.04]], { b: 0.013 });   // Ringe
    plate(group, DARK, 0.05, [[0.368, -0.018], [0.38, -0.02], [0.386, -0.146], [0.37, -0.15]], { b: 0.004 });
    pin(group, 0x6b7078, 0.049, -0.075, 0.27, 0.009);                   // Schaftscheibe
    box(group, DARK, 0.03, 0.01, 0.13, 0, -0.046, -0.02);
    guard(group, DARK, -0.044, 0.018, 0.096);
    const bolt = new THREE.Group();
    bolt.position.set(0, 0.022, 0.04);
    tube(bolt, STEEL, 0.013, 0.13, 0, 0, 0.02);
    cone(bolt, DARK, 0.0155, 0.011, 0.03, 0, 0, 0.09);
    box(bolt, DARK, 0.005, 0.02, 0.018, 0, 0.014, 0.088);               // Sicherungsflügel
    const handle = new THREE.Group();
    box(handle, STEEL, 0.046, 0.011, 0.012, 0.03, -0.01, 0.03, 0, 0, -0.5);
    mesh(handle, new THREE.SphereGeometry(0.012, 10, 7), STEEL, 0.054, -0.024, 0.03);
    bolt.add(handle);
    group.add(bolt);
    const clip = new THREE.Group();
    for (let i = 0; i < 5; i++) tube(clip, BRASS, 0.006, 0.06, 0, i * 0.013, 0);
    group.add(clip);
    const sightY = 0.066;
    irons(group, sightY, -0.16, -0.77, { gap: 0.009, post: 0.005, from: 0.034, front: 0.03 });
    arm(group, [0.012, -0.07, 0.13], [0.22, -0.4, 0.4]);
    arm(group, [-0.015, -0.06, -0.32], [-0.27, -0.42, 0.05]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.02, -0.81), ejectPort: anchor(group, 0.03, 0.03, 0),
      hip: V(0.17, -0.15, -0.5), ads: V(0, -sightY, -0.22),
      reloadCues: [[0.14, 'boltOpen'], [0.55, 'shellsIn'], [0.88, 'boltClose']],
      animate({ reload, sinceShot }) {
        const cycle = sinceShot < 1.3 && reload === 0;
        const up = reload > 0 ? segment(reload, 0.06, 0.12) * (1 - segment(reload, 0.9, 0.97)) : cycle ? segment(sinceShot, 0.34, 0.46) * (1 - segment(sinceShot, 0.98, 1.08)) : 0;
        const back = reload > 0 ? segment(reload, 0.12, 0.2) * (1 - segment(reload, 0.8, 0.9)) : cycle ? segment(sinceShot, 0.46, 0.62) * (1 - segment(sinceShot, 0.78, 0.96)) : 0;
        handle.rotation.z = up * 1.1;
        bolt.position.z = 0.04 + back * 0.09;
        clip.visible = reload > 0.24 && reload < 0.72;
        clip.position.set(0, 0.17 - segment(reload, 0.24, 0.42) * 0.1 - segment(reload, 0.46, 0.62) * 0.07, -0.03);
      }
    };
  };

  // ---------- P90: Magazin liegt oben längs ----------
  FPS.viewmodels.p90 = () => {
    const group = new THREE.Group();
    // Gehäuse aus einem Stück: Handstütze vorn, Griff und Daumenloch dahinter
    plate(group, POLY, 0.052, [
      [-0.2, 0.026], [-0.21, 0.006], [-0.2, -0.022], [-0.178, -0.04], [-0.176, -0.092], [-0.186, -0.112], [-0.17, -0.126], [-0.05, -0.126], [-0.02, -0.134], [0.03, -0.134], [0.075, -0.116], [0.1, -0.09],
      [0.15, -0.078], [0.25, -0.09], [0.276, -0.082], [0.276, 0.012], [0.25, 0.026]
    ], { b: 0.009, holes: [
      [[-0.146, -0.046], [-0.14, -0.1], [-0.13, -0.108], [-0.062, -0.108], [-0.048, -0.08], [-0.052, -0.046]],
      [[0.006, -0.05], [0.012, -0.094], [0.024, -0.104], [0.05, -0.096], [0.076, -0.066], [0.066, -0.048], [0.03, -0.04]]
    ] });
    plate(group, 0x5a6068, 0.007, [[-0.07, -0.044], [-0.074, -0.062], [-0.08, -0.074], [-0.074, -0.076], [-0.064, -0.062], [-0.06, -0.044]], { b: 0.001 });
    plate(group, DARK, 0.044, [[-0.225, 0.0], [-0.225, 0.046], [-0.21, 0.054], [-0.12, 0.054], [-0.1, 0.03], [-0.1, 0]], { b: 0.007 });
    plate(group, BLACK, 0.056, [[0.272, 0.014], [0.288, 0.01], [0.29, -0.086], [0.272, -0.096]], { b: 0.006 });
    box(group, DARK, 0.0535, 0.006, 0.3, 0, -0.012, 0.06);
    tube(group, STEEL, 0.0115, 0.08, 0, 0.008, -0.255);
    hider(group, BLACK, 0.008, -0.322, { r: 0.015, length: 0.055 });
    const magazine = new THREE.Group();
    plate(magazine, 0x5d5a48, 0.038, [[-0.165, 0.026], [-0.165, 0.046], [-0.15, 0.055], [0.2, 0.058], [0.216, 0.05], [0.216, 0.026]], { b: 0.007 });
    for (let i = 0; i < 12; i++) { const r = tube(magazine, BRASS, 0.0042, 0.026, 0, 0.0555, -0.12 + i * 0.026, 8); r.rotation.set(0, 0, Math.PI / 2); }
    group.add(magazine);
    const sightY = 0.118;
    plate(group, BLACK, 0.02, [[-0.21, 0.048], [-0.18, 0.092], [-0.16, 0.1], [-0.12, 0.1], [-0.11, 0.09], [-0.112, 0.048]], { b: 0.004 });
    ring(group, sightY, -0.14, 0.019);
    FPS.glass.pane(FPS.viewmodelKit.sights(group), 0.032, 0.032, 0, sightY, -0.14, { color: 0xff3b30, style: 'dot' });
    arm(group, [0.012, -0.09, -0.02], [0.22, -0.42, 0.3]);
    arm(group, [-0.015, -0.075, -0.15], [-0.26, -0.42, 0.12]);
    return {
      group, parts: { magazine }, muzzle: anchor(group, 0, 0.008, -0.35), ejectPort: anchor(group, 0, -0.06, 0.12), hip: V(0.16, -0.16, -0.44), ads: V(0, -sightY, -0.2),
      animate({ reload }) { const d = drop(reload); magazine.position.set(-d * 0.18, d * 0.12, d * 0.1); magazine.rotation.y = d * 0.6; }
    };
  };

  // ---------- M79: klappt zum Laden auf ----------
  FPS.viewmodels.m79 = () => {
    const group = new THREE.Group();
    plate(group, STEEL, 0.046, [[-0.05, 0.016], [-0.05, -0.046], [0.05, -0.052], [0.09, -0.036], [0.092, 0.008], [0.06, 0.03], [0.02, 0.036], [-0.02, 0.034]], { b: 0.008 });
    plate(group, WOOD, 0.043, [[0.085, 0.01], [0.085, -0.034], [0.13, -0.052], [0.19, -0.07], [0.345, -0.15], [0.36, -0.146], [0.356, -0.03], [0.2, -0.012]], { b: 0.011 });
    plate(group, BLACK, 0.047, [[0.352, -0.026], [0.372, -0.03], [0.376, -0.148], [0.354, -0.154]], { b: 0.006 });
    guard(group, BLACK, -0.048, 0.0, 0.076);
    box(group, STEEL, 0.012, 0.012, 0.03, 0, 0.036, 0.04);              // Verschlusshebel
    const barrel = new THREE.Group();
    barrel.position.set(0, -0.02, -0.04);
    tube(barrel, DARK, 0.034, 0.34, 0, 0.035, -0.17, 18);
    for (const z of [-0.33, -0.02]) tube(barrel, STEEL, 0.037, 0.018, 0, 0.035, z, 18);
    bore(barrel, 0.027, 0.035, -0.34);
    plate(barrel, WOOD, 0.054, [[-0.035, 0.016], [-0.035, -0.02], [-0.19, -0.018], [-0.225, -0.002], [-0.23, 0.016]], { b: 0.01 });
    plate(barrel, BLACK, 0.006, [[-0.31, 0.066], [-0.32, 0.1], [-0.33, 0.1], [-0.338, 0.066]], { b: 0.001 });
    for (const side of [-1, 1]) box(barrel, BLACK, 0.006, 0.052, 0.01, side * 0.016, 0.09, -0.06);
    box(barrel, BLACK, 0.038, 0.006, 0.01, 0, 0.084, -0.06);
    plate(barrel, BLACK, 0.036, [[-0.09, 0.062], [-0.08, 0.072], [-0.045, 0.072], [-0.035, 0.062]], { b: 0.003 });
    const round = new THREE.Group();
    tube(round, BRASS, 0.026, 0.05, 0, 0.035, 0.03, 14);
    mesh(round, new THREE.SphereGeometry(0.026, 12, 8), OLIVE, 0, 0.035, 0.0);
    barrel.add(round);
    group.add(barrel);
    const sightY = 0.085;
    arm(group, [0.012, -0.07, 0.1], [0.22, -0.4, 0.38]);
    const left = new THREE.Group();
    arm(left, [-0.015, -0.055, -0.2], [-0.27, -0.42, 0.08]);
    group.add(left);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.015, -0.4), ejectPort: anchor(group, 0.03, 0.02, -0.02), hip: V(0.17, -0.16, -0.46), ads: V(0, -sightY, -0.24),
      reloadCues: [[0.14, 'breakOpen'], [0.6, 'shellsIn'], [0.86, 'breakClose']],
      animate({ reload, ammo }) {
        const open = segment(reload, 0.08, 0.2) * (1 - segment(reload, 0.8, 0.9));
        barrel.rotation.x = -open * 0.7;
        round.visible = reload > 0.35 && reload < 0.9;
        round.position.set(0, 0, (1 - segment(reload, 0.4, 0.62)) * 0.2);
        left.position.set(0, -open * 0.08, open * 0.1);
      }
    };
  };

  // ---------- Revolver ----------
  FPS.viewmodels.revolver = () => {
    const group = new THREE.Group();
    // Rahmen mit Fenster für die Trommel
    plate(group, STEEL, 0.027, [[-0.06, 0.056], [-0.06, -0.03], [-0.045, -0.036], [0.042, -0.036], [0.06, -0.05], [0.085, -0.05], [0.082, 0.0], [0.074, 0.03], [0.056, 0.05], [0.04, 0.058]],
      { b: 0.005, hole: [[-0.0385, 0.046], [-0.0385, -0.024], [0.0385, -0.024], [0.0385, 0.046]] });
    plate(group, STEEL, 0.024, [[-0.055, 0.056], [-0.255, 0.056], [-0.262, 0.046], [-0.262, 0.008], [-0.252, -0.006], [-0.055, -0.01]], { b: 0.007 });   // Laufmantel
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.0255, 0.007, 0.022, 0, 0.049, -0.09 - i * 0.036);
    tube(group, DARK, 0.0115, 0.02, 0, 0.028, -0.258);
    bore(group, 0.0075, 0.028, -0.268);
    box(group, STEEL, 0.012, 0.008, 0.29, 0, 0.0585, -0.11);            // Schiene unter dem Visier
    plate(group, WOOD, 0.034, [[0.046, -0.034], [0.04, -0.05], [0.052, -0.072], [0.06, -0.104], [0.07, -0.122], [0.116, -0.12], [0.118, -0.104], [0.102, -0.066], [0.092, -0.036], [0.088, -0.004], [0.072, -0.008]], { b: 0.01 });
    pin(group, BRASS, 0.0355, -0.07, 0.078, 0.005);
    guard(group, STEEL, -0.034, -0.046, 0.04, 0.038);
    const drum = new THREE.Group();
    const wheel = new THREE.Group();
    tube(wheel, 0x4a515e, 0.031, 0.07, 0, 0, 0, 18);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      tube(wheel, BRASS, 0.0065, 0.074, Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.002, 10);
      tube(wheel, 0x050607, 0.0062, 0.0715, Math.cos(a) * 0.02, Math.sin(a) * 0.02, -0.0006, 10);
      tube(wheel, BLACK, 0.006, 0.044, Math.cos(a + Math.PI / 6) * 0.0275, Math.sin(a + Math.PI / 6) * 0.0275, -0.0135, 8);   // Kehlen
    }
    drum.add(wheel);
    group.add(drum);
    const hammer = new THREE.Group();
    hammer.position.set(0, 0.035, 0.06);
    plate(hammer, BLACK, 0.009, [[-0.006, -0.006], [-0.002, 0.018], [0.01, 0.03], [0.02, 0.03], [0.01, 0.016], [0.012, -0.006]], { b: 0.0015 });
    group.add(hammer);
    const sightY = 0.07;
    box(group, BLACK, 0.03, 0.008, 0.02, 0, 0.0585, 0.036);
    for (const side of [-1, 1]) box(group, BLACK, 0.009, 0.014, 0.01, side * 0.0105, sightY - 0.007, 0.04);
    plate(group, 0xd9662b, 0.005, [[-0.19, 0.058], [-0.216, sightY], [-0.224, sightY], [-0.23, 0.058]], { b: 0.0008 });
    arm(group, [0.01, -0.07, 0.085], [0.2, -0.42, 0.45]);
    arm(group, [-0.032, -0.08, 0.06], [-0.25, -0.42, 0.34]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.028, -0.27), ejectPort: anchor(group, -0.05, 0.0, 0), hip: V(0.15, -0.13, -0.48), ads: V(0, -sightY, -0.38),
      reloadCues: [[0.16, 'breakOpen'], [0.62, 'shellsIn'], [0.86, 'breakClose']],
      animate({ reload, sinceShot, ammo }) {
        const open = segment(reload, 0.08, 0.2) * (1 - segment(reload, 0.78, 0.88));
        drum.position.set(-open * 0.055, 0.012 - open * 0.012, 0.0);
        wheel.rotation.z = (6 - ammo) * Math.PI / 3 - (1 - segment(sinceShot, 0.05, 0.2)) * Math.PI / 3;
        hammer.rotation.x = -(1 - segment(sinceShot, 0.02, 0.1)) * 0.2 + segment(sinceShot, 0.1, 0.25) * 0.5;
      }
    };
  };

  // ---------- Glock 18: Vollautomatik mit langem Magazin ----------
  FPS.viewmodels.g18 = () => {
    const group = new THREE.Group();
    pistolFrame(group, POLY, 0.032, -0.15);
    for (const side of [-1, 1]) box(group, BLACK, 0.003, 0.06, 0.032, side * 0.016, -0.08, 0.044, -0.28);
    guard(group, POLY, -0.018, -0.066, 0.01, 0.038);
    const slide = new THREE.Group();
    const sightY = 0.056;
    pistolSlide(slide, DARK, sightY, { w: 0.032, front: -0.17, back: 0.044 });
    box(slide, 0xd93636, 0.0335, 0.006, 0.008, 0, 0.026, 0.0);          // Feuerwahl
    group.add(slide);
    tube(group, STEEL, 0.0092, 0.034, 0, 0.026, -0.182);                // Kompensator
    for (const z of [-0.18, -0.19]) box(group, BLACK, 0.01, 0.003, 0.004, 0, 0.035, z);
    bore(group, 0.006, 0.026, -0.199);
    const magazine = mag(STEEL, { w: 0.022, d: 0.036, y: -0.02, z: 0.032, length: 0.21, tilt: -0.24, foot: BLACK });
    group.add(magazine);
    arm(group, [0.01, -0.076, 0.045], [0.2, -0.42, 0.42]);
    arm(group, [-0.032, -0.086, 0.02], [-0.25, -0.42, 0.32]);
    return {
      group, parts: { magazine }, muzzle: anchor(group, 0, 0.026, -0.2), ejectPort: anchor(group, 0.025, 0.045, -0.05), hip: V(0.15, -0.13, -0.46), ads: V(0, -sightY, -0.36),
      animate({ reload, ammo, sinceShot }) {
        magazine.position.y = -drop(reload) * 0.34;
        slide.position.z = Math.max(ammo === 0 && reload < 0.8 ? 0.04 : 0, Math.max(0, 0.05 - sinceShot) * 0.9);
      }
    };
  };

  // ==================== nur MAYHEM ====================
  // ---------- Minigun ----------
  FPS.viewmodels.minigun = () => {
    const group = new THREE.Group();
    box(group, DARK, 0.13, 0.13, 0.26, 0, 0, 0.05);
    box(group, 0xe0a52c, 0.134, 0.02, 0.2, 0, 0.03, 0.05);
    tube(group, STEEL, 0.045, 0.12, 0, 0, 0.23, 10);
    const spin = new THREE.Group();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; tube(spin, STEEL, 0.014, 0.6, Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.36); }
    for (const z of [-0.18, -0.42, -0.62]) tube(spin, BLACK, 0.066, 0.025, 0, 0, z, 12);
    group.add(spin);
    box(group, BLACK, 0.03, 0.03, 0.2, 0, 0.12, 0.05);
    for (const z of [-0.03, 0.13]) box(group, BLACK, 0.024, 0.07, 0.024, 0, 0.09, z);
    box(group, OLIVE, 0.13, 0.17, 0.2, -0.13, -0.12, 0.05);
    for (let i = 0; i < 6; i++) box(group, BRASS, 0.05, 0.014, 0.014, -0.08 + i * 0.004, -0.03 + i * 0.01, 0.0 + i * 0.018);
    arm(group, [0.03, -0.06, 0.2], [0.24, -0.42, 0.45]);
    arm(group, [0, 0.12, 0.04], [-0.34, -0.36, 0.2]);
    let turn = 0;
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.0, -0.7), ejectPort: anchor(group, 0.08, -0.02, 0.02), hip: V(0.2, -0.24, -0.42), ads: V(0.05, -0.2, -0.36),
      reloadCues: [[0.2, 'breakOpen'], [0.6, 'magIn'], [0.85, 'charge']],
      animate({ sinceShot, dt = 1 / 60 }) {
        turn += (sinceShot < 0.1 ? 42 : 42 * Math.max(0, 1 - sinceShot)) * dt;
        spin.rotation.z = turn;
      }
    };
  };

  // ---------- Flammenwerfer ----------
  FPS.viewmodels.flamer = () => {
    const group = new THREE.Group();
    tube(group, 0xb5452c, 0.05, 0.3, -0.05, -0.05, 0.1, 10);
    tube(group, 0xd9a72c, 0.035, 0.26, 0.055, -0.06, 0.1, 10);
    box(group, DARK, 0.05, 0.05, 0.4, 0, 0.0, -0.05);
    tube(group, STEEL, 0.02, 0.42, 0, 0.0, -0.4);
    tube(group, BLACK, 0.04, 0.12, 0, 0.0, -0.62, 10);
    for (const z of [-0.3, -0.42]) tube(group, 0xb5452c, 0.027, 0.02, 0, 0.0, z);
    box(group, BLACK, 0.04, 0.11, 0.05, 0, -0.08, 0.02, 0.25);
    box(group, BLACK, 0.03, 0.09, 0.035, 0, -0.06, -0.24);
    const pilot = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fd0ff }));
    pilot.position.set(0, -0.045, -0.7);
    group.add(pilot);
    arm(group, [0.012, -0.09, 0.02], [0.24, -0.42, 0.36]);
    arm(group, [-0.012, -0.09, -0.24], [-0.27, -0.42, 0.1]);
    let t = 0;
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.0, -0.7), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.17, -0.18, -0.42), ads: V(0.02, -0.12, -0.38),
      reloadCues: [[0.15, 'hiss'], [0.5, 'coreOut'], [0.8, 'heavyLock']],
      animate() { t += 0.4; pilot.scale.setScalar(0.85 + Math.sin(t) * 0.2); }
    };
  };

  // ---------- Hühnerkanone: das nächste Huhn schaut schon heraus ----------
  FPS.viewmodels.chicken = () => {
    const group = new THREE.Group();
    tube(group, 0x7a4528, 0.085, 0.5, 0, 0.0, -0.12, 9);
    for (const z of [-0.34, -0.12, 0.1]) tube(group, STEEL, 0.089, 0.025, 0, 0.0, z, 9);
    tube(group, 0xd9d2c0, 0.093, 0.04, 0, 0.0, -0.39, 9);
    box(group, BLACK, 0.04, 0.11, 0.05, 0, -0.13, 0.04, 0.25);
    box(group, 0x7a4528, 0.05, 0.08, 0.2, 0, -0.05, 0.24, 0.1);
    const bird = new THREE.Group();
    mesh(bird, new THREE.IcosahedronGeometry(0.05, 1), 0xf4f0e6, 0, 0.0, 0);
    mesh(bird, new THREE.IcosahedronGeometry(0.03, 1), 0xf4f0e6, 0, 0.05, -0.03);
    mesh(bird, new THREE.ConeGeometry(0.012, 0.03, 5).rotateX(-Math.PI / 2), 0xffa62b, 0, 0.045, -0.07);
    mesh(bird, new THREE.BoxGeometry(0.008, 0.025, 0.03), 0xd93636, 0, 0.085, -0.03);
    for (const side of [-1, 1]) mesh(bird, new THREE.SphereGeometry(0.005, 6, 4), 0x111111, side * 0.02, 0.06, -0.052);
    bird.position.set(0, 0.02, -0.4);
    group.add(bird);
    arm(group, [0.012, -0.14, 0.04], [0.24, -0.42, 0.36]);
    arm(group, [-0.02, -0.09, -0.2], [-0.27, -0.42, 0.1]);
    let t = 0;
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.0, -0.46), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.18, -0.17, -0.42), ads: V(0, -0.13, -0.36),
      reloadCues: [[0.2, 'cluck'], [0.5, 'cluck'], [0.85, 'breakClose']],
      animate({ reload, ammo, sinceShot }) {
        t += 0.12;
        bird.visible = ammo > 0 && (reload === 0 || reload > 0.5);
        bird.position.z = -0.4 + (1 - segment(sinceShot, 0.1, 0.5)) * 0.25;
        bird.rotation.set(Math.sin(t * 1.7) * 0.12, Math.sin(t) * 0.5, 0);
      }
    };
  };

  // ---------- M32: Trommel mit sechs Granaten ----------
  FPS.viewmodels.mgl = () => {
    const group = new THREE.Group();
    tube(group, DARK, 0.034, 0.3, 0, 0.02, -0.36, 12);
    tube(group, STEEL, 0.038, 0.02, 0, 0.02, -0.5, 12);
    box(group, DARK, 0.05, 0.03, 0.4, 0, 0.09, -0.08);
    plate(group, DARK, 0.056, [[0.032, 0.1], [0.032, -0.09], [0.06, -0.09], [0.13, -0.04], [0.13, 0.04], [0.09, 0.1]], { b: 0.007 });   // Rahmen hinter der Trommel
    plate(group, DARK, 0.056, [[-0.172, 0.1], [-0.172, -0.09], [-0.2, -0.06], [-0.26, -0.03], [-0.26, 0.06], [-0.2, 0.1]], { b: 0.007 });   // und davor
    grip(group, POLY, -0.04, 0.1);
    guard(group, BLACK, -0.088, 0.03, 0.08, 0.034);
    grip(group, POLY, -0.014, -0.3, { rake: 0.05, h: 0.105 });
    tube(group, STEEL, 0.014, 0.2, 0, 0, 0.22);
    plate(group, POLY, 0.044, [[0.2, 0.026], [0.2, -0.022], [0.25, -0.03], [0.29, -0.086], [0.336, -0.092], [0.336, 0.03], [0.32, 0.036]], { b: 0.009 });
    const drum = new THREE.Group();
    drum.position.set(0, -0.018, -0.07);
    tube(drum, OLIVE, 0.082, 0.19, 0, 0, 0, 12);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 2; tube(drum, BLACK, 0.025, 0.194, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, 9); tube(drum, BRASS, 0.018, 0.198, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, 8); }
    group.add(drum);
    const sightY = 0.14;
    box(group, BLACK, 0.012, 0.03, 0.03, 0, 0.112, -0.14);
    ring(group, sightY, -0.14, 0.019);
    FPS.glass.pane(group, 0.032, 0.032, 0, sightY, -0.14, { color: 0x3dff7a, style: 'dot' });
    arm(group, [0.012, -0.11, 0.1], [0.24, -0.42, 0.42]);
    arm(group, [-0.015, -0.09, -0.3], [-0.27, -0.42, 0.06]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.02, -0.52), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.18, -0.17, -0.44), ads: V(0, -sightY, -0.28),
      reloadCues: [[0.12, 'breakOpen'], [0.35, 'shellsIn'], [0.55, 'shellsIn'], [0.88, 'breakClose']],
      animate({ reload, ammo, sinceShot }) {
        const open = segment(reload, 0.06, 0.16) * (1 - segment(reload, 0.82, 0.92));
        drum.position.x = -open * 0.12;
        drum.rotation.z = (6 - ammo) * Math.PI / 3 - (1 - segment(sinceShot, 0.05, 0.25)) * Math.PI / 3 + open * 6;
      }
    };
  };

  // ---------- Davy Crockett: Mini-Atombombe ----------
  FPS.viewmodels.davy = () => {
    const group = new THREE.Group();
    tube(group, OLIVE, 0.045, 0.7, 0, 0.0, 0.0, 12);
    for (const z of [-0.3, 0.02, 0.3]) tube(group, BLACK, 0.049, 0.025, 0, 0.0, z, 12);
    box(group, BLACK, 0.04, 0.11, 0.05, 0, -0.09, 0.04, 0.25);
    box(group, BLACK, 0.04, 0.1, 0.045, 0, -0.08, -0.22);
    const bomb = new THREE.Group();
    mesh(bomb, new THREE.SphereGeometry(0.11, 12, 9).scale(1, 1, 1.5), 0xd9b72c, 0, 0.0, -0.5);
    tube(bomb, BLACK, 0.112, 0.03, 0, 0.0, -0.5, 12);
    for (let i = 0; i < 4; i++) mesh(bomb, new THREE.BoxGeometry(0.012, 0.13, 0.1), BLACK, Math.cos(i * Math.PI / 2 + 0.78) * 0.07, Math.sin(i * Math.PI / 2 + 0.78) * 0.07, -0.36, 0, 0, i * Math.PI / 2 + 0.78 + Math.PI / 2);
    group.add(bomb);
    const sightY = 0.16;
    box(group, BLACK, 0.014, 0.1, 0.02, 0, 0.09, -0.06);
    ring(group, sightY, -0.06, 0.03);
    arm(group, [0.012, -0.1, 0.04], [0.24, -0.42, 0.38]);
    arm(group, [-0.015, -0.1, -0.22], [-0.27, -0.42, 0.1]);
    return {
      group, parts: {}, muzzle: anchor(group, 0, 0.0, -0.68), ejectPort: anchor(group, 0.05, 0, 0), hip: V(0.2, -0.16, -0.36), ads: V(0, -sightY, -0.32),
      reloadCues: [[0.2, 'hiss'], [0.6, 'coreIn'], [0.88, 'heavyLock']],
      animate({ reload, ammo }) {
        bomb.visible = reload > 0.3 || (reload === 0 && ammo > 0);
        bomb.position.z = -(1 - segment(reload || 1, 0.35, 0.65)) * 0.3;
      }
    };
  };
})();
