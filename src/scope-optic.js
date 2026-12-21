// Echtes 3D-Zielfernrohr: offener Tubus, Linsen und Absehen. Man schaut wirklich hindurch.
//
// Aus der Hüfte ist es ein normales, schlankes Zielfernrohr. Beim Zielen weitet sich der
// Tubus (Morph-Target), damit die Öffnung direkt vor dem Auge groß genug ist.
// Eine unsichtbare Blende schreibt nur in den Tiefenpuffer: Alles dahinter (Lauf,
// Gehäuse, Mündungsrauch) wird innerhalb der Linse nicht gezeichnet, die Welt bleibt frei.
(() => {
  const { lerp, segment } = FPS.util;

  const EYE_Z = 0.118;      // hinterstes Ende des Okulars (lokal)
  const INNER_HIP = 0.03;
  const INNER_ADS = 0.049;  // lichter Radius am Okular beim Zielen
  const OUTER_HIP = 0.04;
  const OUTER_ADS = 0.059;
  const SEGMENTS = 28;

  /** Rotationskörper um die Z-Achse mit zwei Formen: Hüfte und ADS. Profil: [[radius, z], …] */
  const lathe = (hip, ads, material) => {
    const build = (profile) => new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), SEGMENTS).rotateX(Math.PI / 2);
    const geometry = build(hip);
    geometry.morphAttributes.position = [build(ads).attributes.position];
    return new THREE.Mesh(geometry, material);
  };

  const overlay = (color, opacity) => {
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide
    });
    material.userData.opacity = opacity;
    return material;
  };

  /** Feines Mil-Dot-Absehen samt Randschatten, Radius = lichter Radius am Okular. */
  function buildReticle(radius) {
    const reticle = new THREE.Group();
    const materials = [];
    let order = 10;
    const add = (geometry, material, x = 0, y = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, 0);
      mesh.renderOrder = order++;
      mesh.frustumCulled = false;
      materials.push(material);
      reticle.add(mesh);
      return mesh;
    };

    // Leichte Vergütung und Schattenring am Linsenrand
    add(new THREE.CircleGeometry(radius, 48), overlay(0x7fc8ff, 0.035));
    const shadow = new THREE.RingGeometry(radius * 0.7, radius * 1.005, 64, 4);
    const points = shadow.attributes.position;
    const rgba = [];
    for (let i = 0; i < points.count; i++) {
      const t = (Math.hypot(points.getX(i), points.getY(i)) / radius - 0.7) / 0.3;
      rgba.push(0, 0, 0, Math.pow(Math.max(0, Math.min(1, t)), 2.2));
    }
    shadow.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    const shade = overlay(0xffffff, 0.92);
    shade.vertexColors = true;
    add(shadow, shade);

    // Spiegelung auf dem Glas
    add(new THREE.RingGeometry(radius * 0.8, radius * 0.85, 24, 1, 1.9, 1.0), overlay(0xffffff, 0.09));

    const black = () => overlay(0x05070a, 0.96);
    const line = (w, h, x, y) => add(new THREE.PlaneGeometry(w, h), black(), x, y);
    const fine = radius * 0.0055;
    const thick = radius * 0.024;
    const inner = radius * 0.55;
    const post = radius - inner;

    line(inner * 2, fine, 0, 0);
    line(fine, inner * 2, 0, 0);
    for (const side of [-1, 1]) {
      line(post, thick, side * (inner + post / 2), 0);
      line(thick, post, 0, side * (inner + post / 2));
    }
    // Mil-Dots auf allen vier Armen, dazwischen halbe Teilstriche
    for (let i = 1; i <= 4; i++) {
      const at = radius * 0.11 * i;
      for (const [x, y] of [[at, 0], [-at, 0], [0, at], [0, -at]]) {
        add(new THREE.CircleGeometry(radius * 0.013, 10), black(), x, y);
      }
      const half = at - radius * 0.055;
      line(fine, radius * 0.028, half, 0);
      line(fine, radius * 0.028, -half, 0);
      line(radius * 0.028, fine, 0, half);
      line(radius * 0.028, fine, 0, -half);
    }
    add(new THREE.CircleGeometry(radius * 0.008, 10), overlay(0xff2d2d, 1));

    reticle.visible = false;
    return {
      object: reticle,
      setOpacity(value) {
        reticle.visible = value > 0.01;
        for (const material of materials) material.opacity = material.userData.opacity * value;
      }
    };
  }

  function buildScopeOptic(axisY) {
    const group = new THREE.Group();
    group.position.y = axisY;

    const shell = new THREE.MeshStandardMaterial({ color: 0x1d222b, flatShading: true, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide });
    const rim = new THREE.MeshStandardMaterial({ color: 0x3a4150, flatShading: true, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
    const baffle = new THREE.MeshBasicMaterial({ color: 0x030405, side: THREE.DoubleSide });
    const morphing = [];

    const addMorph = (mesh, order) => {
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      morphing.push(mesh);
      group.add(mesh);
      return mesh;
    };

    // Tubus: offen, innen wie außen sichtbar. Zuerst gezeichnet, vor der Blende.
    addMorph(lathe(
      [[0.038, 0.1], [0.038, 0.045], [0.028, 0.03], [0.028, -0.18], [0.045, -0.22], [0.045, -0.3]],
      [[0.053, 0.1], [0.069, 0.045], [0.074, 0.03], [0.136, -0.18], [0.148, -0.22], [0.172, -0.3]],
      shell
    ), -3);

    // Objektivring vorne
    addMorph(lathe(
      [[0.04, -0.306], [0.048, -0.306], [0.048, -0.288], [0.04, -0.288], [0.04, -0.306]],
      [[0.170, -0.306], [0.178, -0.306], [0.178, -0.288], [0.170, -0.288], [0.170, -0.306]],
      rim
    ), -2);

    // Blendringe im Inneren erzeugen Tiefe.
    const baffles = [[-0.05, 0.027, 0.099], [-0.19, 0.029, 0.14]].map(([z, hip, ads]) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.975, 1.01, SEGMENTS), baffle);
      ring.position.z = z;
      ring.renderOrder = -2;
      group.add(ring);
      return { ring, hip, ads };
    });

    // Okularring direkt vor dem Auge
    addMorph(lathe(
      [[INNER_HIP, 0.1], [OUTER_HIP, 0.1], [OUTER_HIP, EYE_Z], [INNER_HIP, EYE_Z], [INNER_HIP, 0.1]],
      [[INNER_ADS, 0.1], [OUTER_ADS, 0.1], [OUTER_ADS, EYE_Z], [INNER_ADS, EYE_Z], [INNER_ADS, 0.1]],
      rim
    ), 0);

    // Unsichtbare Blende: nur Tiefe, keine Farbe.
    const mask = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ colorWrite: false }));
    mask.position.z = EYE_Z;
    mask.renderOrder = -1;
    mask.visible = false;
    group.add(mask);

    // Bläuliche Linsen, die beim Zielen klar werden
    const glassMaterial = new THREE.MeshBasicMaterial({ color: 0x3f9fe0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const eyeLens = new THREE.Mesh(new THREE.CircleGeometry(1, 32), glassMaterial);
    eyeLens.position.z = EYE_Z + 0.0005;
    group.add(eyeLens);

    // Stelltürme, die beim Zielen über den Ring hinausragen
    const turret = (axis) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), FPS.util.flat(0xff7a3d));
      if (axis === 'x') mesh.rotation.z = Math.PI / 2;
      mesh.position.z = 0.01;
      group.add(mesh);
      return mesh;
    };
    const top = turret('y');
    const side = turret('x');

    const reticle = buildReticle(INNER_ADS);

    const optic = {
      group,
      reticle: reticle.object,
      eyeZ: EYE_Z,

      /** ads: Fortschritt 0..1 der Zielbewegung. */
      update(ads) {
        const open = segment(ads, 0.35, 1);
        for (const mesh of morphing) mesh.morphTargetInfluences[0] = open;
        for (const { ring, hip, ads: wide } of baffles) ring.scale.setScalar(lerp(hip, wide, open));

        const inner = lerp(INNER_HIP, INNER_ADS, open);
        mask.visible = ads > 0.55;
        mask.scale.setScalar(inner);
        eyeLens.scale.setScalar(inner);
        glassMaterial.opacity = 0.75 * (1 - segment(ads, 0.2, 0.75));
        eyeLens.visible = glassMaterial.opacity > 0.01;

        top.position.y = lerp(0.04, 0.105, open);
        side.position.x = lerp(0.04, 0.105, open);
        reticle.setOpacity(segment(ads, 0.7, 0.98));
      },

      hide() {
        reticle.setOpacity(0);
      }
    };
    optic.update(0);
    return optic;
  }

  FPS.buildScopeOptic = buildScopeOptic;
})();
