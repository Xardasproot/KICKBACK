// Würfelpartikel, Rauch, Leuchtspur, Einschusslöcher und Mündungsfeuer.
(() => {
  const { rand, flat } = FPS.util;
  const UNIT_BOX = () => new THREE.BoxGeometry(1, 1, 1);
  const DOWN = new THREE.Vector3(0, -1, 0);

  /** Gepoolte Splitter als InstancedMesh (ein Draw Call). */
  class Debris {
    /** ground(position): Höhe der Fläche unter einem neuen Splitter; ohne sie prallt er auf Höhe 0 ab. */
    constructor(scene, capacity, { bounce = true, ground = () => 0 } = {}) {
      this.bounce = bounce;
      this.ground = ground;
      this.next = 0;
      this.items = Array.from({ length: capacity }, () => ({
        life: 0, size: 0.1, gravity: 18,
        position: new THREE.Vector3(), velocity: new THREE.Vector3(),
        rotation: new THREE.Euler(), spin: new THREE.Vector3()
      }));
      this.mesh = new THREE.InstancedMesh(UNIT_BOX(), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }), capacity);
      this.mesh.frustumCulled = false;
      this.dummy = new THREE.Object3D();
      this.color = new THREE.Color(0xffffff);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      for (let i = 0; i < capacity; i++) {
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        this.mesh.setColorAt(i, this.color);
      }
      scene.add(this.mesh);
    }

    spawn(position, velocity, size, color, life = 1.2, gravity = 18) {
      const i = this.next;
      this.next = (this.next + 1) % this.items.length;
      const p = this.items[i];
      p.position.copy(position);
      p.velocity.copy(velocity);
      p.size = size;
      p.life = life;
      p.gravity = gravity;
      p.floor = this.bounce ? this.ground(position) : 0;   // shortcut: Höhe am Startpunkt, reicht für die kurzen Flüge
      p.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      p.spin.set(rand(-12, 12), rand(-12, 12), rand(-12, 12));
      this.mesh.setColorAt(i, this.color.set(color));
      this.mesh.instanceColor.needsUpdate = true;
    }

    update(dt, down = DOWN) {
      let changed = false;
      this.items.forEach((p, i) => {
        if (p.life <= 0) return;
        changed = true;
        p.life -= dt;
        p.velocity.addScaledVector(down, p.gravity * dt);
        p.position.addScaledVector(p.velocity, dt);
        p.rotation.x += p.spin.x * dt;
        p.rotation.y += p.spin.y * dt;
        p.rotation.z += p.spin.z * dt;
        if (this.bounce && p.position.y < p.floor + p.size / 2) {
          p.position.y = p.floor + p.size / 2;
          p.velocity.y *= -0.35;
          p.velocity.x *= 0.7;
          p.velocity.z *= 0.7;
          p.spin.multiplyScalar(0.6);
        }
        this.dummy.position.copy(p.position);
        this.dummy.rotation.copy(p.rotation);
        this.dummy.scale.setScalar(p.life <= 0 ? 0 : p.size * Math.min(1, p.life * 3));
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
      });
      if (changed) this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Aufsteigende, wachsende und verblassende Rauchwürfel. */
  class Smoke {
    constructor(scene, capacity) {
      const geometry = UNIT_BOX();
      this.next = 0;
      this.items = Array.from({ length: capacity }, () => {
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, velocity: new THREE.Vector3(), life: 0, max: 1, size: 0.1, opacity: 0.6, rise: 1 };
      });
    }

    spawn(position, velocity, { size, life, color = 0xd5d9e0, opacity = 0.55, rise = 1.2 }) {
      const p = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      p.mesh.position.copy(position);
      p.mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      p.mesh.material.color.set(color);
      p.mesh.visible = true;
      p.velocity.copy(velocity);
      Object.assign(p, { size, life, max: life, opacity, rise });
    }

    update(dt, down = DOWN) {
      for (const p of this.items) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        const age = 1 - p.life / p.max;
        p.velocity.multiplyScalar(Math.exp(-3 * dt));
        p.mesh.position.addScaledVector(p.velocity, dt).addScaledVector(down, -p.rise * dt * p.size * 4);
        p.mesh.rotation.x += dt * 1.5;
        p.mesh.rotation.y += dt * 1.1;
        p.mesh.scale.setScalar(p.size * (1 + age * 2.4));
        p.mesh.material.opacity = p.opacity * (1 - age);
      }
    }
  }

  class Tracers {
    constructor(scene, capacity = 64) {
      const geometry = UNIT_BOX();
      this.next = 0;
      this.items = Array.from({ length: capacity }, () => {
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, life: 0, max: 0.09 };
      });
    }

    spawn(from, to, width, life, color = 0xffe27a) {
      const item = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      item.mesh.position.copy(from).add(to).multiplyScalar(0.5);
      item.mesh.lookAt(to);
      item.mesh.scale.set(width, width, from.distanceTo(to));
      item.mesh.material.color.set(color);
      item.mesh.visible = true;
      item.life = item.max = life;
    }

    update(dt) {
      for (const item of this.items) {
        if (item.life <= 0) continue;
        item.life -= dt;
        item.mesh.material.opacity = Math.max(0, item.life / item.max);
        item.mesh.visible = item.life > 0;
      }
    }
  }

  /** Einschusslöcher auf der Arena. */
  class Decals {
    constructor(scene, capacity = 90) {
      const geometry = new THREE.BoxGeometry(1, 1, 0.15);
      this.next = 0;
      this.items = Array.from({ length: capacity }, () => {
        const mesh = new THREE.Mesh(geometry, flat(0x161a20));
        mesh.visible = false;
        scene.add(mesh);
        return mesh;
      });
    }

    spawn(point, normal, size) {
      const mesh = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      mesh.position.copy(point).addScaledVector(normal, 0.008);
      mesh.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
      mesh.rotateZ(rand(0, 3));
      mesh.scale.set(size, size, Math.min(size, 0.25));
      mesh.visible = true;
    }
  }

  /** Kantiger Feuerstern an der Mündung. */
  class MuzzleFlash {
    constructor() {
      this.group = new THREE.Group();
      this.group.visible = false;
      this.time = 0;
      const material = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      this.group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), material(0xfff6c2)));
      const spike = (length, radius, color, dirX, dirY, dirZ) => {
        const geometry = new THREE.ConeGeometry(radius, length, 4);
        geometry.translate(0, length / 2, 0);
        const mesh = new THREE.Mesh(geometry, material(color));
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dirX, dirY, dirZ).normalize());
        this.group.add(mesh);
      };
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        spike(i % 2 ? 0.11 : 0.19, 0.032, i % 2 ? 0xffc02e : 0xff7a1a, Math.cos(a), Math.sin(a), -0.6);
      }
      spike(0.32, 0.05, 0xffd860, 0, 0, -1);
    }

    trigger(scale, tint) {
      for (const mesh of this.group.children) {
        mesh.userData.base ??= mesh.material.color.getHex();
        mesh.material.color.set(tint ?? mesh.userData.base);
      }
      this.group.visible = true;
      this.group.rotation.z = rand(0, Math.PI * 2);
      this.group.scale.setScalar(scale * rand(0.8, 1.25));
      this.time = 0.055;
    }

    update(dt) {
      if (this.time <= 0) return;
      this.time -= dt;
      if (this.time <= 0) this.group.visible = false;
    }
  }

  FPS.fx = { Debris, Smoke, Tracers, Decals, MuzzleFlash };
})();
