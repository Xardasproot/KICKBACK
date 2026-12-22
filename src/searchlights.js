// Suchscheinwerfer (world.beacons, COLD SUMMIT): schwenken bei Dunkelheit und Schneesturm über die Hänge. Wer im Kegel steht, fällt den Bots sofort auf.
// Der Schwenk hängt nur an der Uhr des Matches; übers Netz geht nur, wer welche Linse zerschossen hat.
(() => {
  const { flat, damp, rand } = FPS.util;
  const REACH = 170, WIDE = 0.075;   // Länge und halber Öffnungswinkel des Kegels
  const DARK = 75;                   // Sekunden, bis eine zerschossene Linse ersetzt ist
  const HEIGHT = 1.5;

  /** Schwenkwinkel zur Matchzeit t, für den n-ten Scheinwerfer versetzt. */
  const sweep = (t, n) => Math.sin(t * 0.28 + n * 1.9) * 0.55;

  /** Liegt p im Kegel, der von at in Richtung dir zeigt? */
  function inside(at, dir, p) {
    const x = p.x - at.x, y = p.y - at.y, z = p.z - at.z, d = Math.hypot(x, y, z);
    return d < REACH && (x * dir.x + y * dir.y + z * dir.z) / (d || 1) > Math.cos(WIDE * 1.15);
  }
  {
    const o = { x: 0, y: 0, z: 0 }, dir = { x: 0, y: 0, z: -1 };
    console.assert(inside(o, dir, { x: 2, y: 0, z: -60 }) && !inside(o, dir, { x: 12, y: 0, z: -60 }) && !inside(o, dir, { x: 0, y: 0, z: 20 }) && !inside(o, dir, { x: 0, y: 0, z: -REACH - 5 }), 'searchlights: cone');
  }

  class Searchlights {
    /** ctx: { world, net, match, camera, sound } */
    constructor(ctx) {
      this.ctx = ctx;
      this.list = [];
      this.power = 0;   // 0 = aus, 1 = hell
    }

    load() {
      const { world } = this.ctx;
      this.power = 0;
      this.list = world.beacons.map(([x, y, z, yaw, tilt], n) => {
        const root = new THREE.Group(), head = new THREE.Group();
        root.position.set(x, y, z);
        const part = (parent, geometry, color, px, py, pz, rx = 0) => {
          const m = new THREE.Mesh(geometry, flat(color));
          m.position.set(px, py, pz);
          m.rotation.x = rx;
          m.castShadow = true;
          parent.add(m);
          return m;
        };
        part(root, new THREE.CylinderGeometry(0.5, 0.65, 0.3, 10), 0x4a5058, 0, 0.15, 0);
        part(root, new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8), 0x3a404b, 0, 0.6, 0);
        for (const e of [-1, 1]) part(root, new THREE.BoxGeometry(0.08, 0.9, 0.16), 0x3a404b, e * 0.62, 1.25, 0);
        part(root, new THREE.BoxGeometry(1.3, 0.1, 0.18), 0x3a404b, 0, 0.88, 0);
        head.position.y = HEIGHT;
        head.rotation.order = 'YXZ';
        root.add(head);
        const drum = part(head, new THREE.CylinderGeometry(0.52, 0.42, 0.62, 14), 0x55613f, 0, 0, 0, -Math.PI / 2);
        part(head, new THREE.CylinderGeometry(0.56, 0.56, 0.08, 14), 0x24272b, 0, 0, -0.32, -Math.PI / 2);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.48, 18), new THREE.MeshBasicMaterial({ color: 0x3b4248 }));
        lens.rotation.y = Math.PI;
        lens.position.z = -0.37;
        head.add(lens);
        // Lichtkegel: an der Linse hell, vorn unsichtbar
        const cone = new THREE.CylinderGeometry(REACH * Math.tan(WIDE), 0.45, REACH, 22, 1, true).translate(0, REACH / 2, 0).rotateX(-Math.PI / 2);
        const at = cone.attributes.position, colors = [];
        for (let i = 0; i < at.count; i++) { const v = at.getZ(i) < -1 ? 0 : 1; colors.push(v, v, v); }
        cone.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        const beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xdfeaff, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        beam.position.z = -0.38;
        beam.visible = false;
        head.add(beam);
        world.root.add(root);
        const lamp = { n, yaw, tilt, root, head, lens, beam, out: 0, at: new THREE.Vector3(x, y + HEIGHT, z), dir: new THREE.Vector3() };
        drum.userData.beacon = lens.userData.beacon = lamp;
        drum.userData.roll = lens.userData.roll = true;   // bewegt sich: Kugeln prüfen es einzeln
        world.solids.push(drum, lens);
        return lamp;
      });
      this.light = null;
      if (!this.list.length) return;
      this.light = new THREE.SpotLight(0xe6eeff, 0, REACH, WIDE, 0.5, 0.6);   // nur der nächste Scheinwerfer beleuchtet wirklich etwas
      world.root.add(this.light, this.light.target);
      this.swing();
    }

    swing() {
      const t = this.ctx.match.since || 0;
      for (const l of this.list) {
        l.head.rotation.set(l.tilt + Math.sin(t * 0.17 + l.n) * 0.035, l.yaw + sweep(t, l.n), 0);
        l.dir.set(0, 0, -1).applyEuler(l.head.rotation);
      }
    }

    /** Steht p gerade im Licht? blocked(a, b): Sichtlinie versperrt. */
    lit(p, blocked) {
      if (this.power < 0.5) return false;
      const body = { x: p.x, y: p.y + 1, z: p.z };
      return this.list.some((l) => !(l.out > 0) && inside(l.at, l.dir, body) && !blocked(l.at, body));
    }

    shot(lamp) {
      if (lamp.out > 0) return;
      this.smash(lamp);
      this.ctx.net.event({ e: 'lens', n: lamp.n });
    }
    receive(msg) { const lamp = Number.isInteger(msg.n) && this.list[msg.n]; if (lamp && !(lamp.out > 0)) this.smash(lamp); }

    smash(lamp) {
      const { sound, camera, smoke } = this.ctx;
      lamp.out = DARK;
      const d = lamp.at.distanceTo(camera.position);
      if (d < 120) sound.place(lamp.at, () => sound.shatter());
      for (let i = 0; i < 8; i++) smoke.spawn(lamp.at.clone().addScaledVector(lamp.dir, 0.5), new THREE.Vector3(rand(-2, 2), rand(0, 2), rand(-2, 2)), { size: rand(0.08, 0.25), life: rand(0.3, 0.8), color: 0xdfeaff, opacity: 0.8, rise: -2 });
    }

    update(dt) {
      if (!this.list.length) return;
      const { match, camera } = this.ctx;
      this.power = damp(this.power, match.real && match.mode && Math.max(match.night.level, match.mountain.storm) > 0.3 ? 1 : 0, 2, dt);
      this.swing();
      let near = null, least = Infinity;
      for (const l of this.list) {
        if (l.out > 0) l.out -= dt;
        const on = l.out > 0 || this.power < 0.02 ? 0 : this.power;
        l.beam.visible = on > 0;
        l.beam.material.opacity = on * 0.2;
        l.lens.material.color.setHex(on ? 0xffffff : 0x3b4248);
        const d = l.at.distanceTo(camera.position) - l.dir.dot(new THREE.Vector3().subVectors(camera.position, l.at)) * 0.5;   // lieber der, der herleuchtet
        if (on && d < least) { least = d; near = l; }
      }
      this.light.intensity = near ? 70 * this.power : 0;
      if (near) {
        this.light.position.copy(near.at).addScaledVector(near.dir, 0.6);
        this.light.target.position.copy(near.at).addScaledVector(near.dir, 20);
      }
    }
  }

  FPS.Searchlights = Searchlights;
})();
