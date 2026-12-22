// BLACK GOLD (nur REALISTIC, MAYHEM & Co.): Bohrinsel im Sturm. Drei Plattformen über dem Meer, Unterdeck, Aufbauten und viele Treibstofffässer.
// Unter allem liegt eine offene Senke: wer über Bord geht, ist verloren (hazards.js), und das Wegenetz der Bots kennt keinen Weg nach unten.
(() => {
  const { kit } = FPS.warkit;
  const HALF = 66, DECK = 6, LOW = 2.4;
  const PLATE = 0x59626a, DARK = 0x3c444b, RAIL = 0xc9a227, RUST = 0x8a4a2c;
  const SEA = new THREE.MeshStandardMaterial({ color: 0x2f4c5a, roughness: 0.25, metalness: 0.2, flatShading: true });
  const CONTAINERS = [0x9c3f2e, 0x2f6a8a, 0x4c7a4a, 0xb7862f];

  function rig(w) {
    w.pits.push([-HALF - 4, -HALF - 4, HALF + 4, HALF + 4, 30, true]);
    const k = kit(w, 1979, () => DECK);
    const { roll, prop } = k;
    const sea = new THREE.PlaneGeometry(700, 700, 60, 60).rotateX(-Math.PI / 2);
    const at = sea.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, Math.sin(at.getX(i) * 0.21) * 0.35 + Math.cos(at.getZ(i) * 0.17 + at.getX(i) * 0.06) * 0.45);
    sea.computeVertexNormals();
    const water = new THREE.Mesh(sea, SEA);
    water.position.y = -0.6;
    w.root.add(water);

    /** Decksplatte von Kante zu Kante, y = Oberfläche. */
    const deck = (x0, z0, x1, z1, y, color = PLATE) => w.box((x0 + x1) / 2, y - 0.5, (z0 + z1) / 2, Math.abs(x1 - x0), 0.5, Math.abs(z1 - z0), color);
    /** Geländer: hält beim Laufen auf, drüberklettern geht. */
    const rail = (x0, z0, x1, z1, y) => {
      const long = Math.abs(x1 - x0) > Math.abs(z1 - z0), l = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (l < 0.3) return;
      k.collider(cx, y, cz, long ? l : 0.12, 1.05, long ? 0.12 : l, true);
      for (const h of [0.5, 1]) k.deco(cx, y + h, cz, long ? l : 0.07, 0.07, long ? 0.07 : l, RAIL);
      for (let q = 0; q <= l; q += 2.5) k.deco(long ? Math.min(x0, x1) + q : cx, y, long ? cz : Math.min(z0, z1) + q, 0.07, 1.05, 0.07, RAIL);
    };
    const container = (x, z, along, y = DECK) => {
      const c = CONTAINERS[Math.floor(roll(0, 4))];
      w.box(x, y, z, along ? 2.4 : 6, 2.5, along ? 6 : 2.4, c);
      for (let q = -2.5; q <= 2.5; q += 1) k.deco(x + (along ? 0 : q), y + 0.1, z + (along ? q : 0), along ? 2.48 : 0.14, 2.3, along ? 0.14 : 2.48, DARK);
    };
    const tank = (x, z, r, h, color) => {
      prop(new THREE.CylinderGeometry(r, r, h, 12), color, x, DECK + h / 2, z, [0, 0, 0], true);
      prop(new THREE.CylinderGeometry(r + 0.08, r + 0.08, 0.3, 12), DARK, x, DECK + h * 0.7, z);
      k.collider(x, DECK, z, r * 1.75, h, r * 1.75);
    };

    deck(-30, -24, 30, 24, DECK);
    deck(-33, -10, 33, 10, LOW, DARK);
    for (const s of [1, -1]) {
      const side = s > 0 ? 0 : 1, yaw = s > 0 ? 0 : Math.PI;
      // Plattform der eigenen Seite mit drei Brücken
      deck(-16 * s, 38 * s, 16 * s, 60 * s, DECK);
      for (const x of [-10, 10]) { deck((x - 1.6) * s, 24 * s, (x + 1.6) * s, 38 * s, DECK, DARK); for (const e of [-1.6, 1.6]) rail((x + e) * s, 24 * s, (x + e) * s, 38 * s, DECK); }
      deck(-2.4 * s, 24 * s, 2.4 * s, 38 * s, DECK, DARK);
      w.box(-2.2 * s, DECK, 31 * s, 0.4, 1.15, 10, RUST);   // Rohrleitung: Deckung auf der mittleren Brücke
      w.box(2.2 * s, DECK, 31 * s, 0.4, 1.15, 10, RUST);
      for (const [a, b] of [[-16, -11.6], [-8.4, -2.4], [2.4, 8.4], [11.6, 16]]) rail(a * s, 38 * s, b * s, 38 * s, DECK);
      for (const [a, b] of [[-30, -11.6], [-8.4, -2.4], [2.4, 8.4], [11.6, 30]]) rail(a * s, 24 * s, b * s, 24 * s, DECK);
      rail(-16 * s, 60 * s, 16 * s, 60 * s, DECK);
      rail(-16 * s, 38 * s, -16 * s, 60 * s, DECK);
      rail(16 * s, 38 * s, 16 * s, 44 * s, DECK);
      rail(16 * s, 47 * s, 16 * s, 60 * s, DECK);
      // Treppe von der eigenen Plattform aufs Unterdeck
      deck(16 * s, 44 * s, 19 * s, 47 * s, DECK, DARK);
      for (let q = 1; q <= 9; q++) w.box(17.5 * s, DECK - q * 0.4 - 0.4, (44.5 - q) * s, 3, 0.4, 1, DARK);
      deck(16 * s, 10 * s, 19 * s, 36 * s, LOW, DARK);
      rail(19 * s, 10 * s, 19 * s, 36 * s, LOW);
      rail(16 * s, 10 * s, 16 * s, 36 * s, LOW);
      rail(19 * s, 44 * s, 19 * s, 47 * s, DECK);
      rail(16 * s, 47 * s, 19 * s, 47 * s, DECK);
      for (const x of [16, 19]) w.box(x * s, LOW, 40 * s, 0.12, 4.6, 8, DARK);   // Seitenwände der Treppe
      // Treppe vom Unterdeck aufs Hauptdeck
      for (let q = 1; q <= 9; q++) w.box(31.5 * s, LOW + (q - 1) * 0.4, (9.5 - q) * s, 3, 0.4, 1, DARK);
      deck(30 * s, 0.5 * s, 33 * s, -3 * s, DECK, DARK);
      rail(33 * s, 0.5 * s, 33 * s, -3 * s, DECK);
      rail(30 * s, -3 * s, 33 * s, -3 * s, DECK);
      rail(30 * s, 24 * s, 30 * s, 0.5 * s, DECK);
      rail(30 * s, -3 * s, 30 * s, -24 * s, DECK);
      // Unterdeck: Geländer, Maschinen, Rohre
      rail(33 * s, 10 * s, 33 * s, -10 * s, LOW);
      rail(-33 * s, 10 * s, 16 * s, 10 * s, LOW);
      rail(19 * s, 10 * s, 33 * s, 10 * s, LOW);
      for (const [x, z] of [[-22, 4], [-10, -4], [6, 5], [22, -5]]) { w.box(x * s, LOW, z * s, 3.4, 1.7, 2, 0x4f6a5a); k.deco(x * s, LOW + 1.7, z * s, 1, 0.5, 1, RUST); }
      for (let q = -24; q <= 24; q += 12) k.lantern(q * s, LOW + 2.6, 8 * s);
      // Aufbauten auf dem Hauptdeck
      k.house(-20 * s, 12 * s, s, { W: 14, D: 14, floors: 2, wall: 0x9aa3a6, trim: 0x5f686d, y: DECK });
      deck(12 * s, 6 * s, 27 * s, 21 * s, DECK + 3.2, DARK);   // Hubschrauberdeck
      for (const x of [12.6, 26.4]) for (const z of [6.6, 20.4]) w.box(x * s, DECK, z * s, 0.7, 2.7, 0.7, RAIL);
      for (let q = 1; q <= 8; q++) w.box(10.8 * s, DECK, (20.5 - q) * s, 2.2, q * 0.4, 1, DARK);
      k.deco(19.5 * s, DECK + 3.2, 13.5 * s, 9, 0.02, 0.7, 0xe6e2d0);
      for (const e of [-3, 3]) k.deco((19.5 + e) * s, DECK + 3.2, 13.5 * s, 0.7, 0.02, 7, 0xe6e2d0);
      rail(12 * s, 21 * s, 27 * s, 21 * s, DECK + 3.2);
      rail(27 * s, 6 * s, 27 * s, 21 * s, DECK + 3.2);
      rail(12 * s, 14 * s, 12 * s, 21 * s, DECK + 3.2);
      w.posts.push([14 * s, 7.5 * s, DECK + 3.2, yaw, side], [24 * s, 7.5 * s, DECK + 3.2, yaw, side]);
      for (const x of [14.5, 24.5]) k.bags(x * s, 6.6 * s, 3, 0.5, 0.9, DECK + 3.2);
      container(4 * s, 14 * s, true);
      container(4 * s, 14 * s, true, DECK + 2.5);
      container(-6 * s, 18 * s, false);
      container(19 * s, 1.5 * s, false);
      container(-10 * s, 3.5 * s, true);
      // Eigene Plattform: Container und Tanks als Sichtschutz am Einstieg
      container(-9 * s, 44 * s, false);
      container(9 * s, 44 * s, false);
      tank(0, 43.5 * s, 2, 4.2, 0xb8bfc2);
      container(-13 * s, 53 * s, true);
      container(12.5 * s, 55 * s, true);
      w.mgs.push([-6 * s, DECK, 39.8 * s, yaw]);
      for (const e of [-1, 1]) k.bags((-6 + e * 1.8) * s, 39.2 * s, 1.1, 0.9, 0.95, DECK);
      w.posts.push([-4 * s, 21.5 * s, DECK, yaw, side], [27 * s, 2 * s, DECK, yaw, 2], [0, 25.5 * s, DECK, yaw, side], [13 * s, 40 * s, DECK, yaw, side], [-13 * s, 40 * s, DECK, yaw, side], [0, 6.5 * s, LOW, yaw, 2], [-27 * s, 2 * s, LOW, yaw, 2]);
      // Kran über Bord und Fackel
      prop(new THREE.CylinderGeometry(0.9, 1.1, 15, 8), RAIL, -28 * s, DECK + 7.5, -20 * s, [0, 0, 0], true);
      k.collider(-28 * s, DECK, -20 * s, 1.8, 15, 1.8);
      prop(k.B(1, 1.2, 26), RAIL, -28 * s - 6, DECK + 15.5, -20 * s - 9 * s, [0.25 * s, 0.6, 0]);
      prop(new THREE.CylinderGeometry(0.25, 0.4, 26, 6), DARK, 34 * s, DECK + 10, 21 * s, [0, 0, -0.5 * s]);
      k.smoke(41 * s, 21 * s, DECK + 21.5);
      // Pfeiler im Wasser
      for (const [x, z] of [[-24, 18], [24, 18], [0, 10], [-12, 56], [12, 56], [-12, 42], [12, 42]]) prop(new THREE.CylinderGeometry(1.3, 1.6, 9, 8), DARK, x * s, 1, z * s, [0, 0, 0], true);
      // Treibstoff: Deckung, bis jemand draufschießt
      for (const [x, z, y] of [[7, 20.5, DECK], [8, 20.3, DECK], [-3, 12, DECK], [-2.2, 12.6, DECK], [27.5, -8, DECK], [28.2, -9, DECK], [-11, 21, DECK], [22, 4.5, DECK], [15, -3, LOW], [-16, 7, LOW], [-15.2, 7.5, LOW], [5, 48, DECK], [-5.5, 57, DECK], [25.5, 19, DECK + 3.2]]) w.barrel(x * s, y, z * s);
    }
    // Bohrturm in der Mitte: vier Beine, Gestänge, Gitter bis 34 m
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      w.box(a * 4.4, DECK, b * 4.4, 0.7, 7, 0.7, RAIL);
      prop(new THREE.CylinderGeometry(0.16, 0.32, 24, 5), RAIL, a * 2.7, DECK + 18.6, b * 2.7, [-b * 0.15, 0, a * 0.15]);
    }
    for (let q = 0; q < 7; q++) { const e = 9 - q * 1.05; for (const c of [-1, 1]) { k.deco(0, DECK + 6.6 + q * 3.6, c * e / 2, e, 0.2, 0.2, RAIL); k.deco(c * e / 2, DECK + 6.6 + q * 3.6, 0, 0.2, 0.2, e, RAIL); } }
    prop(new THREE.CylinderGeometry(0.3, 0.3, 30, 8), 0x8b9298, 0, DECK + 12, 0, [0, 0, 0], true);
    w.box(0, DECK, 0, 1.6, 1.2, 1.6, RUST);
  }

  FPS.MAPS.rig = {
    name: 'BLACK GOLD', sim: true, step: 'metal',
    info: 'REALISTIC only: an oil rig in a storm. Tight decks, stairs, a lower deck and fuel drums that go up in chains. Whoever goes overboard is gone.',
    half: HALF, sky: 0x6f7f88, fog: [30, 170], sides: true, weather: 'storm', deck: DECK, sea: -0.4,
    spawns: [[0, 56, 0, DECK], [0, -56, Math.PI, DECK], [-8, 56, 0, DECK], [8, -56, Math.PI, DECK], [8, 56, 0, DECK], [-8, -56, Math.PI, DECK], [-8, 49, 0, DECK], [8, -49, Math.PI, DECK]],
    zone: [2.6, 0, DECK, 6],
    packs: [[-20, 10, DECK], [20, -10, DECK], [19.5, 12, DECK + 3.2], [-19.5, -12, DECK + 3.2], [-2, 4, LOW], [2, -4, LOW]],
    build: rig, targets: {}
  };
})();
