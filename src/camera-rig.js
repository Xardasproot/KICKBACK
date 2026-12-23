// Kamera-Rückstoß, Screen-Shake und FOV-Punch.
(() => {
  const { clamp, damp, rand, noise, Spring } = FPS.util;
  const MAX_PITCH = 1.54;

  class CameraRig {
    constructor(camera) {
      this.camera = camera;
      this.camera.rotation.order = 'YXZ';
      this.roll = new Spring(130, 9);
      this.dip = new Spring(160, 16);   // Einsacken beim Landen
      this.time = 0;
      this.sideLean = 0;                  // leichtes Neigen beim seitlichen Laufen
      this.breathAmount = 0;              // Atembewegung beim Zielen (Radiant)
      this.breath = { x: 0, y: 0 };
      this.breathTime = 0;
      this.breathRate = 1;                // schneller bei Atemnot (nur REALISTIC)
      this.reset();
    }

    reset() {
      // pending: noch nicht sichtbarer Kick; off: federt von selbst zurück.
      this.pendingPitch = this.pendingYaw = 0;
      this.offPitch = this.offYaw = 0;
      this.trauma = 0;
      this.fovKick = 0;
      this.fovShown = 0;                  // eingeblendeter Teil von fovKick, damit das Bild nicht springt
      this.sinceShot = 10;
      this.permanent = 0;
      this.recover = 6;
      this.fovRecover = 13;
      this.roll.reset();
      this.dip.reset();
    }

    /** kick = [hoch, seitlich]: festes Rückstoßmuster statt Zufall (REALISTIC). */
    addShot(recoil, scale, heat, kick = null) {
      const side = rand(-1, 1) + Math.sin(heat * 0.8) * 0.8;  // chaotisches Schlingern
      this.pendingPitch += kick ? kick[0] : recoil.pitch * scale * rand(0.85, 1.2);
      this.pendingYaw += kick ? kick[1] : recoil.yaw * scale * side;
      this.permanent = recoil.permanent;
      this.recover = recoil.recover;
      this.addShake(recoil.shake);
      this.fovKick = Math.min(Math.max(18, recoil.fovKick), this.fovKick + recoil.fovKick);
      this.fovRecover = recoil.fovRecover || 13;
      this.roll.kick((Math.random() < 0.5 ? -1 : 1) * recoil.roll * rand(0.6, 1.3), Math.max(0.14, recoil.roll * 1.3));
      this.sinceShot = 0;
    }

    addShake(amount) {
      this.trauma = Math.min(Math.max(1.4, amount), this.trauma + amount);
    }

    /** Mausbewegung. Gegensteuern baut zuerst den zurückfedernden Kick ab. */
    look(player, dx, dy, sensitivity) {
      let yaw = -dx * sensitivity;
      let pitch = -dy * sensitivity * (FPS.CONFIG.player.invertY ? -1 : 1);
      if (pitch < 0 && this.offPitch > 0) {
        const used = Math.min(this.offPitch, -pitch);
        this.offPitch -= used;
        pitch += used;
      }
      if (yaw * this.offYaw < 0) {
        const used = Math.sign(yaw) * Math.min(Math.abs(yaw), Math.abs(this.offYaw));
        this.offYaw += used;
        yaw -= used;
      }
      player.yaw += yaw;
      player.pitch = clamp(player.pitch + pitch, -MAX_PITCH, MAX_PITCH);
    }

    update(dt, player) {
      this.time += dt;
      this.sinceShot += dt;

      const share = 1 - Math.exp(-30 * dt);
      const pitch = this.pendingPitch * share;
      const yaw = this.pendingYaw * share;
      this.pendingPitch -= pitch;
      this.pendingYaw -= yaw;

      player.pitch = clamp(player.pitch + pitch * this.permanent, -MAX_PITCH, MAX_PITCH);
      player.yaw += yaw * this.permanent;
      this.offPitch += pitch * (1 - this.permanent);
      this.offYaw += yaw * (1 - this.permanent);
      this.offPitch = Math.min(this.offPitch, MAX_PITCH - player.pitch);

      if (this.sinceShot > 0.13) {
        this.offPitch = damp(this.offPitch, 0, this.recover, dt);
        this.offYaw = damp(this.offYaw, 0, this.recover, dt);
      }

      this.trauma = Math.max(0, this.trauma - dt * 3);
      this.fovKick = damp(this.fovKick, 0, this.fovRecover, dt);
      this.fovShown = damp(this.fovShown, this.fovKick, 40, dt);
      const side = player.velocity.x * Math.cos(player.yaw) - player.velocity.z * Math.sin(player.yaw);
      this.sideLean = damp(this.sideLean, player.onGround ? clamp(side / 8, -1, 1) * -0.014 : 0, 8, dt);
      this.roll.update(dt);
      this.dip.update(dt);

      // Langsame Achterschleife wie beim Ein- und Ausatmen.
      this.breathTime += dt * this.breathRate;
      this.breath.x = Math.sin(this.breathTime * 0.85) * this.breathAmount;
      this.breath.y = Math.sin(this.breathTime * 1.7) * this.breathAmount * 0.7;
    }

    /** Blickrichtung der Waffe (ohne Shake). */
    aimQuaternion(player, out) {
      const euler = new THREE.Euler(
        clamp(player.pitch + this.offPitch, -MAX_PITCH, MAX_PITCH) + this.breath.y,
        player.yaw + this.offYaw + this.breath.x, 0, 'YXZ'
      );
      return out.setFromEuler(euler);
    }

    apply(player, fov) {
      this.lastFov = fov;
      const shake = this.trauma * this.trauma * FPS.CONFIG.camera.shake;
      const t = this.time * 23;
      const sx = noise(t) * shake;
      const sy = noise(t + 37) * shake;
      const sr = noise(t + 71) * shake;

      const camera = this.camera;
      camera.position.set(
        player.position.x + player.side.x + sx * 0.07,
        player.position.y + player.eye + sy * 0.07 + this.dip.x,
        player.position.z + player.side.z
      );
      const { terrain } = player.space.world;
      if (terrain) {   // Kopf aus steilen Hängen halten, sonst schneidet das Bild sie an und man sieht unter die Map
        const { x, y, z } = camera.position, up = y - terrain.height(x, z);
        const gx = terrain.height(x + 0.5, z) - terrain.height(x - 0.5, z), gz = terrain.height(x, z + 0.5) - terrain.height(x, z - 0.5), steep = Math.hypot(gx, gz);
        const push = 0.3 - up / steep;   // im Stollen liegt das Gelände darüber: up < 0
        if (up > 0 && steep > 0.5 && push > 0) { camera.position.x -= gx / steep * push; camera.position.z -= gz / steep * push; }
      }
      camera.rotation.set(
        clamp(player.pitch + this.offPitch, -MAX_PITCH, MAX_PITCH) + this.breath.y + sy * 0.035,
        player.yaw + this.offYaw + this.breath.x + sx * 0.035,
        this.roll.x + sr * 0.07 + player.tumble + player.roll + this.sideLean
      );
      const kickScale = Math.min(1, fov / FPS.CONFIG.camera.fov + 0.12);
      camera.fov = fov + this.fovShown * kickScale;
      camera.updateProjectionMatrix();
    }
  }

  FPS.CameraRig = CameraRig;
})();
