// Zweitwaffe DEAGLE: schwere Pistole mit zurücklaufendem Schlitten und kleinem Leuchtvisier.
(() => {
  const { segment } = FPS.util;
  const { box, tube, plate, bore, guard, sweep, anchor, arm } = FPS.viewmodelKit;

  const STEEL = 0xc3cad4;
  const DARK = 0x3a404b;
  const BLACK = 0x1b1e24;
  const ACCENT = 0xff7a3d;

  FPS.viewmodels.deagle = () => {
    const group = new THREE.Group();

    // Rahmen, Abzug und Griff
    plate(group, DARK, 0.042, [
      [-0.215, 0.012], [-0.215, -0.014], [-0.205, -0.022], [-0.04, -0.024], [0.0, -0.026], [0.004, -0.05], [0.012, -0.072], [0.014, -0.096], [0.026, -0.138],
      [0.088, -0.138], [0.088, -0.118], [0.074, -0.076], [0.06, -0.036], [0.072, -0.008], [0.062, 0.012]
    ], { b: 0.008 });
    guard(group, DARK, -0.022, -0.086, 0.008, 0.042);
    for (const side of [-1, 1]) {
      plate(group, BLACK, 0.006, [[0.012, -0.034], [0.022, -0.074], [0.034, -0.128], [0.08, -0.128], [0.066, -0.076], [0.052, -0.034]], { b: 0.002, x: side * 0.022 });   // Griffschalen
      box(group, ACCENT, 0.004, 0.014, 0.014, side * 0.025, -0.07, 0.044, -0.3);
    }
    const hammer = box(group, BLACK, 0.014, 0.034, 0.014, 0, 0.034, 0.066, -0.5);

    // Schlitten mit Lauf und Visier
    const slide = new THREE.Group();
    group.add(slide);
    plate(slide, STEEL, 0.046, [[-0.255, 0.012], [-0.255, 0.044], [-0.235, 0.071], [0.045, 0.071], [0.056, 0.056], [0.056, 0.012]], { b: 0.01 });
    box(slide, DARK, 0.0475, 0.004, 0.24, 0, 0.022, -0.12);
    box(slide, DARK, 0.018, 0.006, 0.22, 0, 0.073, -0.12);
    for (let i = 0; i < 4; i++) box(slide, DARK, 0.0475, 0.032, 0.005, 0, 0.038, 0.042 - i * 0.012);
    box(slide, BLACK, 0.034, 0.02, 0.06, 0.008, 0.06, -0.075);         // Auswurffenster
    tube(slide, BLACK, 0.0155, 0.012, 0, 0.04, -0.256);
    bore(slide, 0.0105, 0.04, -0.262);

    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) box(slide, DARK, 0.004, 0.03, 0.006, side * 0.0228, 0.036, -0.2 - i * 0.014, 0.25);

    const sightY = 0.112;
    const sight = FPS.viewmodelKit.sights(slide);
    box(sight, BLACK, 0.036, 0.014, 0.045, 0, 0.078, 0.01);
    for (const side of [-1, 1]) box(sight, BLACK, 0.006, 0.052, 0.022, side * 0.03, sightY - 0.004, 0);
    box(sight, BLACK, 0.066, 0.006, 0.022, 0, sightY + 0.024, 0);
    FPS.glass.pane(sight, 0.055, 0.046, 0, sightY, 0.004, { color: 0x3dff7a, style: 'dot' });

    const magazine = new THREE.Group();
    sweep(magazine, STEEL, { w: 0.026, d: 0.044, y: -0.02, z: 0.03, length: 0.12, tilt: -0.24 });
    box(magazine, DARK, 0.042, 0.014, 0.068, 0, -0.143, 0.059).userData.foot = true;
    group.add(magazine);

    arm(group, [0.01, -0.085, 0.045], [0.2, -0.42, 0.42]);
    arm(group, [-0.035, -0.095, 0.02], [-0.25, -0.42, 0.32]);

    return {
      group,
      parts: { magazine },
      muzzle: anchor(group, 0, 0.04, -0.265),
      ejectPort: anchor(group, 0.03, 0.055, -0.07),
      hip: new THREE.Vector3(0.15, -0.135, -0.5),
      ads: new THREE.Vector3(0, -sightY, -0.36),

      animate({ reload, ammo, sinceShot }) {
        const drop = segment(reload, 0.16, 0.32) * (1 - segment(reload, 0.5, 0.66));
        magazine.position.y = -drop * 0.32;
        // Leergeschossen bleibt der Schlitten hinten, bis das neue Magazin sitzt
        const open = reload > 0 ? 1 - segment(reload, 0.8, 0.85) : ammo === 0 ? 1 : 0;
        slide.position.z = Math.max(open * 0.05, Math.max(0, 0.1 - sinceShot) * 0.65);
        hammer.rotation.x = -0.5 - slide.position.z * 8;
      }
    };
  };
})();
