// Supernova: gewaltiges Viewmodel mit Gyro-Ringen, schwarzem Kern und Aufladeanimation.
(() => {
  const { segment, clamp, smooth } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const HULL = 0x1e212b;
  const PLATE = 0x3b3f52;
  const GOLD = 0xffc23d;
  const BLACK = 0x0d0e13;
  const STEEL = 0x8a93a6;
  const VIOLET = 0x9b5cff;
  const WHITE = 0xffffff;

  /** Eigenes Material je Ring, damit sich Farbe und Helligkeit einzeln steuern lassen. */
  const glow = () => new THREE.MeshStandardMaterial({ color: 0x1b0d3a, emissive: VIOLET, emissiveIntensity: 2, flatShading: true });
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });

  const shape = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  function buildSupernova() {
    const group = new THREE.Group();
    const violet = new THREE.Color(VIOLET);
    const white = new THREE.Color(WHITE);

    // Rumpf, Panzerplatten und Kühltanks
    box(group, HULL, 0.26, 0.24, 0.62, 0, 0, 0);
    box(group, BLACK, 0.29, 0.07, 0.5, 0, -0.14, 0.02);
    const bands = [];
    for (const side of [-1, 1]) {
      box(group, PLATE, 0.04, 0.2, 0.5, side * 0.15, 0, -0.02);
      for (let i = 0; i < 5; i++) box(group, GOLD, 0.045, 0.206, 0.02, side * 0.152, 0, -0.2 + i * 0.1);
      tube(group, STEEL, 0.07, 0.55, side * 0.245, -0.04, -0.12, 8);
      for (let k = 0; k < 3; k++) {
        const band = shape(group, new THREE.CylinderGeometry(0.076, 0.076, 0.035, 8), glow(), side * 0.245, -0.04, -0.3 + k * 0.17);
        band.rotation.x = Math.PI / 2;
        bands.push(band);
      }
    }

    // Lauf: zwei schwere Schienen, die beim Aufladen auseinanderfahren
    const rails = [-1, 1].map((side) => {
      const rail = new THREE.Group();
      rail.userData.side = side;
      box(rail, HULL, 0.06, 0.11, 1.0, 0, 0, -0.8);
      box(rail, GOLD, 0.064, 0.012, 0.9, 0, 0.061, -0.8);
      for (let i = 0; i < 5; i++) box(rail, PLATE, 0.075, 0.15, 0.04, 0, 0, -0.45 - i * 0.18);
      rail.position.x = side * 0.1;
      group.add(rail);
      return rail;
    });

    // Gyro-Käfig: drei Ringe auf verschiedenen Achsen um den schwarzen Kern
    const cage = new THREE.Group();
    cage.position.set(0, 0, -0.95);
    group.add(cage);
    const rings = [[0.205, 0], [0.245, 1.05], [0.275, -1.05]].map(([radius, tilt], i) => {
      const gimbal = new THREE.Group();
      gimbal.rotation.x = tilt;
      cage.add(gimbal);
      const ring = shape(gimbal, new THREE.TorusGeometry(radius, 0.015, 5, 22), glow(), 0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + i;
        box(ring, GOLD, 0.03, 0.03, 0.05, Math.cos(a) * radius, Math.sin(a) * radius, 0, 0, 0, a);
      }
      return ring;
    });
    const core = shape(cage, new THREE.IcosahedronGeometry(0.064, 1), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 0, 0);
    const halo = shape(cage, new THREE.IcosahedronGeometry(0.085, 1), additive(VIOLET, 0.5), 0, 0, 0);
    const disc = shape(cage, new THREE.TorusGeometry(0.115, 0.007, 4, 28), additive(0xffb347, 0.95), 0, 0, 0);
    disc.rotation.x = 1.2;

    // Mündungsring
    shape(group, new THREE.TorusGeometry(0.17, 0.02, 5, 16), glow(), 0, 0, -1.29);
    tube(group, HULL, 0.16, 0.05, 0, 0, -1.24, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      box(group, GOLD, 0.03, 0.05, 0.12, Math.cos(a) * 0.19, Math.sin(a) * 0.19, -1.26, 0, 0, a + Math.PI / 2);
    }

    // Zellenkammer oben: die Singularitätszelle wird beim Nachladen gewechselt.
    const cell = new THREE.Group();
    const cellMaterial = glow();
    cell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.17, 8), cellMaterial));
    cell.children[0].position.set(0, 0.14, 0.08);
    box(cell, STEEL, 0.13, 0.02, 0.13, 0, 0.065, 0.08);
    box(cell, STEEL, 0.13, 0.02, 0.13, 0, 0.225, 0.08);
    group.add(cell);
    for (const x of [-0.07, 0.07]) for (const z of [0.01, 0.15]) box(group, BLACK, 0.018, 0.14, 0.018, x, 0.14, z);
    const lids = [-1, 1].map((side) => {
      const lid = box(group, PLATE, 0.07, 0.016, 0.17, side * 0.036, 0.245, 0.08);
      lid.userData.side = side;
      return lid;
    });

    // Stütze, Griffe
    box(group, HULL, 0.22, 0.24, 0.28, 0, -0.04, 0.4);
    box(group, GOLD, 0.225, 0.04, 0.2, 0, 0.1, 0.4);
    box(group, BLACK, 0.2, 0.26, 0.04, 0, -0.04, 0.55);
    box(group, BLACK, 0.08, 0.18, 0.09, 0, -0.2, 0.12, 0.36);
    box(group, BLACK, 0.07, 0.14, 0.07, 0, -0.2, -0.4, -0.15);
    arm(group, [0.015, -0.24, 0.13], [0.3, -0.55, 0.5]);
    arm(group, [0, -0.24, -0.4], [-0.36, -0.58, 0.06]);

    // Holo-Visier: Ring zwischen zwei Streben, hoch genug, um über der Zellenkammer zu zielen
    const sightY = 0.4;
    for (const side of [-1, 1]) box(group, BLACK, 0.012, 0.3, 0.02, side * 0.07, sightY - 0.14, -0.5);
    box(group, BLACK, 0.152, 0.012, 0.02, 0, sightY + 0.066, -0.5);
    box(group, BLACK, 0.152, 0.012, 0.02, 0, sightY - 0.066, -0.5);
    const reticle = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), new THREE.MeshBasicMaterial({ color: VIOLET }));
    reticle.position.set(0, sightY, -0.5);
    FPS.glass.pane(group, 0.14, 0.126, 0, sightY, -0.5).userData.on(0);   // nur das Glas, das Absehen ist eigen
    group.add(reticle);
    const fine = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9, depthWrite: false });
    for (const side of [-1, 1]) {
      shape(reticle, new THREE.PlaneGeometry(0.05, 0.0012), fine, side * 0.042, 0, 0);
      shape(reticle, new THREE.PlaneGeometry(0.0012, 0.045), fine, 0, side * 0.038, 0);
      for (let i = 1; i <= 3; i++) shape(reticle, new THREE.PlaneGeometry(0.0012, 0.008), fine, side * (0.012 + i * 0.012), 0, 0);
    }
    shape(reticle, new THREE.RingGeometry(0.02, 0.0215, 32), fine, 0, 0, 0);

    let last = 0;
    const model = {
      group,
      parts: { magazine: cell },
      muzzle: anchor(group, 0, 0, -1.4),
      ejectPort: anchor(group, 0.1, 0.11, 0.02),
      ventPoint: anchor(group, 0, 0.25, 0.08),
      hip: new THREE.Vector3(0.27, -0.36, -0.8),
      ads: new THREE.Vector3(0, -sightY, -0.42),
      venting: false,

      reloadCues: [
        [0.04, 'heavyUnlock'],
        [0.12, 'hiss'],
        [0.27, 'coreOut'],
        [0.6, 'coreIn'],
        [0.74, 'heavyLock'],
        [0.78, 'chargeUp'],
        [0.97, 'ready']
      ],

      /** reload: 0 = nicht am Nachladen, sonst Fortschritt 0..1; charge: 0..1 beim Aufladen. */
      animate({ reload, ammo, sinceShot, time, charge = 0, ads = 0 }) {
        // Der Gyro-Käfig wirkt im Hüftanschlag riesig und zieht sich beim Zielen zusammen, damit er die Sicht frei lässt.
        cage.scale.setScalar(1.5 - 0.5 * smooth(ads));
        const dt = clamp(time - last, 0, 0.1);
        last = time;
        const open = segment(reload, 0.1, 0.2) * (1 - segment(reload, 0.7, 0.76));
        const out = segment(reload, 0.24, 0.4) * (1 - segment(reload, 0.5, 0.62));
        lids.forEach((lid) => { lid.position.x = lid.userData.side * (0.036 + open * 0.13); });
        cell.position.set(0, out * (reload < 0.45 ? 0.45 : -0.1), out * (reload < 0.45 ? -0.04 : 0));
        cell.rotation.x = -out * 0.5;
        cell.visible = !(reload > 0.42 && reload < 0.5);
        this.venting = reload > 0.12 && reload < 0.4;

        const loading = reload > 0;
        const powered = loading ? reload > 0.5 : ammo > 0;
        // Die Ringe drehen sich beim Aufladen immer schneller.
        const afterShot = Math.max(0, 1.4 - sinceShot) * 14;
        const speed = (powered ? 0.9 : 0.15) + charge * 34 + afterShot;
        rings.forEach((ring, i) => { ring.rotation.z += dt * speed * (i % 2 ? -1.15 : 1) * (1 + i * 0.2); });
        disc.rotation.z += dt * (speed * 1.6 + 1);

        const heat = clamp(charge + Math.max(0, 0.9 - sinceShot) * 0.9, 0, 1);
        const pulse = Math.sin(time * 6) * 0.35;
        const base = powered ? 1.5 + pulse : 0.1;
        rings.forEach((ring) => {
          ring.material.emissiveIntensity = base + heat * 6;
          ring.material.emissive.copy(violet).lerp(white, heat);
        });
        halo.scale.setScalar(powered ? 1 + charge * 1.5 + pulse * 0.1 : 0.4);
        halo.material.opacity = powered ? 0.45 + charge * 0.5 : 0.1;
        disc.scale.setScalar(1 + charge * 0.45);
        core.scale.setScalar(1 + charge * 0.25);
        cellMaterial.emissiveIntensity = powered ? 1.8 + pulse : 0.08;
        bands.forEach((band, i) => { band.material.emissiveIntensity = powered ? 0.8 + charge * 4 + Math.sin(time * 5 - i) * 0.4 : 0.05; });
        rails.forEach((rail) => { rail.position.x = rail.userData.side * (0.1 + charge * 0.04); });
        reticle.visible = ammo > 0 && !loading;
        reticle.material.color.copy(violet).lerp(white, charge);
      }
    };
    return model;
  }

  FPS.viewmodels.nova = buildSupernova;
})();
