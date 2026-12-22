// Ego-Modelle, fünfter Teil: PPSh-41, SWD, PKM, Armbrust und abgesägte Flinte (REALISTIC) – dazu Eisstrahler und Staubsauger (nur MAYHEM). Lauf zeigt nach -Z.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const { irons, curvedMag, hands } = FPS.milsimKit;
  const STEEL = 0x3a404b, DARK = 0x262a31, BLACK = 0x17191e, WOOD = 0x8a4a28, WALNUT = 0x5e3520, OLIVE = 0x4c5a35, ICE = 0x9fe8ff, RED = 0xc0392b;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  FPS.viewmodels.ppsh = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.044, 0.05, 0.3, 0, 0.02, -0.04);
    box(group, STEEL, 0.042, 0.044, 0.26, 0, 0.018, -0.3);
    for (let i = 0; i < 5; i++) box(group, BLACK, 0.045, 0.012, 0.03, 0, 0.022, -0.21 - i * 0.045);
    box(group, STEEL, 0.044, 0.02, 0.03, 0, 0.026, -0.44, -0.5);
    tube(group, DARK, 0.01, 0.04, 0, 0.014, -0.44);
    box(group, WOOD, 0.046, 0.05, 0.36, 0, -0.026, 0.02);
    box(group, WOOD, 0.044, 0.11, 0.24, 0, -0.065, 0.28, 0.14);
    const magazine = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 14).rotateX(Math.PI / 2), FPS.util.flat(DARK));
    drum.position.set(0, -0.1, -0.13);
    magazine.add(drum);
    tube(magazine, STEEL, 0.026, 0.056, 0, -0.1, -0.13, 8);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.012, 0.016, 0.036, 0.02, -0.06);
    group.add(charge);
    const sightY = 0.076;
    irons(group, sightY, -0.1, -0.42, { from: 0.036 });
    hands(group, [0.012, -0.075, 0.13], [-0.03, -0.09, -0.06]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.014, -0.48), ejectPort: anchor(group, 0.02, 0.05, -0.08), hip: V(0.17, -0.155, -0.46), ads: V(0, -sightY, -0.28) };
  };

  FPS.viewmodels.svd = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.05, 0.066, 0.34, 0, 0, -0.04);
    box(group, WOOD, 0.052, 0.05, 0.26, 0, 0.006, -0.34);
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.055, 0.012, 0.034, 0, 0.012, -0.25 - i * 0.055);
    tube(group, DARK, 0.011, 0.5, 0, 0.012, -0.7);
    tube(group, BLACK, 0.017, 0.09, 0, 0.012, -0.96);
    // Skelettschaft aus Holz
    box(group, WOOD, 0.042, 0.036, 0.26, 0, -0.012, 0.25, 0.05);
    box(group, WOOD, 0.042, 0.03, 0.2, 0, -0.1, 0.24, -0.14);
    box(group, WOOD, 0.044, 0.14, 0.04, 0, -0.06, 0.36);
    box(group, WOOD, 0.04, 0.11, 0.045, 0, -0.075, 0.12, 0.35);
    const magazine = curvedMag(DARK, 0.034, 0.08, 0.044, -0.1, 3, 0.08);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.034, 0.013, 0.02, 0.036, 0.016, -0.08);
    group.add(charge);
    const scopeY = 0.112, optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    for (const z of [-0.14, 0.0]) box(group, STEEL, 0.02, 0.052, 0.03, 0, 0.066, z);
    hands(group, [0.012, -0.09, 0.12], [-0.015, -0.045, -0.34]);
    return { group, parts: { magazine, charge }, optic, muzzle: anchor(group, 0, 0.012, -1.01), ejectPort: anchor(group, 0.036, 0.02, -0.06), hip: V(0.18, -0.18, -0.54), ads: V(0, -scopeY, -0.25) };
  };

  FPS.viewmodels.pkm = () => {
    const group = new THREE.Group();
    box(group, STEEL, 0.06, 0.09, 0.38, 0, 0, -0.02);
    box(group, DARK, 0.056, 0.024, 0.24, 0, 0.055, -0.04);
    tube(group, STEEL, 0.017, 0.52, 0, 0.014, -0.46);
    tube(group, DARK, 0.012, 0.36, 0, -0.022, -0.38);
    tube(group, BLACK, 0.022, 0.07, 0, 0.014, -0.75, 6);
    for (const side of [-1, 1]) box(group, DARK, 0.012, 0.012, 0.28, side * 0.026, -0.036, -0.56);
    box(group, WOOD, 0.046, 0.05, 0.22, 0, 0.0, 0.26);
    box(group, WOOD, 0.044, 0.03, 0.18, 0, -0.08, 0.27, -0.1);
    box(group, WOOD, 0.048, 0.13, 0.03, 0, -0.04, 0.37);
    box(group, WOOD, 0.042, 0.11, 0.046, 0, -0.095, 0.12, 0.3);
    const magazine = new THREE.Group();
    box(magazine, OLIVE, 0.09, 0.12, 0.17, 0.02, -0.12, -0.08);
    for (let i = 0; i < 5; i++) tube(magazine, 0xe0b04a, 0.007, 0.07, 0.044 + i * 0.004, -0.045 + i * 0.013, -0.08);
    group.add(magazine);
    const charge = new THREE.Group();
    box(charge, STEEL, 0.03, 0.014, 0.03, 0.044, 0.0, 0.06);
    group.add(charge);
    const sightY = 0.112;
    irons(group, sightY, -0.12, -0.72, { from: 0.06 });
    hands(group, [0.012, -0.1, 0.13], [-0.03, -0.09, 0.26]);
    return { group, parts: { magazine, charge }, muzzle: anchor(group, 0, 0.014, -0.8), ejectPort: anchor(group, -0.04, 0.0, -0.06), hip: V(0.18, -0.19, -0.48), ads: V(0, -sightY, -0.27) };
  };

  FPS.viewmodels.crossbow = () => {
    const group = new THREE.Group();
    box(group, BLACK, 0.046, 0.05, 0.62, 0, -0.03, -0.12);
    box(group, DARK, 0.03, 0.012, 0.44, 0, 0.0, -0.24);
    box(group, BLACK, 0.044, 0.11, 0.05, 0, -0.095, 0.08, 0.35);
    box(group, BLACK, 0.05, 0.11, 0.05, 0, -0.045, 0.3);
    box(group, BLACK, 0.04, 0.034, 0.18, 0, -0.03, 0.22);
    for (const s of [-1, 1]) {   // Wurfarme
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.03), FPS.util.flat(OLIVE));
      limb.position.set(s * 0.12, -0.018, -0.4);
      limb.rotation.y = s * -0.42;
      group.add(limb);
      tube(group, STEEL, 0.016, 0.014, s * 0.218, -0.018, -0.35, 8);
    }
    const strings = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.004), FPS.util.flat(0xd9d2c0)); m.userData.side = s; group.add(m); return m; });
    const magazine = new THREE.Group();   // der Bolzen
    tube(magazine, 0x2f3338, 0.0055, 0.4, 0, 0, 0);
    box(magazine, STEEL, 0.026, 0.003, 0.04, 0, 0, -0.21);
    box(magazine, 0xd9662b, 0.022, 0.003, 0.05, 0, 0, 0.17);
    group.add(magazine);
    const sightY = 0.074;
    irons(group, sightY, -0.02, -0.42, { from: 0.004 });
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
    box(group, STEEL, 0.05, 0.05, 0.1, 0, 0, 0.0);
    box(group, WALNUT, 0.036, 0.11, 0.05, 0, -0.065, 0.085, 0.55);
    box(group, BLACK, 0.01, 0.01, 0.08, 0, -0.045, 0.0);
    const barrels = new THREE.Group();
    barrels.position.set(0, -0.014, -0.05);
    for (const s of [-1, 1]) { tube(barrels, DARK, 0.016, 0.24, s * 0.0165, 0.026, -0.12); tube(barrels, BLACK, 0.012, 0.004, s * 0.0165, 0.026, -0.242); }
    box(barrels, WALNUT, 0.05, 0.03, 0.14, 0, -0.004, -0.08);
    box(barrels, 0xe0b04a, 0.006, 0.01, 0.006, 0, 0.047, -0.23);
    group.add(barrels);
    const shells = new THREE.Group();
    for (const s of [-1, 1]) tube(shells, RED, 0.012, 0.05, s * 0.0165, 0, 0);
    group.add(shells);
    const hammers = new THREE.Group();
    for (const s of [-1, 1]) box(hammers, BLACK, 0.008, 0.022, 0.01, s * 0.018, 0.022, 0.05, -0.6);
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
