// Sichtbare Aufsätze: echte Bauteile statt Klötze. Wo sie sitzen, tasten Strahlen am Waffenmodell ab – so liegt alles ohne Spalt an,
// egal wie dick Lauf, Handschutz oder Schaft sind. Welche Aufsätze es gibt und was sie bewirken, steht in attachments.js.
(() => {
  const { box, tube, plate, cone, bore, pin, grip, sweep } = FPS.viewmodelKit;
  const STEEL = 0x4a5058, DARK = 0x2a2d31, BLACK = 0x17191e, RUBBER = 0x202226, OLIVE = 0x3f4637, ALU = 0x8a919c, BRASS = 0xc79a3c, BLADE = 0xb9c0c8;
  const ACCENT = 0xff7a3d;   // in der Kriegssimulation macht tone() daraus Stahl

  /**
   * Lage je Waffe (z nach vorn negativ). sight: Mitte des Visiers. rail: Aufsätze am und unterm Handschutz. pistol: Laser unterm Lauf, Griff statt Schaft.
   * box: Gurtkasten [x, Unterkante, z, Breite, Tiefe, Farbe], drum: Trommel [x, y, z, Radius, Breite, quer].
   */
  const MOUNTS = {
    ar15: { sight: -0.06, rail: -0.4 }, sniper: { sight: -0.075, rail: -0.3 }, lmg: { sight: -0.05, rail: -0.4, box: [-0.035, -0.206, -0.1, 0.11, 0.152, 0x5d6647] },
    ak: { sight: -0.04, rail: -0.32 }, famas: { sight: -0.02, rail: -0.24 }, smg: { sight: 0.0, rail: -0.27 }, dmr: { sight: -0.075, rail: -0.36 }, scar: { sight: -0.03, rail: -0.28 },
    kar: { sight: 0.0, rail: -0.4 }, p90: { sight: -0.16, rail: -0.19 }, amr: { sight: -0.075, rail: -0.36 }, val: { sight: -0.03, rail: -0.2 }, aa12: { sight: -0.02, rail: -0.23 },
    mg42: { sight: -0.03, rail: -0.4, drum: [-0.075, -0.05, -0.02, 0.066, 0.09, true] }, garand: { sight: -0.05, rail: -0.36 }, stg: { sight: -0.02, rail: -0.28 }, bar: { sight: 0.0, rail: -0.32 },
    mp40: { sight: -0.02, rail: -0.2 }, thompson: { sight: 0.0, rail: -0.24 }, ppsh: { sight: 0.0, rail: -0.24, drum: [0, -0.1, -0.12, 0.071, 0.044, false] }, svd: { sight: -0.07, rail: -0.3 },
    pkm: { sight: -0.02, rail: -0.34, box: [0.02, -0.18, -0.08, 0.086, 0.158, 0x4c5a35] }, crossbow: { sight: -0.05, rail: -0.2 }, pump: { sight: 0.0, rail: -0.3 }, m79: { sight: -0.12, rail: -0.2 },
    rocket: { sight: -0.2, rail: -0.3 }, shotgun: { sight: 0.03, rail: -0.2 },
    deagle: { sight: 0.0, rail: -0.15, pistol: true }, pistol: { sight: 0.0, rail: -0.1, pistol: true }, luger: { sight: 0.0, rail: -0.07, pistol: true }, revolver: { sight: -0.02, rail: -0.14, pistol: true },
    g18: { sight: 0.0, rail: -0.09, pistol: true }, coach: { sight: -0.03, rail: -0.12, pistol: true }
  };
  const SHELLS = ['pump', 'coach', 'aa12', 'shotgun', 'm79'];

  // ---------- Abtasten ----------
  const ray = new THREE.Raycaster();

  /** Strahlen gegen das nackte Modell, Angaben in seinen eigenen Koordinaten. Ohne Hände, Glas, Magazin und Visier. */
  function surface(model) {
    if (model.surface) return model.surface;
    const { group } = model, meshes = [];
    model.animate?.({ reload: 0, ammo: 1, sinceShot: 9, time: 0, dt: 0 });   // Ruhelage: Ladestreifen und lose Patronen sind dann weg
    const skip = new Set([model.parts.magazine, model.parts.charge, model.optic?.group]);
    (function walk(o) {
      if (skip.has(o) || !o.visible || o.userData.hand || o.userData.sight) return;
      if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent) meshes.push(o);
      o.children.forEach(walk);
    })(group);
    const hit = (from, to) => {
      group.updateWorldMatrix(true, true);
      const a = new THREE.Vector3(...from).applyMatrix4(group.matrixWorld), b = new THREE.Vector3(...to).applyMatrix4(group.matrixWorld);
      ray.set(a, b.sub(a).normalize());
      ray.far = Infinity;
      const first = ray.intersectObjects(meshes, false)[0];
      return first ? { at: group.worldToLocal(first.point.clone()), on: first.object } : null;
    };
    return model.surface = {
      top: (z) => hit([0, 1, z], [0, 0, z]),
      bottom: (z, x = 0) => hit([x, -1, z], [x, 0, z])?.at.y ?? -0.03,
      side: (y, z, e) => hit([e, y, z], [0, y, z])?.at.x ?? e * 0.02,
      back: (y) => hit([0, y, 2], [0, y, 0])?.at.z ?? null,
      front: (y, from) => hit([0, y, from], [0, y, from + 1])?.at.z ?? null
    };
  }

  /** Hinterkante des Schafts: z und Höhen. */
  function butt(S) {
    const rows = [];
    for (let y = 0.05; y > -0.18; y -= 0.008) { const z = S.back(y); if (z !== null) rows.push([y, z]); }
    const z = Math.max(...rows.map((r) => r[1])), edge = rows.filter((r) => r[1] > z - 0.03);
    return { z, top: edge[0][0] + 0.004, low: edge.at(-1)[0] - 0.004, zTop: edge[0][1], zLow: edge.at(-1)[1] };
  }

  // ---------- Formen ----------
  /** Umriss in x / y (Rechteck mit gebrochenen Ecken), entlang z ausgezogen: Rahmen und Gehäuse der Visiere. */
  const round = (w, h, c, y = 0) => [[-w / 2 + c, y - h / 2], [w / 2 - c, y - h / 2], [w / 2, y - h / 2 + c], [w / 2, y + h / 2 - c], [w / 2 - c, y + h / 2], [-w / 2 + c, y + h / 2], [-w / 2, y + h / 2 - c], [-w / 2, y - h / 2 + c]];
  function frame(parent, color, depth, z, outline, hole, b = 0.0025) {
    const turn = new THREE.Group();
    turn.rotation.y = Math.PI / 2;
    turn.position.z = z;
    parent.add(turn);
    plate(turn, color, depth, outline, { b, hole });
  }

  /** Offenes Rohr aus Profilen [[Radius, z], …] von hinten nach vorn, innen und außen geschlossen. */
  function pipe(parent, color, outer, inner) {
    const line = [...inner, ...[...outer].reverse(), inner[0]].map(([r, z]) => new THREE.Vector2(r, z));
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(line, 28), FPS.util.flat(color));
    mesh.rotation.x = Math.PI / 2;
    parent.add(mesh);
    return mesh;
  }

  /** Vergütete Frontlinse; von hinten unsichtbar, damit man hindurchschaut. */
  const coated = {};
  function lens(parent, r, z, color = 0x3a2f7a, w = 0, h = 0) {
    const mesh = new THREE.Mesh(w ? new THREE.PlaneGeometry(w, h) : new THREE.CircleGeometry(r, 24), coated[color] ||= new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.12 }));
    mesh.rotation.y = Math.PI;
    mesh.position.z = z;
    parent.add(mesh);
  }
  const glow = {};
  function light(parent, r, x, y, z, color) {   // Austrittsöffnung von Laser und Lampe
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 14), glow[color] ||= new THREE.MeshBasicMaterial({ color }));
    mesh.rotation.y = Math.PI;
    mesh.position.set(x, y, z);
    parent.add(mesh);
  }

  /** Fuß eines Visiers: Klemme auf der Waffe, Steg bis zur Achse. drop = Abstand Achse – Waffe, foot = Unterkante des Gehäuses unter der Achse. */
  function base(g, drop, foot, z0, z1, w = 0.03) {
    plate(g, STEEL, w, [[z0, -drop - 0.004], [z0, -drop + 0.01], [z1, -drop + 0.01], [z1, -drop - 0.004]], { b: 0.0025 });
    plate(g, BLACK, w * 0.62, [[z0 + 0.006, -drop + 0.007], [z0 + 0.012, -foot + 0.004], [z1 - 0.012, -foot + 0.004], [z1 - 0.006, -drop + 0.007]], { b: 0.002 });
    for (const z of [z0 + 0.014, z1 - 0.014]) pin(g, ACCENT, w + 0.012, -drop + 0.004, z, 0.0052);   // Klemmschrauben
  }

  // Jedes Visier baut sich um seine Achse (0, 0, 0). lift: Achse über der Waffe, eye: Abstand des Auges zur Hinterkante back
  const SIGHTS = {
    zoom: {
      lift: 0.056, back: 0.05, eye: 0.1,
      build(g, drop) {
        pipe(g, DARK, [[0.034, 0.05], [0.034, 0.03], [0.0305, 0.022], [0.0305, -0.022], [0.039, -0.042], [0.039, -0.078]], [[0.0305, 0.05], [0.0285, 0.024], [0.0285, -0.022], [0.0355, -0.042], [0.0355, -0.078]]);
        for (const z of [0.044, 0.037]) pipe(g, BLACK, [[0.0355, z], [0.0355, z - 0.004]], [[0.033, z], [0.033, z - 0.004]]);   // Dioptrienring
        pipe(g, STEEL, [[0.0405, -0.072], [0.0405, -0.08]], [[0.035, -0.072], [0.035, -0.08]]);
        plate(g, DARK, 0.03, [[-0.022, 0.026], [-0.018, 0.0375], [0.018, 0.0375], [0.022, 0.026]], { b: 0.004 });   // Stellturm oben und seitlich
        const knob = tube(g, BLACK, 0.0105, 0.012, 0, 0.042, 0, 16); knob.rotation.x = 0;
        const side = tube(g, BLACK, 0.0105, 0.014, 0.0365, 0, 0, 16); side.rotation.set(0, 0, Math.PI / 2);
        box(g, ACCENT, 0.004, 0.0035, 0.032, 0, 0.0398, -0.06);   // Leuchtfaser
        lens(g, 0.0352, -0.07);
        base(g, drop, 0.03, -0.03, 0.03);
        FPS.glass.pane(g, 0.057, 0.057, 0, 0, 0.022, { color: 0xff3a2a, style: 'ring', round: true });
      }
    },
    quick: {
      lift: 0.04, back: 0.02, eye: 0.24,
      build(g, drop) {
        frame(g, DARK, 0.013, -0.006, round(0.066, 0.05, 0.012), round(0.055, 0.039, 0.0095));
        for (const e of [-1, 1]) plate(g, DARK, 0.005, [[-0.002, 0.014], [0.028, -0.02], [0.028, -0.026], [-0.002, -0.026]], { b: 0.001, x: e * 0.0265 });   // Schutzflanken
        plate(g, BLACK, 0.048, [[-0.022, -0.036], [-0.022, -0.026], [-0.012, -0.022], [0.024, -0.024], [0.032, -0.028], [0.032, -0.036]], { b: 0.0025 });
        light(g, 0.0025, 0, -0.0215, 0.012, 0x3dff7a);
        base(g, drop, 0.034, -0.022, 0.03);
        FPS.glass.pane(g, 0.055, 0.039, 0, 0, -0.004, { color: 0x3dff7a, style: 'dot' });
      }
    },
    thermal: {
      lift: 0.056, back: 0.044, eye: 0.11,
      build(g, drop) {
        const hole = round(0.056, 0.042, 0.008);
        frame(g, OLIVE, 0.076, 0, round(0.078, 0.064, 0.012), hole, 0.004);
        frame(g, RUBBER, 0.012, 0.04, round(0.07, 0.056, 0.013), hole);          // Augenmuschel
        for (const z of [-0.024, 0.0, 0.024]) frame(g, DARK, 0.004, z, round(0.081, 0.067, 0.013), round(0.074, 0.06, 0.01), 0.001);   // Kühlrippen
        frame(g, BLACK, 0.026, -0.048, round(0.072, 0.058, 0.014), hole);           // Blende um die Germaniumlinse
        lens(g, 0, -0.052, 0x8a3a1c, 0.057, 0.043);
        for (const z of [-0.022, 0, 0.022]) plate(g, RUBBER, 0.013, [[z - 0.007, 0.03], [z - 0.006, 0.0365], [z + 0.006, 0.0365], [z + 0.007, 0.03]], { b: 0.001 });
        tube(g, DARK, 0.012, 0.05, 0.047, 0.008, -0.004, 16);   // Batteriefach
        tube(g, STEEL, 0.0132, 0.008, 0.047, 0.008, -0.031, 16);
        base(g, drop, 0.031, -0.032, 0.032, 0.034);
        FPS.glass.pane(g, 0.056, 0.042, 0, 0, 0.034, { color: 0xffb52e, style: 'dot' });
      }
    }
  };

  /** Dasselbe für Waffen mit Zielfernrohr: das Rohr bleibt, der Aufsatz sitzt daran. g liegt auf der Achse. */
  const ON_SCOPE = {
    zoom(g) {   // Sonnenblende und Vergrößerungsring
      pipe(g, DARK, [[0.05, -0.29], [0.05, -0.375], [0.052, -0.378], [0.052, -0.386]], [[0.0455, -0.29], [0.0455, -0.386]]);
      for (const z of [0.012, 0.022, 0.032]) pipe(g, STEEL, [[0.0405, z], [0.0405, z - 0.005]], [[0.027, z], [0.027, z - 0.005]]);
    },
    quick(g) {   // Schnellverstellhebel und Klappdeckel
      pipe(g, STEEL, [[0.0405, 0.03], [0.0405, 0.016]], [[0.027, 0.03], [0.027, 0.016]]);
      plate(g, ACCENT, 0.01, [[0.018, 0.036], [0.02, 0.066], [0.026, 0.066], [0.028, 0.036]], { b: 0.002 });
      const cap = tube(g, BLACK, 0.046, 0.005, 0, 0.09, -0.325, 24); cap.rotation.x = Math.PI / 2 - 1.2;
      box(g, BLACK, 0.012, 0.012, 0.012, 0, 0.049, -0.303);
    },
    thermal(g, drop) {   // Vorsatzgerät vor dem Objektiv
      frame(g, OLIVE, 0.09, -0.36, round(0.094, 0.088, 0.016), round(0.07, 0.066, 0.012), 0.004);
      for (const z of [-0.34, -0.36, -0.38]) frame(g, DARK, 0.004, z, round(0.097, 0.091, 0.017), round(0.09, 0.084, 0.014), 0.001);
      pipe(g, BLACK, [[0.042, -0.4], [0.042, -0.426], [0.038, -0.432]], [[0.034, -0.4], [0.034, -0.432]]);
      lens(g, 0.0345, -0.42, 0x8a3a1c);
      tube(g, DARK, 0.013, 0.056, 0.058, 0.01, -0.36, 16);
      base(g, drop, 0.042, -0.39, -0.33, 0.034);
    }
  };

  // ---------- Mündung: alles sitzt über dem vorhandenen Mündungsstück (r = dessen Radius, cover = Länge), Ergebnis = Verlängerung ----------
  const MUZZLES = {
    silencer(g, r, cover) {
      const R = Math.max(0.0215, r + 0.0035), back = Math.max(cover, 0.012), front = -0.15, mid = (back - 0.012 + front + 0.012) / 2;
      tube(g, DARK, R, back - 0.012 - (front + 0.012), 0, 0, mid, 24);
      cone(g, STEEL, R, R * 0.82, 0.014, 0, 0, back - 0.007, 24);
      cone(g, STEEL, R * 0.86, R, 0.014, 0, 0, front + 0.007, 24);
      for (let i = 0; i < 4; i++) tube(g, BLACK, R + 0.0009, 0.0045, 0, 0, front + 0.03 + i * 0.011, 24);   // Rändelung
      tube(g, BLACK, R + 0.0009, 0.016, 0, 0, back - 0.03, 24);
      bore(g, 0.0085, 0, front);
      return -front;
    },
    comp(g, r, cover) {
      const w = Math.max(0.036, r * 2 + 0.006), h = w * 0.46, back = Math.max(cover, 0.01), front = -0.052;
      const slot = (z) => [[z, -h * 0.55], [z + 0.009, -h * 0.55], [z + 0.002, h * 0.6], [z - 0.007, h * 0.6]];   // Kammern, durch und durch
      const hole = [front + 0.012, front + 0.028, front + 0.044].map(slot);
      plate(g, STEEL, w, [[back, -h * 0.8], [back, h * 0.8], [back - 0.008, h], [front + 0.006, h], [front, h * 0.7], [front, -h * 0.7], [front + 0.006, -h], [back - 0.008, -h]], { b: 0.004, holes: hole });
      tube(g, BLACK, h * 0.5, 0.045, 0, 0, front + 0.028, 16);
      bore(g, 0.0085, 0, front);
      return -front;
    },
    barrel(g, r, cover) {
      const back = Math.max(cover, 0.01), R = Math.max(0.0135, r * 0.72), front = -0.19;
      if (cover) { cone(g, STEEL, R, r + 0.002, 0.022, 0, 0, -0.008, 20); tube(g, STEEL, r + 0.002, back - 0.002, 0, 0, back / 2 + 0.001, 20); }
      tube(g, STEEL, R, 0.02 - front - 0.03, 0, 0, (0.0 + front + 0.02) / 2, 20);
      for (let i = 0; i < 4; i++) tube(g, BLACK, R + 0.0022, 0.006, 0, 0, -0.045 - i * 0.022, 20);   // Kühlringe
      tube(g, BLACK, R + 0.0035, 0.036, 0, 0, front + 0.018, 20);
      for (const e of [-1, 1]) box(g, 0x0b0c0e, 0.003, 0.007, 0.02, e * (R + 0.0028), 0, front + 0.02);
      bore(g, 0.0085, 0, front);
      return -front;
    },
    hider(g, r, cover) {
      const R = Math.max(0.0165, r + 0.0025), back = Math.max(cover, 0.01);
      tube(g, BLACK, R, back + 0.008, 0, 0, (back - 0.008) / 2, 20);
      tube(g, STEEL, R + 0.0015, 0.008, 0, 0, back - 0.004, 20);
      for (let i = 0; i < 4; i++) {   // vier Zinken
        const prong = new THREE.Group();
        prong.rotation.z = i * Math.PI / 2 + Math.PI / 4;
        g.add(prong);
        plate(prong, BLACK, 0.011, [[0, R * 0.45], [0, R], [-0.05, R], [-0.064, R * 0.82], [-0.05, R * 0.62]], { b: 0.0015 });
      }
      bore(g, R * 0.42, 0, -0.008);
      return 0.064;
    },
    bayonet(g, r, cover) {
      const a = r + 0.006, z = Math.max(cover, 0.02);
      pipe(g, DARK, [[r + 0.005, 0.012], [r + 0.005, 0]], [[Math.max(0.004, r - 0.002), 0.012], [Math.max(0.004, r - 0.002), 0]]);
      plate(g, DARK, 0.008, [[0, -r], [0, -a - 0.026], [0.009, -a - 0.026], [0.009, -r]], { b: 0.0015 });   // Parierstange mit Laufring
      plate(g, 0x5a3b28, 0.017, [[0.009, -a - 0.002], [0.009, -a - 0.022], [0.06, -a - 0.026], [0.1, -a - 0.024], [0.104, -a - 0.004]], { b: 0.004 });
      plate(g, STEEL, 0.019, [[0.1, -a - 0.002], [0.1, -a - 0.027], [0.112, -a - 0.024], [0.112, -a - 0.004]], { b: 0.003 });
      plate(g, BLADE, 0.0055, [[0.002, -a - 0.002], [0.002, -a - 0.022], [-0.17, -a - 0.022], [-0.215, -a - 0.012], [-0.226, -a - 0.003], [-0.19, -a - 0.006], [-0.16, -a - 0.002]], { b: 0.0022 });
      plate(g, 0x7d858e, 0.0062, [[-0.01, -a - 0.007], [-0.01, -a - 0.0105], [-0.145, -a - 0.0105], [-0.152, -a - 0.0088], [-0.145, -a - 0.007]], { b: 0.0008 });   // Hohlkehle
      return z * 0;
    },
    choke(g) {   // Doppelflinte mit vier Läufen: ein geschraubter Rahmen
      frame(g, STEEL, 0.05, 0.012, round(0.124, 0.124, 0.022), round(0.09, 0.09, 0.018), 0.005);
      frame(g, ACCENT, 0.008, 0.02, round(0.1275, 0.1275, 0.023), round(0.118, 0.118, 0.02), 0.0015);
      for (const x of [-1, 1]) for (const y of [-1, 1]) { pipe(g, BLACK, [[0.0265, 0.034], [0.0265, -0.02], [0.024, -0.026]], [[0.0195, 0.034], [0.0195, -0.026]]).position.set(x * 0.026, y * 0.025, 0); tube(g, ACCENT, 0.0045, 0.054, x * 0.052, y * 0.052, 0.012, 8); }
      return 0.03;
    }
  };

  // ---------- Magazin ----------
  /** Punkt und Neigung auf der Mittellinie eines Magazins aus sweep(), k = 0 oben … 1 unten. */
  function along({ y, z, length, tilt = 0, bend = 0 }, k) {
    const n = 24;
    let cy = y, cz = z, a = tilt;
    for (let i = 0; i < n * k; i++) { a = tilt + bend * i / n; cz -= Math.sin(a) * length / n; cy -= Math.cos(a) * length / n; }
    return [cy, cz, a];
  }
  const cartridge = (g, x, y, z, r, length, tip, up) => {
    const round = new THREE.Group();
    round.position.set(x, y, z);
    if (up) round.rotation.x = Math.PI / 2;
    g.add(round);
    tube(round, BRASS, r, length, 0, 0, length * 0.16, 10);
    cone(round, tip, r * 0.25, r * 0.82, length * 0.36, 0, 0, -length * 0.5, 10);
  };
  /** Sichtfenster mit Patronen im Magazin, die Spitzen in der Farbe der Munition. */
  function rounds(g, m, tip) {
    const [y, z, a] = along(m, 0.68), view = new THREE.Group();
    view.position.set(0, y, z);
    view.rotation.x = a;
    g.add(view);
    const h = Math.min(0.07, m.length * 0.4), n = Math.max(3, Math.round(h / 0.0135));
    box(view, BLACK, m.w + 0.0052, h + 0.012, m.d * 0.72, 0, 0, 0);
    for (let i = 0; i < n; i++) for (const e of [-1, 1]) cartridge(view, e * (m.w / 2 + 0.0016), (i - (n - 1) / 2) * (h / n), 0.002, 0.0048, m.d * 0.46, tip);
  }
  /** Waffen ohne Kastenmagazin: Patronenhalter an der linken Seite. */
  function carrier(g, S, model, weapon, tip) {
    const shells = SHELLS.includes(weapon), pistol = MOUNTS[weapon].pistol;
    const z = pistol ? -0.045 : weapon === 'pump' || weapon === 'rocket' ? 0.0 : butt(S).z - 0.12, n = pistol ? 3 : 5;
    const top = S.top(z)?.at.y ?? 0.03, y = weapon === 'pump' || pistol ? 0.012 : (top + S.bottom(z)) / 2 + 0.004;
    const x = S.side(y, z, -1);
    const r = shells ? 0.0092 : 0.0056, h = shells ? 0.05 : 0.054, step = r * 2 + 0.003;
    box(g, 0x2b2826, 0.005, h * 0.62, n * step + 0.008, x - 0.001, y, z);
    for (let i = 0; i < n; i++) {
      const at = z + (i - (n - 1) / 2) * step;
      if (shells) { tube(g, tip, r, h * 0.8, x - 0.003 - r, y + 0.004, at, 12).rotation.x = 0; tube(g, BRASS, r + 0.0006, h * 0.22, x - 0.003 - r, y - h * 0.42, at, 12).rotation.x = 0; }
      else cartridge(g, x - 0.003 - r, y, at, r, h, tip, true);
    }
    box(g, 0x3a342e, 0.0035, h * 0.24, n * step + 0.01, x - 0.0045 - r * 2, y - 0.002, z);   // Schlaufen
  }

  const MAGS = {
    ext(g, m, { S, model, weapon, mount }) {
      if (m) {
        const [y, z, a] = along(m, 1);
        sweep(g, m.color, { w: m.w, d: m.d, y: y + Math.cos(a) * 0.006, z: z + Math.sin(a) * 0.006, length: m.length * 0.42 + 0.006, tilt: a, bend: (m.bend || 0) * 0.42, foot: m.foot ?? m.color });
      } else if (mount.box) {
        const [x, y, z, w, d, color] = mount.box;
        plate(g, color, w, [[z - d / 2, y + 0.02], [z - d / 2, y - 0.062], [z - d / 2 + 0.012, y - 0.074], [z + d / 2 - 0.012, y - 0.074], [z + d / 2, y - 0.062], [z + d / 2, y + 0.02]], { b: 0.008, x });
        for (const e of [-0.3, 0.3]) plate(g, BLACK, w + 0.004, [[z + d * e - 0.006, y + 0.06], [z + d * e - 0.006, y - 0.075], [z + d * e + 0.006, y - 0.075], [z + d * e + 0.006, y + 0.06]], { b: 0.001, x });   // Spannbänder
      } else if (mount.drum) {
        const [x, y, z, r, w, across] = mount.drum;
        for (const [color, R, W] of [[DARK, r * 1.2, w * 0.86], [STEEL, r * 1.24, w * 0.2]]) { const disc = tube(g, color, R, W, x, y, z, 28); if (across) disc.rotation.set(0, 0, Math.PI / 2); }
      } else carrier(g, S, model, weapon, ALU);
    },
    fast(g, m, { S, model, weapon, mount }) {
      if (m && !mount.pistol) {   // zweites Magazin, mit Klammer daneben befestigt
        const pair = new THREE.Group(), gap = m.w + 0.007;
        pair.position.set(gap, -0.022, 0.002);
        g.add(pair);
        sweep(pair, m.color, m);
        const [y, z, a] = along(m, 0.6);
        box(g, BLACK, gap + m.w + 0.012, 0.03, m.d + 0.012, gap / 2, y, z, a);
        box(g, ACCENT, gap + m.w + 0.014, 0.005, m.d * 0.5, gap / 2, y, z, a);
      } else if (m) {   // Pistole: Bodenplatte mit Zuglasche
        const [y, z, a] = along(m, 1), pad = new THREE.Group();
        pad.position.set(0, y, z);
        pad.rotation.x = a;
        g.add(pad);
        plate(pad, RUBBER, m.w + 0.01, [[-m.d / 2 - 0.006, 0.002], [-m.d / 2 - 0.004, -0.022], [m.d / 2 + 0.002, -0.028], [m.d / 2 + 0.008, 0.002]], { b: 0.003 });
        plate(pad, ACCENT, 0.007, [[-0.014, -0.02], [-0.011, -0.046], [0.012, -0.048], [0.015, -0.02]], { b: 0.0015, hole: [[-0.007, -0.027], [-0.005, -0.04], [0.006, -0.041], [0.008, -0.027]] });
      } else carrier(g, S, model, weapon, ACCENT);
    },
    magnum: (g, m, o) => ammo(g, m, o, 0xd93636),
    ap: (g, m, o) => ammo(g, m, o, 0x17191e),
    hollow: (g, m, o) => ammo(g, m, o, 0xb8732e),
    slug: (g, m, o) => ammo(g, m, o, 0x9aa3ad),
    tracer: (g, m, o) => ammo(g, m, o, 0xff6a2a),
    shells: (g, m, o) => ammo(g, m, o, 0xd93636)
  };
  const ammo = (g, m, { S, model, weapon }, tip) => (m ? rounds(g, m, tip) : carrier(g, S, model, weapon, tip));

  // ---------- Schaft ----------
  /** Hülle um einen Pistolengriff, aus abgetasteter Vorder- und Rückseite. */
  function sleeve(g, S, color, grow, holes) {
    const rows = [-0.048, -0.06, -0.072, -0.084, -0.096, -0.108].map((y) => [y, S.front(y, (S.back(y) ?? 0) - 0.068), S.back(y)]).filter((r) => r[1] !== null && r[2] - r[1] > 0.02);   // vor dem Griff, hinter dem Abzug
    if (rows.length < 3) return;
    const mid = rows[rows.length >> 1], w = 2 * Math.abs(S.side(mid[0], (mid[1] + mid[2]) / 2, 1)) + grow * 2;
    const eye = ([y, a, b]) => { const z = (a + b) / 2, r = 0.0075; return [[z - r, y - r * 0.5], [z - r * 0.5, y - r], [z + r * 0.5, y - r], [z + r, y - r * 0.5], [z + r, y + r * 0.5], [z + r * 0.5, y + r], [z - r * 0.5, y + r], [z - r, y + r * 0.5]]; };
    plate(g, color, w, [...rows.map(([y, a], i) => [a - grow - (i % 2 ? 0.0025 : 0), y]), ...[...rows].reverse().map(([y, , b]) => [b + grow, y])], { b: 0.004, holes: holes ? [eye(rows[1]), eye(rows.at(-2))].slice(0, rows.length > 3 ? 2 : 1) : [] });
  }
  const STOCKS = {
    heavy(g, { S, mount, weapon }) {
      if (mount.pistol) return sleeve(g, S, RUBBER, 0.004);
      if (weapon === 'rocket') return shoulder(g, RUBBER);
      const { z, top, low, zTop, zLow } = butt(S), w = 0.05;
      const layer = (color, wide, from, to, cut) => plate(g, color, wide, [[zTop + from, top + 0.002 - cut], [zTop + to, top - 0.003 - cut], [zLow + to, low + 0.004 + cut], [zLow + from, low - 0.002 + cut]], { b: 0.003 });
      layer(DARK, w, -0.012, 0.006, 0);                                     // Zwischenplatte, darauf gerippter Gummi
      for (let i = 0; i < 3; i++) { layer(RUBBER, w + 0.002, 0.007 + i * 0.0085, 0.0135 + i * 0.0085, 0); layer(BLACK, w - 0.008, 0.005 + i * 0.0085, 0.016 + i * 0.0085, 0.004); }
    },
    light(g, { S, mount, weapon }) {
      if (mount.pistol) return sleeve(g, S, ALU, 0.0022, true);
      if (weapon === 'rocket') return shoulder(g, ALU);
      const { top, low, zTop, zLow } = butt(S), at = (k, e) => [zTop + (zLow - zTop) * k + e, top + (low - top) * k];
      plate(g, ALU, 0.022, [at(0, -0.012), at(0, 0.034), at(1, 0.034), at(1, -0.012)], { b: 0.004, holes: [[at(0.14, 0.004), at(0.14, 0.024), at(0.44, 0.024), at(0.44, 0.004)], [at(0.56, 0.004), at(0.56, 0.024), at(0.86, 0.024), at(0.86, 0.004)]] });   // Skelettkappe
      plate(g, RUBBER, 0.034, [at(-0.02, 0.032), at(0, 0.04), at(1, 0.04), at(1.02, 0.032)], { b: 0.003 });
    },
    cheek(g, { S }) {
      const end = butt(S).z, z0 = end - 0.17, z1 = end - 0.05, y0 = S.top(z0)?.at.y ?? 0, y1 = S.top(z1)?.at.y ?? 0;
      const w = 2 * Math.abs(S.side(y1 - 0.012, z1, 1));
      plate(g, 0x4a3a2c, w + 0.008, [[z0, y0 - 0.014], [z0 + 0.004, y0 + 0.01], [z0 + 0.02, y0 + 0.018], [z1 - 0.018, y1 + 0.018], [z1 - 0.002, y1 + 0.008], [z1, y1 - 0.014]], { b: 0.007 });
      for (const k of [0.22, 0.78]) { const z = z0 + (z1 - z0) * k, y = y0 + (y1 - y0) * k; box(g, BLACK, w + 0.0105, 0.046, 0.013, 0, y - 0.008, z); box(g, STEEL, 0.003, 0.011, 0.017, -w / 2 - 0.0055, y - 0.012, z); }
    },
    laser(g, { S, mount }) {
      const z = mount.rail, m = new THREE.Group();
      if (mount.pistol) m.position.set(0, S.bottom(z) - 0.0125, z);
      else { const y = 0.006; m.position.set(S.side(y, z, -1) - 0.0125, y, z); }
      g.add(m);
      const wide = mount.pistol ? 0.026 : 0.027, high = mount.pistol ? 0.027 : 0.036;
      plate(m, DARK, wide, [[-0.036, -high / 2], [-0.036, high / 2 - 0.004], [-0.03, high / 2], [0.022, high / 2], [0.034, high / 2 - 0.007], [0.034, -high / 2]], { b: 0.003 });
      for (const [y, color] of mount.pistol ? [[0, 0xff2a2a]] : [[0.009, 0xff2a2a], [-0.009, 0x31405a]]) { pipe(m, BLACK, [[0.0075, -0.034], [0.0075, -0.041]], [[0.005, -0.034], [0.005, -0.041]]).position.y = y; light(m, 0.005, 0, y, -0.0375, color); }
      plate(m, RUBBER, 0.013, [[-0.006, high / 2 - 0.001], [-0.004, high / 2 + 0.0035], [0.012, high / 2 + 0.0035], [0.014, high / 2 - 0.001]], { b: 0.001 });
      if (!mount.pistol) for (const e of [-0.02, 0.018]) pin(m, ACCENT, 0.033, -0.004, e, 0.0042);
    }
  };
  function shoulder(g, color) { plate(g, color, 0.094, [[0.12, -0.07], [0.126, -0.092], [0.262, -0.098], [0.272, -0.076]], { b: 0.008 }); }

  // ---------- Unter dem Lauf ----------
  const clamp = (g, y, z, long) => plate(g, STEEL, 0.03, [[z - long / 2, y + 0.006], [z - long / 2 + 0.004, y - 0.01], [z + long / 2 - 0.004, y - 0.01], [z + long / 2, y + 0.006]], { b: 0.002 });
  const UNDER = {
    grip(g, { S, mount }) {
      const z = mount.rail, y = S.bottom(z);
      clamp(g, y, z, 0.056);
      grip(g, RUBBER, y - 0.006, z, { w: 0.032, d: 0.034, h: 0.088, rake: -0.12 });
      for (let i = 0; i < 4; i++) box(g, BLACK, 0.0335, 0.004, 0.022, 0, y - 0.034 - i * 0.012, z - 0.004 - i * 0.0014);
    },
    bipod(g, { S, mount }) {
      const z = mount.rail - 0.04, y = S.bottom(z);
      clamp(g, y, z, 0.05);
      pin(g, BLACK, 0.044, y - 0.013, z, 0.009);
      for (const e of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(e * 0.018, y - 0.014, z);
        leg.rotation.set(Math.PI / 2 + 0.22, 0, 0);
        leg.rotation.order = 'ZXY';
        leg.rotation.z = e * 0.36;
        g.add(leg);
        tube(leg, DARK, 0.0072, 0.11, 0, 0, 0.055, 12);
        tube(leg, STEEL, 0.0085, 0.012, 0, 0, 0.108, 12);
        tube(leg, ALU, 0.0048, 0.07, 0, 0, 0.145, 10);
        cone(leg, RUBBER, 0.007, 0.011, 0.016, 0, 0, 0.186, 12);
      }
    },
    launcher(g, { S, mount }) {
      const front = mount.rail - 0.07, back = mount.rail + 0.17, y = Math.min(...[0, 0.33, 0.66].map((k) => S.bottom(front + (back - front) * k))) - 0.03;
      tube(g, DARK, 0.0255, 0.2, 0, y, front + 0.1, 24);
      pipe(g, STEEL, [[0.0285, front + 0.004], [0.0285, front - 0.012]], [[0.0205, front + 0.004], [0.0205, front - 0.012]]);
      bore(g, 0.0205, y, front + 0.002);
      g.children.at(-2).position.y = y;
      for (let i = 0; i < 6; i++) tube(g, BLACK, 0.0275, 0.007, 0, y, front + 0.05 + i * 0.014, 24);   // Griffrillen
      plate(g, STEEL, 0.036, [[back - 0.055, y + 0.026], [back - 0.055, y - 0.018], [back - 0.04, y - 0.027], [back, y - 0.018], [back + 0.012, y + 0.004], [back + 0.012, y + 0.026]], { b: 0.004 });
      FPS.viewmodelKit.guard(g, BLACK, y - 0.02, back - 0.05, back + 0.004, 0.034);
      for (const z of [front + 0.02, back - 0.03]) clamp(g, y + 0.034, z, 0.026);
    },
    torch(g, { S, mount }) {
      const z = mount.rail + 0.02, y = S.bottom(z) - 0.028;
      clamp(g, y + 0.028, z + 0.01, 0.034);
      box(g, BLACK, 0.016, 0.016, 0.022, 0, y + 0.014, z + 0.01);
      tube(g, DARK, 0.0135, 0.086, 0, y, z + 0.012, 18);
      cone(g, DARK, 0.0205, 0.0135, 0.02, 0, y, z - 0.041, 18);
      pipe(g, BLACK, [[0.0205, z - 0.05], [0.0205, z - 0.068]], [[0.0172, z - 0.05], [0.0172, z - 0.068]]).position.y = y;
      light(g, 0.0172, 0, y, z - 0.059, 0xfff6d8);
      for (let i = 0; i < 4; i++) tube(g, BLACK, 0.0143, 0.005, 0, y, z + 0.0 + i * 0.011, 18);
      tube(g, RUBBER, 0.0145, 0.012, 0, y, z + 0.059, 18);
    }
  };
  /** Entfernungsmesser: rechts am Handschutz, damit er dem Visier nicht im Weg steht. */
  function finder(g, S, mount) {
    const z = mount.rail + 0.02, y = 0.008, m = new THREE.Group();
    m.position.set(S.side(y, z, 1) + 0.018, y, z);
    g.add(m);
    plate(m, OLIVE, 0.038, [[-0.05, -0.02], [-0.05, 0.018], [-0.043, 0.024], [0.034, 0.024], [0.046, 0.012], [0.046, -0.02]], { b: 0.005 });
    for (const e of [-1, 1]) { pipe(m, BLACK, [[0.0095, -0.048], [0.0095, -0.058]], [[0.0068, -0.048], [0.0068, -0.058]]).position.y = 0.002 + e * 0.0105; light(m, 0.0068, 0, 0.002 + e * 0.0105, -0.053, e > 0 ? 0x5a2f6a : 0x24485a); }
    plate(m, 0x9fd8a0, 0.026, [[0.0455, -0.006], [0.0455, 0.008], [0.047, 0.008], [0.047, -0.006]], { b: 0.0003 });   // Anzeige
    plate(m, RUBBER, 0.016, [[-0.02, 0.022], [-0.018, 0.0275], [0.006, 0.0275], [0.008, 0.022]], { b: 0.001 });
    for (const e of [-0.028, 0.02]) pin(m, ACCENT, 0.044, -0.008, e, 0.0045);
  }

  /** Baut die sichtbaren Teile neu ans Modell, schiebt die Mündung nach vorn und das Auge hinter das neue Visier. slots: Aufsatz → Platz. */
  function dress(model, weapon, ids, slots) {
    const mount = MOUNTS[weapon];
    if (!mount) return;
    const { group, muzzle } = model;
    model.muzzleHome ??= muzzle.position.clone();
    model.adsHome ??= model.ads.clone();
    for (const part of model.extras || []) {
      part.removeFromParent();
      part.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    model.extras = [];
    muzzle.position.copy(model.muzzleHome);
    model.ads.copy(model.adsHome);
    const S = surface(model);
    /** Neue Gruppe in Waffenkoordinaten, die mit owner mitwandert (Schlitten, Kipplauf, Deckel). */
    const at = (owner, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      group.add(g);
      if (owner !== group) owner.attach(g);
      model.extras.push(g);
      return g;
    };
    const magazine = model.parts.magazine, shape = magazine?.userData.shape;
    let own = true, foot = true;   // eigenes Visier und Magazinboden bleiben sichtbar
    for (const id of ids) {
      const slot = slots[id].slot;
      if (slot === 'muzzle') {
        const g = new THREE.Group();
        g.position.copy(model.muzzleHome);
        muzzle.parent.add(g);
        model.extras.push(g);
        const p = group.worldToLocal(muzzle.getWorldPosition(new THREE.Vector3()));
        let r = 0, cover = 0;
        for (let k = 0.006; k < 0.115; k += 0.006) {   // wie dick und wie lang ist das Mündungsstück?
          const x = S.side(p.y, p.z + k, 1);
          if (r && x < r * 0.84) break;
          r = Math.max(r, x);
          cover = k;
        }
        if (r > 0.027 || cover > 0.1) { r = 0.013; cover = 0; }   // Schlitten einer Pistole, dicke Bremse: davor schrauben
        muzzle.position.z -= MUZZLES[id](g, r, cover);
      } else if (id === 'finder') finder(at(group), S, mount);
      else if (slot === 'sight') {
        const hit = S.top(mount.sight);
        if (model.optic) { const axis = model.optic.group.position.y; ON_SCOPE[id](at(group, 0, axis), axis - (S.top(-0.36)?.at.y ?? 0.03)); continue; }
        const { lift, back, eye, build } = SIGHTS[id], size = mount.pistol ? 0.84 : 1;
        const low = Math.min(hit.at.y, ...[-0.02, 0.02].map((e) => S.top(mount.sight + e)?.at.y ?? hit.at.y));
        const axis = low + lift * size, g = at(group, 0, axis, mount.sight);
        g.scale.setScalar(size);
        build(g, lift);
        if (hit.on.parent !== group) hit.on.parent.attach(g);
        model.ads.y = -axis;
        model.ads.z = Math.min(-0.02, -(mount.sight + back * size + (mount.pistol ? Math.max(0.19, eye) : eye)));
        own = false;
      } else if (slot === 'mag') {
        const g = new THREE.Group();
        (shape || mount.box || mount.drum ? magazine : group).add(g);
        model.extras.push(g);
        MAGS[id](g, shape, { S, model, weapon, mount });
        if (id === 'ext' && shape) foot = false;
      } else (slot === 'under' ? UNDER : STOCKS)[id](at(group), { S, mount, weapon });
    }
    group.traverse((o) => { if (o.userData.sight) o.visible = own; if (o.userData.foot && !model.extras.some((g) => g === o.parent)) o.visible = foot; });
  }

  FPS.attachmentModels = { dress, MOUNTS, known: new Set([...Object.keys(SIGHTS), ...Object.keys(MUZZLES), ...Object.keys(MAGS), ...Object.keys(STOCKS), ...Object.keys(UNDER), 'finder']) };
})();
