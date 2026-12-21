// Low-Poly-Waffenmodelle für die Ego-Ansicht. Lauf zeigt nach -Z.
(() => {
  const { flat } = FPS.util;

  const METAL = 0x3a404b;
  const BLACK = 0x1b1e24;
  const GLOVE = 0x2b2f3a;
  const SLEEVE = 0x4b7a55;

  const box = (parent, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };

  /** Zylinder entlang der Z-Achse. */
  const tube = (parent, color, radius, length, x, y, z, segments = 8) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), flat(color));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const anchor = (parent, x, y, z) => {
    const object = new THREE.Object3D();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  };

  /** Handschuh samt Ärmel, der von der Hand zur Schulter läuft. */
  const arm = (parent, hand, shoulder) => {
    const from = new THREE.Vector3(...hand);
    const to = new THREE.Vector3(...shoulder);
    box(parent, GLOVE, 0.075, 0.07, 0.09, from.x, from.y, from.z);
    const sleeve = box(parent, SLEEVE, 0.068, 0.068, from.distanceTo(to), 0, 0, 0);
    sleeve.position.copy(from).lerp(to, 0.56);
    sleeve.lookAt(to);
  };

  function buildAR15() {
    const group = new THREE.Group();
    const tan = 0xc9a26b;

    box(group, METAL, 0.07, 0.085, 0.3, 0, 0, -0.06);                 // Gehäuse
    box(group, BLACK, 0.05, 0.02, 0.3, 0, 0.052, -0.06);              // Schiene
    box(group, tan, 0.078, 0.078, 0.27, 0, 0.002, -0.345);            // Handschutz
    for (let i = 0; i < 4; i++) box(group, BLACK, 0.082, 0.018, 0.028, 0, 0.004, -0.25 - i * 0.063);
    box(group, BLACK, 0.035, 0.014, 0.26, 0, 0.05, -0.35);
    tube(group, METAL, 0.015, 0.2, 0, 0.008, -0.575);                  // Lauf
    tube(group, BLACK, 0.024, 0.075, 0, 0.008, -0.705, 6);             // Mündungsfeuerdämpfer
    box(group, BLACK, 0.014, 0.06, 0.02, 0, 0.062, -0.47);            // Korn
    box(group, BLACK, 0.05, 0.022, 0.05, 0, 0.038, -0.47);
    tube(group, BLACK, 0.025, 0.14, 0, -0.005, 0.16);                  // Pufferrohr
    box(group, tan, 0.058, 0.11, 0.14, 0, -0.026, 0.24);               // Schulterstütze
    box(group, BLACK, 0.064, 0.13, 0.025, 0, -0.03, 0.32);
    box(group, BLACK, 0.048, 0.13, 0.06, 0, -0.09, 0.045, 0.38);       // Pistolengriff
    box(group, BLACK, 0.012, 0.012, 0.09, 0, -0.062, -0.02);           // Abzugbügel

    const magazine = new THREE.Group();
    box(magazine, METAL, 0.044, 0.1, 0.075, 0, -0.085, -0.115, -0.12);
    box(magazine, BLACK, 0.046, 0.085, 0.075, 0, -0.165, -0.135, -0.34);
    group.add(magazine);

    const charge = box(group, 0xff7a3d, 0.09, 0.016, 0.028, 0, 0.038, 0.085);

    // Rotpunktvisier: offener Rahmen mit leuchtendem Punkt.
    const sightY = 0.122;
    box(group, BLACK, 0.062, 0.022, 0.1, 0, 0.069, -0.05);               // Sockel mit Klemmhebel
    box(group, 0xff7a3d, 0.012, 0.012, 0.045, 0.036, 0.068, -0.03);
    box(group, METAL, 0.106, 0.012, 0.05, 0, sightY - 0.045, -0.06);
    for (const side of [-1, 1]) {
      box(group, BLACK, 0.009, 0.07, 0.04, side * 0.05, sightY - 0.006, -0.06);
      box(group, BLACK, 0.024, 0.009, 0.04, side * 0.0415, sightY + 0.0355, -0.06, 0, 0, side * -0.75);   // abgeschrägte Ecken
    }
    box(group, BLACK, 0.07, 0.009, 0.04, 0, sightY + 0.043, -0.06);
    FPS.glass.pane(group, 0.094, 0.084, 0, sightY + 0.0005, -0.05, { color: 0xff3030, style: 'ring' });

    arm(group, [0.012, -0.095, 0.05], [0.22, -0.4, 0.34]);
    arm(group, [-0.015, -0.065, -0.33], [-0.27, -0.42, 0.05]);

    return {
      group,
      parts: { magazine, charge },
      muzzle: anchor(group, 0, 0.008, -0.76),
      ejectPort: anchor(group, 0.045, 0.015, -0.04),
      hip: new THREE.Vector3(0.17, -0.175, -0.58),
      ads: new THREE.Vector3(0, -sightY, -0.22)
    };
  }

  function buildSniper() {
    const group = new THREE.Group();
    const green = 0x56683f;

    box(group, green, 0.078, 0.082, 0.44, 0, -0.03, -0.14);            // Schaft
    box(group, green, 0.064, 0.13, 0.22, 0, -0.06, 0.2, 0.12);         // Kolben
    box(group, BLACK, 0.07, 0.145, 0.03, 0, -0.074, 0.32, 0.12);
    box(group, BLACK, 0.05, 0.035, 0.14, 0, 0.02, 0.2);                // Wangenauflage
    box(group, green, 0.052, 0.12, 0.06, 0, -0.11, 0.06, 0.42);        // Griff
    box(group, METAL, 0.052, 0.045, 0.3, 0, 0.026, -0.08);             // System
    tube(group, METAL, 0.019, 0.55, 0, 0.022, -0.62);                  // Lauf
    box(group, BLACK, 0.062, 0.042, 0.11, 0, 0.022, -0.93);            // Mündungsbremse
    for (let i = 0; i < 2; i++) box(group, METAL, 0.066, 0.014, 0.02, 0, 0.022, -0.905 - i * 0.045);
    box(group, BLACK, 0.016, 0.018, 0.24, -0.025, -0.075, -0.42);      // angeklapptes Zweibein
    box(group, BLACK, 0.016, 0.018, 0.24, 0.025, -0.075, -0.42);

    const magazine = new THREE.Group();
    box(magazine, BLACK, 0.048, 0.085, 0.085, 0, -0.105, -0.1);
    group.add(magazine);

    // Zielfernrohr
    const scopeY = 0.115;
    const optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    box(group, METAL, 0.02, 0.05, 0.03, 0, 0.07, -0.15);
    box(group, METAL, 0.02, 0.05, 0.03, 0, 0.07, 0.0);

    // Verschluss: dreht sich um die Laufachse und gleitet zurück.
    const bolt = new THREE.Group();
    bolt.position.set(0, 0.028, 0.05);
    box(bolt, METAL, 0.075, 0.016, 0.02, 0.055, -0.012, 0, 0, 0, -0.35);
    const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022, 0), flat(0xff7a3d));
    knob.position.set(0.095, -0.028, 0);
    bolt.add(knob);
    tube(bolt, 0xb8c0cc, 0.016, 0.1, 0, 0, 0.02);
    group.add(bolt);

    arm(group, [0.012, -0.11, 0.07], [0.23, -0.42, 0.36]);
    arm(group, [-0.015, -0.085, -0.28], [-0.27, -0.44, 0.08]);

    return {
      group,
      parts: { magazine, bolt },
      optic,
      muzzle: anchor(group, 0, 0.022, -1.0),
      ejectPort: anchor(group, 0.045, 0.035, -0.04),
      hip: new THREE.Vector3(0.18, -0.19, -0.56),
      ads: new THREE.Vector3(0, -scopeY, -0.27)
    };
  }

  FPS.viewmodels = { ar15: buildAR15, sniper: buildSniper };
  FPS.viewmodelKit = { box, tube, anchor, arm };
})();
