// Oberflächen für Maps mit skins (VIENNA): Quader, Putz, Pflaster, Parkett, Ziegel … aus Code gemalt und im Shader in Weltmetern
// aufgelegt. Darum brauchen die Bausteine keine Texturkoordinaten und bake() darf sie weiter zusammenfassen.
(() => {
  const SIZE = 512;
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const mod = (a, n) => ((a % n) + n) % n;

  /** Kachelbares Rauschen 0..1 auf SIZE × SIZE. octaves: [Zellen, Gewicht]. */
  function field(octaves, seed) {
    const out = new Float32Array(SIZE * SIZE);
    for (const [n, weight] of octaves) {
      const at = Array.from({ length: n * n }, (_, i) => hash(i % n + seed, Math.floor(i / n) + n)), step = n / SIZE;
      for (let y = 0; y < SIZE; y++) {
        const v = y * step, j = Math.floor(v), fv = ease(v - j), a = j * n, b = ((j + 1) % n) * n;
        for (let x = 0; x < SIZE; x++) {
          const u = x * step, i = Math.floor(u), fu = ease(u - i), k = (i + 1) % n;
          out[y * SIZE + x] += weight * ((at[a + i] * (1 - fu) + at[a + k] * fu) * (1 - fv) + (at[b + i] * (1 - fu) + at[b + k] * fu) * fv);
        }
      }
    }
    return out;
  }

  /** Mauerwerk: rows Scharen mit je n Steinen, jitter = ungleiche Breiten. Ergebnis je Punkt: [Abstand zur Fuge in Metern, Nummer des Steins]. */
  function courses(metres, rows, n, jitter, seed = 1) {
    const high = metres / rows, wide = metres / n;
    const cuts = Array.from({ length: rows }, (_, r) => Array.from({ length: n }, (_, i) => (i + (r % 2) * 0.5 + (hash(i + seed, r) - 0.5) * jitter) * wide));
    return (x, y) => {
      const r = Math.min(rows - 1, Math.floor(y / high)), row = cuts[r], dy = Math.min(y - r * high, (r + 1) * high - y);
      let best = metres, id = n - 1;
      for (let i = 0; i < n; i++) { const d = Math.abs(mod(x - row[i] + metres / 2, metres) - metres / 2); if (d < best) best = d; if (x >= mod(row[i], metres) && (id === n - 1 || row[i] > row[id])) id = i; }
      return [Math.min(best, dy), id + r * n];
    };
  }

  /**
   * Die Muster. m = Kantenlänge des Bildes in Metern, paint(x, y, weich, fein) → [Höhe in Metern, Helligkeit um 1, Anteil der Zweitfarbe 0..1].
   * bump, rough, grime (Regenspuren, Schmutz am Sockel), patch (Zweitfarbe nur in Flecken: abgeplatzter Putz, Rost).
   */
  const SKINS = {
    ashlar: { m: 4, rough: 0.92, grime: 0.9, accent: 0x2e2923, make: () => { const at = courses(4, 9, 5, 0.5); return (x, y, soft, fine) => { const [d, id] = at(x, y), joint = 1 - ease(d / 0.022), own = hash(id, 3); return [own * 0.006 - joint * 0.016 + fine * 0.008, 0.82 + own * 0.3 + (fine - 0.5) * 0.3 - joint * 0.4, ease((soft - 0.55) / 0.3) * 0.28]; }; } },
    rustic: { m: 3.2, rough: 0.92, grime: 1, accent: 0x3a342c, make: () => { const at = courses(3.2, 5, 3, 0); return (x, y, soft, fine) => { const [d, id] = at(x, y), joint = 1 - ease(d / 0.05); return [fine * 0.007 - joint * 0.035, 0.94 + hash(id, 5) * 0.12 + (fine - 0.5) * 0.2 - joint * 0.35, ease((soft - 0.55) / 0.3) * 0.25]; }; } },
    stucco: { m: 3.2, rough: 0.95, grime: 0.8, patch: 0.72, accent: 0x8a5a46, make: () => { const at = courses(3.2, 40, 12, 0); return (x, y, soft, fine) => { const [d, id] = at(x, y); return [fine * 0.005 + soft * 0.004, 0.94 + soft * 0.1 + (fine - 0.5) * 0.12, d < 0.009 ? 0.28 : 0.55 + hash(id, 7) * 0.4]; }; } },
    brick: { m: 3.2, rough: 0.95, grime: 0.8, accent: 0x9a9184, make: () => { const at = courses(3.2, 40, 12, 0, 3); return (x, y, soft, fine) => { const [d, id] = at(x, y), joint = 1 - ease(d / 0.009); return [fine * 0.004 - joint * 0.008, 0.75 + hash(id, 8) * 0.45 + (fine - 0.5) * 0.2, joint * 0.6]; }; } },
    trim: { m: 3.2, rough: 0.9, grime: 0.7, accent: 0x4a4238, make: () => (x, y, soft, fine) => [fine * 0.004, 0.96 + soft * 0.08 + (fine - 0.5) * 0.12, ease((soft - 0.6) / 0.25) * 0.16] },
    slabs: { m: 4.8, rough: 0.8, grime: 0.5, accent: 0x34322e, make: () => { const at = courses(4.8, 12, 6, 0.35, 9); return (x, y, soft, fine) => { const [d, id] = at(x, y), joint = 1 - ease(d / 0.014), own = hash(id, 11); return [own * 0.004 - joint * 0.012 + fine * 0.004, 0.8 + own * 0.32 + (fine - 0.5) * 0.24, Math.max(joint * 0.75, ease((soft - 0.62) / 0.2) * 0.25)]; }; } },
    cobble: { m: 2.4, rough: 0.85, grime: 0.5, accent: 0x262522, make: () => { const at = courses(2.4, 20, 20, 0.3, 4); return (x, y, soft, fine) => { const [d, id] = at(x, y), dome = ease(d / 0.045); return [dome * 0.022 + fine * 0.004, 0.72 + hash(id, 2) * 0.5 + (fine - 0.5) * 0.2, (1 - ease(d / 0.014)) * 0.85]; }; } },
    planks: { m: 1.6, rough: 0.8, grime: 0.5, accent: 0x1d140d, make: () => (x, y, soft, fine) => { const row = Math.floor(y / 0.16), d = Math.min(y - row * 0.16, (row + 1) * 0.16 - y), joint = 1 - ease(d / 0.012), ring = Math.sin((y * 9 + soft * 5 + hash(row, 1) * 9) * 9) * 0.5 + 0.5; return [ring * 0.0015 - joint * 0.014, 0.82 + hash(row, 4) * 0.28 + ring * 0.12 + (fine - 0.5) * 0.12, joint * 0.7]; } },
    parquet: { m: 2, rough: 0.45, grime: 0, accent: 0x24170c, make: () => (x, y, soft, fine) => {   // Fischgrat: Stäbe 0,1 × 0,5 m, abwechselnd längs und quer
      const i = Math.floor(x * 10), j = Math.floor(y * 10), k = mod(i - j, 10), across = k < 5, fx = x * 10 - i, fy = y * 10 - j;
      const id = across ? hash(mod(i - k, 20), j) : hash(i + 40, mod(j + k - 5, 20)), side = across ? fy : fx, along = across ? k + fx : k - 5 + (1 - fy);
      const d = Math.min(side, 1 - side, along, 5 - along) * 0.1, joint = 1 - ease(d / 0.005), ring = Math.sin((side * 1.6 + soft * 7 + id * 20) * 6) * 0.5 + 0.5;
      return [-joint * 0.004, 0.76 + id * 0.36 + ring * 0.1 + (fine - 0.5) * 0.08, joint * 0.7];
    } },
    tiles: { m: 1.6, rough: 0.85, grime: 0.6, accent: 0x3c3a2a, make: () => (x, y, soft, fine) => {   // Biberschwanz: jede Reihe überdeckt die untere, das freie Ende ist rund
      let row = Math.floor(y / 0.16), fy = y / 0.16 - row, fx = mod(x / 0.16 + (row % 2) * 0.5, 1), shade = 0;
      const rim = 0.42 * (1 - Math.sqrt(Math.max(0, 1 - (fx * 2 - 1) ** 2)));
      if (fy < rim) { shade = 1 - (rim - fy) * 1.4; row = mod(row - 1, 10); fx = mod(fx + 0.5, 1); fy += 1; }
      const id = hash(Math.floor(mod(x / 0.16 + (row % 2) * 0.5, 10)), row), gap = 1 - ease(Math.min(fx, 1 - fx) / 0.06);
      return [(2 - fy) * 0.016 - gap * 0.008 + fine * 0.003, 0.76 + id * 0.42 + (fine - 0.5) * 0.18 - shade * 0.42 - gap * 0.25, ease((soft - 0.5) / 0.3) * 0.45];
    } },
    paper: { m: 3.2, rough: 0.9, grime: 0, accent: 0xe9e2d2, make: () => (x, y, soft, fine) => {   // eine Etage hoch: Sockelleiste, Täfelung, Tapete, Stuckleiste
      if (y < 0.16) return [0.02 - (y > 0.13 ? 0.012 : 0), 1, 0.95];
      if (y < 0.96) { const u = mod(x, 0.8), d = Math.min(u, 0.8 - u, y - 0.16, 0.96 - y), rib = Math.max(0, 1 - Math.abs(d - 0.09) / 0.02); return [rib * 0.012, 0.95 + (fine - 0.5) * 0.06 - (Math.abs(d - 0.12) < 0.012 ? 0.12 : 0), 0.8]; }
      if (y < 1.03) return [0.022, 1.02, 0.95];
      if (y > 2.72) return [0.03 * ease((y - 2.72) / 0.1), 1.03 - (y > 2.8 && y < 2.83 ? 0.2 : 0), 0.95];
      const u = mod(x, 0.2) * 5 - 0.5, v = mod(y + (Math.floor(x / 0.2) % 2) * 0.16, 0.32) / 0.32 - 0.5, leaf = Math.abs(u) * 2.4 + Math.abs(v) * 2.6 - 0.35 * Math.cos(v * 12) * Math.cos(u * 9);
      return [fine * 0.001, 0.95 + (soft - 0.5) * 0.14 + (Math.floor(x / 0.1) % 2 ? 0.03 : 0), leaf < 0.62 ? 0.24 : leaf < 0.72 ? 0 : 0.05];
    } },
    rug: { m: 1.6, rough: 1, grime: 0, accent: 0xd9b878, make: () => (x, y, soft, fine) => { const u = Math.abs(mod(x, 0.4) - 0.2) * 5, v = Math.abs(mod(y, 0.4) - 0.2) * 5, r = u + v; return [Math.sin(x * 400) * Math.sin(y * 400) * 0.001, 0.9 + (fine - 0.5) * 0.3 - (r > 0.55 && r < 0.75 ? 0.25 : 0), r < 0.28 || (r > 0.82 && r < 0.95) ? 0.55 : Math.max(u, v) > 0.92 ? 0.35 : 0]; } },
    enamel: { m: 1.6, rough: 0.25, grime: 0.6, accent: 0x5a5648, make: () => { const at = courses(1.6, 16, 8, 0); return (x, y, soft, fine) => { const [d, id] = at(x, y), joint = 1 - ease(d / 0.007); return [-joint * 0.004, 0.98 + hash(id, 6) * 0.08, joint * 0.6 + ease((soft - 0.62) / 0.2) * 0.2]; }; } },
    metal: { m: 3.2, rough: 0.45, grime: 0.7, patch: 0.66, accent: 0x6b4a35, make: () => (x, y, soft, fine) => [fine * 0.002, 0.93 + (fine - 0.5) * 0.16 + soft * 0.1, 0.4 + fine * 0.6] },
    leaves: { m: 1.6, rough: 0.9, grime: 0, accent: 0x9aa04a, make: () => (x, y, soft, fine) => { const clump = ease((fine - 0.3) / 0.4); return [clump * 0.05, 0.45 + clump * 0.75, ease((soft - 0.5) / 0.3) * clump * 0.4]; } },
    burlap: { m: 0.8, rough: 1, grime: 0.4, accent: 0x5a4a30, make: () => (x, y, soft, fine) => { const weave = Math.sin(x * 314.16) * Math.sin(y * 314.16); return [weave * 0.0015 + soft * 0.02, 0.9 + weave * 0.08 + (fine - 0.5) * 0.25, ease((soft - 0.55) / 0.3) * 0.35]; } }
  };

  let soft = null, fine = null, cloud = null;
  const painted = new Map();
  const texture = (data) => {
    const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 8;
    map.needsUpdate = true;
    return map;
  };
  /** Bild eines Musters: Rot und Grün = Neigung der Oberfläche, Blau = Helligkeit / 2, Alpha = Zweitfarbe. */
  function paint(name) {
    if (painted.has(name)) return painted.get(name);
    if (!soft) {
      soft = field([[4, 0.5], [8, 0.3], [16, 0.2]], 1); fine = field([[32, 0.4], [64, 0.35], [128, 0.25]], 7);
      cloud = texture(Uint8Array.from({ length: SIZE * SIZE * 4 }, (_, i) => soft[i >> 2] * 255));
    }
    const { m, make } = SKINS[name], point = make(), n = SIZE * SIZE, height = new Float32Array(n), data = new Uint8Array(n * 4), step = m / SIZE;
    const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let i = 0; i < n; i++) {
      const [h, value, accent] = point((i % SIZE + 0.5) * step, (Math.floor(i / SIZE) + 0.5) * step, soft[i], fine[i]);
      height[i] = h; data[i * 4 + 2] = byte(value / 2); data[i * 4 + 3] = byte(accent);
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, dx = (height[y * SIZE + (x + 1) % SIZE] - height[y * SIZE + (x + SIZE - 1) % SIZE]) / (2 * step), dy = (height[((y + 1) % SIZE) * SIZE + x] - height[((y + SIZE - 1) % SIZE) * SIZE + x]) / (2 * step), l = Math.hypot(dx, dy, 1);
      data[i * 4] = byte(0.5 - dx / l / 2); data[i * 4 + 1] = byte(0.5 - dy / l / 2);
    }
    painted.set(name, texture(data));
    return painted.get(name);
  }

  // Die Wand bekommt ihre Richtung auf 7,5° und die Neigung auf 1/20 gerundet: aus Ableitungen allein würde das Muster weit weg vom Ursprung zittern
  const HEAD = `
    varying vec3 vSpot; uniform sampler2D uSkin, uCloud; uniform vec4 uKind; uniform vec3 uAccent; uniform float uPatch;
    vec3 skinT, skinB; vec4 skinAt;`;
  const COLOR = `
    {
      vec3 n = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
      bool level = abs(n.y) > 0.93;
      if (level) skinT = vec3(1.0, 0.0, 0.0);
      else { float a = floor(atan(n.x, n.z) * 7.6394373 + 0.5) / 7.6394373, s = floor(n.y * 20.0 + 0.5) / 20.0; skinT = vec3(cos(a), 0.0, -sin(a)); n = vec3(sin(a) * sqrt(1.0 - s * s), s, cos(a) * sqrt(1.0 - s * s)); }
      if (level) n = vec3(0.0, sign(n.y), 0.0);
      skinB = cross(n, skinT);
      vec2 uv = vec2(dot(vSpot, skinT), dot(vSpot, skinB));
      skinAt = texture2D(uSkin, uv * uKind.x);
      float large = texture2D(uCloud, uv * 0.061 + n.xz * 0.37).r, gate = uPatch > 0.0 ? smoothstep(uPatch, uPatch + 0.012, large + (skinAt.b - 0.5) * 0.35) : 1.0;
      diffuseColor.rgb *= skinAt.b * 2.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, uAccent * (uPatch > 0.0 ? 0.35 + skinAt.a : 1.0), uPatch > 0.0 ? gate : skinAt.a);
      diffuseColor.rgb *= 0.86 + large * 0.28;
      if (!level) {
        float rain = texture2D(uCloud, vec2(uv.x * 0.21, vSpot.y * 0.017)).r;
        diffuseColor.rgb *= 1.0 - uKind.z * (0.42 * smoothstep(0.5, 0.8, rain) + (vSpot.y > -0.05 ? 0.4 * exp(-vSpot.y * 1.8) : 0.0));
      }
    }`;

  const skins = new Map();
  /** Material mit Muster: Farbe, Seiten und der Rest bleiben vom Vorbild, daran erkennen Durchschlag und Splitter weiter, was getroffen wurde. */
  function skin(material, name) {
    const key = `${material.uuid} ${name}`;
    if (skins.has(key)) return skins.get(key);
    const kind = SKINS[name], copy = material.clone();
    copy.roughness = kind.rough;
    copy.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uSkin: { value: paint(name) }, uCloud: { value: cloud }, uKind: { value: new THREE.Vector4(1 / kind.m, 0, kind.grime, 0) }, uAccent: { value: new THREE.Color(kind.accent) }, uPatch: { value: kind.patch || 0 } });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nvSpot = (modelMatrix * spot).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <map_fragment>', COLOR)
        .replace('#include <normal_fragment_maps>', '{ vec2 tilt = skinAt.rg * 2.0 - 1.0; normal = normalize(normal + mat3(viewMatrix) * (skinT * tilt.x + skinB * tilt.y)); }');
    };
    copy.customProgramCacheKey = () => 'masonry';
    paint(name);
    skins.set(key, copy);
    return copy;
  }

  /** Allen Teilen der Map mit einer Farbe aus table ihr Muster geben: { Farbe: Name aus SKINS }. Vor bake() aufrufen. */
  function dress(world, table) {
    for (const mesh of world.root.children) {
      const m = mesh.material, name = m && m.isMeshStandardMaterial && !m.map && !m.transparent && !m.envMap && table[m.vertexColors ? 'floor' : m.color.getHex()];
      if (name) mesh.material = skin(m, name);
      const { width: a, height: b, depth: c } = mesh.geometry.parameters || {};
      if (mesh.geometry.userData.thin || a * b * c * mesh.scale.x * mesh.scale.y * mesh.scale.z < 0.05) mesh.userData.thin = true;   // Leisten und Rahmen: ihr Schatten fällt nicht auf, kostet aber
    }
  }

  let sky = null;
  /** Spiegelung für Glas, Lack und Gold: Himmel, Häuserzeile, Pflaster. */
  function mirror() {
    if (sky) return sky;
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const pen = canvas.getContext('2d'), fade = pen.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, '#6f93b4'); fade.addColorStop(0.7, '#b9cbd6'); fade.addColorStop(1, '#eef0ea');
    pen.fillStyle = fade; pen.fillRect(0, 0, 512, 128);
    pen.fillStyle = '#6e6a64'; pen.fillRect(0, 128, 512, 128);
    for (let i = 0; i < 26; i++) { const high = 14 + hash(i, 1) * 16; pen.fillStyle = i % 3 ? '#8a8073' : '#6e6358'; pen.fillRect(i * 20, 128 - high, 20, high + 2); pen.fillStyle = '#7d4a38'; pen.fillRect(i * 20, 124 - high, 20, 5); }
    sky = new THREE.CanvasTexture(canvas);
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    return sky;
  }

  {
    const [d, id] = courses(4, 4, 4, 0)(1.5, 0.5);
    console.assert(Math.abs(d - 0.5) < 1e-9 && id === 1, 'masonry: courses');
  }
  FPS.masonry = { dress, skin, mirror, SKINS };
})();
