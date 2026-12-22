// Ego-Modelle der Waffen, die es nur im Modus REALISTIC gibt: AKM, FAMAS, MP5, MK14, M590 und M17. Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const STEEL = 0x3a404b;
  const DARK = 0x262a31;
  const BLACK = 0x17191e;
  const WOOD = 0x8a4b2a;
  const DARKWOOD = 0x6b3820;
  const TAN = 0x9c8a68;
  const BRASS = 0xe0b04a;
  const SHELL = 0xb8322c;
  const white = () => new THREE.MeshBasicMaterial({ color: 0xe8f0d8 });

  /** Offene Visierung: Kimme (zwei Backen) bei zr, Korn bei zf, beide auf Höhe y. */
  function irons(group, y, zr, zf, { gap = 0.011, post = 0.005, from = 0.05 } = {}) {
    for (const side of [-1, 1]) box(group, BLACK, 0.012, 0.018, 0.012, side * (gap + 0.006), y - 0.004, zr);
    box(group, BLACK, 0.046, 0.012, 0.014, 0, y - 0.017, zr);
    box(group, BLACK, 0.02, y - 0.02 - from, 0.02, 0, (from + y - 0.02) / 2, zr);
    box(group, BLACK, post, 0.03, 0.006, 0, y - 0.015, zf);
    for (const side of [-1, 1]) box(group, BLACK, 0.004, 0.034, 0.01, side * 0.019, y - 0.012, zf);
    box(group, BLACK, 0.03, y - 0.026 - from, 0.022, 0, (from + y - 0.026) / 2, zf);
  }

  /** Lochkimme: Ring dicht am Auge. */
  function ring(group, y, z, radius) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.22, 6, 20), FPS.util.flat(BLACK));
    mesh.position.set(0, y, z);
    group.add(mesh);
  }

  /** Gebogenes Magazin aus n Stücken. */
  function curvedMag(color, w, h, d, z, n, bend) {
    const magazine = new THREE.Group();
    let y = -0.05, a = -0.08, at = z;
    for (let i = 0; i < n; i++) {
      box(magazine, color, w, h * 1.12, d, 0, y - h / 2, at + h * Math.sin(a) / 2, -a);
      y -= h * Math.cos(a);
      at += h * Math.sin(a);
      a -= bend;
    }
    return magazine;
  }

  FPS.milsimKit = { irons, ring, curvedMag };

  // ---------- AKM ----------
  FPS.viewmodels.ak = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.062, 0.075, 0.32, 0, 0, -0.03);
    box(group, DARK, 0.054, 0.03, 0.27, 0, 0.045, -0.02);               // Deckel
    box(group, DARK, 0.064, 0.012, 0.3, 0, -0.028, -0.03);
    box(group, WOOD, 0.066, 0.06, 0.19, 0, -0.004, -0.3);               // Handschutz
    box(group, DARKWOOD, 0.07, 0.014, 0.17, 0, -0.02, -0.3);
    box(group, WOOD, 0.044, 0.034, 0.17, 0, 0.044, -0.3);
    tube(group, DARK, 0.012, 0.34, 0, 0.004, -0.55);                    // Lauf
    tube(group, DARK, 0.009, 0.17, 0, 0.044, -0.45);                    // Gasrohr
    box(group, BLACK, 0.026, 0.05, 0.03, 0, 0.026, -0.52);
    tube(group, BLACK, 0.018, 0.05, 0, 0.004, -0.73, 6);
    box(group, WOOD, 0.05, 0.07, 0.2, 0, -0.045, 0.24, 0.13);           // Schaft
    box(group, WOOD, 0.052, 0.12, 0.05, 0, -0.07, 0.34, 0.13);
    box(group, BLACK, 0.054, 0.125, 0.012, 0, -0.074, 0.37, 0.13);
    box(group, DARKWOOD, 0.042, 0.12, 0.052, 0, -0.092, 0.075, 0.35);   // Griff
    box(group, BLACK, 0.012, 0.01, 0.08, 0, -0.062, -0.005);
    const magazine = curvedMag(0x4a3a30, 0.036, 0.055, 0.072, -0.12, 4, 0.17);
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.045, 0.012, 0.014, 0.045, 0.026, -0.12);
    group.add(charge);
    const sightY = 0.092;
    irons(group, sightY, -0.17, -0.66, { from: 0.02 });
    arm(group, [0.012, -0.095, 0.075], [0.22, -0.4, 0.34]);
    arm(group, [-0.015, -0.05, -0.3], [-0.27, -0.42, 0.05]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.004, -0.77), ejectPort: anchor(group, 0.04, 0.025, -0.05), hip: new THREE.Vector3(0.17, -0.165, -0.56), ads: new THREE.Vector3(0, -sightY, -0.24) };
  };

  // ---------- FAMAS: Magazin hinter dem Griff, langer Tragebügel ----------
  FPS.viewmodels.famas = () => {
    const group = new THREE.Group();
    box(group, DARK, 0.062, 0.1, 0.42, 0, -0.012, 0.1);
    box(group, BLACK, 0.066, 0.13, 0.05, 0, -0.03, 0.31);
    box(group, DARK, 0.056, 0.07, 0.24, 0, -0.014, -0.2);
    box(group, BLACK, 0.05, 0.03, 0.2, 0, -0.054, -0.2);
    tube(group, STEEL, 0.013, 0.24, 0, 0.0, -0.43);
    tube(group, BLACK, 0.019, 0.07, 0, 0.0, -0.56, 6);
    // Tragebügel
    box(group, DARK, 0.036, 0.014, 0.44, 0, 0.088, -0.07);
    box(group, DARK, 0.034, 0.05, 0.03, 0, 0.062, 0.14, -0.25);
    box(group, DARK, 0.034, 0.05, 0.03, 0, 0.056, -0.28, 0.25);
    for (const side of [-1, 1]) box(group, BLACK, 0.006, 0.03, 0.4, side * 0.018, 0.102, -0.07);
    for (const side of [-1, 1]) box(group, BLACK, 0.008, 0.015, 0.16, side * 0.032, -0.075, -0.24);   // angeklapptes Zweibein
    box(group, BLACK, 0.044, 0.12, 0.052, 0, -0.105, -0.055, 0.28);
    box(group, BLACK, 0.014, 0.012, 0.13, 0, -0.095, -0.12);
    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.034, 0.14, 0.066, 0, -0.12, 0.13, -0.06);
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.02, 0.02, 0.03, 0, 0.066, -0.2);
    group.add(charge);
    const sightY = 0.118;
    ring(group, sightY, 0.1, 0.013);
    box(group, BLACK, 0.005, 0.022, 0.006, 0, sightY - 0.011, -0.26);
    arm(group, [0.012, -0.115, -0.05], [0.22, -0.42, 0.28]);
    arm(group, [-0.015, -0.075, -0.22], [-0.27, -0.42, 0.1]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.0, -0.6), ejectPort: anchor(group, 0.04, 0.02, 0.13), hip: new THREE.Vector3(0.17, -0.17, -0.5), ads: new THREE.Vector3(0, -sightY, -0.3) };
  };

  // ---------- MP5 ----------
  FPS.viewmodels.smg = () => {
    const group = new THREE.Group();
    box(group, DARK, 0.05, 0.05, 0.36, 0, 0.022, -0.05);
    tube(group, DARK, 0.024, 0.36, 0, 0.044, -0.05);
    box(group, BLACK, 0.052, 0.04, 0.2, 0, -0.018, 0.01);
    box(group, BLACK, 0.056, 0.056, 0.15, 0, 0.014, -0.29);             // Handschutz
    for (let i = 0; i < 3; i++) box(group, DARK, 0.06, 0.03, 0.012, 0, 0.01, -0.25 - i * 0.04);
    tube(group, STEEL, 0.011, 0.1, 0, 0.022, -0.4);
    for (const side of [-1, 1]) box(group, STEEL, 0.008, 0.02, 0.2, side * 0.022, 0.012, 0.22);   // Schubstütze
    box(group, BLACK, 0.05, 0.1, 0.022, 0, -0.012, 0.325);
    box(group, BLACK, 0.044, 0.115, 0.052, 0, -0.088, 0.04, 0.3);
    box(group, BLACK, 0.012, 0.01, 0.07, 0, -0.056, -0.035);
    const magazine = curvedMag(STEEL, 0.026, 0.052, 0.044, -0.135, 4, 0.09);
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.03, 0.012, 0.012, -0.03, 0.05, -0.3, 0, 0, 0.5);
    group.add(charge);
    const sightY = 0.102;
    box(group, BLACK, 0.03, 0.022, 0.03, 0, 0.074, 0.09);
    ring(group, sightY, 0.09, 0.012);
    ring(group, sightY, -0.35, 0.021);                                  // runder Kornschutz
    box(group, BLACK, 0.004, 0.02, 0.006, 0, sightY - 0.01, -0.35);
    box(group, BLACK, 0.018, 0.03, 0.02, 0, 0.062, -0.35);
    arm(group, [0.012, -0.095, 0.045], [0.22, -0.4, 0.32]);
    arm(group, [-0.012, -0.03, -0.29], [-0.26, -0.42, 0.05]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.022, -0.46), ejectPort: anchor(group, 0.035, 0.035, -0.04), hip: new THREE.Vector3(0.16, -0.165, -0.5), ads: new THREE.Vector3(0, -sightY, -0.3) };
  };

  // ---------- MK14 mit Zielfernrohr ----------
  FPS.viewmodels.dmr = () => {
    const group = new THREE.Group();
    box(group, TAN, 0.066, 0.07, 0.42, 0, -0.018, -0.12);
    box(group, DARK, 0.05, 0.04, 0.3, 0, 0.028, -0.04);
    box(group, TAN, 0.07, 0.06, 0.24, 0, 0.0, -0.4);
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.074, 0.02, 0.02, 0, 0.002, -0.32 - i * 0.052);
    tube(group, STEEL, 0.014, 0.34, 0, 0.014, -0.68);
    tube(group, BLACK, 0.022, 0.1, 0, 0.014, -0.87, 6);
    tube(group, DARK, 0.022, 0.18, 0, -0.008, 0.18);
    box(group, TAN, 0.056, 0.12, 0.14, 0, -0.036, 0.27);
    box(group, BLACK, 0.05, 0.024, 0.13, 0, 0.034, 0.24);               // Wangenauflage
    box(group, BLACK, 0.06, 0.14, 0.02, 0, -0.04, 0.35);
    box(group, BLACK, 0.046, 0.13, 0.058, 0, -0.105, 0.06, 0.36);
    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.042, 0.13, 0.086, 0, -0.11, -0.11, -0.06);
    group.add(magazine);
    const charge = new THREE.Group();
    charge.position.set(0, 0, 0.085);
    box(charge, STEEL, 0.036, 0.014, 0.018, 0.042, 0.03, -0.18);
    group.add(charge);
    const scopeY = 0.12;
    const optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    for (const z of [-0.15, 0.0]) box(group, STEEL, 0.02, 0.055, 0.03, 0, 0.072, z);
    arm(group, [0.012, -0.11, 0.06], [0.23, -0.42, 0.36]);
    arm(group, [-0.015, -0.055, -0.38], [-0.27, -0.44, 0.05]);
    return { group, parts: { magazine, charge }, optic, muzzle: anchor(group, 0, 0.014, -0.93), ejectPort: anchor(group, 0.045, 0.035, -0.06), hip: new THREE.Vector3(0.18, -0.185, -0.56), ads: new THREE.Vector3(0, -scopeY, -0.27) };
  };

  // ---------- M590: Vorderschaft repetiert, Patronen einzeln ----------
  FPS.viewmodels.pump = () => {
    const group = new THREE.Group();
    box(group, DARK, 0.054, 0.08, 0.24, 0, 0.0, 0.0);
    tube(group, STEEL, 0.016, 0.56, 0, 0.026, -0.39);
    tube(group, DARK, 0.015, 0.46, 0, -0.012, -0.34);                   // Magazinrohr
    for (const z of [-0.5, -0.6]) box(group, BLACK, 0.03, 0.06, 0.014, 0, 0.006, z);
    box(group, BLACK, 0.046, 0.075, 0.2, 0, -0.045, 0.22, 0.14);
    box(group, BLACK, 0.05, 0.12, 0.05, 0, -0.07, 0.33, 0.12);
    box(group, BLACK, 0.044, 0.08, 0.07, 0, -0.07, 0.12, 0.5);
    box(group, BLACK, 0.012, 0.01, 0.07, 0, -0.06, 0.03);
    for (let i = 0; i < 4; i++) { const s = tube(group, SHELL, 0.009, 0.05, -0.036, 0.018, -0.04 + i * 0.024); s.rotation.x = 0; }   // Patronenhalter
    const slide = new THREE.Group();
    tube(slide, BLACK, 0.03, 0.17, 0, -0.012, -0.32, 10);
    for (let i = 0; i < 5; i++) tube(slide, DARK, 0.032, 0.01, 0, -0.012, -0.26 - i * 0.03, 10);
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
    box(group, BLACK, 0.02, 0.022, 0.02, 0, 0.05, 0.06);
    box(group, BLACK, 0.006, 0.03, 0.012, 0, sightY - 0.016, -0.64);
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
    box(group, TAN, 0.036, 0.03, 0.19, 0, -0.008, -0.06);
    box(group, BLACK, 0.01, 0.01, 0.06, 0, -0.05, -0.035);
    box(group, BLACK, 0.01, 0.036, 0.01, 0, -0.034, -0.066);
    box(group, TAN, 0.038, 0.115, 0.056, 0, -0.068, 0.03, 0.22);
    const slide = new THREE.Group();
    group.add(slide);
    box(slide, TAN, 0.036, 0.036, 0.23, 0, 0.026, -0.07);
    for (let i = 0; i < 4; i++) box(slide, DARK, 0.038, 0.026, 0.005, 0, 0.026, 0.034 - i * 0.012);
    box(slide, DARK, 0.038, 0.014, 0.045, 0.001, 0.036, -0.055);
    tube(slide, BLACK, 0.01, 0.012, 0, 0.026, -0.186);
    const sightY = 0.058;
    const dot = (x, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), white()); m.position.set(x, sightY - 0.004, z); slide.add(m); };
    for (const side of [-1, 1]) { box(slide, BLACK, 0.009, 0.014, 0.01, side * 0.0105, sightY - 0.006, 0.034); dot(side * 0.0105, 0.04); }
    box(slide, BLACK, 0.005, 0.014, 0.008, 0, sightY - 0.006, -0.17);
    dot(0, -0.165);
    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.026, 0.11, 0.04, 0, -0.075, 0.032, 0.22);
    box(magazine, BLACK, 0.038, 0.012, 0.06, 0, -0.13, 0.018, 0.22);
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
