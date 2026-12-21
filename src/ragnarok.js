// RAGNARÖK: Zielsender für die Orbitallanze. Satellitenschüssel, ausfahrende Antenne,
// drei Klauen um eine rote Linse, die sich beim Aufladen öffnen.
(() => {
  const { segment, clamp, smooth } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const HULL = 0x221c1e;
  const PLATE = 0x4a3b3d;
  const BONE = 0xd9cfbf;
  const BLACK = 0x0f0d0e;
  const STEEL = 0x8b8f99;
  const RED = 0xff2a1a;
  const WHITE = 0xffffff;

  const glow = () => new THREE.MeshStandardMaterial({ color: 0x3a0806, emissive: RED, emissiveIntensity: 2, flatShading: true });
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  const shape = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  function buildRagnarok() {
    const group = new THREE.Group();
    const red = new THREE.Color(RED);
    const white = new THREE.Color(WHITE);
    const glows = [];
    const lit = (material) => { glows.push(material); return material; };

    // Rumpf mit Knochenplatten und Kühlrippen
    box(group, HULL, 0.28, 0.26, 0.72, 0, 0, -0.05);
    box(group, BLACK, 0.31, 0.08, 0.6, 0, -0.15, -0.04);
    for (const side of [-1, 1]) {
      box(group, BONE, 0.035, 0.18, 0.46, side * 0.16, 0.02, -0.1);
      for (let i = 0; i < 6; i++) {
        const fin = shape(group, new THREE.BoxGeometry(0.05, 0.16, 0.018), lit(glow()), side * 0.18, 0.02, -0.3 + i * 0.075);
        fin.userData.index = i;
      }
      tube(group, STEEL, 0.05, 0.62, side * 0.2, -0.1, -0.25, 6);
    }

    // Lauf: sechskantiges Rohr, Ringe, vorne die Klauen um die Linse
    tube(group, HULL, 0.12, 0.6, 0, 0, -0.65, 6);
    for (let i = 0; i < 4; i++) {
      const ring = tube(group, PLATE, 0.135, 0.04, 0, 0, -0.45 - i * 0.13, 6);
      ring.material = lit(glow());
    }
    const head = new THREE.Group();
    head.position.set(0, 0, -0.98);
    group.add(head);
    tube(head, BLACK, 0.15, 0.08, 0, 0, 0, 8);
    const lens = shape(head, new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshBasicMaterial({ color: RED }), 0, 0, -0.06);
    const halo = shape(head, new THREE.IcosahedronGeometry(0.1, 1), additive(RED, 0.5), 0, 0, -0.06);
    const claws = [0, 1, 2].map((i) => {
      const pivot = new THREE.Group();
      pivot.rotation.z = (i / 3) * Math.PI * 2 + Math.PI / 2;
      head.add(pivot);
      const hinge = new THREE.Group();
      hinge.position.y = 0.12;
      pivot.add(hinge);
      box(hinge, PLATE, 0.05, 0.04, 0.3, 0, 0, -0.14);
      box(hinge, BONE, 0.04, 0.06, 0.05, 0, -0.03, -0.29, 0.6);
      const tip = shape(hinge, new THREE.BoxGeometry(0.02, 0.02, 0.2), lit(glow()), 0, -0.025, -0.15);
      tip.userData.claw = true;
      return hinge;
    });

    // Satellitenschüssel hinten oben, klappt beim Aufladen hoch und dreht sich
    // Sitzt links am Rumpf, damit sie weder Visier noch Blick verdeckt.
    const mast = new THREE.Group();
    mast.position.set(-0.2, 0.08, -0.02);
    mast.scale.setScalar(0.72);
    group.add(mast);
    box(mast, BLACK, 0.05, 0.08, 0.05, 0, 0.04, 0);
    const dish = new THREE.Group();
    dish.position.y = 0.09;
    mast.add(dish);
    const bowl = shape(dish, new THREE.CylinderGeometry(0.17, 0.035, 0.07, 10, 1, true), new THREE.MeshStandardMaterial({ color: BONE, flatShading: true, side: THREE.DoubleSide }), 0, 0.035, 0);
    bowl.rotation.x = 0;
    box(dish, BLACK, 0.012, 0.16, 0.012, 0, 0.1, 0);
    const feed = shape(dish, new THREE.OctahedronGeometry(0.022, 0), lit(glow()), 0, 0.18, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const strut = box(dish, BLACK, 0.008, 0.17, 0.008, Math.cos(a) * 0.08, 0.1, Math.sin(a) * 0.08);
      strut.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
    }

    // Teleskopantenne an der rechten Seite
    const antenna = new THREE.Group();
    antenna.position.set(0.17, 0.12, 0.05);
    group.add(antenna);
    const segments = [0.012, 0.009, 0.006].map((r, i) => {
      const seg = shape(antenna, new THREE.CylinderGeometry(r, r, 0.16, 5), new THREE.MeshStandardMaterial({ color: STEEL, flatShading: true }), 0, 0.08, 0);
      seg.userData.index = i;
      return seg;
    });
    const beacon = shape(antenna, new THREE.OctahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: RED }), 0, 0.17, 0);

    // Zielmodul, wird beim Nachladen getauscht
    const cell = new THREE.Group();
    const cellMaterial = lit(glow());
    const cellCore = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.14), cellMaterial);
    cellCore.position.set(0, 0.19, -0.12);
    cell.add(cellCore);
    box(cell, STEEL, 0.12, 0.02, 0.17, 0, 0.125, -0.12);
    group.add(cell);
    const lids = [-1, 1].map((side) => {
      const lid = box(group, PLATE, 0.065, 0.016, 0.19, side * 0.033, 0.262, -0.12);
      lid.userData.side = side;
      return lid;
    });
    for (const x of [-0.068, 0.068]) box(group, BLACK, 0.016, 0.14, 0.2, x, 0.19, -0.12);

    // Schulterstütze und Griffe
    box(group, HULL, 0.24, 0.26, 0.3, 0, -0.03, 0.45);
    box(group, BONE, 0.245, 0.05, 0.22, 0, 0.11, 0.45);
    box(group, BLACK, 0.22, 0.28, 0.04, 0, -0.03, 0.61);
    box(group, BLACK, 0.08, 0.18, 0.09, 0, -0.21, 0.14, 0.36);
    box(group, BLACK, 0.07, 0.15, 0.07, 0, -0.21, -0.42, -0.15);
    arm(group, [0.015, -0.25, 0.15], [0.3, -0.56, 0.52]);
    arm(group, [0, -0.25, -0.42], [-0.36, -0.6, 0.04]);

    // Holo-Visier, hoch über Zielmodul und Lauf
    const sightY = 0.42;
    for (const side of [-1, 1]) box(group, BLACK, 0.012, 0.3, 0.02, side * 0.075, sightY - 0.14, -0.55);
    box(group, BLACK, 0.162, 0.012, 0.02, 0, sightY + 0.07, -0.55);
    box(group, BLACK, 0.162, 0.012, 0.02, 0, sightY - 0.07, -0.55);
    const reticle = new THREE.Mesh(new THREE.OctahedronGeometry(0.008, 0), new THREE.MeshBasicMaterial({ color: RED }));
    reticle.position.set(0, sightY, -0.55);
    FPS.glass.pane(group, 0.15, 0.126, 0, sightY, -0.55).userData.on(0);   // nur das Glas, das Absehen ist eigen
    group.add(reticle);
    const fine = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.9, depthWrite: false });
    for (const side of [-1, 1]) {
      shape(reticle, new THREE.PlaneGeometry(0.04, 0.0012), fine, side * 0.04, 0, 0);
      shape(reticle, new THREE.PlaneGeometry(0.0012, 0.04), fine, 0, side * 0.04, 0);
      // Eckwinkel wie bei einem Zielmarkierer
      shape(reticle, new THREE.PlaneGeometry(0.014, 0.0012), fine, side * 0.024, 0.03, 0);
      shape(reticle, new THREE.PlaneGeometry(0.014, 0.0012), fine, side * 0.024, -0.03, 0);
      shape(reticle, new THREE.PlaneGeometry(0.0012, 0.014), fine, side * 0.031, 0.023, 0);
      shape(reticle, new THREE.PlaneGeometry(0.0012, 0.014), fine, side * 0.031, -0.023, 0);
    }

    let last = 0;
    return {
      group,
      parts: {},
      muzzle: anchor(group, 0, 0, -1.12),
      ejectPort: anchor(group, 0.1, 0.11, 0),
      ventPoint: anchor(group, 0, 0.27, -0.12),
      hip: new THREE.Vector3(0.27, -0.37, -0.78),
      ads: new THREE.Vector3(0, -sightY, -0.4),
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

      animate({ reload, ammo, sinceShot, time, charge = 0, ads = 0 }) {
        const dt = clamp(time - last, 0, 0.1);
        last = time;
        const loading = reload > 0;
        const powered = loading ? reload > 0.5 : ammo > 0;
        // Nach dem Schuss bleibt die Verbindung zum Satelliten noch eine Weile offen.
        const linked = ammo === 0 && !loading && sinceShot < 7;

        // Zielmodul tauschen
        const open = segment(reload, 0.1, 0.2) * (1 - segment(reload, 0.7, 0.76));
        const out = segment(reload, 0.24, 0.4) * (1 - segment(reload, 0.5, 0.62));
        lids.forEach((lid) => { lid.position.x = lid.userData.side * (0.033 + open * 0.12); });
        cell.position.set(0, out * (reload < 0.45 ? 0.42 : -0.1), out * (reload < 0.45 ? -0.04 : 0));
        cell.rotation.x = -out * 0.5;
        cell.visible = !(reload > 0.42 && reload < 0.5);
        this.venting = reload > 0.12 && reload < 0.4;

        // Schüssel klappt hoch und dreht sich, Antenne fährt aus.
        const up = Math.max(charge, linked ? 1 : 0, powered ? 0.15 : 0);
        const fold = smooth(clamp(up, 0, 1));
        dish.rotation.z = 1.35 * (1 - fold) + 0.2 * fold;
        dish.rotation.y += dt * (0.4 + charge * 9 + (linked ? 3 : 0));
        dish.scale.setScalar(1 - 0.35 * smooth(ads));
        const extend = Math.max(charge, linked ? 1 : 0) * (1 - smooth(ads) * 0.7);
        segments.forEach((seg) => { seg.position.y = 0.08 + seg.userData.index * 0.15 * extend; });
        beacon.position.y = 0.17 + 0.3 * extend;
        beacon.visible = powered || linked ? Math.sin(time * (linked ? 22 : 5)) > -0.2 : false;

        // Klauen öffnen sich, Linse wächst und wird weiß.
        const spread = charge * 0.38 + Math.max(0, 0.6 - sinceShot) * 0.7;
        claws.forEach((claw) => { claw.rotation.x = spread; });
        lens.scale.setScalar(powered || linked ? 1 + charge * 0.6 : 0.6);
        lens.material.color.copy(red).lerp(white, powered ? charge * 0.8 : 0);
        if (!powered && !linked) lens.material.color.setHex(0x330604);
        halo.scale.setScalar(powered || linked ? 1 + charge * 0.9 + Math.sin(time * 7) * 0.08 : 0.3);
        halo.material.opacity = powered || linked ? 0.4 + charge * 0.5 : 0.05;

        const heat = clamp(charge + Math.max(0, 1.2 - sinceShot) * 0.8, 0, 1);
        const pulse = Math.sin(time * 5) * 0.4;
        glows.forEach((material, i) => {
          material.emissiveIntensity = powered || linked ? 1.4 + pulse * (i % 2 ? 1 : -1) + heat * 6 : 0.08;
          material.emissive.copy(red).lerp(white, heat * 0.7);
        });
        feed.rotation.y += dt * 6;
        reticle.visible = ammo > 0 && !loading;
        reticle.material.color.copy(red).lerp(white, charge);
      }
    };
  }

  FPS.viewmodels.ragnarok = buildRagnarok;
})();
