// Körperteile der Figuren (figure.js), je Gelenk zu wenigen Geometrien verschmolzen und von allen Figuren geteilt:
// der gepanzerte Kämpfer des Movement Shooters und der Soldat der Kriegssimulation. Vorn ist -Z.
(() => {
  const { flat } = FPS.util;
  const MAIN = 'main';     // Spieler- oder Teamfarbe
  const LIGHT = 'light';   // leuchtet
  const HALF = Math.PI / 2;

  /**
   * Geformter Schlauch von oben nach unten. rings: [y, Radius x, Radius z, Mitte x, Mitte z],
   * square: 2 = rund, 4 = kantig. Oben und unten geschlossen.
   */
  function loft(rings, { n = 10, square = 2.4 } = {}) {
    const g = new THREE.CylinderGeometry(1, 1, 1, n, rings.length - 1, false, Math.PI / n);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [y, rx, rz, cx = 0, cz = 0] = rings[Math.round((0.5 - p.getY(i)) * (rings.length - 1))];
      const x = p.getX(i), z = p.getZ(i), long = (Math.abs(x) ** square + Math.abs(z) ** square) ** (1 / square) || 1;
      p.setXYZ(i, x / long * rx + cx, y, z / long * rz + cz);
    }
    g.computeVertexNormals();
    return g;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
  const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
  /** Kasten, dessen Oberseite schmaler ist als die Unterseite (oder umgekehrt). */
  const wedge = (w, h, d, topW = 1, topD = 1) => {
    const g = box(w, h, d), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topW, p.getY(i), p.getZ(i) * topD);
    g.computeVertexNormals();
    return g;
  };
  /** Gebogenes Band um den Kopf, nach vorn gewandt: Visier und Brille. */
  const visor = (r0, r1, h, arc, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n, 1, false, Math.PI - arc / 2, arc);

  /** Meshes zu einer Geometrie verschmelzen, ihre Farben in die Ecken schreiben. */
  function painted(meshes) {
    const geometry = FPS.util.merge(meshes, (mesh) => mesh.matrixWorld);
    const colors = meshes.flatMap((mesh) => Array(mesh.geometry.attributes.position.count).fill(mesh.material.color.toArray())).flat();
    return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  /** Teileliste [Geometrie, Farbe | MAIN | LIGHT, x, y, z, rx, ry, rz] → { main, light, paint } (nur, was vorkommt). */
  function bake(list) {
    const kinds = {};
    for (const [geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of list) {
      const kind = typeof color === 'string' ? color : 'paint';
      const mesh = new THREE.Mesh(geometry, flat(kind === 'paint' ? color : 0xffffff));
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.updateMatrixWorld();
      (kinds[kind] ||= []).push(mesh);
    }
    const out = {};
    for (const [kind, meshes] of Object.entries(kinds)) {
      out[kind] = kind === 'paint' ? painted(meshes) : FPS.util.merge(meshes, (mesh) => mesh.matrixWorld);
      for (const mesh of meshes) mesh.geometry.dispose();
    }
    return out;
  }

  const SIDES = [-1, 1];
  /** Handschuh: Handfläche, gekrümmte Finger, Daumen. k: -1 links, 1 rechts. y: Handgelenk. */
  const glove = (k, y, color, knuckle) => [
    [loft([[y, 0.045, 0.043], [y - 0.035, 0.05, 0.045], [y - 0.085, 0.048, 0.042, 0, -0.006]], { n: 8, square: 3 }), color],
    ...[-0.031, -0.01, 0.011, 0.032].flatMap((x, i) => [
      [box(0.018, 0.045, 0.026), color, x, y - 0.1 + Math.abs(i - 1.5) * 0.003, -0.018, 0.35],
      [box(0.017, 0.036, 0.024), color, x, y - 0.125 + Math.abs(i - 1.5) * 0.003, 0.004, -0.9]
    ]),
    [box(0.022, 0.055, 0.026), color, k * -0.05, y - 0.055, -0.022, 0.5, 0, k * 0.35],
    [box(0.082, 0.03, 0.014), knuckle, 0, y - 0.06, -0.047, 0.12]
  ];

  // ---------- Kämpfer des Movement Shooters ---------- (Rüstung in Spielerfarbe über dunklem Anzug)
  const SUIT = 0x2a303c, SEAM = 0x1b1f28, PLATE = 0xdfe5ee, SKIN = 0xf1c9a5, STEEL = 0x596273;

  function fighter(dummy) {
    const plate = dummy ? 0xf5f6fa : PLATE;
    const leg = (k) => [
      [loft([[0.05, 0.1, 0.115], [-0.06, 0.117, 0.128], [-0.18, 0.108, 0.118], [-0.32, 0.086, 0.094], [-0.43, 0.072, 0.08]]), SUIT],
      [loft([[-0.03, 0.082, 0.05], [-0.1, 0.1, 0.066], [-0.24, 0.088, 0.062], [-0.33, 0.056, 0.042]], { n: 8, square: 3 }), MAIN, k * 0.014, 0, -0.072],      // Oberschenkelplatte
      [box(0.022, 0.15, 0.075), plate, k * 0.109, -0.15, 0.005, 0, 0, k * -0.1],
      [loft([[-0.3, 0.094, 0.1], [-0.335, 0.09, 0.097]]), SEAM]
    ];
    const knee = [
      [ball(0.076), SEAM, 0, 0, 0],
      [loft([[0.055, 0.046, 0.03], [0.015, 0.068, 0.05], [-0.04, 0.062, 0.048], [-0.075, 0.034, 0.026]], { n: 8, square: 3 }), plate, 0, 0, -0.058],          // Knieplatte
      [loft([[-0.03, 0.074, 0.08], [-0.12, 0.083, 0.094, 0, 0.014], [-0.24, 0.068, 0.076, 0, 0.008], [-0.34, 0.056, 0.064]]), SUIT],
      [loft([[-0.085, 0.056, 0.036], [-0.13, 0.076, 0.056], [-0.26, 0.064, 0.05], [-0.335, 0.056, 0.042]], { n: 8, square: 3 }), MAIN, 0, 0, -0.052],           // Schienbeinschutz
      [loft([[-0.3, 0.076, 0.084], [-0.35, 0.07, 0.08], [-0.385, 0.074, 0.098, 0, -0.02], [-0.415, 0.077, 0.135, 0, -0.055], [-0.445, 0.08, 0.148, 0, -0.06]], { square: 3 }), SEAM],   // Stiefel
      [loft([[-0.392, 0.05, 0.05], [-0.42, 0.066, 0.062], [-0.442, 0.07, 0.066]], { n: 8, square: 3 }), plate, 0, 0, -0.15],                                     // Kappe
      [box(0.158, 0.02, 0.03), STEEL, 0, -0.345, -0.066], [box(0.13, 0.05, 0.03), STEEL, 0, -0.41, 0.085],
      [loft([[-0.445, 0.084, 0.154, 0, -0.06], [-0.472, 0.078, 0.148, 0, -0.06]], { square: 3 }), LIGHT]                                                         // Leuchtsohle
    ];
    const hips = [
      [loft([[0.15, 0.172, 0.115], [0.06, 0.196, 0.132], [-0.03, 0.2, 0.135], [-0.12, 0.1, 0.09]], { square: 3 }), SUIT],
      [loft([[0.145, 0.186, 0.13], [0.09, 0.193, 0.137]], { square: 3 }), SEAM],
      [wedge(0.1, 0.13, 0.03, 1.3), plate, 0, 0.03, -0.14, 0.12],
      [box(0.075, 0.04, 0.02), LIGHT, 0, 0.118, -0.143],
      ...SIDES.flatMap((k) => [
        [wedge(0.045, 0.16, 0.17, 0.8, 0.85), MAIN, k * 0.205, 0.02, 0.005, 0, 0, k * 0.16],
        [box(0.075, 0.075, 0.045), STEEL, k * 0.112, 0.098, -0.142, 0, k * -0.2],
        [box(0.085, 0.08, 0.05), STEEL, k * 0.09, 0.09, 0.148]
      ])
    ];
    const belly = [
      [loft([[0.23, 0.18, 0.12], [0.12, 0.158, 0.108], [0, 0.166, 0.113]], { square: 2.8 }), SEAM],
      ...[0.045, 0.095, 0.145].flatMap((y) => SIDES.map((k) => [box(0.066, 0.04, 0.022), STEEL, k * 0.04, y, -0.108, 0, k * -0.12]))
    ];
    const torso = [
      [loft([[0.5, 0.15, 0.1], [0.47, 0.225, 0.132], [0.38, 0.24, 0.158], [0.28, 0.212, 0.146], [0.18, 0.172, 0.122]], { square: 2.9 }), MAIN],                   // Brustpanzer
      ...SIDES.flatMap((k) => [
        [loft([[0.078, 0.06, 0.022], [0.05, 0.082, 0.034], [-0.03, 0.08, 0.036], [-0.078, 0.046, 0.022]], { n: 8, square: 3.4 }), plate, k * 0.092, 0.37, -0.146, -0.06, k * -0.14],
        [box(0.055, 0.035, 0.26), STEEL, k * 0.135, 0.502, 0, 0, 0, k * -0.32],
        [box(0.02, 0.12, 0.12), SEAM, k * 0.202, 0.28, 0, 0, 0, k * -0.28]
      ]),
      [box(0.03, 0.17, 0.03), SEAM, 0, 0.36, -0.155],
      [wedge(0.16, 0.08, 0.05, 1.25), STEEL, 0, 0.245, -0.135, 0.2],
      [loft([[0.58, 0.07, 0.072], [0.53, 0.084, 0.088], [0.48, 0.118, 0.1]]), SEAM],
      [new THREE.TorusGeometry(0.104, 0.02, 5, 12), STEEL, 0, 0.523, 0.004, HALF]
    ];
    const back = [];
    if (dummy) {
      // Zielscheibe auf der Brust
      for (const [r, c, z] of [[0.12, 0xff4757, -0.193], [0.08, 0xf5f6fa, -0.2], [0.04, 0xff4757, -0.207]]) torso.push([cyl(r, r, 0.012, 14), c, 0, 0.37, z, HALF - 0.04]);
      torso.push([loft([[0.45, 0.13, 0.05], [0.4, 0.15, 0.06], [0.22, 0.13, 0.05]], { square: 3.4 }), SUIT, 0, 0, 0.17]);
    } else {
      torso.push([cyl(0.026, 0.026, 0.02, 8), LIGHT, 0, 0.415, -0.172, HALF]);
      // Schubdüsen auf dem Rücken: daher der Doppelsprung
      back.push([loft([[0.49, 0.1, 0.05], [0.44, 0.125, 0.07], [0.22, 0.105, 0.062], [0.17, 0.07, 0.04]], { square: 3.4 }), SUIT, 0, 0, 0.185],
        [box(0.035, 0.18, 0.02), LIGHT, 0, 0.34, 0.25], [box(0.16, 0.035, 0.05), STEEL, 0, 0.44, 0.235]);
      for (const k of SIDES) back.push(
        [loft([[0.5, 0.03, 0.03], [0.46, 0.062, 0.062], [0.3, 0.074, 0.074], [0.17, 0.062, 0.062]]), MAIN, k * 0.125, 0, 0.245, 0, 0, k * 0.08],
        [cyl(0.076, 0.076, 0.022, 10), plate, k * 0.128, 0.36, 0.245, 0, 0, k * 0.08],
        [cyl(0.046, 0.068, 0.07, 10), STEEL, k * 0.108, 0.135, 0.245, 0, 0, k * 0.08],
        [cyl(0.05, 0.05, 0.012, 10), LIGHT, k * 0.105, 0.1, 0.245, 0, 0, k * 0.08],
        [wedge(0.014, 0.13, 0.085, 1, 0.5), plate, k * 0.192, 0.28, 0.255, 0, 0, k * 0.08]);
    }
    const head = [
      [ball(0.13), SKIN, 0, 0.12, -0.02],
      [loft([[0.392, 0.05, 0.075, 0, 0.02], [0.372, 0.118, 0.142, 0, 0.018], [0.31, 0.168, 0.192, 0, 0.014], [0.22, 0.184, 0.204, 0, 0.012], [0.12, 0.176, 0.182, 0, 0.022], [0.055, 0.14, 0.142, 0, 0.026]], { n: 12, square: 2.2 }), MAIN],   // Helm
      [visor(0.19, 0.182, 0.1, 2.5), LIGHT, 0, 0.19, -0.01],
      [visor(0.196, 0.196, 0.022, 2.6), SEAM, 0, 0.248, -0.012, -0.06], [visor(0.19, 0.19, 0.018, 2.6), SEAM, 0, 0.134, -0.012],
      [loft([[0.13, 0.104, 0.06], [0.08, 0.1, 0.072], [0.03, 0.062, 0.05]], { n: 8, square: 3 }), plate, 0, 0, -0.128],                                          // Kinnschutz
      ...[-0.036, 0, 0.036].map((x) => [box(0.016, 0.042, 0.014), SEAM, x, 0.078, -0.198]),
      [loft([[0.408, 0.018, 0.09], [0.375, 0.028, 0.17], [0.3, 0.026, 0.2]], { n: 8, square: 3 }), plate, 0, 0, 0.022],                                            // Kamm
      ...SIDES.flatMap((k) => [
        [cyl(0.062, 0.07, 0.034, 10), SEAM, k * 0.182, 0.165, 0.025, 0, 0, k * -HALF], [cyl(0.034, 0.034, 0.014, 8), plate, k * 0.203, 0.165, 0.025, 0, 0, HALF]
      ])
    ];
    const arm = (k) => [
      [loft([[0.045, 0.05, 0.06], [0, 0.068, 0.076], [-0.1, 0.066, 0.07], [-0.2, 0.054, 0.058], [-0.29, 0.048, 0.052]]), SUIT],
      [loft([[0.105, 0.04, 0.05, k * -0.012], [0.08, 0.084, 0.092, k * -0.004], [0.01, 0.106, 0.112, k * 0.01], [-0.055, 0.098, 0.106, k * 0.018], [-0.085, 0.082, 0.092, k * 0.02]], { square: 2.7 }), MAIN],   // Schulterpanzer
      [box(0.018, 0.075, 0.1), plate, k * 0.111, 0, 0, 0, 0, k * 0.1],
      [loft([[-0.12, 0.066, 0.072], [-0.15, 0.064, 0.069]]), STEEL]
    ];
    const elbow = (k) => [
      [ball(0.056), SEAM], [wedge(0.062, 0.075, 0.035, 0.8), plate, 0, 0, 0.05],
      [loft([[-0.01, 0.05, 0.054], [-0.08, 0.055, 0.06], [-0.2, 0.04, 0.044], [-0.225, 0.042, 0.045]]), SUIT],
      [loft([[-0.045, 0.058, 0.064], [-0.08, 0.066, 0.072], [-0.17, 0.056, 0.06], [-0.2, 0.05, 0.054]], { square: 3 }), MAIN],                                     // Unterarmschutz
      [box(0.014, 0.085, 0.04), LIGHT, k * 0.064, -0.115, 0, 0, 0, k * -0.08],
      ...glove(k, -0.215, SEAM, plate)
    ];
    return { hips, belly, torso, back, head, legs: SIDES.map(leg), knees: [knee, knee], arms: SIDES.map(arm), elbows: SIDES.map(elbow) };
  }

  // ---------- Soldat der Kriegssimulation ---------- (Uniform in Teamfarbe, darüber Weste, Helm und Stiefel)
  function soldier() {
    const OLIVE = 0x4d523c, POUCH = 0x565b43, STRAP = 0x33372b, CLOTH = 0x6a6450, FACE = 0xc79a78, SHADE = 0xa97e60, BLACK = 0x202226, BOOT = 0x4a3c2c, SOLE = 0x211d19, GLOVE = 0x3b3a31;
    const leg = (k) => [
      [loft([[0.06, 0.1, 0.115], [-0.05, 0.12, 0.13], [-0.16, 0.114, 0.124], [-0.23, 0.108, 0.114], [-0.34, 0.088, 0.096], [-0.4, 0.092, 0.099], [-0.45, 0.08, 0.088]]), MAIN],
      [wedge(0.03, 0.15, 0.13, 1, 0.92), MAIN, k * 0.115, -0.245, 0.005, 0, 0, k * -0.09], [box(0.036, 0.034, 0.136), MAIN, k * 0.121, -0.183, 0.005, 0, 0, k * -0.09],   // Beintasche mit Klappe
      [loft([[-0.105, 0.122, 0.132], [-0.13, 0.121, 0.131]]), STRAP],
      ...(k > 0 ? [   // Holster mit Pistole
        [box(0.032, 0.15, 0.085), BLACK, 0.142, -0.13, -0.01, 0.1, 0, -0.05], [box(0.03, 0.075, 0.04), 0x17191e, 0.146, -0.045, 0.02, -0.3, 0, -0.05], [box(0.016, 0.1, 0.035), STRAP, 0.108, -0.03, 0, 0, 0, 0.3]
      ] : [[box(0.05, 0.1, 0.1), POUCH, -0.142, -0.12, -0.01, 0, 0, 0.05], [box(0.054, 0.028, 0.104), STRAP, -0.144, -0.078, -0.01, 0, 0, 0.05]])
    ];
    const knee = [
      [loft([[0.05, 0.078, 0.084], [0, 0.086, 0.094], [-0.12, 0.088, 0.1, 0, 0.012], [-0.25, 0.076, 0.086, 0, 0.008], [-0.3, 0.084, 0.092], [-0.325, 0.066, 0.074]]), MAIN],
      [loft([[0.07, 0.05, 0.028], [0.035, 0.07, 0.044], [-0.04, 0.068, 0.044], [-0.08, 0.046, 0.026]], { n: 8, square: 3 }), STRAP, 0, 0, -0.07],                 // Knieschützer
      [box(0.09, 0.075, 0.02), 0x23261e, 0, -0.004, -0.114],
      ...[0.03, -0.045].map((y) => [loft([[y + 0.009, 0.09, 0.1], [y - 0.009, 0.09, 0.1]]), STRAP]),
      [loft([[-0.3, 0.066, 0.072], [-0.36, 0.062, 0.072], [-0.39, 0.066, 0.092, 0, -0.018], [-0.42, 0.07, 0.13, 0, -0.054], [-0.45, 0.074, 0.142, 0, -0.06]], { square: 2.8 }), BOOT],   // Stiefel
      ...[-0.335, -0.36, -0.385].map((y, i) => [box(0.062, 0.009, 0.012), STRAP, 0, y, -0.072 - i * 0.017, -0.5]),
      [loft([[-0.447, 0.079, 0.15, 0, -0.06], [-0.474, 0.076, 0.146, 0, -0.06]], { square: 2.8 }), SOLE]
    ];
    const hips = [
      [loft([[0.17, 0.168, 0.118], [0.07, 0.186, 0.13], [-0.03, 0.198, 0.138], [-0.12, 0.11, 0.1]]), MAIN],
      [loft([[0.145, 0.186, 0.134], [0.095, 0.194, 0.141]]), STRAP],
      [box(0.055, 0.045, 0.018), BLACK, 0, 0.12, -0.143],
      [box(0.1, 0.11, 0.05), POUCH, -0.125, 0.075, 0.145, 0, -0.25], [box(0.1, 0.1, 0.06), OLIVE, 0.05, 0.08, 0.155], [cyl(0.045, 0.05, 0.13, 8), OLIVE, 0.165, 0.07, 0.115],
      ...SIDES.map((k) => [box(0.05, 0.085, 0.075), POUCH, k * 0.195, 0.085, -0.045])
    ];
    const pouch = (x) => [
      [box(0.076, 0.125, 0.042), POUCH, x, 0.195, -0.196, -0.05], [box(0.08, 0.036, 0.048), OLIVE, x, 0.252, -0.198, -0.05], [box(0.02, 0.06, 0.008), STRAP, x, 0.218, -0.222, -0.05]
    ];
    const torso = [
      [loft([[0.5, 0.13, 0.09], [0.465, 0.225, 0.122], [0.38, 0.238, 0.146], [0.24, 0.204, 0.138], [0.1, 0.178, 0.124], [0, 0.172, 0.12]]), MAIN],
      [loft([[0.445, 0.1, 0.03], [0.41, 0.146, 0.034], [0.15, 0.158, 0.036], [0.12, 0.13, 0.03]], { n: 8, square: 4 }), OLIVE, 0, 0, -0.144],                     // Plattenträger vorn
      [loft([[0.46, 0.12, 0.03], [0.42, 0.15, 0.034], [0.15, 0.158, 0.036]], { n: 8, square: 4 }), OLIVE, 0, 0, 0.142],
      [loft([[0.27, 0.219, 0.15], [0.15, 0.2, 0.142]], { square: 2.8 }), OLIVE],                                                                                     // Bauchgurt
      ...[0.3, 0.335, 0.37, 0.405].map((y) => [box(0.26, 0.011, 0.012), STRAP, 0, y, -0.178]),
      [box(0.1, 0.06, 0.022), POUCH, 0.055, 0.375, -0.184], [box(0.07, 0.028, 0.012), 0x8d8a72, -0.06, 0.39, -0.182],                                                // Tasche, Namensschild
      ...[-0.088, 0, 0.088].flatMap(pouch),
      ...SIDES.flatMap((k) => [
        [loft([[0.03, 0.036, 0.15], [-0.005, 0.042, 0.155]], { n: 8, square: 4 }), OLIVE, k * 0.132, 0.474, 0, 0, 0, k * -0.3],                                     // Schultergurte
        [box(0.03, 0.075, 0.1), POUCH, k * 0.212, 0.21, 0, 0, 0, k * -0.13]
      ]),
      [box(0.052, 0.12, 0.045), BLACK, -0.17, 0.39, -0.165, -0.05, 0.25], [cyl(0.006, 0.006, 0.22, 5), 0x17191e, -0.185, 0.54, -0.155, 0.08], [cyl(0.014, 0.014, 0.035, 6), BLACK, -0.155, 0.465, -0.165],   // Funkgerät
      [ball(0.028), 0x3e4a30, 0.165, 0.29, -0.176], [cyl(0.012, 0.012, 0.03, 6), STRAP, 0.165, 0.322, -0.176],                                                      // Handgranate
      // Rucksack
      [loft([[0.49, 0.105, 0.05], [0.46, 0.14, 0.074], [0.3, 0.15, 0.085], [0.13, 0.14, 0.078], [0.1, 0.11, 0.055]], { square: 3.6 }), OLIVE, 0, 0, 0.245],
      [loft([[0.29, 0.085, 0.03], [0.27, 0.1, 0.04], [0.15, 0.1, 0.04], [0.13, 0.08, 0.028]], { n: 8, square: 3.6 }), POUCH, 0, 0, 0.335],
      [box(0.27, 0.045, 0.17), POUCH, 0, 0.455, 0.25, 0.06], ...SIDES.map((k) => [box(0.02, 0.33, 0.014), STRAP, k * 0.075, 0.33, 0.331]),
      [cyl(0.052, 0.052, 0.32, 10), CLOTH, 0, 0.532, 0.235, 0, 0, HALF], ...SIDES.map((k) => [cyl(0.056, 0.056, 0.02, 10), STRAP, k * 0.1, 0.532, 0.235, 0, 0, HALF]),
      // Halstuch
      [loft([[0.62, 0.082, 0.088], [0.585, 0.1, 0.108], [0.545, 0.108, 0.115], [0.5, 0.125, 0.1]], { n: 9 }), CLOTH], [loft([[0.6, 0.095, 0.1, 0, -0.006], [0.575, 0.112, 0.12, 0, -0.008], [0.555, 0.1, 0.108]], { n: 9 }), 0x5d5846, 0, 0, 0, 0.06]
    ];
    const head = [
      // Gesicht: Schädel, Kiefer, Nase, Brauen, Mund, Ohrhörer
      [loft([[0.27, 0.08, 0.095, 0, 0.01], [0.23, 0.122, 0.142, 0, 0.004], [0.15, 0.128, 0.15, 0, -0.002], [0.09, 0.115, 0.14, 0, -0.008], [0.035, 0.078, 0.105, 0, -0.026], [0.015, 0.045, 0.06, 0, -0.035]], { n: 12, square: 2.3 }), FACE],
      [wedge(0.034, 0.05, 0.036, 0.55, 0.5), FACE, 0, 0.112, -0.16, 0.12], [box(0.05, 0.008, 0.01), 0x8a5a48, 0, 0.058, -0.139], [box(0.06, 0.02, 0.012), SHADE, 0, 0.032, -0.126, 0.35],
      [loft([[0.27, 0.09, 0.1], [0.22, 0.132, 0.112], [0.14, 0.133, 0.104], [0.085, 0.108, 0.084], [0.06, 0.08, 0.06]], { n: 12, square: 2.3 }), 0x3a2c20, 0, 0, 0.052],   // Haare
      // Schutzbrille
      [visor(0.166, 0.162, 0.074, 2.1), BLACK, 0, 0.162, 0.0], [visor(0.172, 0.169, 0.05, 1.7), 0x46606e, 0, 0.163, 0.0], [box(0.012, 0.026, 0.012), BLACK, 0, 0.142, -0.17],
      ...SIDES.map((k) => [box(0.012, 0.03, 0.16), STRAP, k * 0.147, 0.168, 0.005]),
      // Kinnriemen und Kopfhörer
      ...SIDES.flatMap((k) => [
        [box(0.012, 0.15, 0.018), STRAP, k * 0.117, 0.078, -0.03, 0.42, 0, k * -0.28], [loft([[0.05, 0.022, 0.034], [0.03, 0.03, 0.05], [-0.04, 0.03, 0.046], [-0.058, 0.02, 0.03]], { n: 8, square: 3 }), 0x3c4033, k * 0.15, 0.118, 0.028],
        [box(0.014, 0.024, 0.13), BLACK, k * 0.19, 0.236, 0.035, 0.05]
      ]),
      [box(0.09, 0.024, 0.024), STRAP, 0, 0.018, -0.118, 0.2],
      [cyl(0.005, 0.005, 0.12, 5), BLACK, -0.118, 0.066, -0.1, HALF - 0.2, 0, -0.35], [ball(0.012, 0), BLACK, -0.088, 0.052, -0.154],                             // Mikrofon
      // Helm: Rand, Halterung und Nachtsichtgerät (hochgeklappt), Gegengewicht
      [loft([[0.198, 0.194, 0.222, 0, 0.016], [0.182, 0.196, 0.224, 0, 0.016]], { n: 14, square: 2.15 }), STRAP],
      [box(0.056, 0.05, 0.02), BLACK, 0, 0.262, -0.193, -0.25], [box(0.024, 0.055, 0.03), BLACK, 0, 0.308, -0.196, -0.3], ...SIDES.map((k) => [cyl(0.021, 0.024, 0.075, 8), 0x2c3034, k * 0.03, 0.345, -0.222, -0.35]),
      [box(0.1, 0.055, 0.03), POUCH, 0, 0.236, 0.226, 0.14]
    ];
    const dome = [
      [loft([[0.392, 0.06, 0.072, 0, 0.016], [0.376, 0.112, 0.132, 0, 0.016], [0.335, 0.158, 0.184, 0, 0.016], [0.27, 0.186, 0.212, 0, 0.016], [0.19, 0.192, 0.22, 0, 0.016]], { n: 14, square: 2.15 }), MAIN],
      ...SIDES.map((k) => [loft([[0.2, 0.014, 0.075, 0, 0.055], [0.12, 0.012, 0.06, 0, 0.07]], { n: 8, square: 3 }), MAIN, k * 0.176, 0, 0])
    ];
    const arm = (k) => [
      [loft([[0.062, 0.045, 0.06, k * -0.02], [0.045, 0.078, 0.085, k * -0.01], [-0.01, 0.092, 0.098], [-0.1, 0.082, 0.088], [-0.2, 0.066, 0.072], [-0.24, 0.07, 0.075], [-0.29, 0.056, 0.06]]), MAIN],
      [box(0.016, 0.1, 0.085), MAIN, k * 0.083, -0.09, 0, 0, 0, k * 0.1], [box(0.01, 0.05, 0.05), k > 0 ? 0x8d8a72 : 0x3a3d30, k * 0.093, -0.08, 0, 0, 0, k * 0.1]     // Ärmeltasche mit Abzeichen
    ];
    const elbow = (k) => [
      [loft([[0.035, 0.055, 0.06], [-0.02, 0.062, 0.068], [-0.09, 0.064, 0.068], [-0.17, 0.052, 0.056], [-0.2, 0.056, 0.06], [-0.222, 0.05, 0.053]]), MAIN],
      [loft([[0.045, 0.036, 0.02], [0.01, 0.052, 0.034], [-0.05, 0.036, 0.02]], { n: 8, square: 3 }), STRAP, 0, 0, 0.05],                                          // Ellbogenschützer
      ...(k < 0 ? [[loft([[-0.205, 0.058, 0.062], [-0.222, 0.058, 0.062]]), BLACK], [cyl(0.022, 0.022, 0.014, 8), 0x2f3a40, -0.06, -0.213, 0, 0, 0, HALF]] : []),   // Uhr
      ...glove(k, -0.215, GLOVE, 0x26251f)
    ];
    return { hips, torso, head, dome, legs: SIDES.map(leg), knees: [knee, knee], arms: SIDES.map(arm), elbows: SIDES.map(elbow) };
  }

  const done = new Map();
  /** Fertige Geometrien: je Gelenk { main, light, paint }, bei Paaren eine Liste [links, rechts]. kind: 'fighter', 'dummy', 'soldier'. */
  function parts(kind) {
    if (!done.has(kind)) {
      const lists = kind === 'soldier' ? soldier() : fighter(kind === 'dummy');
      const paired = ['legs', 'knees', 'arms', 'elbows'];
      done.set(kind, Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, !paired.includes(name) ? bake(list) : list[0] === list[1] ? Array(2).fill(bake(list[0])) : list.map(bake)])));
    }
    return done.get(kind);
  }

  FPS.figureParts = { parts, painted };
})();
