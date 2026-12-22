// Zweitwaffe DEAGLE: schwere Pistole mit zurücklaufendem Schlitten und kleinem Leuchtvisier.
(() => {
  const { segment } = FPS.util;
  const { box, tube, anchor, arm } = FPS.viewmodelKit;

  const STEEL = 0xc3cad4;
  const DARK = 0x3a404b;
  const BLACK = 0x1b1e24;
  const ACCENT = 0xff7a3d;

  FPS.viewmodels.deagle = () => {
    const group = new THREE.Group();

    // Rahmen, Abzug und Griff
    box(group, DARK, 0.044, 0.032, 0.25, 0, -0.004, -0.085);
    box(group, BLACK, 0.012, 0.01, 0.075, 0, -0.056, -0.05);
    box(group, BLACK, 0.012, 0.045, 0.01, 0, -0.037, -0.086);
    box(group, ACCENT, 0.01, 0.028, 0.01, 0, -0.032, -0.045, 0.3);
    box(group, BLACK, 0.046, 0.13, 0.068, 0, -0.075, 0.03, 0.22);
    for (const side of [-1, 1]) {
      box(group, DARK, 0.004, 0.09, 0.05, side * 0.025, -0.075, 0.03, 0.22);
      box(group, ACCENT, 0.004, 0.016, 0.016, side * 0.027, -0.05, 0.024, 0.22);
    }
    const hammer = box(group, BLACK, 0.014, 0.034, 0.014, 0, 0.034, 0.066, -0.5);

    // Schlitten mit Lauf und Visier
    const slide = new THREE.Group();
    group.add(slide);
    box(slide, STEEL, 0.05, 0.048, 0.31, 0, 0.034, -0.1);
    box(slide, STEEL, 0.034, 0.016, 0.31, 0, 0.064, -0.1);
    box(slide, DARK, 0.018, 0.006, 0.25, 0, 0.074, -0.13);
    for (let i = 0; i < 4; i++) box(slide, DARK, 0.053, 0.036, 0.006, 0, 0.034, 0.036 - i * 0.014);
    box(slide, BLACK, 0.052, 0.018, 0.06, 0.001, 0.05, -0.075);         // Auswurffenster
    tube(slide, BLACK, 0.017, 0.012, 0, 0.04, -0.256);

    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) box(slide, DARK, 0.004, 0.03, 0.006, side * 0.0255, 0.034, -0.2 - i * 0.014, 0.25);

    const sightY = 0.112;
    box(slide, BLACK, 0.036, 0.014, 0.045, 0, 0.078, 0.01);
    for (const side of [-1, 1]) box(slide, BLACK, 0.006, 0.052, 0.022, side * 0.03, sightY - 0.004, 0);
    box(slide, BLACK, 0.066, 0.006, 0.022, 0, sightY + 0.024, 0);
    FPS.glass.pane(slide, 0.055, 0.046, 0, sightY, 0.004, { color: 0x3dff7a, style: 'dot' });

    const magazine = new THREE.Group();
    box(magazine, STEEL, 0.032, 0.12, 0.048, 0, -0.08, 0.032, 0.22);
    box(magazine, DARK, 0.048, 0.016, 0.074, 0, -0.145, 0.016, 0.22);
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
