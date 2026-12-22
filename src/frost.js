// Kälte auf Schneemaps (step: 'snow'): Spuren von Stiefeln, Skiern, Ketten und Kriechenden, die verraten, wo jemand war, und Atemwolken vor dem Mund.
// Der Schneesturm weht alle Spuren zu.
// Jeder rechnet es für sich aus den Positionen, die ohnehin alle kennen.
(() => {
  const PRINTS = 700, RUTS = 1600;       // danach verschwinden die ältesten
  const STRIDE = 0.8;       // Meter von Tritt zu Tritt
  const SEEN = 80;          // so weit weg werden Spuren noch gelegt (Meter)
  const { rand } = FPS.util;
  // Rillen je Fortbewegung: [Schrittlänge, [Abstand zur Mitte, ...], Breite]
  const RUT = { ski: [1.1, [-0.15, 0.15], 0.09], crawl: [0.7, [0], 0.46], tank: [0.9, [-1.43, 1.43], 0.62], jeep: [1.1, [-0.88, 0.88], 0.3], sled: [1, [-0.48, 0, 0.48], 0.22] };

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
      const dark = new THREE.MeshBasicMaterial({ color: 0x7d93ab, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      this.dark = dark;
      this.mesh = new THREE.InstancedMesh(geometry, dark, PRINTS);
      this.ruts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dark, RUTS);
      this.mesh.frustumCulled = this.ruts.frustumCulled = false;
      ctx.scene.add(this.mesh, this.ruts);
      this.dummy = new THREE.Object3D();
      this.reset();
    }

    reset() {
      this.walkers = new Map();   // ID → { x, z, left, breath }
      this.sweep();
      this.root = this.ctx.world.root;
    }

    /** Alle Spuren weg. */
    sweep() {
      for (const mesh of [this.mesh, this.ruts]) { mesh.count = 0; mesh.userData.next = 0; }
    }

    /** Einen Abdruck legen. side: Meter rechts der Mitte; wide, long: Größe der Rille. */
    stamp(mesh, x, z, yaw, side, wide = 1, long = 1) {
      const { terrain } = this.ctx.world, { dummy } = this;
      const px = x + Math.cos(yaw) * side, pz = z - Math.sin(yaw) * side;
      const up = new THREE.Vector3(terrain.height(px - 0.3, pz) - terrain.height(px + 0.3, pz), 0.6, terrain.height(px, pz - 0.3) - terrain.height(px, pz + 0.3)).normalize();
      dummy.position.set(px, terrain.height(px, pz) + 0.015, pz);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
      dummy.scale.set(wide, 1, long);
      dummy.updateMatrix();
      const most = mesh.instanceMatrix.count, { next } = mesh.userData;
      mesh.setMatrixAt(next, dummy.matrix);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.userData.next = (next + 1) % most;
      mesh.count = Math.max(mesh.count, next + 1);
    }

    /** kind: null = keine Spur, 'boot' oder ein Eintrag aus RUT. */
    walk(id, p, kind) {
      const { world, camera } = this.ctx;
      let w = this.walkers.get(id);
      if (!w) this.walkers.set(id, w = { x: p.x, z: p.z, left: 1, breath: rand(0, 3) });
      const dx = p.x - w.x, dz = p.z - w.z, far = Math.hypot(dx, dz);
      const rut = RUT[kind];
      if (far < (rut ? rut[0] : STRIDE)) return w;
      w.x = p.x; w.z = p.z;
      const { terrain } = world;
      if (far > 3 || !kind || !terrain || camera.position.distanceTo(p) > SEEN) return w;
      if (Math.abs(p.y - terrain.height(p.x, p.z)) < 0.25 && snowy(terrain.tintAt(p.x, p.z))) {
        const yaw = Math.atan2(-dx, -dz);
        if (!rut) this.stamp(this.mesh, p.x, p.z, yaw, -0.11 * (w.left *= -1));
        else for (const side of rut[1]) this.stamp(this.ruts, p.x - dx / 2, p.z - dz / 2, yaw, side, rut[2], far * 1.08);
      }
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
      if (this.root !== world.root || (!on && (this.mesh.count || this.ruts.count))) this.reset();
      if (!on) return;
      const { storm } = match.mountain;
      this.dark.opacity = 0.6 * (1 - storm);
      if (storm > 0.98 && (this.mesh.count || this.ruts.count)) this.sweep();
      for (const v of match.vehicles.list) if (!(v.dead > 0) && !v.air && RUT[v.kind]) this.walk(v, v.position, v.kind);
      if (!(match.dead > 0)) {
        const w = this.walk('me', player.position, !player.onGround || match.vehicles.mine ? null : player.skis ? 'ski' : player.prone ? 'crawl' : player.speed < 9 ? 'boot' : null);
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
        const w = this.walk(id, p, remote.pose === 3 ? null : remote.skis ? 'ski' : remote.pose === 4 ? 'crawl' : remote.speed < 9 ? 'boot' : null);   // schneller: sitzt im Fahrzeug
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
