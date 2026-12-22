// Hochgebirge (Maps mit peaks: COLD SUMMIT): Wolkenbänke, die um die Gipfel ziehen, und Schneefahnen im Wind. Nur Optik, hängt an der Uhr des Matches.
(() => {
  const WIND = [0.86, 0.5], BANKS = 26, SPAN = 760;   // SPAN: so breit ist der Streifen, in dem die Wolken im Kreis ziehen
  const hash = (n) => { const v = Math.sin(n * 91.17 + 3.7) * 24634.6345; return v - Math.floor(v); };
  /** Lage einer Wolke auf ihrer Bahn, -SPAN/2 bis SPAN/2. */
  const drift = (start, t, speed) => (((start * SPAN + t * speed) % SPAN) + SPAN) % SPAN - SPAN / 2;
  console.assert(Math.abs(drift(0.5, 0, 3)) < 1e-9 && drift(0.99, 1000, 3) <= SPAN / 2 && drift(0, 1000, 3) >= -SPAN / 2, 'alpine: clouds stay in their lane');

  const PLUME = {
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uScale; varying float vFade;
      void main() {
        float age = fract(aSeed.x + uTime * (0.045 + aSeed.y * 0.03));
        vec3 p = position;
        p.x += ${WIND[0]} * age * 46.0 + (aSeed.z - 0.5) * (2.0 + age * 13.0);
        p.z += ${WIND[1]} * age * 46.0 + (aSeed.w - 0.5) * (2.0 + age * 13.0);
        p.y += sin(age * 3.0) * 3.0 - age * age * 9.0 + (aSeed.y - 0.4) * age * 7.0;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        vFade = smoothstep(0.0, 0.08, age) * pow(1.0 - age, 1.4) * smoothstep(390.0, 160.0, -view.z);
        gl_PointSize = (2.5 + age * 6.0) * uScale / max(1.0, -view.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uClear; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.05, d) * vFade * uClear * 0.34);
      }`
  };

  class Alpine {
    /** ctx: { scene, world, match } */
    constructor(ctx) {
      this.ctx = ctx;
      this.map = null;
      this.root = new THREE.Group();
      this.root.visible = false;
      ctx.scene.add(this.root);
      const PUFFS = 7;
      this.banks = Array.from({ length: BANKS }, (_, i) => ({
        start: hash(i), side: (hash(i + 0.3) - 0.5) * SPAN, y: 92 + hash(i + 0.6) * 62, speed: 2.2 + hash(i + 0.8) * 2,
        puffs: Array.from({ length: PUFFS }, (_, k) => ({ x: (k - 3) * 8 + hash(i * 9 + k) * 5, y: hash(i * 9 + k + 0.4) * 3, z: (hash(i * 9 + k + 0.7) - 0.5) * 15, r: (11 - Math.abs(k - 3) * 2.1) * (0.75 + hash(i * 9 + k + 0.2) * 0.5) }))
      }));
      this.cloud = new THREE.MeshLambertMaterial({ color: 0xf4f8fb, emissive: 0x6d7a86, flatShading: true, transparent: true, opacity: 0.9 });
      this.clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.cloud, BANKS * PUFFS);
      this.clouds.frustumCulled = false;
      this.root.add(this.clouds);
      this.uniforms = { uTime: { value: 0 }, uScale: { value: 500 }, uClear: { value: 1 }, uColor: { value: new THREE.Color(1, 1, 1) } };
      this.plumes = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...PLUME, uniforms: this.uniforms, transparent: true, depthWrite: false }));
      this.plumes.frustumCulled = false;
      this.root.add(this.plumes);
    }

    /** Neue Map: an jedem Gipfel sitzt eine Fahne, am höchsten Punkt in der Nähe. */
    load(peaks) {
      this.root.visible = !!peaks;
      if (!peaks) return;
      const { terrain } = this.ctx.world, at = [], seed = [];
      peaks.forEach(([x, z], n) => {
        let top = [x, z, -Infinity];
        for (let i = -14; i <= 14; i += 2) for (let j = -14; j <= 14; j += 2) { const y = terrain.height(x + i, z + j); if (y > top[2]) top = [x + i, z + j, y]; }
        for (let i = 0; i < 46; i++) { at.push(top[0], top[2], top[1]); seed.push(hash(n * 50 + i), hash(n * 50 + i + 0.2), hash(n * 50 + i + 0.5), hash(n * 50 + i + 0.9)); }
      });
      this.plumes.geometry.dispose();
      this.plumes.geometry = new THREE.BufferGeometry();
      this.plumes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      this.plumes.geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));
    }

    /** dark: 0 = Tag, 1 = Nacht. storm: Schneesturm 0..1, dann sieht man die Fahnen nicht. */
    update(dark, storm) {
      const { world, match } = this.ctx;
      if (this.map !== world.mapId) { this.map = world.mapId; this.load((FPS.MAPS[world.mapId] || {}).peaks); }
      if (!this.root.visible) return;
      const t = match.since || 0, m = (this.matrix ||= new THREE.Matrix4());
      let n = 0;
      for (const b of this.banks) {
        const along = drift(b.start, t, b.speed), edge = Math.min(1, (SPAN / 2 - Math.abs(along)) / 60);   // am Rand klein werden statt zu springen
        const x = WIND[0] * along - WIND[1] * b.side, z = WIND[1] * along + WIND[0] * b.side;
        for (const p of b.puffs) { const r = Math.max(0.01, p.r * edge); this.clouds.setMatrixAt(n++, m.makeScale(r * 1.35, r * 0.42, r).setPosition(x + p.x, b.y + p.y, z + p.z)); }
      }
      this.clouds.instanceMatrix.needsUpdate = true;
      const light = 1 - 0.2 * dark;   // die Nacht selbst macht night.js: das ganze Bild wird dunkler
      this.cloud.emissive.setRGB(0.43 * light, 0.48 * light, 0.53 * light);
      this.uniforms.uColor.value.setRGB(0.97, 0.99, 1).multiplyScalar(1 - 0.75 * dark);   // eigener Shader: die Belichtung der Nacht wirkt hier nicht
      this.uniforms.uTime.value = t;
      this.uniforms.uClear.value = Math.max(0, 1 - storm * 2);
      this.plumes.visible = storm < 0.5;
      this.uniforms.uScale.value = window.innerHeight * 0.75;
    }
  }

  FPS.Alpine = Alpine;
})();
