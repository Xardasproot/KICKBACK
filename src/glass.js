// Glas für Visiere und Zielfernrohr: Vergütung, wandernde Spiegelungen, Sonnenreflexe, kollimierter Leuchtpunkt.
// Der Leuchtpunkt hängt wie bei einem echten Reflexvisier an der Zielrichtung (Bildmitte), nicht an der Scheibe:
// wackelt die Waffe, wandert die Scheibe um den Punkt herum.
(() => {
  /** Gemeinsame Werte aller Scheiben. game.js und weapons.js füllen sie jeden Frame. */
  const shared = {
    uScene: { value: null },                        // Bild der Welt hinter der Linse (nur Zielfernrohr)
    uSize: { value: new THREE.Vector2(1, 1) },      // Zeichenfläche in Pixeln
    uTilt: { value: new THREE.Vector2() },          // Verkippung der Waffe, bewegt die Spiegelungen
    uAds: { value: 0 },                             // 0 Hüfte … 1 am Auge
    uSun: { value: new THREE.Vector3() },           // Sonne: Lage im Bild (-1..1) und Stärke
    uTime: { value: 0 }
  };

  const VERTEX = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;

  // Wanderndes Licht: beim Anlegen zieht ein heller Streifen einmal quer übers Glas.
  const COMMON = `
    varying vec2 vUv;
    uniform sampler2D uScene;
    uniform vec2 uSize, uTilt;
    uniform float uAds, uTime;
    uniform vec3 uSun;
    float band(float x, float w) { return exp(-x * x / (w * w)); }
    float sheen(vec2 p) {
      float d = dot(p, vec2(0.82, 0.57)) + uTilt.x * 9.0 - uTilt.y * 6.0;
      float sweep = (uAds - 0.55) * 4.2;
      float moving = band(d - sweep, 0.16) + 0.45 * band(d - sweep + 0.42, 0.06);
      float resting = 0.10 * band(d - 0.75, 0.22) + 0.06 * band(d + 0.95, 0.12);
      return moving * smoothstep(0.02, 0.3, uAds) * (1.0 - smoothstep(0.9, 1.0, uAds)) * 0.55 + resting;
    }
    vec3 coating(float t) {   // Interferenzfarben der Vergütung: Grün – Türkis – Violett
      return 0.5 + 0.5 * cos(6.2832 * (vec3(0.62, 0.30, 0.12) + t * vec3(0.8, 0.7, 0.9)));
    }
    // Sonnenreflexe im Glas: kleine Geisterbilder auf der Achse Sonne – Bildmitte
    vec3 ghosts(vec2 screen) {
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float k = -0.25 - float(i) * 0.3;
        float r = 0.035 + 0.03 * mod(float(i) * 1.7, 2.0);
        float d = length((screen - uSun.xy * k) * vec2(uSize.x / uSize.y, 1.0));
        sum += coating(float(i) * 0.27) * smoothstep(r, r * 0.6, d) * 0.16;
      }
      return sum * uSun.z;
    }`;

  // Dünne Scheibe eines Reflexvisiers. uShape: 0 = eckig, 1 = rund. uStyle: 0 Punkt, 1 Ring + Punkt, 2 Schrotkreis.
  const PANE = `${COMMON}
    uniform vec3 uDot;
    uniform float uShape, uStyle, uOn;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float edge = mix(max(abs(p.x), abs(p.y)), length(p), uShape);
      if (edge > 1.0) discard;
      float rim = smoothstep(0.86, 1.0, edge);
      float hip = 1.0 - uAds;
      vec3 coat = coating(p.x * 0.18 + p.y * 0.3 + uTilt.x * 2.5 + uTilt.y * 2.0);
      // Himmel spiegelt sich oben im Glas, aus der Hüfte deutlich stärker
      vec3 light = coat * (0.035 + 0.16 * hip) * (0.6 + 0.4 * p.y);
      light += vec3(0.75, 0.88, 1.0) * sheen(p);
      light += mix(coat, vec3(1.0), 0.4) * rim * (0.16 + 0.2 * hip);
      vec2 px = gl_FragCoord.xy - uSize * 0.5;
      light += ghosts(px / (uSize * 0.5)) + vec3(1.0, 0.92, 0.75) * uSun.z * 0.06;

      // Leuchtabsehen in Bildschirmhöhen, weit vor der Waffe scharf
      float r = length(px) / uSize.y;
      float aa = 1.2 / uSize.y;
      float core = 1.0 - smoothstep(0.0026 - aa, 0.0026 + aa, r);
      float ring = 0.0;
      if (uStyle > 0.5 && uStyle < 1.5) {
        ring = 1.0 - smoothstep(0.0011, 0.0011 + aa * 1.5, abs(r - 0.03));
        float a = abs(px.x) < abs(px.y) ? abs(px.x) : abs(px.y);
        ring = max(ring, (1.0 - smoothstep(0.0009, 0.0009 + aa, a / uSize.y)) * step(0.03, r) * step(r, 0.041));
      } else if (uStyle > 1.5) {
        float seg = step(0.32, abs(sin(atan(px.y, px.x) * 2.0)));
        ring = (1.0 - smoothstep(0.0015, 0.0015 + aa * 1.5, abs(r - 0.062))) * seg;
      }
      float glow = 0.5 * exp(-r * 190.0) + ring * 0.0;
      float flicker = 0.94 + 0.06 * sin(uTime * 43.0);
      float mark = clamp(core + ring * 0.9, 0.0, 1.0) * uOn * flicker;
      // schwaches Doppelbild an der zweiten Glasfläche
      float twin = (1.0 - smoothstep(0.002, 0.004, length(px / uSize.y - vec2(0.006, 0.009) - uTilt * 0.05))) * 0.16 * uOn;
      light = light * (1.0 - mark) + uDot * (mark * 1.15 + glow * uOn + twin) + vec3(1.0, 0.8, 0.75) * core * 0.35 * uOn;
      float body = 0.05 + 0.1 * hip + rim * 0.25 + mark * 0.85;   // leichte Tönung des Glases
      gl_FragColor = vec4(light, body);
    }`;

  // Dicke Linse des Zielfernrohrs: bricht das Weltbild am Rand, Farbsäume, Augenabstand-Schatten.
  const LENS = `${COMMON}
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      if (r > 1.0) discard;
      vec2 perPixel = vec2(dFdx(p.x), dFdy(p.y));
      vec2 lens = 1.0 / max(perPixel, vec2(1e-5));                 // Linsenradius in Pixeln
      vec2 uv = gl_FragCoord.xy / uSize;
      // Mitte bleibt unverzerrt (dort trifft die Kugel), erst der Rand biegt sich
      float bend = pow(r, 5.0) * 0.16 + (1.0 - uAds) * 0.25 * r;
      vec2 shift = p * bend * lens / uSize;
      float split = 0.10 + 0.5 * (1.0 - uAds);
      vec3 world = vec3(
        texture2D(uScene, uv - shift * (1.0 - split)).r,
        texture2D(uScene, uv - shift).g,
        texture2D(uScene, uv - shift * (1.0 + split)).b);
      world = mix(world, world * vec3(0.95, 1.03, 1.0), 0.8) * 1.04;   // Tönung des Glases
      // Austrittspupille: erst ein kleiner heller Fleck, der sich öffnet; bei Bewegung wandert ein Schatten herein
      float open = mix(0.12, 1.16, smoothstep(0.45, 1.0, uAds));
      vec2 eye = uTilt * vec2(5.0, 5.0) * (1.4 - uAds);
      float pupil = 1.0 - smoothstep(open - 0.32, open, length(p - eye));
      world *= pupil * (1.0 - 0.75 * smoothstep(0.82, 1.0, r));

      vec3 coat = coating(r * 0.55 + p.y * 0.2 + uTilt.x * 2.0);
      float hip = 1.0 - smoothstep(0.3, 0.95, uAds);
      vec3 light = coat * (pow(r, 4.0) * 0.10 + hip * (0.18 + 0.22 * smoothstep(-0.4, 1.0, p.y)));
      light += vec3(0.8, 0.92, 1.0) * sheen(p) * 0.9;
      // Halbmond aus Licht am unteren Rand
      light += coat * 0.18 * smoothstep(0.80, 0.98, length(p + vec2(uTilt.x * 2.0, 0.10))) * smoothstep(0.2, -0.9, p.y);
      vec2 screen = (gl_FragCoord.xy - uSize * 0.5) / (uSize * 0.5);
      light += ghosts(screen) + vec3(1.0, 0.9, 0.7) * uSun.z * 0.16 * (1.0 - r * 0.5);
      gl_FragColor = vec4(world + light, 1.0);
    }`;

  const material = (fragmentShader, own, extra) => new THREE.ShaderMaterial({
    uniforms: { ...shared, ...own }, vertexShader: VERTEX, fragmentShader, side: THREE.DoubleSide, ...extra
  });

  /** Scheibe für ein Reflexvisier. style: 'dot' | 'ring' | 'shot'. Liefert das Mesh; userData.on(0..1) dimmt das Absehen. */
  function pane(parent, w, h, x, y, z, { color = 0xff2a2a, style = 'dot', round = false } = {}) {
    const own = {
      uDot: { value: new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace) },   // Shader schreibt sRGB direkt
      uShape: { value: round ? 1 : 0 },
      uStyle: { value: { dot: 0, ring: 1, shot: 2 }[style] },
      uOn: { value: 1 }
    };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material(PANE, own, {
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
    }));
    mesh.position.set(x, y, z);
    mesh.renderOrder = 5;
    mesh.userData.on = (value) => { own.uOn.value = value; };
    parent.add(mesh);
    return mesh;
  }

  /** Material der Okularlinse (Kreis mit UV 0..1). */
  const lens = () => material(LENS, {}, {});

  FPS.glass = { shared, pane, lens };
})();
