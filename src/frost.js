// Kälte auf Schneemaps (step: 'snow'): Fußspuren, die verraten, wo jemand gelaufen ist, und Atemwolken vor dem Mund.
// Jeder rechnet es für sich aus den Positionen, die ohnehin alle kennen.
(() => {
  const PRINTS = 700;       // danach verschwinden die ältesten
  const STRIDE = 0.8;       // Meter von Tritt zu Tritt
  const SEEN = 80;          // so weit weg werden Spuren noch gelegt (Meter)
  const { rand } = FPS.util;

  /** Liegt hier Schnee? tint = Bodenfarbe (0–1, r g b): hell und nicht braun. */
  const snowy = (tint) => tint[2] > 0.6 && tint[0] - tint[2] < 0.05;
  console.assert(snowy([0.9, 0.94, 1]) && !snowy([0.45, 0.4, 0.33]) && !snowy([0.8, 0.74, 0.62]), 'frost: snow');

  class Frost {
    /** ctx: { scene, world, net, match, player, soldier, weapons, smoke, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      const sole = new THREE.CircleGeometry(1, 8).scale(0.055, 0.1, 1).translate(0, 0.05, 0), heel = new THREE.CircleGeometry(1, 7).scale(0.045, 0.05, 1).translate(0, -0.12, 0);
      const at = [...sole.toNonIndexed().attributes.position.array, ...heel.toNonIndexed().attributes.position.array];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geometry.rotateX(-Math.PI / 2);   // liegt flach, Zehen nach -Z
      this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: 0x7d93ab, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), PRINTS);
      this.mesh.frustumCulled = false;
      ctx.scene.add(this.mesh);
      this.dummy = new THREE.Object3D();
      this.reset();
    }

    reset() {
      this.next = 0;
      this.walkers = new Map();   // ID → { x, z, left, breath }
      this.mesh.count = 0;
      this.root = this.ctx.world.root;
    }

    print(x, z, yaw, left) {
      const { terrain } = this.ctx.world, { dummy } = this;
      const px = x - Math.cos(yaw) * left * 0.11, pz = z + Math.sin(yaw) * left * 0.11;
      const up = new THREE.Vector3(terrain.height(px - 0.3, pz) - terrain.height(px + 0.3, pz), 0.6, terrain.height(px, pz - 0.3) - terrain.height(px, pz + 0.3)).normalize();
      dummy.position.set(px, terrain.height(px, pz) + 0.015, pz);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(this.next, dummy.matrix);
      this.mesh.instanceMatrix.needsUpdate = true;
      this.next = (this.next + 1) % PRINTS;
      this.mesh.count = Math.max(this.mesh.count, this.next || PRINTS);
    }

    walk(id, p, walking) {
      const { world, camera } = this.ctx;
      let w = this.walkers.get(id);
      if (!w) this.walkers.set(id, w = { x: p.x, z: p.z, left: 1, breath: rand(0, 3) });
      const dx = p.x - w.x, dz = p.z - w.z, far = Math.hypot(dx, dz);
      if (far < STRIDE) return w;
      w.x = p.x; w.z = p.z;
      const { terrain } = world;
      if (far > 3 || !walking || !terrain || camera.position.distanceTo(p) > SEEN) return w;
      if (Math.abs(p.y - terrain.height(p.x, p.z)) < 0.25 && snowy(terrain.tintAt(p.x, p.z))) this.print(p.x, p.z, Math.atan2(-dx, -dz), w.left *= -1);
      return w;
    }

    /** Weißer Hauch aus dem Mund. dir = Blickrichtung. */
    breathe(at, dir) {
      for (let i = 0; i < 5; i++) this.ctx.smoke.spawn(at, dir.clone().multiplyScalar(rand(0.5, 1.3)).add(new THREE.Vector3(rand(-0.12, 0.12), rand(-0.02, 0.15), rand(-0.12, 0.12))), { size: rand(0.025, 0.05), life: rand(0.7, 1.3), color: 0xf4f8fc, opacity: 0.13, rise: 1 });
    }

    update(dt) {
      const { world, net, match, player, soldier, weapons, camera } = this.ctx;
      const map = FPS.MAPS[world.mapId];
      const on = !!match.mode && match.real && !!map && map.step === 'snow';
      if (this.root !== world.root || (!on && this.mesh.count)) this.reset();
      if (!on) return;
      if (!(match.dead > 0)) {
        const w = this.walk('me', player.position, player.onGround && !player.prone && player.speed < 9 && !player.skis);
        const aiming = weapons.ads > 0.4;   // beim Zielen keine Wolke vor dem Visier
        if ((w.breath -= dt * (1 + (1 - soldier().stamina) * 1.6)) <= 0) {
          w.breath = 3.6;
          if (!aiming) {
            const dir = camera.getWorldDirection(new THREE.Vector3());
            this.breathe(camera.position.clone().addScaledVector(dir, 0.5).add(new THREE.Vector3(0, -0.2, 0)), dir);
          }
        }
      }
      for (const [id, remote] of net.remotes) {
        const p = remote.group.position;
        if (!remote.group.visible || p.y < -50) continue;
        const w = this.walk(id, p, remote.pose !== 3 && remote.pose !== 4 && remote.speed < 9 && !remote.skis);   // schneller: sitzt im Fahrzeug
        if ((w.breath -= dt) > 0) continue;
        w.breath = rand(2.6, 4);
        if (remote.undead || camera.position.distanceTo(p) > 30) continue;
        const yaw = remote.group.rotation.y, dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        this.breathe(p.clone().addScaledVector(dir, 0.3).add(new THREE.Vector3(0, remote.pose === 4 ? 0.35 : remote.pose === 1 ? 1.1 : 1.6, 0)), dir);
      }
    }
  }

  FPS.Frost = Frost;
})();
