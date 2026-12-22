// Ego-Modelle, zweiter Teil: SCAR-H, Kar98k, P90, M79, Revolver und Glock 18 (REALISTIC),
// dazu Minigun, Flammenwerfer, Hühnerkanone, M32 und Mini-Atombombe (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment, flat } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const { irons, ring, curvedMag } = FPS.milsimKit;

  const STEEL = 0x3a404b;
  const DARK = 0x262a31;
  const BLACK = 0x17191e;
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
    box(group, TAN, 0.062, 0.1, 0.46, 0, 0.004, -0.1);
    box(group, DARK, 0.05, 0.014, 0.52, 0, 0.061, -0.12);                 // Schiene
    box(group, DARK, 0.056, 0.05, 0.22, 0, -0.03, 0);
    for (const side of [-1, 1]) box(group, DARK, 0.01, 0.02, 0.2, side * 0.035, 0.0, -0.24);
    tube(group, BLACK, 0.013, 0.26, 0, 0.012, -0.46);
    tube(group, BLACK, 0.02, 0.07, 0, 0.012, -0.61, 6);
    box(group, TAN, 0.048, 0.075, 0.18, 0, -0.012, 0.22);
    box(group, BLACK, 0.05, 0.13, 0.03, 0, -0.03, 0.325);
    box(group, TAN, 0.034, 0.022, 0.13, 0, 0.034, 0.25);                  // Wangenauflage
    box(group, BLACK, 0.044, 0.12, 0.052, 0, -0.098, 0.05, 0.32);
    box(group, BLACK, 0.012, 0.01, 0.08, 0, -0.068, -0.025);
    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.038, 0.15, 0.085, 0, -0.12, -0.11, -0.08);
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, BLACK, 0.04, 0.014, 0.016, -0.045, 0.026, -0.22);
    group.add(charge);
    const sightY = 0.108;
    irons(group, sightY, 0.03, -0.5, { from: 0.05 });
    arm(group, [0.012, -0.105, 0.05], [0.22, -0.4, 0.34]);
    arm(group, [-0.015, -0.06, -0.26], [-0.27, -0.42, 0.08]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.012, -0.65), ejectPort: anchor(group, 0.04, 0.02, -0.06), hip: V(0.17, -0.17, -0.52), ads: V(0, -sightY, -0.3) };
  };

  // ---------- Kar98k: Kammerstängel von Hand, Ladestreifen ----------
  FPS.viewmodels.kar = () => {
    const group = new THREE.Group();
    box(group, WOOD, 0.056, 0.05, 0.62, 0, -0.022, -0.24);
    box(group, WOOD, 0.05, 0.03, 0.36, 0, 0.012, -0.38);
    tube(group, STEEL, 0.014, 0.6, 0, 0.02, -0.5);
    tube(group, DARK, 0.022, 0.2, 0, 0.018, -0.04);
    for (const z of [-0.34, -0.54]) box(group, DARK, 0.06, 0.066, 0.02, 0, -0.006, z);
    box(group, WOOD, 0.044, 0.07, 0.18, 0, -0.045, 0.16, 0.22);
    box(group, WOOD, 0.046, 0.115, 0.16, 0, -0.085, 0.29, 0.1);
    box(group, DARK, 0.048, 0.13, 0.012, 0, -0.095, 0.375, 0.1);
    box(group, DARK, 0.012, 0.01, 0.07, 0, -0.07, 0.03);
    const bolt = new THREE.Group();
    bolt.position.set(0, 0.022, 0.04);
    tube(bolt, STEEL, 0.013, 0.13, 0, 0, 0.02);
    const handle = new THREE.Group();
    box(handle, STEEL, 0.05, 0.012, 0.012, 0.03, -0.01, 0.03, 0, 0, -0.5);
    mesh(handle, new THREE.SphereGeometry(0.012, 7, 5), STEEL, 0.056, -0.026, 0.03);
    bolt.add(handle);
    group.add(bolt);
    const clip = new THREE.Group();
    for (let i = 0; i < 5; i++) tube(clip, BRASS, 0.006, 0.06, 0, i * 0.013, 0);
    group.add(clip);
    const sightY = 0.066;
    irons(group, sightY, -0.16, -0.77, { gap: 0.009, post: 0.005, from: 0.01 });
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
    box(group, BLACK, 0.056, 0.085, 0.44, 0, -0.018, 0.04);
    box(group, DARK, 0.05, 0.05, 0.13, 0, 0.0, -0.22);
    box(group, BLACK, 0.044, 0.09, 0.05, 0, -0.085, -0.02, 0.2);
    box(group, BLACK, 0.04, 0.07, 0.04, 0, -0.07, -0.15, -0.35);
    box(group, BLACK, 0.044, 0.02, 0.1, 0, -0.108, -0.085, 0.1);
    box(group, BLACK, 0.058, 0.13, 0.05, 0, -0.03, 0.25);
    tube(group, STEEL, 0.012, 0.07, 0, 0.008, -0.31);
    const magazine = new THREE.Group();
    box(magazine, 0x5d5a48, 0.04, 0.03, 0.38, 0, 0.042, 0.02);
    for (let i = 0; i < 9; i++) box(magazine, BRASS, 0.026, 0.006, 0.01, 0, 0.056, -0.13 + i * 0.036);
    group.add(magazine);
    const sightY = 0.118;
    box(group, BLACK, 0.012, 0.04, 0.1, 0, 0.076, -0.17);
    ring(group, sightY, -0.14, 0.019);
    FPS.glass.pane(group, 0.032, 0.032, 0, sightY, -0.14, { color: 0xff3b30, style: 'dot' });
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
    box(group, STEEL, 0.05, 0.07, 0.12, 0, -0.01, 0.02);
    box(group, WOOD, 0.046, 0.07, 0.2, 0, -0.045, 0.17, 0.2);
    box(group, WOOD, 0.048, 0.12, 0.12, 0, -0.085, 0.3, 0.1);
    box(group, BLACK, 0.05, 0.13, 0.015, 0, -0.094, 0.365, 0.1);
    box(group, BLACK, 0.012, 0.01, 0.07, 0, -0.06, 0.05);
    const barrel = new THREE.Group();
    barrel.position.set(0, -0.02, -0.04);
    tube(barrel, DARK, 0.036, 0.34, 0, 0.035, -0.17, 12);
    tube(barrel, STEEL, 0.039, 0.02, 0, 0.035, -0.33, 12);
    box(barrel, WOOD, 0.055, 0.04, 0.17, 0, -0.005, -0.13);
    box(barrel, BLACK, 0.006, 0.035, 0.008, 0, 0.082, -0.325);
    for (const side of [-1, 1]) box(barrel, BLACK, 0.006, 0.05, 0.01, side * 0.016, 0.09, -0.06);
    box(barrel, BLACK, 0.038, 0.006, 0.01, 0, 0.084, -0.06);
    const round = new THREE.Group();
    tube(round, BRASS, 0.026, 0.05, 0, 0.035, 0.03, 10);
    mesh(round, new THREE.SphereGeometry(0.026, 9, 6), OLIVE, 0, 0.035, 0.0);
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
    box(group, STEEL, 0.034, 0.03, 0.16, 0, 0.03, -0.14);
    tube(group, DARK, 0.012, 0.2, 0, 0.028, -0.16);
    tube(group, STEEL, 0.009, 0.13, 0, 0.004, -0.13);
    box(group, STEEL, 0.03, 0.014, 0.12, 0, 0.05, -0.01);
    box(group, STEEL, 0.03, 0.05, 0.03, 0, 0.02, 0.045);
    box(group, WOOD, 0.036, 0.11, 0.05, 0, -0.06, 0.07, 0.38);
    box(group, BLACK, 0.01, 0.01, 0.06, 0, -0.045, 0.0);
    const drum = new THREE.Group();
    const wheel = new THREE.Group();
    tube(wheel, 0x4a515e, 0.031, 0.07, 0, 0, 0, 12);
    for (let i = 0; i < 6; i++) tube(wheel, BRASS, 0.0065, 0.074, Math.cos(i * Math.PI / 3) * 0.02, Math.sin(i * Math.PI / 3) * 0.02, 0.002);
    drum.add(wheel);
    group.add(drum);
    const hammer = new THREE.Group();
    hammer.position.set(0, 0.035, 0.06);
    box(hammer, BLACK, 0.01, 0.03, 0.012, 0, 0.015, 0);
    group.add(hammer);
    const sightY = 0.07;
    for (const side of [-1, 1]) box(group, BLACK, 0.009, 0.014, 0.01, side * 0.0105, sightY - 0.007, 0.04);
    box(group, 0xd9662b, 0.005, 0.022, 0.02, 0, sightY - 0.011, -0.205);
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
    box(group, BLACK, 0.034, 0.028, 0.18, 0, -0.006, -0.055);
    box(group, BLACK, 0.036, 0.11, 0.054, 0, -0.066, 0.03, 0.22);
    box(group, BLACK, 0.01, 0.01, 0.055, 0, -0.048, -0.035);
    const slide = new THREE.Group();
    box(slide, DARK, 0.034, 0.036, 0.215, 0, 0.026, -0.065);
    tube(slide, STEEL, 0.009, 0.03, 0, 0.026, -0.18);
    box(slide, 0xd93636, 0.036, 0.008, 0.012, 0, 0.026, 0.02);
    const sightY = 0.056;
    for (const side of [-1, 1]) box(slide, 0xe8f0d8, 0.008, 0.012, 0.01, side * 0.0105, sightY - 0.006, 0.034);
    box(slide, 0xe8f0d8, 0.005, 0.012, 0.008, 0, sightY - 0.006, -0.155);
    group.add(slide);
    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.024, 0.22, 0.04, 0, -0.13, 0.017, 0.22);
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
    box(group, DARK, 0.06, 0.09, 0.04, 0, 0.0, 0.08);
    box(group, BLACK, 0.04, 0.11, 0.05, 0, -0.1, 0.1, 0.25);
    box(group, BLACK, 0.04, 0.1, 0.045, 0, -0.07, -0.3);
    box(group, BLACK, 0.04, 0.05, 0.2, 0, -0.01, 0.22);
    box(group, BLACK, 0.045, 0.12, 0.03, 0, -0.03, 0.33);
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
