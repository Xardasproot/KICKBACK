// Low-Poly-Waffenmodelle für die Ego-Ansicht. Lauf zeigt nach -Z.
(() => {
  const { flat } = FPS.util;

  const METAL = 0x3a404b;
  const BLACK = 0x1b1e24;
  const GLOVE = 0x2b2f3a;
  const SLEEVE = 0x4b7a55;
  const CUFF = 0x3b6245;
  const KNUCKLE = 0x15181f;
  const ACCENT = 0xff7a3d;   // Knallorange des Movement-Shooters, in der Kriegssimulation Stahl

  /** Quader mit abgeschrägten Kanten: sie fangen das Licht, ohne wirken Waffen wie Bauklötze. */
  function bevelBox(w, h, d) {
    const cut = Math.min(Math.min(w, h, d) * 0.22, 0.006);
    if (cut < 0.0015) return new THREE.BoxGeometry(w, h, d);
    const half = [w / 2, h / 2, d / 2];
    // Ecke (Vorzeichen s) auf der Fläche der Achse a: dort voll außen, auf den beiden anderen Achsen eingerückt
    const point = (s, a) => half.map((v, i) => s[i] * (i === a ? v : v - cut));
    const at = [], edge = [];
    let rim = 0;   // 1 = gebrochene Kante, dort ist das Metall blank gescheuert (skin)
    const face = (...points) => {   // konvex um den Ursprung: Reihenfolge so drehen, dass die Fläche nach außen zeigt
      const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
      if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a) < 0) points.reverse();
      for (let i = 2; i < points.length; i++) { at.push(...points[0], ...points[i - 1], ...points[i]); edge.push(rim, rim, rim); }
    };
    const signs = [-1, 1];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      const sign = (x, y, z) => { const s = []; s[a] = x; s[b] = y; s[c] = z; return s; };
      rim = 0;
      for (const x of signs) face(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => point(sign(x, y, z), a)));
      rim = 1;
      for (const y of signs) for (const z of signs) face(point(sign(-1, y, z), b), point(sign(1, y, z), b), point(sign(1, y, z), c), point(sign(-1, y, z), c));
    }
    for (const x of signs) for (const y of signs) for (const z of signs) face(...[0, 1, 2].map((a) => point([x, y, z], a)));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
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
  const tube = (parent, color, radius, length, x, y, z, segments = 18) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), flat(color));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  /**
   * Platte der Dicke w aus Umrissen (x, y), Kanten um b gebrochen. ExtrudeGeometry reißt an schmalen Stellen auf, hier bleibt der Körper immer dicht:
   * die Fase weicht dort zurück, wo sie auf eine andere Kante träfe. contours: außen gegen, Aussparungen im Uhrzeigersinn, das Material liegt also immer links.
   */
  function slab(w, contours, b) {
    const V = THREE.Vector2, h = w / 2, low = h - b, at = [], edge = [];
    const sides = contours.flatMap((list) => list.map((p, i) => [p, list[(i + 1) % list.length]]));
    const gap = (p, [a, c]) => {   // Abstand zu einer Kante
      const d = c.clone().sub(a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
      return a.clone().addScaledVector(d, t).distanceTo(p);
    };
    const inner = contours.map((list) => {
      const n = list.length, next = (i) => (i + 1) % n;
      const left = list.map((p, i) => { const d = list[next(i)].clone().sub(p).normalize(); return new V(-d.y, d.x); });
      const shift = list.map((p, i) => {
        const u = left[(i + n - 1) % n], v = left[i], move = u.clone().add(v).multiplyScalar(b / Math.max(0.5, 1 + u.dot(v)));
        const mine = sides.filter(([a, c]) => a === p || c === p), others = contours.flat().filter((q) => !mine.some((side) => side.includes(q)));
        const room = Math.min(...sides.filter((side) => !mine.includes(side)).map((side) => gap(p, side)), ...others.flatMap((q) => mine.map((side) => gap(q, side)))) * 0.45;
        return move.length() > room ? move.setLength(room) : move;
      });
      const point = (i) => list[i].clone().add(shift[i]);
      for (let pass = 0, tight = true; tight && pass < 24; pass++) {
        tight = false;
        list.forEach((p, i) => {
          const d = list[next(i)].clone().sub(p);
          if (point(next(i)).sub(point(i)).dot(d) > d.lengthSq() * 0.1) return;
          shift[i].multiplyScalar(0.7); shift[next(i)].multiplyScalar(0.7);
          tight = true;
        });
      }
      return list.map((p, i) => point(i));
    });
    const face = (rim, ...points) => { for (let i = 2; i < points.length; i++) for (const [p, z] of [points[0], points[i - 1], points[i]]) { at.push(z, p.y, -p.x); edge.push(rim); } };
    contours.forEach((list, k) => list.forEach((a, i) => {
      const m = (i + 1) % list.length, c = list[m], a1 = inner[k][i], c1 = inner[k][m];
      face(0, [a, -low], [c, -low], [c, low], [a, low]);
      face(1, [a, low], [c, low], [c1, h], [a1, h]);
      face(1, [a1, -h], [c1, -h], [c, -low], [a, -low]);
    }));
    const all = inner.flat();
    for (const t of THREE.ShapeUtils.triangulateShape(inner[0], inner.slice(1))) {
      const [p, q, r] = t.map((i) => all[i]), front = q.clone().sub(p).cross(r.clone().sub(p)) > 0 ? [p, q, r] : [p, r, q];
      face(0, ...front.map((v) => [v, h]));
      face(0, ...front.reverse().map((v) => [v, -h]));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
    geometry.computeVertexNormals();
    return geometry;
  }

  /**
   * Seitenprofil [[z, y], …] auf Breite w gezogen, Kanten um b gebrochen: Schäfte, Gehäuse und Griffe bekommen so ihre echte Form.
   * hole / holes: Aussparungen im Profil (Abzugsbügel, Skelettschaft).
   */
  function plate(parent, color, w, points, { b = 0.005, x = 0, hole, holes = hole ? [hole] : [] } = {}) {
    const contours = [points, ...holes].map((list, k) => {
      const at = list.map(([z, y]) => new THREE.Vector2(-z, y));
      return THREE.ShapeUtils.isClockWise(at) === (k > 0) ? at : at.reverse();
    });
    const mesh = new THREE.Mesh(slab(w, contours, Math.min(b, w * 0.4)), flat(color));
    mesh.position.x = x;
    parent.add(mesh);
    return mesh;
  }
  {   // dicht? Jede Kante muss genau einmal in jeder Richtung vorkommen, auch mit Loch und zu breiter Fase
    const { position: p } = plate(new THREE.Group(), 0, 0.05, [[0, 0], [0, 0.03], [0.1, 0.03], [0.12, 0]], { b: 0.02, hole: [[0.02, 0.01], [0.02, 0.02], [0.05, 0.02]] }).geometry.attributes;
    const seen = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e6)).join();
    for (let i = 0; i < p.count; i++) { const a = key(i), c = key(i % 3 === 2 ? i - 2 : i + 1); seen.set(a + '|' + c, (seen.get(a + '|' + c) || 0) + 1); }
    console.assert([...seen].every(([k, n]) => seen.get(k.split('|').reverse().join('|')) === n), 'viewmodels: slab is closed');
  }

  /** Kegelstumpf entlang der Z-Achse, vorn Radius front, hinten back. */
  const cone = (parent, color, front, back, length, x, y, z, segments = 18) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(back, front, length, segments), flat(color));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  /** Dunkle Mündungsöffnung, z = Vorderkante des Laufs. */
  const bore = (parent, radius, y, z, x = 0) => tube(parent, 0x050607, radius, 0.004, x, y, z - 0.0005, 12);

  /** Stift oder Schraube quer durch die Waffe. */
  const pin = (parent, color, w, y, z, radius = 0.004) => {
    const mesh = tube(parent, color, radius, w, 0, y, z, 8);
    mesh.rotation.set(0, 0, Math.PI / 2);
    return mesh;
  };

  /** Mündungsfeuerdämpfer mit Schlitzen, z = Mitte. */
  function hider(parent, color, y, z, { r = 0.017, length = 0.065 } = {}) {
    cone(parent, color, r, r * 0.86, length, 0, y, z);
    tube(parent, color, r * 1.06, 0.008, 0, y, z + length / 2 - 0.004);
    for (const side of [-1, 1]) box(parent, 0x0b0c0e, 0.003, r * 0.5, length * 0.55, side * r * 0.95, y, z - length * 0.08);
    box(parent, 0x0b0c0e, r * 0.5, 0.003, length * 0.55, 0, y + r * 0.95, z - length * 0.08);
    bore(parent, r * 0.55, y, z - length / 2);
  }

  /** Pistolengriff: y = Oberkante (steckt im Gehäuse), z = Mitte auf halber Höhe, unten nach hinten geneigt. */
  function grip(parent, color, y, z, { w = 0.038, d = 0.046, h = 0.115, rake = 0.3 } = {}) {
    const lean = Math.tan(rake) * h, top = z - lean / 2;
    const at = (k, e) => [top + lean * k + e, y - h * k];
    return plate(parent, color, w, [
      at(0, -d / 2), at(0.24, -d / 2 + 0.004), at(0.4, -d / 2 - 0.002), at(0.56, -d / 2 + 0.003), at(0.72, -d / 2 - 0.002), at(0.96, -d / 2), at(1, -d / 2 + 0.005),
      at(1, d / 2), at(0.94, d / 2 + 0.005), at(0.55, d / 2 + 0.001), at(0.25, d / 2 - 0.004), at(0.1, d / 2 + 0.002), at(0, d / 2 + 0.012)
    ], { b: 0.008 });
  }

  /** Abzugsbügel samt Abzug unter der Kante y, von z0 (vorn) bis z1 (hinten). */
  function guard(parent, color, y, z0, z1, h = 0.036) {
    const t = 0.005, m = z0 + (z1 - z0) * 0.62;
    plate(parent, color, 0.013, [[z0, y + 0.006], [z0 + 0.003, y - h * 0.75], [z0 + 0.012, y - h], [z1 - 0.008, y - h], [z1, y - h * 0.8], [z1, y + 0.006]],
      { b: 0.0015, hole: [[z0 + t, y], [z0 + t + 0.003, y - h * 0.68], [z0 + 0.015, y - h + t], [z1 - 0.01, y - h + t], [z1 - t, y - h * 0.72], [z1 - t, y]] });
    plate(parent, 0x5a6068, 0.007, [[m - 0.004, y + 0.004], [m - 0.005, y - 0.01], [m - 0.012, y - 0.024], [m - 0.007, y - 0.026], [m + 0.002, y - 0.012], [m + 0.006, y + 0.004]], { b: 0.001 });
  }

  /** Magazin entlang eines Bogens: tilt = Neigung oben (+ nach vorn), bend = zusätzliche Krümmung bis unten. Mit Sicke und Boden. */
  function sweep(parent, color, { w, d, y, z, length, tilt = 0, bend = 0, n = bend ? 6 : 1, foot = color }) {
    parent.userData.shape = { w, d, y, z, length, tilt, bend, foot, color };   // für Aufsätze am Magazin
    const rows = [];
    for (let i = 0, cz = z, cy = y; i <= n; i++) {
      const a = tilt + bend * i / n;
      rows.push([cz, cy, a]);
      cz -= Math.sin(a) * length / n;
      cy -= Math.cos(a) * length / n;
    }
    const side = (from, to, first = 0, last = rows.length) => {
      const edge = (e) => rows.slice(first, last).map(([cz, cy, a]) => [cz - Math.cos(a) * e, cy + Math.sin(a) * e]);
      return [...edge(from), ...edge(to).reverse()];
    };
    plate(parent, color, w, side(d / 2, -d / 2), { b: 0.004 });
    plate(parent, color, w + 0.004, side(d * 0.3, d * 0.12), { b: 0.0015 });
    plate(parent, color, w + 0.004, side(-d * 0.12, -d * 0.3), { b: 0.0015 });
    const [cz, cy, a] = rows[n];
    box(parent, foot, w + 0.006, 0.012, d + 0.007, 0, cy, cz, a).userData.foot = true;
  }

  /** Montageschiene mit Zähnen, y = Unterkante, 11 mm hoch. */
  function rail(parent, color, y, z0, z1, w = 0.026) {
    const n = Math.max(1, Math.round((z1 - z0) / 0.026)), step = (z1 - z0) / n;
    const points = [[z0, y], [z1, y]];
    for (let i = n; i > 0; i--) { const z = z0 + i * step; points.push([z, y + 0.011], [z - step * 0.55, y + 0.011], [z - step * 0.55, y + 0.006], [z - step, y + 0.006]); }
    return plate(parent, color, w, points, { b: 0.0015 });
  }

  /** Ringmontage: hält das Zielfernrohr (Achse axisY) auf der Schiene (Oberkante y). */
  function rings(parent, color, axisY, y, ...at) {
    for (const z of at) {
      plate(parent, color, 0.024, [[z - 0.014, y - 0.002], [z - 0.01, axisY - 0.02], [z + 0.01, axisY - 0.02], [z + 0.014, y - 0.002]], { b: 0.003 });
      tube(parent, color, 0.0315, 0.018, 0, axisY, z, 20);
    }
  }

  /** Gruppe für das eingebaute Visier: sie verschwindet, sobald ein anderes montiert ist. */
  const sights = (parent) => { const g = new THREE.Group(); g.userData.sight = true; parent.add(g); return g; };

  const anchor = (parent, x, y, z) => {
    const object = new THREE.Object3D();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  };

  const POLYMER = new Set([0x202226, 0x2c221d]);   // matte Kunststoffe, sonst sähen sie wie Metall aus
  const METALLIC = { metalness: 0.62, roughness: 0.36 };

  /** Metall glänzt, Kunststoff und Holz schimmern nur. Nur für Farben aus flat(), Stoff und Leuchtendes bleiben. */
  function polish(material) {
    const hex = material.color.getHex();
    if (!material.isMeshStandardMaterial || material !== flat(hex)) return null;
    if (POLYMER.has(hex)) return { color: hex, grain: 3, metalness: 0.04, roughness: 0.66 };
    const { h, s, l } = material.color.getHSL({});
    const brass = s > 0.6 && h > 0.09 && h < 0.14 && l > 0.4;
    if (brass || s < 0.17) return { color: hex, grain: 1, ...METALLIC };
    const look = material.color.getHSL({}, THREE.SRGBColorSpace);
    const wood = look.h > 0.02 && look.h < 0.1 && look.s > 0.3 && look.l < 0.46;
    return { color: hex, grain: wood ? 2 : 0, metalness: 0.05, roughness: wood ? 0.5 : 0.55 };
  }

  /**
   * Oberfläche einer Waffe, gerechnet aus den Koordinaten des Teils: grain 0 = Lack, 1 = Metall (blanke Kanten, feine Schlieren), 2 = Holz (Maserung), 3 = Kunststoff (genarbt).
   * round: Zylinder und Kugeln weich schattieren, sonst sehen Läufe vieleckig aus.
   */
  const skins = new Map();
  function skin({ color, grain, metalness, roughness }, round) {
    const key = [color, grain, metalness, roughness, round].join();
    if (skins.has(key)) return skins.get(key);
    const material = new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: !round });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge;\nvarying vec3 vSkin;\nvarying float vEdge;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;\nvEdge = edge;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        #define GRAIN ${grain}
        varying vec3 vSkin;
        varying float vEdge;
        float skinHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float skinNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(skinHash(i), skinHash(i + vec3(1, 0, 0)), f.x), mix(skinHash(i + vec3(0, 1, 0)), skinHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(skinHash(i + vec3(0, 0, 1)), skinHash(i + vec3(1, 0, 1)), f.x), mix(skinHash(i + vec3(0, 1, 1)), skinHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`).replace('#include <color_fragment>', `
        vec3 at = vSkin + 40.0;
        float worn = vEdge * (0.35 + 0.65 * skinNoise(at * 90.0));   // Abrieb an den Kanten, mal mehr, mal weniger
        #if GRAIN == 2
          float ring = skinNoise(vec3(at.x * 60.0, at.y * 130.0 + skinNoise(at * vec3(20.0, 20.0, 7.0)) * 5.0, at.z * 7.0));
          float pore = skinNoise(at * vec3(420.0, 420.0, 26.0));
          diffuseColor.rgb *= 0.66 + 0.5 * ring - 0.16 * step(0.68, pore) + 0.22 * worn;
        #elif GRAIN == 3
          diffuseColor.rgb *= 0.88 + 0.3 * skinHash(floor(at * 700.0)) + 0.35 * worn;
        #elif GRAIN == 1
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.86 + 0.28 * skinNoise(at * vec3(120.0, 120.0, 22.0))), vec3(0.46, 0.47, 0.49), worn * 0.72);
        #else
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.92 + 0.16 * skinNoise(at * 45.0)), diffuseColor.rgb * 1.25 + 0.03, worn * 0.7);
        #endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${grain === 1 ? 'roughnessFactor = clamp(roughnessFactor + 0.22 * (skinNoise(at * vec3(60.0, 60.0, 14.0)) - 0.45) - 0.08 * worn, 0.1, 1.0);' : ''}`);
    };
    material.customProgramCacheKey = () => `skin${grain}`;
    skins.set(key, material);
    return material;
  }

  /** Tarnmuster aus kleinen Kästchen; es klebt am Teil, weil es aus dessen eigenen Koordinaten entsteht. */
  const camos = new Map();
  function camo(colors, { metalness, roughness, side = THREE.FrontSide, flatShading = true }) {
    const key = [...colors, metalness, side, flatShading].join();
    if (camos.has(key)) return camos.get(key);
    const material = new THREE.MeshStandardMaterial({ side, flatShading, metalness: metalness * 0.4, roughness: Math.max(roughness, 0.6) });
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
  function tone(group, snow = false, sim = FPS.sim) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.raw) o.material = o.userData.raw;
      const raw = o.userData.raw = o.material;
      if (!raw.isMeshStandardMaterial) return;
      const { type, parameters: { radialSegments = 0, widthSegments = 0 } = {} } = o.geometry;
      const round = type === 'TorusGeometry' || Math.max(radialSegments, widthSegments) >= 12;
      const look = polish(raw);
      const wear = () => { if (look) o.material = skin(look, round); };
      if (!sim || raw.transparent || raw.emissive.getHex()) return wear();
      const base = look || raw;
      if (group.userData.paint && painted(o)) { o.material = camo(group.userData.paint, { metalness: base.metalness, roughness: base.roughness, side: raw.side, flatShading: !round }); return; }
      if (snow && o.userData.sleeve) { o.material = camo([0xd3dade, 0x8f9a96, 0x6d7770], { metalness: 0, roughness: 0.95, flatShading: false }); return; }
      if (look && raw.color.getHex() === ACCENT) { o.material = skin({ color: 0x565b61, grain: 1, ...METALLIC }, round); return; }
      const { h, s, l } = raw.color.getHSL({}, THREE.SRGBColorSpace);   // im linearen Raum würden Holz und Oliv rosa
      if (s < 0.2) return wear();
      const color = new THREE.Color().setHSL(h, s * 0.64, l * 0.82, THREE.SRGBColorSpace).getHex();
      if (look) o.material = skin({ ...look, color }, round);
      else o.material = flat(color, { roughness: raw.roughness, metalness: raw.metalness, side: raw.side });   // ohne side wären offene Rohre von innen durchsichtig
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
    const along = (color, size, length, share, wide = size) => {   // wide: Dicke am Ende zur Schulter hin
      const part = cloth(new THREE.Mesh(new THREE.CylinderGeometry(wide / 2, size / 2, length, 16, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 16), null), color);
      parent.add(part);
      part.position.copy(from).lerp(to, share);
      part.lookAt(to);
      return part;
    };
    const reach = from.distanceTo(to);
    along(SLEEVE, 0.07, reach, 0.58, 0.1).userData.sleeve = true;
    along(KNUCKLE, 0.08, 0.03, 0.04 / reach + 0.05);   // Bündchen
    along(CUFF, 0.079, 0.045, 0.11 / reach + 0.05, 0.083);
  };

  function buildAR15() {
    const group = new THREE.Group();
    const tan = 0xc9a26b, POLY = 0x202226;

    plate(group, METAL, 0.05, [[-0.205, 0.04], [-0.205, -0.012], [0.085, -0.012], [0.095, 0], [0.095, 0.036], [0.08, 0.042]], { b: 0.007 });   // Gehäuseoberteil
    plate(group, METAL, 0.043, [[-0.158, -0.006], [-0.158, -0.078], [-0.078, -0.072], [-0.072, -0.046], [0.062, -0.046], [0.086, -0.03], [0.1, -0.006]]);   // Unterteil mit Magazinschacht
    rail(group, BLACK, 0.04, -0.2, 0.082);
    rail(group, BLACK, 0.035, -0.47, -0.21, 0.024);
    plate(group, tan, 0.056, [[-0.2, 0.037], [-0.2, -0.026], [-0.22, -0.034], [-0.45, -0.032], [-0.476, -0.018], [-0.476, 0.034]], { b: 0.011 });   // Handschutz
    for (let i = 0; i < 4; i++) {
      box(group, BLACK, 0.0575, 0.012, 0.036, 0, 0.004, -0.25 - i * 0.056);
      box(group, BLACK, 0.026, 0.004, 0.036, 0, -0.0325, -0.25 - i * 0.056);
    }
    tube(group, METAL, 0.0115, 0.22, 0, 0.008, -0.57);                 // Lauf
    tube(group, BLACK, 0.017, 0.03, 0, 0.008, -0.5);
    hider(group, BLACK, 0.008, -0.708, { r: 0.0175, length: 0.074 });
    plate(group, BLACK, 0.014, [[-0.425, 0.045], [-0.432, 0.066], [-0.452, 0.066], [-0.462, 0.045]], { b: 0.002 });   // Korn, umgeklappt
    tube(group, BLACK, 0.0165, 0.18, 0, 0.006, 0.17);                  // Pufferrohr
    tube(group, METAL, 0.0205, 0.014, 0, 0.006, 0.105);
    plate(group, tan, 0.044, [[0.15, 0.028], [0.15, -0.012], [0.188, -0.028], [0.235, -0.088], [0.306, -0.1], [0.318, -0.095], [0.318, 0.028], [0.3, 0.035], [0.17, 0.035]], { b: 0.01 });   // Schulterstütze
    plate(group, BLACK, 0.046, [[0.2, -0.014], [0.24, -0.066], [0.285, -0.074], [0.285, -0.014]], { b: 0.002 });
    plate(group, POLY, 0.048, [[0.314, 0.03], [0.332, 0.026], [0.334, -0.092], [0.314, -0.1]], { b: 0.006 });
    grip(group, POLY, -0.036, 0.047);
    guard(group, METAL, -0.044, -0.066, 0.014);
    box(group, BLACK, 0.004, 0.026, 0.075, 0.0245, 0.016, -0.05);      // Auswurffenster
    box(group, METAL, 0.012, 0.016, 0.026, 0.027, 0.02, 0.02);         // Schließhilfe
    for (const [y, z] of [[-0.02, 0.066], [-0.022, -0.13], [-0.034, 0.0]]) pin(group, 0x8a919c, 0.046, y, z);
    plate(group, 0xff7a3d, 0.004, [[0.028, -0.022], [0.03, -0.03], [0.056, -0.022], [0.054, -0.014]], { b: 0.001, x: -0.0235 });   // Feuerwahlhebel

    const magazine = new THREE.Group();
    sweep(magazine, POLY, { w: 0.032, d: 0.066, y: -0.055, z: -0.116, length: 0.152, tilt: 0.1, bend: 0.3, foot: BLACK });
    group.add(magazine);

    const charge = new THREE.Group();
    plate(charge, 0xff7a3d, 0.022, [[0.06, 0.032], [0.06, 0.044], [0.1, 0.044], [0.1, 0.032]], { b: 0.002 });
    box(charge, 0xff7a3d, 0.066, 0.011, 0.016, 0, 0.038, 0.102);
    group.add(charge);

    // Rotpunktvisier: offener Rahmen mit leuchtendem Punkt.
    const sightY = 0.122;
    const sight = sights(group);
    box(sight, BLACK, 0.062, 0.022, 0.1, 0, 0.069, -0.05);               // Sockel mit Klemmhebel
    box(sight, 0xff7a3d, 0.012, 0.012, 0.045, 0.036, 0.068, -0.03);
    box(sight, METAL, 0.106, 0.012, 0.05, 0, sightY - 0.045, -0.06);
    for (const side of [-1, 1]) {
      box(sight, BLACK, 0.009, 0.07, 0.04, side * 0.05, sightY - 0.006, -0.06);
      box(sight, BLACK, 0.024, 0.009, 0.04, side * 0.0415, sightY + 0.0355, -0.06, 0, 0, side * -0.75);   // abgeschrägte Ecken
    }
    box(sight, BLACK, 0.07, 0.009, 0.04, 0, sightY + 0.043, -0.06);
    FPS.glass.pane(sight, 0.094, 0.084, 0, sightY + 0.0005, -0.05, { color: 0xff3030, style: 'ring' });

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
    const green = 0x56683f, POLY = 0x202226;

    // Schaft aus einem Stück, mit Daumenloch
    plate(group, green, 0.056, [
      [-0.36, 0.008], [-0.366, -0.03], [-0.34, -0.05], [-0.13, -0.064], [0.02, -0.064], [0.036, -0.1], [0.042, -0.155], [0.056, -0.166], [0.1, -0.158], [0.108, -0.125],
      [0.15, -0.112], [0.24, -0.136], [0.314, -0.146], [0.314, 0.004], [0.2, 0.014], [0.12, 0.012], [0.07, 0.004]
    ], { b: 0.01, hole: [[0.094, -0.05], [0.1, -0.088], [0.152, -0.086], [0.164, -0.05], [0.14, -0.03], [0.11, -0.03]] });
    plate(group, POLY, 0.06, [[0.31, 0.006], [0.328, 0.002], [0.33, -0.14], [0.31, -0.148]], { b: 0.006 });
    plate(group, BLACK, 0.042, [[0.13, 0.008], [0.14, 0.034], [0.26, 0.036], [0.272, 0.008]], { b: 0.008 });   // Wangenauflage
    plate(group, METAL, 0.044, [[-0.25, 0], [-0.25, 0.04], [-0.235, 0.046], [0.05, 0.046], [0.085, 0.036], [0.09, 0]], { b: 0.009 });   // System
    cone(group, METAL, 0.0135, 0.0185, 0.64, 0, 0.022, -0.565);        // Lauf
    for (const z of [-0.42, -0.52, -0.62, -0.72]) tube(group, BLACK, 0.0178, 0.012, 0, 0.022, z);
    plate(group, BLACK, 0.046, [[-0.865, 0.04], [-0.865, 0.004], [-0.885, -0.002], [-0.98, -0.002], [-0.99, 0.006], [-0.99, 0.038], [-0.98, 0.046], [-0.885, 0.046]], { b: 0.007 });   // Mündungsbremse
    for (let i = 0; i < 3; i++) box(group, METAL, 0.0475, 0.026, 0.012, 0, 0.022, -0.9 - i * 0.03);
    bore(group, 0.009, 0.022, -0.99);
    box(group, BLACK, 0.046, 0.02, 0.04, 0, -0.054, -0.3);             // Zweibein, angeklappt
    for (const side of [-1, 1]) { tube(group, BLACK, 0.007, 0.25, side * 0.019, -0.058, -0.43, 8); box(group, POLY, 0.018, 0.018, 0.024, side * 0.019, -0.058, -0.556); }

    rail(group, BLACK, 0.044, -0.245, 0.06);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) box(group, BLACK, 0.004, 0.014, 0.04, side * 0.0275, -0.02, -0.2 - i * 0.055);   // Lüftung im Schaft
      box(group, METAL, 0.004, 0.012, 0.012, side * 0.0275, -0.02, 0.2);
    }
    guard(group, BLACK, -0.062, -0.038, 0.04);

    const magazine = new THREE.Group();
    sweep(magazine, BLACK, { w: 0.042, d: 0.08, y: -0.05, z: -0.1, length: 0.092 });
    group.add(magazine);

    // Zielfernrohr
    const scopeY = 0.115;
    const optic = FPS.buildScopeOptic(scopeY);
    group.add(optic.group);
    rings(group, METAL, scopeY, 0.055, -0.15, 0);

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
  FPS.viewmodelKit = { box, tube, plate, cone, bore, pin, hider, grip, guard, sweep, rail, rings, anchor, sights, arm, tone, studio, camo, painted };
})();
