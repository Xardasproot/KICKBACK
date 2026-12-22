// Einschlag der Rail-Cannon: Schockwellen, Trümmer, Feuerrauch, Licht und Brandfleck.
(() => {
  const { rand } = FPS.util;

  const additive = (color, extra) => new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, ...extra
  });

  class Explosions {
    constructor(scene, { debris, smoke, decals, ragdolls, onSpawn }) {
      this.onSpawn = onSpawn;
      this.ragdolls = ragdolls;
      this.debris = debris;
      this.smoke = smoke;
      this.decals = decals;
      this.next = 0;

      const sphere = new THREE.IcosahedronGeometry(1, 1);
      const core = new THREE.IcosahedronGeometry(1, 0);
      const ring = new THREE.TorusGeometry(1, 0.05, 4, 18);
      this.waves = Array.from({ length: 8 }, () => {
        const group = new THREE.Group();
        group.visible = false;
        const parts = {
          shell: new THREE.Mesh(sphere, additive(0x58dcff)),
          cage: new THREE.Mesh(sphere, additive(0xd8fbff, { wireframe: true })),
          fire: new THREE.Mesh(core, additive(0xffa62b)),
          ring: new THREE.Mesh(ring, additive(0xeafcff)),
          ground: new THREE.Mesh(ring, additive(0xffc15e))
        };
        parts.ground.rotation.x = Math.PI / 2;
        group.add(...Object.values(parts));
        scene.add(group);
        return { group, parts, age: 0, duration: 0, radius: 1 };
      });

      // Bleibt immer in der Szene, damit keine Shader neu kompiliert werden.
      this.light = new THREE.PointLight(0x9fe8ff, 0, 45, 2);
      scene.add(this.light);
    }

    spawn(point, normal, cfg) {
      if (this.onSpawn) this.onSpawn(point, cfg);
      const center = point.clone().addScaledVector(normal, 0.35);
      const wave = this.waves[this.next];
      this.next = (this.next + 1) % this.waves.length;
      wave.group.position.copy(center);
      wave.group.visible = true;
      wave.age = 0;
      wave.duration = cfg.shockwaveTime;
      wave.radius = cfg.radius;
      wave.parts.ring.lookAt(center.clone().add(normal));
      this.shape(wave);

      this.light.position.copy(center).addScaledVector(normal, 1.2);
      this.light.intensity = 700;

      const colors = FPS.sim ? [0x4a443c, 0xff7a1a, 0x6b6256, 0x3a3d42, 0x7d7a74] : [0xffd32a, 0xff7a1a, 0x35e8ff, 0x58606f, 0x8a93a3];
      for (let i = 0; i < cfg.debris; i++) {
        const velocity = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize()
          .multiplyScalar(rand(4, 17))
          .addScaledVector(normal, rand(3, 13));
        velocity.y += rand(2, 9);
        const size = i % 12 === 0 ? rand(0.35, 0.6) : rand(0.08, 0.26);
        this.debris.spawn(center, velocity, size, colors[i % colors.length], rand(1.3, 3));
      }

      for (let i = 0; i < 46; i++) {
        const direction = new THREE.Vector3(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize();
        const hot = i < 20;
        const at = center.clone().addScaledVector(direction, rand(0.2, 1.4));
        this.smoke.spawn(at, direction.multiplyScalar(hot ? rand(7, 16) : rand(3, 9)), {
          size: hot ? rand(0.35, 0.7) : rand(0.6, 1.1),
          life: hot ? rand(0.25, 0.55) : rand(1.1, 2.2),
          color: hot ? (i % 2 ? 0xff8c1a : 0xffe066) : 0x4a4f5c,
          opacity: hot ? 0.95 : 0.6,
          rise: hot ? 0.2 : 0.5
        });
      }

      if (!cfg.air) this.decals.spawn(point, normal, rand(2.4, 3));   // air: in der Luft gezündet, kein Brandfleck
      this.ragdolls.blast(center, cfg.radius);
    }

    shape(wave) {
      const t = Math.min(1, wave.age / wave.duration);
      const grow = 1 - Math.pow(1 - t, 3);      // schnell raus, dann auslaufen
      const fade = (1 - t) * (1 - t);
      const { shell, cage, fire, ring, ground } = wave.parts;
      shell.scale.setScalar(0.4 + grow * wave.radius * 0.75);
      shell.material.opacity = fade * 0.4;
      cage.scale.setScalar(0.6 + grow * wave.radius * 0.95);
      cage.rotation.y = t * 1.5;
      cage.material.opacity = fade * 0.7;
      fire.scale.setScalar(0.5 + grow * wave.radius * 0.22);
      fire.rotation.set(t * 3, t * 4, 0);
      fire.material.opacity = Math.max(0, 1 - t * 1.8);
      ring.scale.setScalar(0.5 + grow * wave.radius * 1.15);
      ring.material.opacity = 1 - t;
      ground.scale.setScalar(0.5 + grow * wave.radius * 1.3);
      ground.material.opacity = fade;
    }

    update(dt) {
      for (const wave of this.waves) {
        if (!wave.group.visible) continue;
        wave.age += dt;
        if (wave.age >= wave.duration) wave.group.visible = false;
        else this.shape(wave);
      }
      this.light.intensity *= Math.exp(-7 * dt);
    }
  }

  FPS.Explosions = Explosions;
})();
