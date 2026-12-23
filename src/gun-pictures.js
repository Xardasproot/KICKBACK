// Waffenbilder fürs Menü der Kriegssimulation: das echte Ego-Modell samt Aufsätzen, von der Seite fotografiert.
(() => {
  const W = 560, H = 190;

  class GunPictures {
    constructor() {
      this.queue = [];
    }

    /** Eigenes kleines Studio; entsteht erst beim ersten Bild. */
    open() {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      this.renderer.setSize(W, H, false);
      this.scene = new THREE.Scene();
      this.scene.environment = FPS.viewmodelKit.studio(this.renderer);
      this.scene.environmentIntensity = 0.9;
      const key = new THREE.DirectionalLight(0xfff0d0, 3.2), rim = new THREE.DirectionalLight(0xa9c8ff, 2.4);
      key.position.set(-3, 4, 1);
      rim.position.set(-1, 1, -4);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x565a60, 2), key, rim);
      this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    }

    /** Bild bestellen; gemalt wird eins nach dem anderen, damit das Menü nicht stockt. */
    order(id, canvas) {
      this.queue = this.queue.filter((job) => job.canvas !== canvas);
      this.queue.push({ id, canvas });
      if (!this.timer) this.timer = setTimeout(() => this.work(), 0);
    }

    work() {
      const { id, canvas } = this.queue.shift();
      this.timer = this.queue.length ? setTimeout(() => this.work(), 4) : 0;
      this.shoot(id, canvas);
    }

    shoot(id, canvas) {
      if (!this.renderer) this.open();
      const model = FPS.viewmodels[id]();
      const { group } = model;
      FPS.attachments.dress(model, id, FPS.attachments.list(id));
      FPS.viewmodelKit.tone(group);
      if (model.animate) model.animate({ reload: 0, ammo: 1, sinceShot: 9, time: 0, dt: 0 });   // Ruhelage, sonst liegt etwa die Sehne der Armbrust quer
      const hide = [];
      group.traverse((o) => { if (o.userData.hand || (o.isMesh && o.material.isShaderMaterial) || o.isSprite) hide.push(o); });
      for (const o of hide) o.removeFromParent();
      this.scene.add(group);
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.updateMatrixWorld(true);

      // Von links, etwas von vorn und oben; der Ausschnitt passt sich der Waffe an
      const { camera } = this;
      camera.position.set(-6, 1.3, -1.5);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      const box = new THREE.Box3(), p = new THREE.Vector3();
      group.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        const { position } = o.geometry.attributes;
        for (let i = 0; i < position.count; i++) box.expandByPoint(p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
      });
      const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const half = Math.max(size.x / 2, size.y / 2 * W / H, 0.2) * 1.05;   // 0.2: Pistolen bleiben kleiner als Gewehre
      Object.assign(camera, { left: mid.x - half, right: mid.x + half, top: mid.y + half * H / W, bottom: mid.y - half * H / W });
      camera.updateProjectionMatrix();
      this.renderer.render(this.scene, camera);
      canvas.width = W;
      canvas.height = H;
      canvas.getContext('2d').drawImage(this.renderer.domElement, 0, 0);
      group.removeFromParent();
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
  }

  FPS.GunPictures = GunPictures;
})();
