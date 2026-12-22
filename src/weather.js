// Regen, Schnee oder Asche und fernes Geschützfeuer für Maps mit weather ('storm', 'snow', 'ash'). Nur Optik und Ton, jeder rechnet es für sich.
(() => {
  const { rand } = FPS.util;
  const DROPS = 420, AREA = 22, TOP = 13;
  const KINDS = {
    storm: { speed: 24, wind: 2.5, lean: 0.06, length: 24 * 0.026, color: 0xc3d0d8, opacity: 0.42 },
    snow: { speed: 2.4, wind: 1.6, lean: 0.05, length: 0.05, color: 0xffffff, opacity: 0.9 },
    ash: { speed: 1.1, wind: 0.9, lean: 0.04, length: 0.03, color: 0x3a3632, opacity: 0.75 }
  };

  class Weather {
    /** ctx: { scene, world, camera, sound, match } */
    constructor(ctx) {
      this.ctx = ctx;
      this.drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -1e3, z: 0, floor: 0 }));
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3));
      this.rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xc3d0d8, transparent: true, opacity: 0.42 }));
      this.rain.frustumCulled = false;   // wandert mit der Kamera
      this.rain.visible = false;
      ctx.scene.add(this.rain);
      this.next = 5;
    }

    load(map) {
      this.kind = KINDS[map.weather];
      this.on = !!this.kind;
      this.rain.visible = this.on;
      for (const d of this.drops) d.y = -1e3;
      if (this.on) { this.rain.material.color.setHex(this.kind.color); this.rain.material.opacity = this.kind.opacity; }
      if (map.weather !== 'storm') this.ctx.sound.rain(0);
    }

    update(dt, playing) {
      if (!this.on) return;
      const { world, camera, sound } = this.ctx;
      const eye = camera.position;
      const a = this.rain.geometry.attributes.position;
      const { length } = this.kind;
      const storm = this.ctx.match.mountain.storm;   // Schneesturm: Flocken jagen waagerecht vorbei
      const speed = this.kind.speed + storm * 3, wind = this.kind.wind + storm * 19, lean = this.kind.lean + storm * 0.5;
      this.drops.forEach((d, i) => {
        d.y -= speed * dt;
        d.x += dt * wind;
        // Unten angekommen oder zu weit weg: neuer Tropfen über der Kamera. Der Boden darunter kann ein Dach sein.
        if (d.y < d.floor || Math.abs(d.x - eye.x) > AREA || Math.abs(d.z - eye.z) > AREA || d.y > eye.y + TOP + 1) {
          const fresh = d.y < -500;
          d.x = eye.x + rand(-AREA, AREA);
          d.z = eye.z + rand(-AREA, AREA);
          const top = eye.y + TOP;
          d.floor = world.space.ground(d.x, top, d.z);
          d.y = fresh ? rand(d.floor, top) : top - rand(0, 2);
        }
        a.setXYZ(i * 2, d.x, d.y, d.z);
        a.setXYZ(i * 2 + 1, d.x - lean, d.y + length, d.z);
      });
      a.needsUpdate = true;
      if (this.kind === KINDS.storm) {
        const roof = world.space.ground(eye.x, eye.y + 12, eye.z) > eye.y;
        sound.rain(playing ? (roof ? 0.35 : 1) : 0);
      }
      if (playing && (this.next -= dt) <= 0) {
        this.next = rand(7, 22);
        const salvo = Math.ceil(rand(0, 3));
        for (let i = 0; i < salvo; i++) sound.rumble(i * rand(0.5, 0.9));
      }
    }
  }

  FPS.Weather = Weather;
})();
