// Wärmebildvisier (Aufsatz THERMAL SIGHT, nur Kriegssimulation): beim Zielen ist alles Kalte dunkel, Körper leuchten weiß,
// auch durch Schneesturm, Rauch und Dunkelheit. Das Bild wird umgekehrt: Körper schwarz rendern, dann per Filter invertieren.
(() => {
  const HOT = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, transparent: true });   // transparent: wird nach dem Rauch gezeichnet

  class Thermal {
    /** ctx: { world, net, match, weapons, canvas } */
    constructor(ctx) {
      this.ctx = ctx;
      this.on = false;
      this.swapped = new Map();   // Mesh → [Material, renderOrder]
      this.timer = 0;
      this.box = document.getElementById('thermal');
    }

    update(dt, playing) {
      const { match, weapons, world, canvas } = this.ctx;
      const w = weapons.current;
      const on = !!(playing && match.sim && !(match.dead > 0) && w && w.cfg.thermal && weapons.ads > 0.85);
      if (on !== this.on) {
        this.on = on;
        this.timer = 0;
        this.box.classList.toggle('hidden', !on);
        world.boost = on ? 9 : 1;   // kalte Stollenwände hell rendern, umgekehrt sind sie dunkel
        world.applySky();
        if (!on) { canvas.style.filter = ''; this.cool(); }
      }
      if (!on) return;
      canvas.style.filter = 'grayscale(1) invert(1) brightness(1.05) contrast(1.25)';
      if ((this.timer -= dt) > 0) return;
      this.timer = 0.2;   // neue Figuren und Uniformen nachziehen
      for (const mesh of this.ctx.net.hittables()) {
        if (mesh.material === HOT) continue;
        this.swapped.set(mesh, [mesh.material, mesh.renderOrder]);
        mesh.material = HOT;
        mesh.renderOrder = 60;
      }
    }

    cool() {
      for (const [mesh, [material, order]] of this.swapped) {
        if (mesh.material === HOT) mesh.material = material;   // inzwischen umgezogen: neue Uniform behalten
        mesh.renderOrder = order;
      }
      this.swapped.clear();
    }
  }

  FPS.Thermal = Thermal;
})();
