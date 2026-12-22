// Panzertore in den Stollen (COLD SUMMIT): mit F auf- und zufahren. Zu halten sie Kugeln und Blicke ab, ein schwerer Treffer sprengt sie auf.
// Zustand je Tor: 0 offen, 1 zu, 2 aufgesprengt (klemmt eine Weile offen). Der Host gleicht regelmäßig ab.
(() => {
  const { rand, clamp } = FPS.util;
  const REACH = 3.2, TRAVEL = 1.6, JAM = 45, SYNC = 4;

  class BlastDoors {
    /** ctx: { world, net, match, player, sound, smoke, camera, rig } */
    constructor(ctx) {
      this.ctx = ctx;
      this.load();
    }

    get list() { return this.ctx.world.doors; }

    get host() {
      const { session } = this.ctx.net;
      return !session || session.mode === 'host';
    }

    load() {
      this.sync = 0;
      this.look = 0;
      for (const door of this.list) { Object.assign(door, { state: 0, shut: 0, jam: 0 }); this.pose(door); }
    }

    /** Torblatt und Kollision auf ihre Höhe; offen steckt beides über der Decke im Fels. */
    pose(door) {
      const up = door.y + (1 - door.shut) * (door.tall + 0.15);
      door.mesh.position.y = up;
      door.box.min.y = up;
      door.box.max.y = up + door.tall;
      door.lamp.material = door.state === 1 ? door.red : door.green;
    }

    /** Tor in Griffweite. */
    near(p, reach = REACH) {
      return this.list.find((d) => Math.hypot(p.x - d.x, p.z - d.z) < reach && Math.abs(p.y - d.y) < 1.5);
    }

    /** Steht jemand im Weg? Dann bleibt das Tor stehen, statt ihn einzuklemmen. */
    clogged({ x, z, y, alongX, half }) {
      const under = (p) => Math.abs(p.y - y) < 2 && Math.abs(alongX ? p.x - x : p.z - z) < 0.75 && Math.abs(alongX ? p.z - z : p.x - x) < half + 0.4;
      if (under(this.ctx.player.position)) return true;
      for (const { target } of this.ctx.net.remotes.values()) if (under(target)) return true;
      return false;
    }

    set(door, state) {
      if (door.state === state) return;
      door.state = state;
      door.jam = state === 2 ? JAM : 0;
      const { sound } = this.ctx, at = new THREE.Vector3(door.x, door.y + 1.5, door.z);
      if (state === 2) return;
      if (at.distanceTo(this.ctx.camera.position) < 60) sound.place(at, () => { sound.heavyLock(); sound.rumble(0); });
    }

    control(input) {
      if (!input.pressed.has('KeyF')) return false;
      const door = this.near(this.ctx.player.position);
      if (!door) return false;
      input.pressed.delete('KeyF');
      if (door.state === 2) this.ctx.sound.empty();
      else this.turn(door, door.state ? 0 : 1);
      return true;
    }

    /** Hier umgestellt: auch den anderen sagen. */
    turn(door, state) {
      this.set(door, state);
      this.ctx.net.event({ e: 'door', n: this.list.indexOf(door), o: state });
    }

    receive(msg) {
      if (typeof msg.d === 'string') {   // Abgleich des Hosts
        if (!this.host) this.list.forEach((door, i) => { if ('012'.includes(msg.d[i] || 'x')) this.set(door, Number(msg.d[i])); });
        return;
      }
      const door = Number.isInteger(msg.n) && this.list[msg.n];
      if (door && [0, 1, 2].includes(msg.o) && (door.state !== 2 || !this.host)) this.set(door, msg.o);
    }

    /** Explosion: ein geschlossenes Tor in der Nähe fliegt auf. */
    blast(at, radius) {
      if (radius < 3.5) return;
      for (const door of this.list) {
        if (door.state !== 1 || Math.abs(at.y - door.y - 1.5) > 4 || Math.hypot(at.x - door.x, at.z - door.z) > radius * 0.7) continue;
        const { smoke } = this.ctx;
        for (let i = 0; i < 14; i++) smoke.spawn(new THREE.Vector3(door.x + rand(-1, 1), door.y + rand(0.3, 3), door.z + rand(-1, 1)), new THREE.Vector3(rand(-3, 3), rand(0, 2), rand(-3, 3)), { size: rand(0.4, 1.1), life: rand(1, 2.6), color: 0x4a4a4a, opacity: 0.6, rise: 0.4 });
        if (this.host) this.turn(door, 2);
      }
    }

    get hint() {
      const door = this.near(this.ctx.player.position);
      if (!door) return '';
      const key = FPS.keys.name('KeyF');
      return door.state === 2 ? 'BLAST DOOR · BLOWN OPEN' : `${key} ${door.state ? 'OPEN' : 'CLOSE'} BLAST DOOR`;
    }

    update(dt) {
      if (!this.list.length) return;
      for (const door of this.list) {
        const want = door.state === 1 ? 1 : 0;
        if (door.jam > 0 && (door.jam -= dt) <= 0 && this.host) this.turn(door, 0);
        if (door.shut === want && door.lamp.material === (want ? door.red : door.green)) continue;
        if (!(want && door.shut < 0.95 && this.clogged(door))) door.shut = clamp(door.shut + (want ? dt : -dt) / (door.state === 2 ? 0.25 : TRAVEL), 0, 1);
        this.pose(door);
      }
      const { net, match } = this.ctx;
      if (!this.host || !match.mode) return;
      if ((this.look -= dt) <= 0) {   // Bots öffnen, was ihnen im Weg steht
        this.look = 0.3;
        for (const bot of this.ctx.bots().list) if (!(bot.dead > 0) && !bot.ride) { const door = this.near(bot.player.position, 2.2); if (door && door.state === 1) this.turn(door, 0); }
      }
      if (net.peer && (this.sync -= dt) <= 0) { this.sync = SYNC; net.event({ e: 'doors', d: this.list.map((d) => d.state).join('') }); }
    }
  }

  // Selbsttest: Abgleich setzt nur gültige Zustände, zu heißt Kollision im Gang.
  {
    const box = new THREE.Box3(), door = { x: 0, y: 2, z: 0, tall: 4, half: 2.5, box, mesh: new THREE.Object3D(), lamp: {}, red: 1, green: 2 };
    const far = new THREE.Vector3(0, 0, 99);
    const doors = new BlastDoors({ world: { doors: [door] }, net: { session: { mode: 'join' }, remotes: new Map() }, match: {}, player: { position: far }, sound: {}, camera: { position: far } });
    console.assert(box.min.y > 6, 'doors: open above the tunnel');
    doors.receive({ d: 'x' });
    doors.receive({ n: 7, o: 1 });
    console.assert(door.state === 0, 'doors: rubbish ignored');
    doors.receive({ d: '1' });
    for (let i = 0; i < 40; i++) doors.update(0.05);
    console.assert(door.state === 1 && Math.abs(box.min.y - 2) < 1e-9 && door.lamp.material === 1, 'doors: closed', box.min.y);
  }

  FPS.BlastDoors = BlastDoors;
})();
