// Sinne im Gefecht (Kriegssimulation): Schritte der anderen hören, je nach Untergrund und Tempo.
// Dazu in MAYHEM die Tarnung: wer still hockt, sieht für alle wie eine Kiste aus. Beides leitet jeder aus den Positionen ab, übers Netz geht nichts.
(() => {
  const STRIDE = 1.9;       // Meter pro Schritt
  const STILL = 1.6;        // Sekunden still hocken bis zur Kiste
  const down = new THREE.Vector3(0, -1, 0);

  /** Hörweite eines Schritts in Metern. */
  const carry = (speed, pose) => (pose === 4 ? 3 : pose === 1 ? 6 : speed > 4.4 ? 34 : 17);
  console.assert(carry(5, 0) > carry(3, 0) && carry(2, 1) > carry(1, 4), 'senses: carry');

  function box() {
    const g = new THREE.Group();
    const add = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), FPS.util.flat(color)); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    add(1.1, 1.1, 1.1, 0x8a6a45, 0, 0.55, 0);
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) add(0.12, 1.13, 0.12, 0x4c3a27, x, 0.565, z);
    for (const y of [0.08, 1.05]) for (const s of [-0.52, 0.52]) { add(1.12, 0.12, 0.1, 0x4c3a27, 0, y, s); add(0.1, 0.12, 1.12, 0x4c3a27, s, y, 0); }
    add(0.5, 0.03, 0.03, 0xe8e3d5, 0, 0.62, 0.555);   // „THIS SIDE UP“, ungefähr
    return g;
  }

  class Senses {
    /** ctx: { world, net, match, player, soldier, sound, camera } */
    constructor(ctx) {
      this.ctx = ctx;
      this.ray = new THREE.Raycaster();
      this.still = 0;        // so lange hockt man selbst schon still
      this.boxes = new Map();
    }

    /** Worauf geht jemand? */
    ground(at) {
      const { world } = this.ctx;
      this.ray.set(new THREE.Vector3(at.x, at.y + 0.5, at.z), down);
      this.ray.far = 1.2;
      const hit = this.ray.intersectObjects(world.solids, false)[0];
      const kind = hit && FPS.milsim.materialOf(hit.object);
      return kind === 'metal' || kind === 'wood' ? kind : FPS.MAPS[world.mapId].step || 'soil';
    }

    /** Sieht dieser Mitspieler gerade wie eine Kiste aus? */
    boxed(id) { return this.ctx.match.fun && (id === this.ctx.net.peer.id ? this.still > STILL : (this.boxes.get(id) || {}).on === true); }

    walk(id, remote, dt) {
      const { sound, camera, match } = this.ctx;
      if (remote.pose === 3 || remote.undead || remote.speed < 0.7 || remote.speed > 12 || remote.group.position.y < -50) return;
      remote.stride = (remote.stride || 0) + remote.speed * dt;
      if (remote.stride < STRIDE) return;
      remote.stride = 0;
      const at = remote.group.position, reach = carry(remote.speed, remote.pose) * (FPS.suppression > 0.5 ? 0.6 : 1), d = at.distanceTo(camera.position);
      if (d < reach && !match.vehicles.seatOf(id)) sound.place(at, () => sound.boot(1 - d / reach, this.ground(at)));
    }

    hide(id, remote, dt) {
      let b = this.boxes.get(id);
      const calm = this.ctx.match.fun && remote.pose === 1 && remote.speed < 0.25 && remote.group.position.y > -50;
      if (!b) { if (!calm) return; this.boxes.set(id, b = { t: 0, on: false }); }
      b.t = calm ? b.t + dt : 0;
      const on = b.t > STILL;
      if (on === b.on) return;
      b.on = on;
      if (on && !b.mesh) remote.group.add(b.mesh = box());
      b.mesh.visible = on;
      for (const child of remote.group.children) if (child !== b.mesh && !child.userData.xray && child !== remote.tag) child.visible = !on;
    }

    update(dt) {
      const { match, net, player, soldier } = this.ctx;
      if (!match.sim || !match.mode) {
        for (const id of [...this.boxes.keys()]) { const remote = net.remotes.get(id); if (remote) this.hide(id, { ...remote, pose: 0 }, dt); this.boxes.delete(id); }
        this.still = 0;
        return;
      }
      for (const [id, remote] of net.remotes) { this.walk(id, remote, dt); this.hide(id, remote, dt); }
      for (const id of this.boxes.keys()) if (!net.remotes.has(id)) this.boxes.delete(id);
      const calm = match.fun && !(match.dead > 0) && !player.prone && player.crouchBlend > 0.8 && player.speed < 0.25;
      const before = this.still;
      this.still = calm ? before + dt : 0;
      if (before <= STILL && this.still > STILL) soldier.say('YOU ARE A CRATE NOW. NOBODY SUSPECTS A THING.');
    }
  }

  FPS.Senses = Senses;
})();
