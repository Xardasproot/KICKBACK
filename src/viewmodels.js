// Low-Poly-Waffenmodelle für die Ego-Ansicht. Lauf zeigt nach -Z.
(() => {
  const { flat } = FPS.util;

  const METAL = 0x3a404b;
  const BLACK = 0x1b1e24;
  const GLOVE = 0x2b2f3a;
  const SLEEVE = 0x4b7a55;
  const CUFF = 0x3b6245;
  const KNUCKLE = 0x15181f;

  /** Quader mit abgeschrägten Kanten: sie fangen das Licht, ohne wirken Waffen wie Bauklötze. */
  function bevelBox(w, h, d) {
    const cut = Math.min(Math.min(w, h, d) * 0.22, 0.006);
    if (cut < 0.0015) return new THREE.BoxGeometry(w, h, d);
    const half = [w / 2, h / 2, d / 2];
    // Ecke (Vorzeichen s) auf der Fläche der Achse a: dort voll außen, auf den beiden anderen Achsen eingerückt
    const point = (s, a) => half.map((v, i) => s[i] * (i === a ? v : v - cut));
    const at = [];
    const face = (...points) => {   // konvex um den Ursprung: Reihenfolge so drehen, dass die Fläche nach außen zeigt
      const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
      if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a) < 0) points.reverse();
      for (let i = 2; i < points.length; i++) at.push(...points[0], ...points[i - 1], ...points[i]);
    };
    const signs = [-1, 1];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      const sign = (x, y, z) => { const s = []; s[a] = x; s[b] = y; s[c] = z; return s; };
      for (const x of signs) face(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => point(sign(x, y, z), a)));
      for (const y of signs) for (const z of signs) face(point(sign(-1, y, z), b), point(sign(1, y, z), b), point(sign(1, y, z), c), point(sign(-1, y, z), c));
    }
    for (const x of signs) for (const y of signs) for (const z of signs) face(...[0, 1, 2].map((a) => point([x, y, z], a)));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  {
    const test = bevelBox(0.1, 0.2, 0.3);
    test.computeBoundingBox();
    const { position, normal } = test.attributes;
    let outward = position.count === 132;   // 6 Flächen, 12 Kanten, 8 Ecken
    for (let i = 0; i < position.count; i++) outward &&= position.getX(i) * normal.getX(i) + position.getY(i) * normal.getY(i) + position.getZ(i) * normal.getZ(i) > 0;
    console.assert(outward && Math.abs(test.boundingBox.max.z - 0.15) < 1e-6 && Math.abs(test.boundingBox.min.x + 0.05) < 1e-6, 'viewmodels: bevelBox');
  }

  const box = (parent, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(bevelBox(w, h, d), flat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };

  /** Zylinder entlang der Z-Achse. */
  const tube = (parent, color, radius, length, x, y, z, segments = 14) => {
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

  /** Metall glänzt, Kunststoff und Holz schimmern nur. Tauscht das Material einer Farbe aus flat(), Stoff und Leuchtendes bleiben. */
  function polish(mesh) {
    const { material } = mesh;
    if (!material.isMeshStandardMaterial || material !== flat(material.color.getHex())) return;
    const { h, s, l } = material.color.getHSL({});
    const brass = s > 0.6 && h > 0.09 && h < 0.14 && l > 0.4;
    mesh.material = flat(material.color.getHex(), brass || s < 0.17 ? { metalness: 0.62, roughness: 0.36 } : { metalness: 0.05, roughness: 0.55 });
  }

  /** Tarnmuster aus kleinen Kästchen; es klebt am Teil, weil es aus dessen eigenen Koordinaten entsteht. */
  const camos = new Map();
  function camo(colors, { metalness, roughness }) {
    const key = [...colors, metalness].join();
    if (camos.has(key)) return camos.get(key);
    const material = new THREE.MeshStandardMaterial({ flatShading: true, metalness: metalness * 0.4, roughness: Math.max(roughness, 0.6) });
    material.onBeforeCompile = (shader) => {
      colors.forEach((c, i) => { shader.uniforms[`uCamo${i}`] = { value: new THREE.Color(c) }; });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCamo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vCamo;
        uniform vec3 uCamo0, uCamo1, uCamo2;
        float camoHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float camoNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(camoHash(i), camoHash(i + vec3(1, 0, 0)), f.x), mix(camoHash(i + vec3(0, 1, 0)), camoHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(camoHash(i + vec3(0, 0, 1)), camoHash(i + vec3(1, 0, 1)), f.x), mix(camoHash(i + vec3(0, 1, 1)), camoHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`).replace('#include <color_fragment>', `
        vec3 cell = floor(vCamo * 140.0 + 0.01) / 140.0;
        diffuseColor.rgb = camoNoise(cell * 24.0 + 7.0) > 0.6 ? uCamo1 : camoNoise(cell * 30.0 + 31.0) > 0.66 ? uCamo2 : uCamo0;`);
    };
    material.customProgramCacheKey = () => 'camo';
    camos.set(key, material);
    return material;
  }

  /** Bemalt wird das Gehäuse: keine Hände, kein Gummi, kein Messing, keine Leuchtfarben. */
  function painted(mesh) {
    for (let o = mesh; o; o = o.parent) if (o.userData.hand) return false;
    const { h, s, l } = mesh.material.color.getHSL({});
    return l > 0.05 && l < 0.85 && !(s > 0.6 && (h > 0.09 || l > 0.45));
  }

  /** Glanz auf alle Teile, dazu gedeckte Farben im Modus REALISTIC und weiße Ärmel auf Schneemaps (snow). Tauscht das Material pro Teil, denn flat() teilt es im ganzen Spiel. */
  function tone(group, snow = false) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.vivid) { o.material = o.userData.vivid; delete o.userData.vivid; }
      polish(o);
      if (!FPS.sim || !o.material.isMeshStandardMaterial || o.material.transparent || o.material.emissive.getHex()) return;
      if (group.userData.paint && painted(o)) { o.userData.vivid = o.material; o.material = camo(group.userData.paint, o.material); return; }
      if (snow && o.userData.sleeve) { o.userData.vivid = o.material; o.material = camo([0xd3dade, 0x8f9a96, 0x6d7770], o.material); return; }
      const { h, s, l } = o.material.color.getHSL({});
      if (s < 0.3) return;
      const { roughness, metalness } = o.userData.vivid = o.material;
      o.material = flat(new THREE.Color().setHSL(h, s * 0.5, l * 0.75).getHex(), { roughness, metalness });
    });
  }

  /** Lichtstudio, das sich im Metall spiegelt: heller Himmel, dunkler Boden, zwei Leuchtstreifen. */
  function studio(renderer) {
    const room = new THREE.Scene();
    const panel = (color, power, w, h, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    room.background = new THREE.Color(0x62666c);
    panel(0xf1f2f2, 2.2, 14, 14, 0, 6, 0);
    panel(0x4a3f45, 1, 20, 20, 0, -5, 0);
    panel(0xfff0d0, 7, 2, 7, 6, 3, 1);
    panel(0xe2ebf2, 4, 1.4, 7, -6, 2, -1);
    const maker = new THREE.PMREMGenerator(renderer);
    const { texture } = maker.fromScene(room, 0.03);
    maker.dispose();
    return texture;
  }

  /** Handschuh samt Ärmel, der von der Hand zur Schulter läuft. */
  const arm = (owner, hand, shoulder) => {
    const from = new THREE.Vector3(...hand);
    const to = new THREE.Vector3(...shoulder);
    const parent = new THREE.Group();   // weapons.js führt die Hand beim Nachladen und Repetieren
    parent.userData.hand = { left: to.x < 0, at: from };
    owner.add(parent);
    const cloth = (mesh, color) => { mesh.material = flat(color, { roughness: 0.95, metalness: 0 }); return mesh; };
    const { x, y, z } = from;
    cloth(box(parent, GLOVE, 0.071, 0.07, 0.076, x, y, z + 0.006), GLOVE);
    for (let i = 0; i < 4; i++) cloth(box(parent, GLOVE, 0.077, 0.0155, 0.03, x, y + 0.0255 - i * 0.017, z - 0.034), GLOVE);   // Finger
    cloth(box(parent, GLOVE, 0.02, 0.022, 0.056, x + (to.x < 0 ? 0.034 : -0.034), y + 0.036, z - 0.012, 0.2), GLOVE);          // Daumen
    const outside = to.x < 0 ? -1 : 1;
    cloth(box(parent, KNUCKLE, 0.012, 0.046, 0.034, x + outside * 0.036, y + 0.004, z - 0.006), KNUCKLE);                     // Knöchelschutz
    const along = (color, size, length, share) => {
      const part = cloth(box(parent, color, size, size, length, 0, 0, 0), color);
      part.position.copy(from).lerp(to, share);
      part.lookAt(to);
      return part;
    };
    const reach = from.distanceTo(to);
    along(SLEEVE, 0.066, reach, 0.58).userData.sleeve = true;
    along(KNUCKLE, 0.074, 0.03, 0.04 / reach + 0.05);   // Bündchen
    along(CUFF, 0.071, 0.045, 0.11 / reach + 0.05);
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

    for (let i = 0; i < 7; i++) box(group, METAL, 0.052, 0.006, 0.012, 0, 0.064, -0.19 + i * 0.038);    // Kerben der Schiene
    box(group, BLACK, 0.004, 0.034, 0.085, 0.036, 0.012, -0.05);       // Auswurffenster
    box(group, METAL, 0.012, 0.018, 0.026, 0.038, 0.022, 0.02);        // Schließhilfe
    for (const [y, z] of [[-0.026, 0.06], [-0.03, -0.17]]) tube(group, 0x8a919c, 0.006, 0.074, 0, y, z).rotation.set(0, 0, Math.PI / 2);   // Stifte
    box(group, 0xff7a3d, 0.004, 0.007, 0.022, -0.037, -0.018, 0.045, 0.5);   // Feuerwahlhebel
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) box(group, BLACK, 0.004, 0.02, 0.034, side * 0.04, -0.022, -0.26 - i * 0.063);
    box(group, METAL, 0.05, 0.04, 0.05, 0, -0.05, -0.115);             // Magazinschacht

    const magazine = new THREE.Group();
    box(magazine, METAL, 0.044, 0.1, 0.075, 0, -0.085, -0.115, 0.12);
    box(magazine, BLACK, 0.046, 0.085, 0.075, 0, -0.165, -0.135, 0.34);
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

    box(group, BLACK, 0.03, 0.012, 0.3, 0, 0.052, -0.08);              // Montageschiene
    for (let i = 0; i < 6; i++) box(group, METAL, 0.032, 0.005, 0.014, 0, 0.06, -0.2 + i * 0.048);
    for (const z of [-0.42, -0.52, -0.62, -0.72]) tube(group, BLACK, 0.0205, 0.012, 0, 0.022, z);     // Laufringe
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) box(group, BLACK, 0.004, 0.018, 0.04, side * 0.039, -0.022, -0.2 - i * 0.058);   // Lüftung im Schaft
      box(group, METAL, 0.004, 0.014, 0.014, side * 0.034, -0.05, 0.16);
    }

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
  FPS.viewmodelKit = { box, tube, anchor, arm, tone, studio, camo, painted };
})();
