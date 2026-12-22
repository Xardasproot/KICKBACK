// Nachthimmel der Maps mit dusk (COLD SUMMIT): Sterne, Mond und Nordlichter. Nur Optik, hängt an der Kamera.
(() => {
  const R = 380;   // Abstand zur Kamera; muss unter camera.far bleiben

  const hash = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

  const AURORA = {
    vertexShader: `
      uniform float uTime; varying vec2 vUv; varying float vFold;
      void main() {
        vUv = uv;
        vec3 p = position;
        float a = uv.x * 14.0;
        vFold = sin(a + uTime * 0.21) * 0.6 + sin(a * 2.3 - uTime * 0.13) * 0.4;
        p.xz *= 1.0 + vFold * 0.05;
        p.y += sin(a * 0.7 + uTime * 0.1) * 14.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uPower; varying vec2 vUv; varying float vFold;
      void main() {
        float rays = 0.55 + 0.45 * sin(vUv.x * 160.0 + vFold * 9.0 + uTime * 0.35) * sin(vUv.x * 61.0 - uTime * 0.2);
        float high = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.6);
        float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        vec3 color = mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.3, 1.0), smoothstep(0.15, 0.8, vUv.y));
        gl_FragColor = vec4(color * rays * high * ends * (0.7 + 0.3 * vFold) * uPower, 1.0);
      }`
  };

  class NightSky {
    constructor(scene, camera) {
      this.camera = camera;
      this.root = new THREE.Group();
      this.root.visible = false;
      const points = [];
      for (let i = 0; i < 700; i++) {   // gleichmäßig über die obere Halbkugel, feste Folge statt Zufall
        const y = 0.06 + 0.92 * hash(i), a = hash(i + 0.5) * Math.PI * 2, r = Math.sqrt(1 - y * y);
        points.push(Math.cos(a) * r * R, y * R, Math.sin(a) * r * R);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      this.stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
      this.moon = new THREE.Mesh(new THREE.CircleGeometry(13, 28), new THREE.MeshBasicMaterial({ color: 0xf4f1e0, transparent: true, depthWrite: false, fog: false }));
      this.moon.position.set(-210, 205, -215);
      this.moon.lookAt(0, 0, 0);
      this.uniforms = { uTime: { value: 0 }, uPower: { value: 0 } };
      this.root.add(this.stars, this.moon);
      for (const [turn, lift] of [[0.1, 70], [Math.PI + 0.3, 90]]) {
        const curtain = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, 190, 120, 1, true, 0, 2.6), new THREE.ShaderMaterial({ ...AURORA, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        curtain.position.y = lift + 95;
        curtain.rotation.y = turn;
        this.root.add(curtain);
      }
      for (const o of this.root.children) { o.frustumCulled = false; o.renderOrder = -5; }
      scene.add(this.root);
    }

    /** dark: 0 = Tag, ab 0.35 kommen die Sterne; cloudy: 0..1 Schneesturm. */
    update(time, dark, cloudy) {
      const power = Math.min(1, Math.max(0, (dark - 0.35) / 0.35)) * (1 - cloudy);
      this.root.visible = power > 0.01;
      if (!this.root.visible) return;
      this.root.position.copy(this.camera.position);
      this.stars.material.opacity = power * 0.9;
      this.moon.material.opacity = power;
      this.uniforms.uTime.value = time;
      this.uniforms.uPower.value = power * (0.8 + 0.3 * Math.sin(time * 0.05));
    }
  }

  FPS.NightSky = NightSky;
})();
