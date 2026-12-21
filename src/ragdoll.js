// Ragdolls: tote Figuren fallen als Gelenkpuppe. Punkte mit festen Abständen (Verlet), daraus wird jeden Frame die Haltung der Figur.
(() => {
  const { rand, clamp } = FPS.util;
  const MAX = 10;           // so viele liegen höchstens herum, die älteste verschwindet zuerst
  const LIFE = 14;          // Sekunden, in der letzten versinkt der Körper
  const STEP = 1 / 90;
  const GRAVITY = 18;
  const MAX_SPEED = 38;     // schneller fallen die Punkte durch dünne Wände
  const RADIUS = 0.1;
  const AXES = ['x', 'y', 'z'];

  // Ruhelage der Punkte, von der Hüfte aus (passt zu den Gelenken in figure.js)
  const REST = {
    hipL: [-0.14, 0, 0], hipR: [0.14, 0, 0], armL: [-0.36, 0.59, 0], armR: [0.36, 0.59, 0], head: [0, 0.86, 0],
    elbowL: [-0.36, 0.31, 0], elbowR: [0.36, 0.31, 0], handL: [-0.36, 0.03, 0], handR: [0.36, 0.03, 0],
    kneeL: [-0.14, -0.43, 0], kneeR: [0.14, -0.43, 0], footL: [-0.14, -0.88, 0], footR: [0.14, -0.88, 0]
  };
  const NAMES = Object.keys(REST);
  const span = (a, b) => Math.hypot(...REST[a].map((v, i) => v - REST[b][i]));
  const STICKS = [
    ['hipL', 'hipR'], ['hipL', 'armL'], ['hipR', 'armR'], ['hipL', 'armR'], ['hipR', 'armL'], ['armL', 'armR'], ['head', 'armL'], ['head', 'armR'],
    ['armL', 'elbowL'], ['elbowL', 'handL'], ['armR', 'elbowR'], ['elbowR', 'handR'],
    ['hipL', 'kneeL'], ['kneeL', 'footL'], ['hipR', 'kneeR'], ['kneeR', 'footR']
  ].map(([a, b]) => [a, b, span(a, b)]);
  // Mindestabstände: Gliedmaßen klappen nicht ganz zusammen, der Kopf bleibt über den Schultern
  const APART = [['head', 'hipL', 0.72], ['head', 'hipR', 0.72], ['footL', 'hipL', 0.45], ['footR', 'hipR', 0.45], ['kneeL', 'kneeR', 0.2], ['footL', 'footR', 0.18], ['elbowL', 'elbowR', 0.4], ['handL', 'armL', 0.25], ['handR', 'armR', 0.25]];

  /** Reine Physik ohne Darstellung. points: Name → { x, y, z, px, py, pz } (Lage und vorherige Lage). */
  class Body {
    constructor(points, sticks, apart, near, floor) {
      Object.assign(this, { points, list: Object.values(points), sticks, apart, near, floor });
      this.still = 0;
      this.rest = 0;
    }

    /** Punkt mit Geschwindigkeit anstoßen (m/s). */
    push(p, vx, vy, vz) {
      p.px -= vx * STEP;
      p.py -= vy * STEP;
      p.pz -= vz * STEP;
      this.still = 0;
    }

    pull(a, b, length, onlyApart) {
      const p = this.points[a];
      const q = this.points[b];
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      if (onlyApart && d >= length) return;
      const f = (d - length) / d / 2;
      p.x += dx * f; p.y += dy * f; p.z += dz * f;
      q.x -= dx * f; q.y -= dy * f; q.z -= dz * f;
    }

    /** Punkt berührt eine Fläche: zurückschieben, kaum abprallen, Reibung. */
    touch(p, axis, value) {
      const v = p[axis] - p[`p${axis}`];
      p[axis] = value;
      p[`p${axis}`] = value + v * 0.25;
      for (const other of AXES) if (other !== axis) p[`p${other}`] += (p[other] - p[`p${other}`]) * 0.22;
    }

    collide(p, boxes) {
      const floor = this.floor(p.x, p.z) + RADIUS;
      if (p.y < floor) this.touch(p, 'y', floor);
      for (const { min, max } of boxes) {
        if (p.x < min.x - RADIUS || p.x > max.x + RADIUS || p.y < min.y - RADIUS || p.y > max.y + RADIUS || p.z < min.z - RADIUS || p.z > max.z + RADIUS) continue;
        let axis = 'y', value = max.y + RADIUS, depth = Infinity;   // Seite mit der geringsten Eindringtiefe
        for (const a of AXES) {
          if (max[a] + RADIUS - p[a] < depth) { depth = max[a] + RADIUS - p[a]; axis = a; value = max[a] + RADIUS; }
          if (p[a] - min[a] + RADIUS < depth) { depth = p[a] - min[a] + RADIUS; axis = a; value = min[a] - RADIUS; }
        }
        this.touch(p, axis, value);
      }
    }

    update(dt) {
      if (this.still > 1) return;   // liegt still
      this.rest = Math.min(this.rest + dt, STEP * 5);
      const boxes = this.near(this.list);
      let fastest = 0;
      while (this.rest >= STEP) {
        this.rest -= STEP;
        for (const p of this.list) {
          let vx = (p.x - p.px) * 0.996, vy = (p.y - p.py) * 0.996 - GRAVITY * STEP * STEP, vz = (p.z - p.pz) * 0.996;
          const speed = Math.hypot(vx, vy, vz) / STEP;
          if (speed > MAX_SPEED) { const f = MAX_SPEED / speed; vx *= f; vy *= f; vz *= f; }
          p.px = p.x; p.py = p.y; p.pz = p.z;
          p.x += vx; p.y += vy; p.z += vz;
          fastest = Math.max(fastest, speed);
        }
        for (let i = 0; i < 5; i++) {
          for (const [a, b, length] of this.sticks) this.pull(a, b, length, false);
          for (const [a, b, length] of this.apart) this.pull(a, b, length, true);
        }
        for (const p of this.list) this.collide(p, boxes);
      }
      this.still = fastest < 0.55 ? this.still + dt : 0;
    }
  }

  const point = (v) => ({ x: v.x, y: v.y, z: v.z, px: v.x, py: v.y, pz: v.z });
  const DOWN = new THREE.Vector3(0, -1, 0);
  const UP = new THREE.Vector3(0, 1, 0);

  class Ragdolls {
    constructor(scene, colliders, pits) {
      Object.assign(this, { scene, colliders, pits });
      this.list = [];
    }

    floorAt(x, z) {
      const pit = this.pits.find((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
      return pit ? -pit[4] : 0;
    }

    /** Nur die Boxen in der Nähe des Körpers (Rand für die Teilschritte eines Frames). */
    near(list) {
      const lo = {}, hi = {};
      for (const a of AXES) {
        lo[a] = Math.min(...list.map((p) => p[a])) - 1.2;
        hi[a] = Math.max(...list.map((p) => p[a])) + 1.2;
      }
      return this.colliders.filter((b) => AXES.every((a) => b.max[a] > lo[a] && b.min[a] < hi[a]));
    }

    /**
     * Legt eine Kopie der Figur in ihrer jetzigen Haltung als Ragdoll ab. material: Körperfarbe, at: Lage [x, y, z, yaw]
     * statt der Lage der Figur, velocity: Schwung in m/s, head: Kopftreffer (reißt den Kopf mit).
     */
    spawn(source, { velocity = new THREE.Vector3(), head = false, material = source.tint[0].material, at = null } = {}) {
      const figure = new FPS.Figure(0xffffff, { dummy: source.dummy });
      figure.setMain(material);
      if (source.gunId) figure.setGun(source.gunId);
      if (source.hatId) figure.setHat(source.hatId);
      figure.hips.position.copy(source.hips.position);
      figure.head.scale.copy(source.head.scale);
      for (const key of ['torso', 'aim', 'head']) figure[key].quaternion.copy(source[key].quaternion);
      for (const key of ['legs', 'knees', 'arms', 'elbows']) source[key].forEach((joint, i) => figure[key][i].quaternion.copy(joint.quaternion));
      const root = figure.root;
      if (at) {
        root.position.set(at[0], at[1], at[2]);
        root.rotation.y = at[3];
      } else {
        source.root.updateWorldMatrix(true, false);
        source.root.matrixWorld.decompose(root.position, root.quaternion, new THREE.Vector3());
      }
      root.updateMatrixWorld(true);

      const world = (joint, y = 0, z = 0) => joint.localToWorld(new THREE.Vector3(0, y, z));
      const points = { head: point(world(figure.head, 0.17)) };
      ['L', 'R'].forEach((side, i) => {
        points[`hip${side}`] = point(world(figure.legs[i]));
        points[`arm${side}`] = point(world(figure.arms[i]));
        points[`elbow${side}`] = point(world(figure.elbows[i]));
        points[`hand${side}`] = point(world(figure.elbows[i], -0.28));
        points[`knee${side}`] = point(world(figure.knees[i]));
        points[`foot${side}`] = point(world(figure.knees[i], -0.43));
      });
      const sticks = [...STICKS];
      if (figure.gun) {   // die Waffe fällt als eigener Stab zu Boden
        points.gunBack = point(world(figure.gun, 0, 0.25));
        points.gunFront = point(world(figure.gun, 0, -0.35));
        sticks.push(['gunBack', 'gunFront', 0.6]);
        root.add(figure.gun);
      }
      const body = new Body(points, sticks, APART, (list) => this.near(list), (x, z) => this.floorAt(x, z));
      const feet = points.footL.y;
      for (const [name, p] of Object.entries(points)) {
        const lever = 0.65 + 0.35 * clamp(p.y - feet, 0, 1.6);    // oben mehr Schwung als unten: der Körper kippt
        const f = name === 'head' && head ? 1.8 : name.startsWith('gun') ? 0.6 : lever;
        body.push(p, velocity.x * f + rand(-0.7, 0.7), velocity.y * f + rand(0, 0.8), velocity.z * f + rand(-0.7, 0.7));
      }
      root.position.set(0, 0, 0);
      root.quaternion.identity();
      const doll = { figure, body, age: 0 };
      this.pose(doll);
      this.scene.add(root);
      this.list.push(doll);
      if (this.list.length > MAX) this.remove(this.list[0]);
      return doll;
    }

    remove(doll) {
      this.list.splice(this.list.indexOf(doll), 1);
      doll.figure.clear(doll.figure.root);
    }

    clear() {
      while (this.list.length) this.remove(this.list[0]);
    }

    /** Druckwelle: wirft herumliegende Körper weg. */
    blast(at, radius, speed = 16) {
      for (const { body, age } of this.list) {
        if (!age) continue;   // eben erst von dieser Explosion getötet, hat den Schwung schon
        for (const p of body.list) {
          const dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z;
          const d = Math.hypot(dx, dy, dz) || 0.1;
          if (d > radius) continue;
          const f = speed * (1 - 0.7 * d / radius) / d;
          body.push(p, dx * f, Math.abs(dy) * f + speed * 0.35, dz * f);
        }
      }
    }

    /** Punkte → Gelenke der Figur. */
    pose({ figure, body }) {
      const at = (name) => new THREE.Vector3(body.points[name].x, body.points[name].y, body.points[name].z);
      const hipL = at('hipL'), hipR = at('hipR'), armL = at('armL'), armR = at('armR');
      const base = hipL.clone().add(hipR).multiplyScalar(0.5);
      const up = armL.clone().add(armR).multiplyScalar(0.5).sub(base).normalize();
      const right = armR.clone().sub(armL);
      right.addScaledVector(up, -right.dot(up)).normalize();
      const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, right.clone().cross(up)));
      figure.hips.position.copy(base);
      figure.hips.quaternion.copy(turn);
      figure.torso.quaternion.identity();
      figure.aim.quaternion.identity();
      /** Richtet ein Gelenk (Eltern-Drehung parent) so aus, dass seine Achse von a nach b zeigt; liefert seine Welt-Drehung. */
      const align = (joint, parent, axis, a, b) => {
        joint.quaternion.setFromUnitVectors(axis, b.clone().sub(a).normalize().applyQuaternion(parent.clone().invert()));
        return parent.clone().multiply(joint.quaternion);
      };
      align(figure.head, turn, UP, base.clone().addScaledVector(up, 0.69), at('head'));
      [['L', hipL, armL], ['R', hipR, armR]].forEach(([side, hip, arm], i) => {
        const elbow = at(`elbow${side}`), knee = at(`knee${side}`);
        align(figure.elbows[i], align(figure.arms[i], turn, DOWN, arm, elbow), DOWN, elbow, at(`hand${side}`));
        align(figure.knees[i], align(figure.legs[i], turn, DOWN, hip, knee), DOWN, knee, at(`foot${side}`));
      });
      if (figure.gun) {
        const back = at('gunBack'), front = at('gunFront');
        figure.gun.position.copy(back).lerp(front, 0.42);
        figure.gun.lookAt(back.add(figure.root.position));
      }
    }

    update(dt) {
      for (const doll of [...this.list]) {
        doll.age += dt;
        if (doll.age > LIFE) { this.remove(doll); continue; }
        if (doll.age > LIFE - 1) doll.figure.root.position.y -= dt * 0.8;   // versinkt im Boden
        if (doll.body.still > 1) continue;
        doll.body.update(dt);
        this.pose(doll);
      }
    }
  }

  // Selbsttest: fällt aus 2 m auf eine Kiste und bleibt ganz, statt durch den Boden zu rutschen.
  {
    const points = Object.fromEntries(NAMES.map((n) => [n, point(new THREE.Vector3(...REST[n]).add(new THREE.Vector3(0, 2.9, 0)))]));
    const crate = { min: { x: 0, y: 0, z: -1 }, max: { x: 1, y: 1, z: 1 } };
    const body = new Body(points, STICKS, APART, () => [crate], () => 0);
    for (let i = 0; i < 240; i++) body.update(1 / 60);
    console.assert(body.list.every((p) => p.y > 0.05 && p.y < 2.2) && STICKS.every(([a, b, l]) => {
      const p = points[a], q = points[b];
      return Math.abs(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - l) < 0.08;
    }), 'ragdoll: stays in one piece');
  }

  FPS.Ragdolls = Ragdolls;
})();
