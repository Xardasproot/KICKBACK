// Ego-Modelle, vierter Teil: Waffen des Zweiten Weltkriegs (REALISTIC) – M1 Garand, StG 44, BAR, MP 40, Thompson, P08 –
// dazu Donnerbüchse und Teslagewehr (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const { irons, curvedMag } = FPS.milsimKit;
  const STEEL = 0x3a404b, DARK = 0x262a31, BLACK = 0x17191e, WOOD = 0x7a4528, WALNUT = 0x5e3520, BRASS = 0xe0b04a;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hands = (group, grip, fore) => { arm(group, grip, [grip[0] + 0.21, -0.41, grip[2] + 0.28]); arm(group, fore, [-0.27, -0.42, fore[2] + 0.34]); };
  /** Gerades Magazin. */
  const straight = (color, w, h, d, y, z, tilt = 0) => { const g = new THREE.Group(); box(g, color, w, h, d, 0, y, z, tilt); return g; };

  Object.assign(FPS.milsimKit, { hands });

  FPS.viewmodels.garand = () => {
    const group = new THREE.Group();
    box(group, WALNUT, 0.054, 0.056, 0.5, 0, -0.02, -0.16);
    box(group, WALNUT, 0.046, 0.03, 0.34, 0, 0.018, -0.36);
    box(group, STEEL, 0.046, 0.034, 0.2, 0, 0.022, -0.02);
    tube(group, STEEL, 0.012, 0.26, 0, 0.026, -0.64);
    tube(group, DARK, 0.015, 0.2, 0, 0.0, -0.6);
    box(group, WALNUT, 0.044, 0.07, 0.16, 0, -0.046, 0.15, 0.24);
    box(group, WALNUT, 0.046, 0.12, 0.17, 0, -0.085, 0.28, 0.1);
    box(group, DARK, 0.048, 0.135, 0.012, 0, -0.095, 0.368, 0.1);
    box(group, DARK, 0.012, 0.01, 0.07, 0, -0.07, 0.03);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.014, 0.05, 0.034, 0.026, -0.04);
    group.add(charge);
    const magazine = new THREE.Group();   // Ladestreifen mit acht Schuss, von oben
    for (let i = 0; i < 4; i++) for (const x of [-0.008, 0.008]) tube(magazine, BRASS, 0.0062, 0.062, x, i * 0.013, 0);
    group.add(magazine);
    const sightY = 0.076;
    irons(group, sightY, -0.03, -0.72, { gap: 0.009, post: 0.005, from: 0.03 });
    hands(group, [0.012, -0.07, 0.12], [-0.015, -0.06, -0.3]);
    return {
      group, parts: { charge }, muzzle: anchor(group, 0, 0.026, -0.78), ejectPort: anchor(group, 0.03, 0.05, -0.02), hip: V(0.17, -0.15, -0.5), ads: V(0, -sightY, -0.26),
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
    box(group, STEEL, 0.052, 0.07, 0.34, 0, 0, -0.02);
    box(group, STEEL, 0.046, 0.05, 0.2, 0, 0.004, -0.28);
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.048, 0.01, 0.03, 0, -0.004, -0.21 - i * 0.045);
    tube(group, DARK, 0.012, 0.24, 0, 0.004, -0.48);
    tube(group, DARK, 0.014, 0.22, 0, 0.036, -0.4);
    box(group, WOOD, 0.044, 0.1, 0.24, 0, -0.03, 0.26, 0.06);
    box(group, WOOD, 0.042, 0.11, 0.05, 0, -0.085, 0.09, 0.3);
    const magazine = curvedMag(DARK, 0.034, 0.058, 0.066, -0.11, 4, 0.1);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.034, 0.012, 0.014, -0.036, 0.022, -0.1);
    group.add(charge);
    const sightY = 0.098;
    irons(group, sightY, -0.08, -0.5, { from: 0.036 });
    hands(group, [0.012, -0.095, 0.1], [-0.015, -0.05, -0.28]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.004, -0.62), ejectPort: anchor(group, 0.035, 0.02, -0.05), hip: V(0.17, -0.165, -0.48), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.bar = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.056, 0.085, 0.36, 0, 0, -0.02);
    box(group, WALNUT, 0.06, 0.06, 0.24, 0, -0.006, -0.32);
    tube(group, STEEL, 0.015, 0.46, 0, 0.018, -0.62);
    tube(group, DARK, 0.022, 0.08, 0, 0.018, -0.86);
    for (const side of [-1, 1]) box(group, DARK, 0.012, 0.012, 0.3, side * 0.024, -0.018, -0.68);
    box(group, WALNUT, 0.046, 0.11, 0.26, 0, -0.04, 0.29, 0.08);
    box(group, WALNUT, 0.042, 0.11, 0.05, 0, -0.085, 0.12, 0.35);
    const magazine = straight(DARK, 0.036, 0.15, 0.085, -0.11, -0.1);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.014, 0.03, -0.04, 0.02, -0.06);
    group.add(charge);
    const sightY = 0.1;
    irons(group, sightY, -0.04, -0.8, { from: 0.04 });
    hands(group, [0.012, -0.095, 0.13], [-0.015, -0.06, -0.32]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.018, -0.91), ejectPort: anchor(group, 0.036, 0.02, -0.04), hip: V(0.18, -0.175, -0.48), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.mp40 = () => {
    const group = new THREE.Group();
    tube(group, DARK, 0.026, 0.36, 0, 0.012, -0.02, 10);
    box(group, BLACK, 0.044, 0.04, 0.26, 0, -0.022, 0.0);
    tube(group, STEEL, 0.012, 0.22, 0, 0.012, -0.3);
    box(group, DARK, 0.012, 0.024, 0.2, 0, -0.012, -0.29);
    box(group, BLACK, 0.036, 0.1, 0.044, 0, -0.085, 0.1, 0.3);
    for (const side of [-1, 1]) box(group, STEEL, 0.008, 0.012, 0.26, side * 0.022, -0.02, 0.27);
    box(group, STEEL, 0.05, 0.1, 0.012, 0, -0.03, 0.4);
    const magazine = straight(STEEL, 0.026, 0.2, 0.036, -0.13, -0.12);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.034, 0.012, 0.012, -0.034, 0.016, -0.04);
    group.add(charge);
    const sightY = 0.078;
    irons(group, sightY, -0.06, -0.39, { from: 0.03 });
    hands(group, [0.012, -0.09, 0.11], [-0.012, -0.12, -0.13]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.012, -0.42), ejectPort: anchor(group, 0.03, 0.02, -0.06), hip: V(0.16, -0.155, -0.46), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.thompson = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.046, 0.066, 0.34, 0, 0.004, 0.0);
    tube(group, STEEL, 0.014, 0.24, 0, 0.018, -0.28);
    for (let i = 0; i < 6; i++) tube(group, DARK, 0.019, 0.008, 0, 0.018, -0.2 - i * 0.022, 10);
    tube(group, DARK, 0.02, 0.05, 0, 0.018, -0.41, 9);
    box(group, WALNUT, 0.05, 0.044, 0.17, 0, -0.016, -0.26);
    box(group, WALNUT, 0.04, 0.11, 0.046, 0, -0.085, 0.08, 0.3);
    box(group, WALNUT, 0.044, 0.1, 0.24, 0, -0.045, 0.3, 0.14);
    const magazine = straight(DARK, 0.026, 0.18, 0.05, -0.12, -0.08);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.034, 0.012, 0.016, 0.034, 0.026, -0.06);
    group.add(charge);
    const sightY = 0.09;
    irons(group, sightY, -0.04, -0.4, { from: 0.036 });
    hands(group, [0.012, -0.09, 0.09], [-0.015, -0.055, -0.27]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.018, -0.45), ejectPort: anchor(group, 0.032, 0.03, -0.04), hip: V(0.17, -0.16, -0.46), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.luger = () => {
    const group = new THREE.Group();
    box(group, DARK, 0.034, 0.03, 0.15, 0, 0.0, -0.02);
    tube(group, STEEL, 0.0095, 0.15, 0, 0.018, -0.15);
    box(group, WALNUT, 0.036, 0.115, 0.05, 0, -0.068, 0.04, 0.42);
    box(group, BLACK, 0.01, 0.01, 0.05, 0, -0.042, -0.025);
    const slide = new THREE.Group();   // Kniegelenk
    box(slide, STEEL, 0.026, 0.02, 0.1, 0, 0.024, 0.01);
    for (const side of [-1, 1]) tube(slide, STEEL, 0.013, 0.008, side * 0.019, 0.03, 0.03, 10);
    group.add(slide);
    const magazine = straight(BLACK, 0.028, 0.1, 0.036, -0.078, 0.044, 0.42);
    group.add(magazine);
    const sightY = 0.054;
    irons(group, sightY, 0.05, -0.215, { gap: 0.007, post: 0.004, from: 0.022 });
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
