// Schwere Waffen: LMG mit Gurtkasten und der Raketenwerfer.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;
  const STEEL = 0x3a404b;
  const BLACK = 0x1b1e24;
  const OLIVE = 0x5d6647;
  const BRASS = 0xf2b134;
  const ORANGE = 0xff7a3d;

  FPS.viewmodels.lmg = () => {
    const group = new THREE.Group();
    box(group, OLIVE, 0.085, 0.1, 0.38, 0, 0, -0.06);
    box(group, BLACK, 0.05, 0.02, 0.2, 0, 0.058, 0.02);
    box(group, STEEL, 0.07, 0.07, 0.26, 0, 0.006, -0.37);
    for (let i = 0; i < 5; i++) box(group, BLACK, 0.074, 0.02, 0.022, 0, 0.012, -0.27 - i * 0.05);
    tube(group, BLACK, 0.02, 0.34, 0, 0.012, -0.66);
    tube(group, STEEL, 0.029, 0.09, 0, 0.012, -0.84, 6);
    tube(group, STEEL, 0.012, 0.3, 0, -0.03, -0.6);
    for (const k of [-1, 1]) box(group, STEEL, 0.014, 0.014, 0.26, k * 0.035, -0.05, -0.62, 0.05, k * 0.12);   // Zweibein, angelegt
    box(group, BLACK, 0.05, 0.13, 0.062, 0, -0.1, 0.08, 0.34);
    box(group, OLIVE, 0.06, 0.12, 0.2, 0, -0.02, 0.25);
    box(group, BLACK, 0.066, 0.14, 0.025, 0, -0.025, 0.36);
    const handle = box(group, BLACK, 0.02, 0.05, 0.15, -0.05, 0.062, -0.2);
    handle.rotation.z = 1;   // umgeklappt, sonst steht er im Visier

    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) box(group, STEEL, 0.004, 0.01, 0.01, side * 0.043, -0.03, 0.09 - i * 0.12, 0.7);   // Schrauben
      box(group, BLACK, 0.004, 0.03, 0.09, side * 0.043, 0.012, -0.08);
    }
    box(group, ORANGE, 0.087, 0.008, 0.05, 0, -0.045, 0.08);

    // Deckel klappt beim Nachladen auf
    const cover = new THREE.Group();
    cover.position.set(0, 0.052, 0.08);
    box(cover, STEEL, 0.088, 0.03, 0.24, 0, 0.012, -0.12);
    box(cover, ORANGE, 0.03, 0.012, 0.03, 0, 0.03, -0.2);
    group.add(cover);

    const magazine = new THREE.Group();
    box(magazine, OLIVE, 0.12, 0.15, 0.15, -0.035, -0.13, -0.1);
    box(magazine, BLACK, 0.124, 0.02, 0.154, -0.035, -0.06, -0.1);
    const belt = Array.from({ length: 6 }, (_, i) => {
      const round = box(magazine, BRASS, 0.012, 0.014, 0.062, -0.062 + i * 0.004, -0.045 + i * 0.016, -0.1);
      round.rotation.z = i * 0.12;
      return round;
    });
    group.add(magazine);

    const sightY = 0.135;
    box(group, BLACK, 0.05, 0.03, 0.05, 0, 0.082, -0.02);
    for (const side of [-1, 1]) box(group, BLACK, 0.007, 0.062, 0.03, side * 0.038, sightY - 0.002, -0.02);
    for (const k of [-1, 1]) box(group, BLACK, 0.083, 0.007, 0.03, 0, sightY + k * 0.031, -0.02);
    FPS.glass.pane(group, 0.069, 0.055, 0, sightY, -0.016, { color: 0xff3b3b, style: 'dot' });

    arm(group, [0.012, -0.11, 0.085], [0.22, -0.42, 0.45]);
    arm(group, [-0.02, -0.05, -0.36], [-0.28, -0.42, 0.18]);

    return {
      group,
      parts: { magazine },
      muzzle: anchor(group, 0, 0.012, -0.89),
      ejectPort: anchor(group, 0.05, 0.01, -0.05),
      hip: new THREE.Vector3(0.17, -0.17, -0.42),
      ads: new THREE.Vector3(0, -sightY, -0.3),
      reloadCues: [[0.12, 'boltOpen'], [0.3, 'magOut'], [0.62, 'magIn'], [0.8, 'breakClose'], [0.9, 'charge']],
      animate({ reload, ammo }) {
        const open = segment(reload, 0.08, 0.18) * (1 - segment(reload, 0.74, 0.82));
        cover.rotation.x = open * 1.15;
        const drop = segment(reload, 0.24, 0.38) * (1 - segment(reload, 0.48, 0.64));
        magazine.position.set(-drop * 0.12, -drop * 0.34, 0);
        belt.forEach((r, i) => { r.visible = reload > 0 || ammo > i; });
      }
    };
  };

  FPS.viewmodels.rocket = () => {
    const group = new THREE.Group();
    tube(group, OLIVE, 0.062, 0.95, 0, 0.02, -0.06, 12);
    tube(group, BLACK, 0.072, 0.05, 0, 0.02, -0.53, 12);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.062, 0.16, 12), FPS.util.flat(STEEL));
    horn.rotation.x = Math.PI / 2;
    horn.position.set(0, 0.02, 0.48);
    group.add(horn);
    for (const z of [-0.36, 0.1]) tube(group, STEEL, 0.066, 0.03, 0, 0.02, z, 12);
    box(group, ORANGE, 0.02, 0.012, 0.18, 0, 0.083, -0.14);
    box(group, BLACK, 0.045, 0.13, 0.055, 0, -0.1, -0.06, 0.25);
    box(group, BLACK, 0.045, 0.11, 0.05, 0, -0.09, -0.3, -0.1);
    box(group, BLACK, 0.1, 0.05, 0.16, 0, -0.055, 0.2);

    for (let i = 0; i < 4; i++) box(group, i % 2 ? BLACK : BRASS, 0.004, 0.05, 0.022, 0.0625, 0.02, 0.2 + i * 0.022, 0.5);   // Warnstreifen
    for (const z of [-0.44, 0.3]) tube(group, BLACK, 0.0645, 0.014, 0, 0.02, z);

    // Rakete steckt vorn im Rohr
    const magazine = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 10), FPS.util.flat(0x4c5a35));
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.02, -0.68);
    magazine.add(tip);
    tube(magazine, 0x4c5a35, 0.075, 0.07, 0, 0.02, -0.55, 10);
    tube(magazine, ORANGE, 0.077, 0.014, 0, 0.02, -0.58, 10);
    group.add(magazine);

    const sightY = 0.15;
    box(group, BLACK, 0.03, 0.05, 0.07, 0, 0.09, -0.2);
    for (const side of [-1, 1]) box(group, BLACK, 0.008, 0.07, 0.035, side * 0.043, sightY, -0.2);
    for (const k of [-1, 1]) box(group, BLACK, 0.094, 0.008, 0.035, 0, sightY + k * 0.034, -0.2);
    FPS.glass.pane(group, 0.078, 0.06, 0, sightY, -0.196, { color: 0xffb52e, style: 'ring' });

    arm(group, [0.01, -0.11, -0.05], [0.24, -0.42, 0.4]);
    arm(group, [-0.02, -0.1, -0.3], [-0.26, -0.42, 0.18]);
    return {
      group,
      parts: { magazine },
      muzzle: anchor(group, 0, 0.02, -0.6),
      ejectPort: anchor(group, 0.05, 0.02, 0),
      hip: new THREE.Vector3(0.19, -0.12, -0.34),
      ads: new THREE.Vector3(0, -sightY, -0.3),
      reloadCues: [[0.2, 'shellsIn'], [0.62, 'magIn'], [0.8, 'charge']],
      animate({ reload, ammo }) {
        magazine.visible = reload > 0.18 || (reload === 0 && ammo > 0);
        magazine.position.z = -(1 - segment(reload || 1, 0.3, 0.66)) * 0.4;
        magazine.position.y = -(1 - segment(reload || 1, 0.18, 0.42)) * 0.3;
      }
    };
  };
})();
