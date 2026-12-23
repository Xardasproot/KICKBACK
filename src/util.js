// Kleine Mathe-Helfer, gedämpfte Feder und Flat-Shading-Materialien.
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = (t) => t * t * (3 - 2 * t);
  /** 0..1-Fortschritt von p innerhalb des Abschnitts [a, b], weich. */
  const segment = (p, a, b) => smooth(clamp((p - a) / (b - a), 0, 1));
  const noise = (t) => Math.sin(t * 1.7) * 0.5 + Math.sin(t * 3.1 + 1.3) * 0.3 + Math.sin(t * 7.9 + 2.1) * 0.2;

  /** Anteil des Schadens einer Explosion in dieser Entfernung. cfg.fade: so viel geht bis zum Rand verloren. */
  const falloff = (distance, cfg) => 1 - (cfg.fade ?? 0.6) * distance / cfg.radius;

  const materials = new Map();
  /** Gecachtes Low-Poly-Material. */
  const flat = (color, extra) => {
    const key = color + JSON.stringify(extra || {});
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({
        color, flatShading: true, roughness: 0.82, metalness: 0.08, ...extra
      }));
    }
    return materials.get(key);
  };

  /** Unterdämpfte Feder: schießt aus und wackelt zurück auf 0. */
  class Spring {
    constructor(stiffness, damping) {
      this.stiffness = stiffness;
      this.damping = damping;
      this.x = 0;
      this.v = 0;
    }

    kick(dx, limit = Infinity) {
      this.x = clamp(this.x + dx, -limit, limit);
    }

    reset() {
      this.x = 0;
      this.v = 0;
    }

    update(dt) {
      // Feste Teilschritte halten die Feder auch bei niedriger Bildrate stabil.
      const steps = Math.max(1, Math.ceil(dt / 0.005));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.v += (-this.stiffness * this.x - this.damping * this.v) * h;
        this.x += this.v * h;
      }
      return this.x;
    }
  }

  /** Viele Meshes zu einer Geometrie zusammenfassen (ein Zeichenaufruf). matrixOf: Lage jedes Meshes. */
  const merge = (meshes, matrixOf) => {
    let corners = 0, corner = 0, base = 0, at = 0;
    for (const { geometry: g } of meshes) { corners += g.attributes.position.count; corner += (g.index || g.attributes.position).count; }
    const position = new Float32Array(corners * 3), normal = new Float32Array(corners * 3), index = new Uint32Array(corner);
    const n = new THREE.Matrix3();
    for (const mesh of meshes) {
      const g = mesh.geometry;
      const matrix = matrixOf(mesh);
      n.getNormalMatrix(matrix);
      const { count, array: p } = g.attributes.position, { array: q } = g.attributes.normal, e = matrix.elements, m = n.elements;
      for (let i = 0; i < count * 3; i += 3) {   // von Hand gerechnet: große Maps haben Millionen Ecken
        const at = base * 3 + i, x = p[i], y = p[i + 1], z = p[i + 2], a = q[i], b = q[i + 1], c = q[i + 2];
        position[at] = e[0] * x + e[4] * y + e[8] * z + e[12]; position[at + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; position[at + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const u = m[0] * a + m[3] * b + m[6] * c, w = m[1] * a + m[4] * b + m[7] * c, t = m[2] * a + m[5] * b + m[8] * c, l = Math.sqrt(u * u + w * w + t * t) || 1;
        normal[at] = u / l; normal[at + 1] = w / l; normal[at + 2] = t / l;
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) index[at++] = base + g.index.array[i];
      else for (let i = 0; i < count; i++) index[at++] = base + i;
      base += count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    return geometry;
  };

  /** Teile, die sich nicht gegeneinander bewegen, je Farbe zu einem Mesh zusammenfassen. keep: Meshes, die einzeln bleiben. */
  const compact = (group, keep = []) => {
    const byMaterial = new Map();
    for (const child of [...group.children]) {
      if (!child.isMesh) compact(child, keep);
      else if (!keep.includes(child)) byMaterial.set(child.material, [...(byMaterial.get(child.material) || []), child]);
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length < 2) continue;
      for (const mesh of meshes) mesh.updateMatrix();
      const merged = new THREE.Mesh(merge(meshes, (mesh) => mesh.matrix), material);
      merged.castShadow = meshes[0].castShadow;
      merged.receiveShadow = meshes[0].receiveShadow;
      for (const mesh of meshes) { group.remove(mesh); mesh.geometry.dispose(); }
      group.add(merged);
    }
  };

  FPS.util = { clamp, lerp, damp, rand, smooth, segment, noise, falloff, flat, merge, compact, Spring };
})();
