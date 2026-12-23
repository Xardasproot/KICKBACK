// Welt: Licht und Bausteine (Boden, Wände, Deckungen, Kulisse). Welche Map daraus gebaut wird, steht in maps.js.
(() => {
  const { flat, rand } = FPS.util;

  const BULBS = 5;

  class World {
    constructor(scene) {
      this.scene = scene;
      this.solids = [];     // Meshes, die Kugeln aufhalten
      this.colliders = [];  // THREE.Box3, die den Spieler aufhalten
      this.clouds = [];
      this.pads = [];       // Sprungpads: { x, y, z, radius, power, push, ring }
      this.pits = [];       // Senken im Boden (Minen): [x0, z0, x1, z1, Tiefe, offen = ohne Bodenfliese darüber]
      this.gates = [];      // Boost-Ringe: { x, y, z, axis, radius, ring, flash }
      this.vents = [];      // Aufwinde: { x, y = Fuß, z, radius, top, rings }
      this.posts = [];      // Schützenstände für Bots: [x, z, y, Blickrichtung, Seite 0/1/2 = beide]
      this.bushes = [];     // dichtes Laub: [x, y, z, Radius], nimmt Bots die Sicht
      this.barrels = [];    // Treibstofffässer (hazards.js)
      this.mgs = [];        // fest aufgestellte MGs: [x, y, z, Blickrichtung]
      this.guns = [];       // Geschütze: [x, y, z, Blickrichtung]
      this.vehicles = [];   // Fahrzeuge: [Art, x, z, Blickrichtung, Team 0/1/2 = beide]
      this.breakables = new FPS.Breakables(this);
      this.caves = [];      // Stollen unter dem Gelände: { x0, z0, x1, z1, y = Boden, top = Decke (Infinity: nach oben offen) }
      this.slides = [];     // Lawinenhänge (avalanche.js): { path: [[x, z], …], width }
      this.rides = [];      // Seilbahnen und Aufzüge (mountain.js)
      this.doors = [];      // Panzertore (blast-doors.js)
      this.dumps = [];      // Munitionslager im Berg (ammo-dump.js)
      this.generators = []; // Stromerzeuger der Stollen (power.js)
      this.beacons = [];    // Suchscheinwerfer [x, y, z, Gier, Neigung] (searchlights.js)
      this.ropes = [];      // Seile zum Hinunterrutschen (mountain.js)
      this.lamps = [];      // Grubenlampen [x, y, z]: die nächsten leuchten wirklich (glow)
      this.terrain = null;  // Höhenfeld der Map (oder null = ebener Boden)
      this.space = new FPS.Space(this);
      this.time = 0;
      this.trimDrop = 0;    // > 0: Leuchtstreifen nur als Kante statt über die ganze Oberseite
      this.root = null;     // alles, was zur aktuellen Map gehört
      this.mapId = null;

      this.addLights();
    }

    /** Baut die Map neu. Die Arrays bleiben dieselben Objekte, weil Spieler und Ziele sie direkt halten. */
    load(id) {
      if (!FPS.MAPS[id]) id = 'test';
      if (this.root) {
        this.scene.remove(this.root);
        this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      this.caves.length = this.rides.length = this.doors.length = this.beacons.length = this.generators.length = this.dumps.length = this.ropes.length = this.lamps.length = this.slides.length = this.barrels.length = this.bushes.length = this.solids.length = this.colliders.length = this.clouds.length = this.pads.length = this.pits.length = this.gates.length = this.vents.length = this.posts.length = this.mgs.length = this.guns.length = this.vehicles.length = 0;
      this.terrain = null;
      this.power = null;
      this.breakables.clear();
      this.space.dirty();
      this.root = new THREE.Group();
      this.scene.add(this.root);
      this.mapId = id;
      FPS.snow = FPS.MAPS[id].step === 'snow';   // weiße Ärmel in viewmodels.js
      // Arenagröße pro Map (Standard 45 = 90 × 90 m); Schatten decken die ganze Arena ab
      const half = FPS.CONFIG.arena.half = FPS.MAPS[id].half || 45;
      // Große Maps: Sonne weiter weg, Nebel weiter draußen, eigene Himmelsfarbe
      const scale = Math.max(1, half / 45);
      // Riesige Maps: Schatten nur im Umkreis der Kamera (follow), sonst wären sie zu grob
      this.shadowSpan = half > 130 ? 75 : 0;
      const reach = this.shadowSpan ? 2.6 : scale;
      this.sunOffset = new THREE.Vector3(22, 38, 14).multiplyScalar(reach);
      this.sun.position.copy(this.sunOffset);
      this.sun.target.position.set(0, 0, 0);
      this.sun.target.updateMatrixWorld();
      this.sun.shadow.camera.far = 130 * reach;
      [this.scene.fog.near, this.scene.fog.far] = FPS.MAPS[id].fog || [60 * scale, 170 * scale];
      this.dayColor.set(FPS.MAPS[id].sky || 0x8fcfff);
      this.ambient = FPS.MAPS[id].ambient || 1;   // hellere Schatten für Maps mit vielen Innenräumen
      this.hemi.groundColor.set(FPS.MAPS[id].bounce || 0x55495c);   // Licht, das vom Boden zurückkommt
      this.applySky();
      const span = this.shadowSpan || half + 17;
      Object.assign(this.sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
      this.sun.shadow.camera.updateProjectionMatrix();
      this.trimDrop = 0;
      FPS.MAPS[id].build(this);
      this.map = id;
      this.extra = this.wants(id);
      if (this.extra & 1) FPS.MAPS[id].extra(this);
      if (this.extra & 2) FPS.fortify(this);
      if (FPS.MAPS[id].skins) FPS.masonry.dress(this, FPS.MAPS[id].skins);
      this.bake();
      this.breakables.bake();
      return FPS.MAPS[id];
    }

    /** Treibstofffass: Deckung, bis es jemand trifft. */
    barrel(x, y, z) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 10), flat(0xa8321f));
      for (const h of [-0.18, 0.18]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.07, 10), flat(0xe0b13a)); ring.position.y = h; mesh.add(ring); }
      mesh.position.set(x, y + 0.525, z);
      mesh.castShadow = true;
      const box = new THREE.Box3(new THREE.Vector3(x - 0.33, y, z - 0.33), new THREE.Vector3(x + 0.33, y + 1.05, z + 0.33));
      const barrel = { mesh, box, at: new THREE.Vector3(x, y + 0.6, z), live: true, fuse: 0, by: null };
      mesh.userData.barrel = barrel;
      this.root.add(mesh);
      this.solids.push(mesh);
      this.colliders.push(box);
      this.barrels.push(barrel);
    }

    /** Verdeckt ein Busch die Linie von a nach b? Wer selbst im Busch hockt, schaut zwischen den Blättern hinaus. */
    leafy(a, b) {
      if (!this.bushes.length) return false;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
      return this.bushes.some(([x, y, z, r]) => {
        const ax = x - a.x, ay = y - a.y, az = z - a.z;
        if (ax * ax + ay * ay + az * az < (r + 0.7) ** 2) return false;
        const t = Math.max(0, Math.min(1, (ax * dx + ay * dy + az * dz) / l2));
        return (ax - dx * t) ** 2 + (ay - dy * t) ** 2 + (az - dz * t) ** 2 < r * r * 0.8;
      });
    }

    /** Zusätzliche Bauten nur in der Kriegssimulation: 1 = Kulisse der Map, 2 = Stellung für LAST STAND. */
    wants(id) { return FPS.sim ? (FPS.MAPS[id].extra ? 1 : 0) + (FPS.stand ? 2 : 0) : 0; }

    /** Nur die nächsten Grubenlampen werfen Licht. Die schwächste geht gerade aus, wenn sie den Platz wechselt: so springt nichts. */
    glow(at) {
      if (!this.lamps.length) return;
      if (!this.bulbs || this.bulbs[0].parent !== this.root) {
        this.bulbs = Array.from({ length: BULBS }, () => new THREE.PointLight(0xffc98a, 0, 15, 1.4));
        this.root.add(...this.bulbs);
      }
      const near = this.lamps.map((l) => [Math.hypot(l[0] - at.x, (l[1] - at.y) * 2, l[2] - at.z), l]).sort((a, b) => a[0] - b[0]).slice(0, BULBS + 1);
      const edge = near[BULBS][0];
      this.bulbs.forEach((bulb, i) => {
        const [d, l] = near[i];
        bulb.position.set(...l);
        bulb.intensity = 11 * (this.flicker ?? 1) * (this.power ? this.power[l[0] > 0 ? 0 : 1] : 1) * Math.min(1, (edge - d) / 5) * Math.max(0, Math.min(1, (60 - d) / 20));
      });
    }

    /** Schattenbereich der Kamera nachziehen, in groben Schritten, damit die Schatten nicht flimmern. */
    follow({ x, z }) {
      if (!this.shadowSpan) return;
      const at = this.sun.target.position;
      if (Math.hypot(at.x - x, at.z - z) < 12) return;
      at.set(Math.round(x / 6) * 6, 0, Math.round(z / 6) * 6);
      this.sun.position.copy(at).add(this.sunOffset);
      this.sun.target.updateMatrixWorld();
    }

    /**
     * Fasst alle festen Quader je Material zu einem Mesh zusammen (Hunderte Draw Calls → eine Handvoll).
     * Die einzelnen Quader bleiben unsichtbar in der Szene: der Raycaster trifft sie weiterhin. Reine Deko fällt danach weg.
     */
    bake() {
      this.root.updateMatrixWorld(true);
      const groups = new Map();
      for (const mesh of this.root.children) {
        if (!mesh.userData.still) continue;
        const key = mesh.userData.thin ? mesh.material.uuid : mesh.material;   // thin: Kleinteile ohne Schatten (masonry.js)
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(mesh);
        mesh.visible = false;
      }
      const solid = new Set(this.solids), gone = new Set();
      for (const [key, meshes] of groups) {
        const { material } = meshes[0];
        const merged = new THREE.Mesh(FPS.util.merge(meshes, (mesh) => mesh.matrixWorld), material);
        merged.receiveShadow = true;
        merged.castShadow = key === material && !material.transparent;
        for (const mesh of meshes) {
          mesh.matrixAutoUpdate = false;
          if (solid.has(mesh)) continue;
          gone.add(mesh);
          mesh.geometry.dispose();
        }
        this.root.add(merged);
      }
      this.root.children = this.root.children.filter((mesh) => !gone.has(mesh));   // auf einmal: remove() sucht jedes Teil einzeln und dauert bei Tausenden zu lange
      for (const mesh of gone) mesh.parent = null;
    }

    addLights() {
      const scene = this.scene;
      scene.background = new THREE.Color(0x8fcfff);
      scene.fog = new THREE.Fog(0x8fcfff, 60, 170);
      this.hemi = new THREE.HemisphereLight(0xdcefff, 0x55495c, 1.35);
      scene.add(this.hemi);
      this.dayColor = new THREE.Color(0x8fcfff);
      this.nightColor = new THREE.Color(0x120a24);
      this.dim = 0;

      const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
      this.sun = sun;
      sun.position.set(22, 38, 14);
      sun.castShadow = true;
      sun.shadow.mapSize.set(3072, 3072);
      Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 5, far: 130 });
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.03;
      scene.add(sun);
    }

    /** Box mit Unterkante bei y. */
    box(x, y, z, w, h, d, color, { collide = true, solid = true, parent = this.root } = {}) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color));
      mesh.position.set(x, y + h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.still = parent === this.root;   // darf mit bake() zusammengefasst werden
      parent.add(mesh);
      if (solid) this.solids.push(mesh);
      if (collide) {
        this.colliders.push(new THREE.Box3(
          new THREE.Vector3(x - w / 2, y, z - d / 2),
          new THREE.Vector3(x + w / 2, y + h, z + d / 2)
        ));
      }
      return mesh;
    }

    addFloor(colorA = 0x7d8fa1, colorB = 0x6b7c8f, grass = 0x6fae5c) {
      const HALF = FPS.CONFIG.arena.half;
      const tiles = 30;
      const size = (HALF * 2) / tiles;
      const positions = [];
      const colors = [];
      const color = new THREE.Color();
      for (let i = 0; i < tiles; i++) {
        for (let j = 0; j < tiles; j++) {
          const x0 = -HALF + i * size;
          const z0 = -HALF + j * size;
          const x1 = x0 + size;
          const z1 = z0 + size;
          const cx = x0 + size / 2, cz = z0 + size / 2;
          if (this.pits.some((r) => r[5] && cx > r[0] && cx < r[2] && cz > r[1] && cz < r[3])) continue;   // Loch über der Mine
          const triangles = [[x0, z0, x0, z1, x1, z1], [x0, z0, x1, z1, x1, z0]];
          for (const t of triangles) {
            color.set((i + j) % 2 ? colorA : colorB).multiplyScalar(rand(0.92, 1.08));
            for (let k = 0; k < 6; k += 2) {
              positions.push(t[k], 0, t[k + 1]);
              colors.push(color.r, color.g, color.b);
            }
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const floor = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
      floor.receiveShadow = true;
      this.root.add(floor);
      this.solids.push(floor);

      // Wiese rund um die Arena; unter der Arena ein Loch, sonst läge sie quer über den Minenrampen.
      const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => new THREE.Vector2(x, y));
      const lawn = new THREE.Shape(square(250));
      lawn.holes.push(new THREE.Path(square(HALF + 0.5)));
      const ground = new THREE.Mesh(new THREE.ShapeGeometry(lawn), flat(grass));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.08;
      this.root.add(ground);

    }

    /** Die ursprüngliche Test-Arena mit Schießbahn und Movement-Parcours. */
    buildTest() {
      this.addFloor();
      // Markierungen: Startfeld und Schusslinie.
      const [sx, sz] = FPS.CONFIG.arena.spawn;
      this.box(sx, 0, sz, 4, 0.02, 4, 0xffd32a, { collide: false, solid: false });
      this.box(sx, 0.005, sz, 3.5, 0.02, 3.5, 0x6b7c8f, { collide: false, solid: false });
      this.box(0, 0, -16, 44, 0.02, 0.25, 0xff7a3d, { collide: false, solid: false });
      this.addWalls();
      this.addCover();
      this.addCourse();
      this.addScenery();
    }

    addWalls(wall = 0x3d5170, trim = 0xff7a3d, pillar = 0x2c3b55, h = 7) {
      const HALF = FPS.CONFIG.arena.half;
      const len = HALF * 2 + 2;
      const walls = [
        [0, -HALF - 0.5, len, 1], [0, HALF + 0.5, len, 1],
        [-HALF - 0.5, 0, 1, HALF * 2], [HALF + 0.5, 0, 1, HALF * 2]
      ];
      for (const [x, z, w, d] of walls) {
        this.box(x, 0, z, w, h, d, wall);
        this.box(x, h, z, w + 0.2, 0.35, d + 0.2, trim, { collide: false });
      }
      // Pfeiler an der Innenseite lockern die Wandflächen auf. Ohne Kollision, damit man daran entlang wallrunnen kann.
      const pillarOpts = { collide: false };
      for (let p = -HALF + 5; p <= HALF - 5; p += 8) {
        this.box(p, 0, -HALF + 0.15, 0.8, h, 0.3, pillar, pillarOpts);
        this.box(p, 0, HALF - 0.15, 0.8, h, 0.3, pillar, pillarOpts);
        this.box(-HALF + 0.15, 0, p, 0.3, h, 0.8, pillar, pillarOpts);
        this.box(HALF - 0.15, 0, p, 0.3, h, 0.8, pillar, pillarOpts);
      }
    }

    crate(x, z, size = 1.2, y = 0) {
      this.box(x, y, z, size, size, size, 0xe09a3e);
      const edge = size * 0.1;
      const o = size / 2 - edge / 2 + 0.012;
      const deco = { collide: false, solid: false };
      for (const sx of [-o, o]) {
        for (const sz of [-o, o]) this.box(x + sx, y - 0.006, z + sz, edge, size + 0.012, edge, 0x8a5424, deco);
        this.box(x + sx, y + size - edge + 0.014, z, edge, edge, size - edge, 0x8a5424, deco);
        this.box(x, y + size - edge + 0.014, z + sx, size - edge, edge, edge, 0x8a5424, deco);
      }
    }

    pillar(x, z) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 4.4, 6), flat(0xe8e3d5));
      shaft.position.set(x, 2.2, z);
      shaft.castShadow = shaft.receiveShadow = true;
      this.root.add(shaft);
      this.solids.push(shaft);
      this.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.75, 0, z - 0.75), new THREE.Vector3(x + 0.75, 4.4, z + 0.75)));
      this.box(x, 0, z, 2, 0.35, 2, 0xff4d5e);
      this.box(x, 4.4, z, 1.9, 0.4, 1.9, 0xff4d5e);
    }

    addCover() {
      for (const [x, z] of [[-12, 8], [12, 8], [-12, -10], [12, -10]]) this.pillar(x, z);

      this.crate(-5, 10, 1.3);
      this.crate(-6.35, 10.1, 1.3);
      this.crate(-5.6, 10, 1.1, 1.3);
      this.crate(6, 12, 1.2);
      this.crate(7.6, 13, 0.9);
      this.crate(-20, 0, 1.8);
      this.crate(-20, 1.9, 1.3);
      this.crate(-18.3, 0.2, 1.1);
      this.crate(21, 1, 1.8);
      this.crate(21, 1, 1.2, 1.8);
      this.crate(-18, 18, 1.4);
      this.crate(17, 17, 1.4);
      this.crate(18.5, 17, 1.0);

      // Zentrale Deckungsmauer und zwei Container.
      this.box(0, 0, -1, 7, 1.15, 1, 0x2fb3a8);
      this.box(0, 1.15, -1, 7.2, 0.14, 1.15, 0xf5f6fa);
      this.container(-21, 11, 0x2fb3a8);
      this.container(22, -9.5, 0xd9485f);
    }

    container(x, z, color) {
      this.box(x, 0, z, 3, 2.6, 6, color);
      for (let k = -2.5; k <= 2.5; k += 1) {
        this.box(x - 1.54, 0.15, z + k, 0.08, 2.3, 0.3, color, { collide: false });
        this.box(x + 1.54, 0.15, z + k, 0.08, 2.3, 0.3, color, { collide: false });
      }
      this.box(x, 2.6, z, 3.15, 0.12, 6.15, 0x2c3b55);
    }

    // ---------- Movement-Parcours ----------

    /** Block vom Boden bis zur Höhe h mit farbiger Oberkante. */
    block(x, z, w, d, h, color = 0x3d5170, trim = 0xffd32a) {
      this.box(x, 0, z, w, h, d, color);
      this.box(x, h - this.trimDrop, z, w + 0.08, 0.06, d + 0.08, trim, { collide: false });
    }

    /** Schwebende Plattform (Laufsteg) mit Stützen. */
    deck(x, z, w, d, top, color = 0x4b5d7c, trim = 0x35e8ff) {
      this.box(x, top - 0.4, z, w, 0.4, d, color);
      this.box(x, top - this.trimDrop, z, w + 0.06, 0.05, d + 0.06, trim, { collide: false });
      const sx = w / 2 - 0.3;
      const sz = d / 2 - 0.3;
      for (const [px, pz] of [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]]) {
        this.box(x + px, 0, z + pz, 0.3, top - 0.4, 0.3, 0x2c3b55);
      }
    }

    /** Treppe: count Stufen, jede rise hoch und run tief, in Richtung (dx, dz) aufsteigend. */
    stairs(x, z, dx, dz, count, rise, run, width, color = 0x56667f) {
      for (let k = 0; k < count; k++) {
        const h = rise * (k + 1);
        const cx = x + dx * run * (k + 0.5);
        const cz = z + dz * run * (k + 0.5);
        const w = dx ? run : width;
        const d = dx ? width : run;
        this.box(cx, 0, cz, w, h, d, k % 2 ? color : 0x63738c);
        this.box(cx, h, cz, w + 0.04, 0.04, d + 0.04, 0xffd32a, { collide: false });
      }
    }

    /** Hohe Wand zum Wallrunnen mit Leuchtstreifen. */
    runWall(x, z, w, d, h = 6) {
      this.box(x, 0, z, w, h, d, 0x2f6fbf);
      const along = w > d;
      for (let y = 1.2; y < h - 0.5; y += 1.6) {
        this.box(x, y, z, along ? w + 0.02 : w + 0.06, 0.12, along ? d + 0.06 : d + 0.02, 0x35e8ff, { collide: false, solid: false });
      }
      this.box(x, h, z, w + 0.15, 0.2, d + 0.15, 0xffd32a, { collide: false });
    }

    /** Sprungpad: wirft den Spieler hoch (und optional in eine Richtung). */
    pad(x, z, power, push = [0, 0], y = 0) {
      const radius = 1.3;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.25, radius + 0.4, 0.22, 8), flat(0x2c3b55));
      base.position.set(x, y + 0.11, z);
      base.receiveShadow = base.castShadow = true;
      this.root.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.06, 8), flat(0x35e8ff, { emissive: 0x1a8fa8 }));
      top.position.set(x, y + 0.24, z);
      this.root.add(top);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.7, 0.07, 4, 8), flat(0xffffff, { emissive: 0x35e8ff }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y + 0.3, z);
      this.root.add(ring);
      this.pads.push({ x, z, y: y + 0.22, radius, power, push, ring });
      this.colliders.push(new THREE.Box3(new THREE.Vector3(x - radius, y, z - radius), new THREE.Vector3(x + radius, y + 0.22, z + radius)));
    }

    /** Boost-Ring: wer hindurchfliegt oder -läuft, wird in seine Flugrichtung beschleunigt. axis: 'x' oder 'z'. */
    gate(x, y, z, axis, radius = 2.5) {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      if (axis === 'x') group.rotation.y = Math.PI / 2;
      const glow = new THREE.MeshStandardMaterial({ color: 0xff9a3d, emissive: 0xff6a1a, emissiveIntensity: 1.2, flatShading: true });
      group.add(new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 5, 18), glow));
      const inner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.8, 0.05, 4, 6), glow);
      group.add(inner);
      this.root.add(group);
      this.gates.push({ x, y, z, axis, radius, inner, glow, flash: 0 });
    }

    /** Aufwind: trägt Spieler in der Säule bis zur Höhe top. */
    vent(x, z, radius, top, y = 0) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.2, radius + 0.5, 0.16, 12), flat(0x2c3b55));
      base.position.set(x, y + 0.08, z);
      this.root.add(base);
      const column = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, top - y, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x8be9ff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
      column.position.set(x, (top + y) / 2, z);
      this.root.add(column);
      const rings = Array.from({ length: 5 }, (_, i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, 0.05, 4, 14), flat(0x8be9ff, { emissive: 0x35e8ff }));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, y + (i / 5) * (top - y), z);
        this.root.add(ring);
        return ring;
      });
      this.vents.push({ x, y, z, radius, top, rings });
    }

    /** Pfeil auf dem Boden, zeigt die Laufrichtung des Rundkurses. */
    arrow(x, z, angle) {
      const shape = new THREE.Shape([
        new THREE.Vector2(0, 1.1), new THREE.Vector2(0.8, 0), new THREE.Vector2(0.3, 0),
        new THREE.Vector2(0.3, -1), new THREE.Vector2(-0.3, -1), new THREE.Vector2(-0.3, 0), new THREE.Vector2(-0.8, 0)
      ]);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(0xffd32a));
      mesh.rotation.set(-Math.PI / 2, 0, angle);
      mesh.position.set(x, 0.02, z);
      this.root.add(mesh);
    }

    /**
     * Rundkurs um die Schießbahn:
     * Start → Slide-Tunnel (Westen) → Kletterblöcke → Laufsteg mit Lücken → Turm → Brücke (Norden)
     * → Treppe runter → Wallrun-Gasse (Osten) → Slide-Balken → Start. Dazu Sprungpads.
     */
    addCourse() {
      // Slide-Tunnel im Südwesten: Dach auf 1,3 m, nur geduckt oder im Slide passierbar.
      const tz = 38;
      this.box(-22, 0, tz - 1.8, 14, 1.3, 0.6, 0x8a5424);
      this.box(-22, 0, tz + 1.8, 14, 1.3, 0.6, 0x8a5424);
      this.box(-22, 1.3, tz, 14, 0.4, 4.2, 0xe09a3e);
      this.box(-22, 1.7, tz, 14.1, 0.05, 4.3, 0xffd32a, { collide: false });
      for (let x = -14; x >= -28; x -= 4.6) this.arrow(x + 3, tz, Math.PI / 2);

      // Kletterblöcke an der Westseite, jeder 1,2 m höher.
      const wx = -37;
      [[26, 1.2], [20.5, 2.4], [15, 3.6], [9.5, 4.8]].forEach(([z, h]) => this.block(wx, z, 4, 4, h));

      // Laufsteg auf 4,8 m mit wachsenden Lücken: 1,5 m, 5 m (Sprung), 8 m (Doppelsprung oder Dash).
      this.deck(wx, 0, 3, 12, 4.8);
      this.deck(wx, -15, 3, 8, 4.8);
      this.deck(wx, -30, 3, 6, 4.8);
      // Turm am Nordwest-Eck
      this.block(wx, -38, 5, 5, 4.8, 0x3d5170, 0x35e8ff);

      // Brücke im Norden (4,8 m) mit einer Dash-Lücke, Treppe nach Osten hinunter.
      const bz = -38;
      this.deck(-22, bz, 24, 3, 4.8);   // x -34 .. -10
      this.deck(5, bz, 18, 3, 4.8);     // x -4 .. 14   (Lücke 6 m)
      this.stairs(23.6, bz, -1, 0, 12, 0.4, 0.8, 3);   // von x 23,6 (Boden) bis x 14 (Brücke)
      for (let x = 26; x <= 32; x += 6) this.arrow(x, bz, -Math.PI / 2);
      // Wallrun-Gasse im Osten: abwechselnd links und rechts, 5 m Abstand.
      // Die Wände überlappen sich jeweils um 2 m, damit man nach dem Absprung sicher die nächste erreicht.
      this.runWall(30, -24, 0.6, 14, 10);
      this.runWall(35, -12, 0.6, 14, 10);
      this.runWall(30, 0, 0.6, 14, 10);
      this.runWall(35, 12, 0.6, 14, 10);
      this.runWall(30, 24, 0.6, 14, 10);
      for (let z = -28; z <= 26; z += 9) this.arrow(32.5, z, Math.PI);

      // Slide-Balken im Südosten: Querbalken auf 1,3 m, Pfosten links und rechts.
      for (const x of [28, 23.5, 19, 14.5]) {
        this.box(x, 1.3, tz, 0.35, 0.3, 4.4, 0xff4d5e);
        this.box(x, 0, tz - 2.3, 0.4, 1.6, 0.4, 0xf5f6fa);
        this.box(x, 0, tz + 2.3, 0.4, 1.6, 0.4, 0xf5f6fa);
      }
      for (let x = 30; x >= 12; x -= 6) this.arrow(x - 3, tz, -Math.PI / 2);

      // Mittelfeld: Kamin aus zwei Wänden (Wand-zu-Wand-Sprünge) und Hürden zum Überspringen.
      this.runWall(-27, 24, 0.6, 14, 10);
      this.runWall(-21, 24, 0.6, 14, 10);
      for (const x of [6, 11, 16, 21]) this.block(x, 22, 1.2, 3, 1, 0x56667f);
      this.block(26, 22, 3, 3, 2.2, 0x56667f);   // Hürden-Ende: Podest zum Hochziehen

      // Sprungpads
      this.pad(-30, 31, 17);               // hoch auf die Kletterblöcke
      this.pad(-8, 30, 17);                 // zum Ausprobieren am Start
      this.pad(0, 10, 22);                  // Slam-Pad über der Schießbahn
      this.pad(39, 38, 15, [0, -9]);        // Abkürzung in die Wallrun-Gasse
      this.pad(-20, -30, 19, [0, -6]);      // zurück auf die Brücke
    }

    addScenery(mountain = [0x6d6aa8, 0x57609a]) {
      const HALF = FPS.CONFIG.arena.half;
      const out = HALF - 45;   // große Maps: Kulisse weiter weg
      const deco = (geometry, color, x, y, z) => {
        const mesh = new THREE.Mesh(geometry, flat(color));
        mesh.position.set(x, y, z);
        this.root.add(mesh);
        return mesh;
      };

      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + rand(-0.1, 0.1);
        const r = rand(85, 115) + out;
        const h = rand(14, 34);
        const radius = rand(14, 24);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        deco(new THREE.ConeGeometry(radius, h, 5), mountain[i % 2], x, h / 2 - 1, z);
        deco(new THREE.ConeGeometry(radius * 0.32, h * 0.32, 5), 0xf5f6fa, x, h * 0.84 - 0.9, z);
      }

      for (let i = 0; i < 70; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(46, 72) + out;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (Math.abs(x) < HALF + 3 && Math.abs(z) < HALF + 3) continue;   // nicht in den Ecken der Arena
        const s = rand(0.8, 1.8);
        deco(new THREE.CylinderGeometry(0.3 * s, 0.4 * s, 2 * s, 5), 0x7a4b2a, x, s, z);
        deco(new THREE.ConeGeometry(1.8 * s, 4.5 * s, 6), i % 3 ? 0x2e8b57 : 0x3aa76d, x, 4 * s, z);
      }

      for (let i = 0; i < 9; i++) {
        const cloud = new THREE.Group();
        for (let k = 0; k < 4; k++) {
          const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(2, 4), 0), flat(0xffffff, { emissive: 0x556070, fog: false }));
          puff.position.set(k * 3 - 4.5, rand(-0.6, 0.6), rand(-1, 1));
          puff.scale.y = 0.55;
          cloud.add(puff);
        }
        cloud.position.set(rand(-90, 90), rand(32, 48), rand(-90, 90));
        this.root.add(cloud);
        this.clouds.push(cloud);
      }
    }

    /** Verdunkelt Himmel, Nebel und Licht (0 = Tag, 1 = fast Nacht), z. B. beim Sog der Supernova. */
    setDim(value) {
      if (Math.abs(value - this.dim) < 0.002 && (value > 0 || this.dim === 0)) return;
      this.dim = value < 0.002 ? 0 : value;
      this.applySky();
    }

    /** Färbt Himmel und Licht blutrot (0..1), z. B. beim Orbitalschlag von RAGNARÖK. */
    setTint(value) {
      if (Math.abs(value - (this.tint || 0)) < 0.002 && (value > 0 || !this.tint)) return;
      this.tint = value < 0.002 ? 0 : value;
      this.applySky();
    }

    applySky() {
      const tint = this.tint || 0;
      if (!this.redColor) {
        this.redColor = new THREE.Color(0x6e0f0a);
        this.sunColor = this.sun.color.clone();
        this.sunRed = new THREE.Color(0xff3b1f);
      }
      const sky = this.scene.background.copy(this.dayColor).lerp(this.nightColor, this.dim).lerp(this.redColor, tint);
      this.scene.fog.color.copy(sky);
      this.hemi.intensity = THREE.MathUtils.lerp(1.35, 0.3, this.dim) * (1 - tint * 0.45) * this.ambient * (this.boost || 1);   // boost: Wärmebildvisier
      this.sun.intensity = THREE.MathUtils.lerp(2.4, 0.4, this.dim) * (1 - tint * 0.2);
      this.sun.color.copy(this.sunColor).lerp(this.sunRed, tint);
    }

    update(dt) {
      this.time += dt;
      for (const pad of this.pads) {
        const s = 1 + ((this.time * 1.6 + pad.x * 0.1) % 1) * 0.5;
        pad.ring.scale.set(s, s, s);
        pad.ring.position.y = pad.y + 0.08 + (s - 1) * 1.2;
      }
      for (const gate of this.gates) {
        gate.flash = Math.max(0, gate.flash - dt * 2);
        gate.inner.rotation.z += dt * (1 + gate.flash * 14);
        gate.glow.emissiveIntensity = 1 + gate.flash * 4;
      }
      for (const vent of this.vents) {
        for (const ring of vent.rings) ring.position.y = vent.y + (ring.position.y - vent.y + dt * 9) % (vent.top - vent.y);
      }
      for (const cloud of this.clouds) {
        cloud.position.x += dt * 0.8;
        if (cloud.position.x > 100) cloud.position.x = -100;
      }
    }
  }

  FPS.World = World;
})();
