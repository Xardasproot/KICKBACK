// Super-Shotgun: vier Läufe im Block, kippt zum Nachladen auf und wirft die Hülsen aus.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const WOOD = 0x8a4b2a;
  const DARKWOOD = 0x6b3820;
  const STEEL = 0x5b6472;
  const BLACK = 0x1b1e24;
  const BRASS = 0xe0b04a;
  const SHELL = 0xd93636;

  function buildShotgun() {
    const group = new THREE.Group();

    // Schaft und Kasten
    box(group, WOOD, 0.062, 0.1, 0.2, 0, -0.045, 0.25, 0.16);
    box(group, DARKWOOD, 0.066, 0.13, 0.03, 0, -0.066, 0.355, 0.1);
    box(group, WOOD, 0.056, 0.075, 0.14, 0, -0.045, 0.12, 0.42);      // Pistolengriff
    box(group, STEEL, 0.1, 0.1, 0.13, 0, -0.005, 0.04);               // Kasten
    box(group, BRASS, 0.106, 0.05, 0.09, 0, -0.012, 0.04);            // Messingplatten
    box(group, BLACK, 0.012, 0.012, 0.08, 0, -0.078, 0.03);           // Abzugbügel
    for (const side of [-1, 1]) box(group, BLACK, 0.014, 0.035, 0.018, side * 0.024, 0.058, 0.085, -0.5);   // Hähne
    for (const side of [-1, 1]) {   // Gravur und Schrauben auf den Messingplatten
      box(group, STEEL, 0.004, 0.005, 0.06, side * 0.054, 0.002, 0.04);
      for (const z of [0.008, 0.072]) box(group, BLACK, 0.004, 0.009, 0.009, side * 0.054, -0.024, z, 0.7);
    }
    box(group, BRASS, 0.064, 0.012, 0.02, 0, -0.004, 0.335, 0.1);
    const lever = box(group, BRASS, 0.016, 0.012, 0.06, 0, 0.052, 0.09);

    // Laufblock: kippt um das Scharnier vorne unten am Kasten
    const barrels = new THREE.Group();
    barrels.position.set(0, -0.045, -0.03);
    group.add(barrels);
    const at = [[-0.026, 0.074], [0.026, 0.074], [-0.026, 0.024], [0.026, 0.024]];
    for (const [x, y] of at) {
      tube(barrels, STEEL, 0.026, 0.46, x, y, -0.235);
      tube(barrels, BLACK, 0.019, 0.01, x, y, -0.4665);               // Mündungen
    }
    for (const z of [-0.18, -0.44]) box(barrels, BLACK, 0.112, 0.112, 0.022, 0, 0.049, z);   // Schellen
    box(barrels, STEEL, 0.014, 0.012, 0.42, 0, 0.104, -0.24);         // Laufschiene
    box(barrels, WOOD, 0.096, 0.052, 0.2, 0, -0.008, -0.17);          // Vorderschaft
    for (let i = 0; i < 4; i++) box(barrels, DARKWOOD, 0.1, 0.012, 0.012, 0, -0.012, -0.1 - i * 0.045);

    // Patronen in den Kammern
    const shells = at.map(([x, y]) => {
      const shell = new THREE.Group();
      tube(shell, SHELL, 0.018, 0.06, 0, 0, -0.03);
      tube(shell, BRASS, 0.0205, 0.016, 0, 0, 0.006);
      shell.position.set(x, y, 0);
      barrels.add(shell);
      return shell;
    });

    // Rundes Reflexvisier auf dem Kasten; der Kreis zeigt ungefähr die Schrotgarbe
    const sightY = 0.128;
    const sight = FPS.viewmodelKit.sights(group);
    box(sight, BLACK, 0.034, 0.024, 0.05, 0, 0.056, 0.02);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0045, 6, 28), FPS.util.flat(BLACK));
    ring.position.set(0, sightY, 0.01);
    sight.add(ring);
    for (const side of [-1, 1]) box(sight, BRASS, 0.008, 0.016, 0.02, side * 0.046, sightY, 0.01);
    box(sight, BLACK, 0.02, 0.02, 0.016, 0, sightY - 0.05, 0.01);
    const glass = FPS.glass.pane(sight, 0.085, 0.085, 0, sightY, 0.01, { color: 0xffb52e, style: 'shot', round: true });

    arm(group, [0.012, -0.09, 0.13], [0.23, -0.42, 0.4]);
    // Die linke Hand hält den Vorderschaft und kippt mit
    const hand = new THREE.Group();
    arm(hand, [-0.012, -0.05, -0.2], [-0.27, -0.4, 0.12]);
    barrels.add(hand);

    return {
      group,
      parts: {},
      muzzle: anchor(barrels, 0, 0.049, -0.5),
      ejectPort: anchor(group, 0, 0.05, 0.02),
      hip: new THREE.Vector3(0.18, -0.19, -0.5),
      ads: new THREE.Vector3(0, -sightY, -0.3),
      reloadCues: [[0.08, 'breakOpen'], [0.5, 'shellsIn'], [0.78, 'breakClose']],

      animate({ reload, ammo, sinceShot }) {
        const open = segment(reload, 0.05, 0.2) * (1 - segment(reload, 0.7, 0.8));
        barrels.rotation.x = -open * 0.75;
        lever.rotation.y = segment(reload, 0, 0.06) * (1 - segment(reload, 0.74, 0.82)) * 0.8;
        hand.position.y = -segment(reload, 0.28, 0.4) * (1 - segment(reload, 0.52, 0.64)) * 0.35;
        // Neue Patronen gleiten hinein; leere Kammern bleiben offen, bis nachgeladen wird
        const push = segment(reload, 0.38, 0.54);
        const loading = reload > 0;
        shells.forEach((shell, i) => {
          shell.visible = loading ? reload > 0.36 : true;
          shell.position.z = loading ? (1 - push) * (0.09 + i * 0.012) : 0;
        });
        glass.userData.on(loading ? 0.25 : ammo > 0 ? 1 : 0.4);
        // Verschlussstoß direkt nach dem Schuss
        barrels.position.z = -0.03 + Math.max(0, 0.12 - sinceShot) * 0.18;
      }
    };
  }

  FPS.viewmodels.shotgun = buildShotgun;
})();
