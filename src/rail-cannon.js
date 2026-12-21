// Rail-Cannon: überdimensionales Viewmodel mit Energiekernen und schwerer Nachlademechanik.
(() => {
  const { flat, segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const HULL = 0x424a5c;
  const ARMOR = 0xd9662b;
  const BLACK = 0x171a21;
  const STEEL = 0x9aa5b8;
  const ENERGY = 0x35e8ff;

  /** Eigenes Material je Teil, damit jede Spule einzeln glühen kann. */
  const glow = () => new THREE.MeshStandardMaterial({ color: 0x0b3540, emissive: ENERGY, emissiveIntensity: 2, flatShading: true });

  const shape = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  function buildRailCannon() {
    const group = new THREE.Group();

    // Rumpf und Panzerplatten
    box(group, HULL, 0.17, 0.16, 0.4, 0, -0.01, -0.02);
    box(group, BLACK, 0.19, 0.05, 0.34, 0, -0.085, -0.02);
    for (const side of [-1, 1]) {
      box(group, ARMOR, 0.025, 0.11, 0.3, side * 0.096, 0, -0.03);
      for (let i = 0; i < 4; i++) box(group, BLACK, 0.028, 0.115, 0.022, side * 0.097, 0, -0.13 + i * 0.065, 0.55);
      tube(group, STEEL, 0.018, 0.5, side * 0.085, -0.075, -0.36, 6);   // Hydraulikrohre
    }

    // Dicker Lauf mit Ober- und Unterschiene
    tube(group, BLACK, 0.07, 0.56, 0, 0, -0.48);
    box(group, HULL, 0.075, 0.04, 0.6, 0, 0.098, -0.5);
    box(group, HULL, 0.075, 0.04, 0.6, 0, -0.098, -0.5);

    // Vier Spulen
    const coils = [];
    for (let i = 0; i < 4; i++) {
      const z = -0.3 - i * 0.125;
      tube(group, STEEL, 0.093, 0.028, 0, 0, z + 0.024);
      const coil = shape(group, new THREE.TorusGeometry(0.096, 0.017, 4, 8), glow(), 0, 0, z - 0.006);
      coils.push(coil);
    }

    // Mündung
    tube(group, HULL, 0.115, 0.1, 0, 0, -0.82);
    tube(group, ARMOR, 0.125, 0.026, 0, 0, -0.85);
    tube(group, BLACK, 0.072, 0.012, 0, 0, -0.874);
    const throat = shape(group, new THREE.CircleGeometry(0.05, 8), glow(), 0, 0, -0.882);
    throat.rotation.y = Math.PI;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      box(group, STEEL, 0.03, 0.03, 0.14, Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.87, 0, 0, a);
    }

    // Kernkammer: zwei glühende Energiekerne, die beim Nachladen ausgetauscht werden.
    const cartridge = new THREE.Group();
    box(cartridge, STEEL, 0.1, 0.022, 0.19, 0, 0.082, 0.02);
    const cores = [-0.026, 0.066].map((z) => {
      const core = shape(cartridge, new THREE.IcosahedronGeometry(0.042, 0), glow(), 0, 0.122, z);
      box(cartridge, BLACK, 0.11, 0.018, 0.016, 0, 0.094, z + 0.046);
      return core;
    });
    group.add(cartridge);

    // Verschlussklappe: Bügel, die hinten angeschlagen sind und aufschwingen.
    const lid = new THREE.Group();
    lid.position.set(0, 0.1, 0.13);
    for (const side of [-1, 1]) box(lid, ARMOR, 0.018, 0.022, 0.22, side * 0.062, 0.035, -0.11);
    box(lid, ARMOR, 0.142, 0.022, 0.024, 0, 0.075, -0.2);
    for (const side of [-1, 1]) box(lid, BLACK, 0.018, 0.045, 0.024, side * 0.062, 0.053, -0.2);
    group.add(lid);

    // Offenes Visier vorne auf der Schiene
    const sightY = 0.265;
    for (const side of [-1, 1]) box(group, BLACK, 0.012, 0.22, 0.02, side * 0.07, sightY - 0.04, -0.6);
    box(group, BLACK, 0.152, 0.012, 0.02, 0, sightY + 0.066, -0.6);
    box(group, BLACK, 0.152, 0.012, 0.02, 0, sightY - 0.066, -0.6);
    const reticle = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), new THREE.MeshBasicMaterial({ color: ENERGY }));
    reticle.position.set(0, sightY, -0.6);
    FPS.glass.pane(group, 0.14, 0.126, 0, sightY, -0.6).userData.on(0);   // nur das Glas, das Absehen ist eigen
    group.add(reticle);
    // Feines Holo-Absehen rund um den Punkt
    const fine = new THREE.MeshBasicMaterial({ color: ENERGY, transparent: true, opacity: 0.85, depthWrite: false });
    for (const side of [-1, 1]) {
      shape(reticle, new THREE.PlaneGeometry(0.045, 0.0012), fine, side * 0.04, 0, 0);
      shape(reticle, new THREE.PlaneGeometry(0.0012, 0.04), fine, 0, side * 0.035, 0);
      for (let i = 1; i <= 2; i++) shape(reticle, new THREE.PlaneGeometry(0.0012, 0.008), fine, side * (0.018 + i * 0.013), 0, 0);
    }
    shape(reticle, new THREE.RingGeometry(0.0185, 0.0198, 32), fine, 0, 0, 0);

    // Stütze, Griffe und Gegengewicht
    box(group, HULL, 0.13, 0.17, 0.2, 0, -0.03, 0.28);
    box(group, ARMOR, 0.145, 0.05, 0.14, 0, 0.065, 0.29);
    box(group, BLACK, 0.15, 0.2, 0.035, 0, -0.035, 0.395);
    box(group, BLACK, 0.065, 0.15, 0.075, 0, -0.17, 0.09, 0.36);
    box(group, BLACK, 0.055, 0.11, 0.06, 0, -0.165, -0.3, -0.15);

    arm(group, [0.015, -0.18, 0.095], [0.26, -0.46, 0.36]);
    arm(group, [-0.02, -0.18, -0.3], [-0.3, -0.48, 0.06]);

    const model = {
      group,
      parts: { magazine: cartridge, lid },
      muzzle: anchor(group, 0, 0, -0.93),
      ejectPort: anchor(group, 0.1, 0.11, 0.02),
      ventPoint: anchor(group, 0, 0.12, 0.02),
      hip: new THREE.Vector3(0.24, -0.25, -0.68),
      ads: new THREE.Vector3(0, -sightY, -0.3),
      venting: false,

      reloadCues: [
        [0.04, 'heavyUnlock'],
        [0.13, 'hiss'],
        [0.27, 'coreOut'],
        [0.57, 'coreIn'],
        [0.71, 'heavyLock'],
        [0.75, 'chargeUp'],
        [0.97, 'ready']
      ],

      /** reload: 0 = nicht am Nachladen, sonst Fortschritt 0..1. */
      animate({ reload, ammo, sinceShot, time }) {
        const open = segment(reload, 0.1, 0.2) * (1 - segment(reload, 0.66, 0.73));
        const out = segment(reload, 0.24, 0.38) * (1 - segment(reload, 0.46, 0.6));
        lid.rotation.x = open * 1.25;
        cartridge.position.set(out * 0.3, out * (reload < 0.42 ? 0.24 : -0.34), 0);
        cartridge.rotation.z = -out * 1.3;
        cartridge.visible = !(reload > 0.38 && reload < 0.46);
        this.venting = reload > 0.12 && reload < 0.34;

        const loading = reload > 0;
        const fresh = reload > 0.46;
        const pulse = Math.sin(time * 7) * 0.45;
        cores.forEach((core, i) => {
          const full = loading ? fresh : i < ammo;
          core.material.emissiveIntensity = full ? 2.2 + pulse : 0.08;
          core.rotation.set(time * 1.3 + i, time * 1.9, 0);
        });

        coils.forEach((coil, i) => {
          let power = ammo > 0 ? 1.6 + Math.sin(time * 5 - i * 1.2) * 0.6 : 0.08;
          // Beim Aufladen zünden die Spulen nacheinander.
          if (loading) power = 0.08 + segment(reload, 0.75 + i * 0.045, 0.8 + i * 0.045) * 3.2;
          // Direkt nach dem Schuss glüht alles überhell und kühlt ab.
          if (sinceShot < 0.8) power += (0.8 - sinceShot) * 6;
          coil.material.emissiveIntensity = power;
        });
        throat.material.emissiveIntensity = coils[3].material.emissiveIntensity;
        reticle.visible = ammo > 0 && !loading;
      }
    };
    return model;
  }

  FPS.viewmodels.rail = buildRailCannon;
})();
