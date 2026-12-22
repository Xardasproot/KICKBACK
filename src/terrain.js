// Hügeliges Gelände: ein Höhenraster, dessen Dreiecke genau so liegen, wie height() rechnet (kein Schweben, kein Einsinken).
(() => {
  const CHUNK = 24;   // Felder pro Teilmesh: hält Raycasts billig und lässt Unsichtbares weg

  const known = new WeakMap();   // shape → Höhenraster

  class Terrain {
    /** half: halbe Kantenlänge des Rasters, cell: Feldgröße (Meter), shape(x, z): Höhe. */
    constructor(half, cell, shape) {
      this.half = half;
      this.cell = cell;
      this.n = Math.round((half * 2) / cell);
      this.holes = new Set();   // Felder ohne Boden: Tunneleingänge und Schächte
      this.h = known.get(shape);   // dieselbe Map noch einmal: Höhen nicht neu rechnen
      if (this.h) return;
      known.set(shape, this.h = new Float32Array((this.n + 1) * (this.n + 1)));
      for (let j = 0; j <= this.n; j++) for (let i = 0; i <= this.n; i++) this.h[j * (this.n + 1) + i] = shape(i * cell - half, j * cell - half);
    }

    height(x, z) {
      const top = this.n - 1e-4;
      const u = Math.min(top, Math.max(0, (x + this.half) / this.cell));
      const v = Math.min(top, Math.max(0, (z + this.half) / this.cell));
      const i = Math.floor(u), j = Math.floor(v);
      const fu = u - i, fv = v - j;
      const k = j * (this.n + 1) + i;
      const a = this.h[k], d = this.h[k + this.n + 2];
      if (fu > fv) { const b = this.h[k + 1]; return a + (b - a) * fu + (d - b) * fv; }
      const c = this.h[k + this.n + 1];
      return a + (c - a) * fv + (d - c) * fu;
    }

    /** Felder über Stollen öffnen, wo das Gelände bis unter ihre Decke reicht. caves: Ränder auf dem Raster. Liefert die Stellen, an denen die Decke zu dünn ist. */
    open(caves) {
      const thin = [];
      for (const { x0, z0, x1, z1, top } of caves) {
        const at = (v) => Math.round((v + this.half) / this.cell);
        for (let j = at(z0); j < at(z1); j++) {
          for (let i = at(x0); i < at(x1); i++) {
            const k = j * (this.n + 1) + i;
            const low = Math.min(this.h[k], this.h[k + 1], this.h[k + this.n + 1], this.h[k + this.n + 2]);
            if (low < top) this.holes.add(j * this.n + i);
            else if (low < top + 0.7) thin.push([i * this.cell - this.half, j * this.cell - this.half, low, top]);
          }
        }
      }
      return thin;
    }

    /** Bodenfarbe an einer Stelle: [r, g, b] von 0 bis 1. */
    tintAt(x, z) {
      const c = (v) => Math.min(this.n - 1, Math.max(0, Math.floor((v + this.half) / this.cell)));
      const k = (c(z) * this.n + c(x)) * 3;
      return this.tint.subarray(k, k + 3);
    }

    /** Steigung (Höhe pro Meter) um einen Punkt. */
    slope(x, z) {
      const r = this.cell;
      return Math.hypot(this.height(x + r, z) - this.height(x - r, z), this.height(x, z + r) - this.height(x, z - r)) / (2 * r);
    }

    /** Teilmeshes bauen. paint(x, z, y, slope, color): färbt ein Dreieck. */
    meshes(paint) {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 });
      const color = new THREE.Color();
      const { n, cell, half, h } = this;
      const list = [];
      this.tint = new Float32Array(n * n * 3);   // Farbe pro Feld, für die Karte
      for (let cj = 0; cj < n; cj += CHUNK) {
        for (let ci = 0; ci < n; ci += CHUNK) {
          const most = (Math.min(n, cj + CHUNK) - cj) * (Math.min(n, ci + CHUNK) - ci) * 18;
          const position = new Float32Array(most), colors = new Float32Array(most);
          let at = 0;
          for (let j = cj; j < Math.min(n, cj + CHUNK); j++) {
            for (let i = ci; i < Math.min(n, ci + CHUNK); i++) {
              if (this.holes.has(j * n + i)) continue;
              const x0 = i * cell - half, z0 = j * cell - half;
              const x1 = x0 + cell, z1 = z0 + cell, k = j * (n + 1) + i, a = h[k], d = h[k + n + 2];
              for (let second = 0; second < 2; second++) {   // zwei Dreiecke: (0,0) (1,1) (1,0) und (0,0) (0,1) (1,1)
                const b = second ? h[k + n + 1] : h[k + 1];
                const cx = second ? (x0 + x0 + x1) / 3 : (x0 + x1 + x1) / 3, cz = second ? (z0 + z1 + z1) / 3 : (z0 + z1 + z0) / 3;
                paint(cx, cz, second ? (a + b + d) / 3 : (a + d + b) / 3, (Math.max(a, b, d) - Math.min(a, b, d)) / cell, color);
                color.toArray(this.tint, (j * n + i) * 3);
                position.set(second ? [x0, a, z0, x0, b, z1, x1, d, z1] : [x0, a, z0, x1, d, z1, x1, b, z0], at);
                for (let v = 0; v < 3; v++) color.toArray(colors, at + v * 3);
                at += 9;
              }
            }
          }
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.BufferAttribute(position.slice(0, at), 3));
          geometry.setAttribute('color', new THREE.BufferAttribute(colors.slice(0, at), 3));
          geometry.computeVertexNormals();
          geometry.computeBoundingSphere();
          const mesh = new THREE.Mesh(geometry, material);
          mesh.receiveShadow = mesh.castShadow = true;
          list.push(mesh);
        }
      }
      return list;
    }
  }

  // ---------- Rauschen: fester Zufall, bei allen Spielern gleich ----------
  const lattice = (i, j, seed) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  /** Weiches Rauschen von -1 bis 1, size = Abstand der Hügel in Metern. */
  function noise(x, z, size, seed) {
    const u = x / size, v = z / size;
    const i = Math.floor(u), j = Math.floor(v);
    const a = FPS.util.smooth(u - i), b = FPS.util.smooth(v - j);
    const l = (p, q) => lattice(i + p, j + q, seed);
    return (l(0, 0) * (1 - a) * (1 - b) + l(1, 0) * a * (1 - b) + l(0, 1) * (1 - a) * b + l(1, 1) * a * b) * 2 - 1;
  }

  // Selbsttest: height() trifft die Eckpunkte, ist stetig über die Diagonale und deckt sich mit dem Mesh.
  {
    const t = new Terrain(8, 2, (x, z) => x * 0.3 + Math.sin(z));
    const mesh = t.meshes((x, z, y, s, c) => c.set(0xffffff))[0];
    mesh.updateMatrixWorld();
    const ray = new THREE.Raycaster(new THREE.Vector3(1.3, 50, -2.7), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(mesh)[0];
    console.assert(Math.abs(t.height(2, 4) - (0.6 + Math.sin(4))) < 1e-5 && hit && Math.abs(hit.point.y - t.height(1.3, -2.7)) < 1e-4, 'terrain: height equals mesh');
    console.assert(noise(3, 4, 10, 1) === noise(3, 4, 10, 1) && Math.abs(noise(9.999, 0, 10, 1) - noise(10.001, 0, 10, 1)) < 0.01, 'terrain: smooth noise');
  }

  FPS.Terrain = Terrain;
  FPS.terrainNoise = noise;
})();
