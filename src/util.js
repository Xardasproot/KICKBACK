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

  FPS.util = { clamp, lerp, damp, rand, smooth, segment, noise, flat, Spring };
})();
