// IRON KEEP (nur REALISTIC, MAYHEM & Co.): belagerte Burg im Abendnebel. Ringmauer mit Wehrgang, Bergfried in der Mitte,
// zwei Brücken vom Dach des Bergfrieds auf die Mauer, davor Dörfer und Belagerungsgerät. Punktsymmetrisch: Süden (z > 0) = Rot.
(() => {
  const { kit, drums } = FPS.warkit;
  const HALF = 80, UP = 6, WX = 36, WZ = 28, KEEP = 10;   // Wehrgang und Dach des Bergfrieds, halbe Breite und Tiefe der Ringmauer, halber Bergfried
  const STONE = 0x7f7a70, STONE_DARK = 0x5f5b54, STONE_LIGHT = 0x948e82, WOOD = 0x6d5236, WOOD_DARK = 0x4c3a27, HAY = 0xb59a4c, ROOF = 0x5a3a30, CLOTH = [0x8a2f2a, 0x2f4a7a];

  function castle(w) {
    const k = kit(w, 1241);
    const { roll } = k;
    w.addFloor(0x5f5a41, 0x575239, 0x59603f);
    const cone = (r, h, n) => new THREE.ConeGeometry(r, h, n);

    for (const s of [1, -1]) {
      const team = s > 0 ? 0 : 1;
      const box = (x, y, z, sx, sy, sz, color, opts) => w.box(s * x, y, s * z, sx, sy, sz, color, opts);
      /** 15 Stufen von (x, z) in Richtung (dx, dz) abwärts, oberste auf Höhe des Wehrgangs. */
      const stairs = (x, z, dx, dz, wide) => { for (let i = 0; i < 15; i++) box(x + dx * (i + 0.5), 0, z + dz * (i + 0.5), dx ? 1 : wide, UP - i * 0.4, dx ? wide : 1, i % 2 ? STONE_DARK : STONE); };
      /** Brüstung mit Zinnen: zWay = läuft in z-Richtung, von a bis b. */
      const crown = (zWay, at, a, b, y = UP) => {
        box(zWay ? at : (a + b) / 2, y, zWay ? (a + b) / 2 : at, zWay ? 0.5 : b - a, 0.8, zWay ? b - a : 0.5, STONE);
        for (let p = a + 0.7; p <= b - 0.6; p += 2.4) box(zWay ? at : p, y + 0.8, zWay ? p : at, zWay ? 0.5 : 1.2, 0.75, zWay ? 1.2 : 0.5, STONE_LIGHT);
      };

      // ---------- Ringmauer: Tor in der Mitte, Bresche in der Längsseite ----------
      for (const e of [-1, 1]) box(e * (WX + 3) / 2, 0, WZ, WX - 3, UP, 4, STONE);
      box(0, 3.8, WZ, 6, UP - 3.8, 4, STONE_DARK);
      for (const e of [-1, 1]) { box(e * 4.2, 0, WZ + 2.4, 2.4, UP + 1.6, 1.2, STONE_DARK); k.prop(k.B(0.16, 3.6, 2.6), WOOD_DARK, s * e * 3.1, 1.8, s * (WZ + 3), [0, s * e * 0.35, 0], true); }   // Torflügel stehen offen
      crown(false, WZ + 1.75, -31.5, 31.5);
      box(WX, 0, -11, 4, UP, 34, STONE); box(WX, 0, 21, 4, UP, 14, STONE);
      crown(true, WX + 1.75, -23.5, 6); crown(true, WX + 1.75, 14, 23.5);
      for (const [z, h, d] of [[6.8, 3.6, 1.6], [13.3, 4.4, 1.4]]) box(WX, 0, z, 3.6, h, d, STONE_DARK);                                 // Abbruchkanten
      k.rubble(s * (WX - 3.4), s * 7.4, 1.8, STONE); k.rubble(s * (WX + 4), s * 12.6, 2, STONE);
      for (const e of [-1, 1]) stairs(e * 7, WZ - 3.5, e, 0, 3);
      // Ecktürme auf dem Wehrgang: einer heil, einer ohne Dach
      for (const e of [-1, 1]) {
        const x = e * WX, z = WZ;
        box(x, 0, z, 9, UP, 9, STONE_DARK);
        for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * 4, UP, z + b * 4, 1, e > 0 ? 3.6 : roll(1.4, 3.4), 1, STONE_DARK);
        box(x, UP, z + 4.2, 7, 0.9, 0.6, STONE); box(x + e * 4.2, UP, z, 0.6, 0.9, 7, STONE);
        if (e > 0) { box(x, UP + 3.6, z, 9.4, 0.3, 9.4, WOOD_DARK); k.prop(cone(7, 5, 4), ROOF, s * x, UP + 6.4, s * z, [0, Math.PI / 4, 0], true); k.deco(s * x, UP + 8.6, s * z, 0.08, 3.2, 0.08, WOOD_DARK); k.deco(s * x + 0.9, UP + 10.8, s * z, 1.8, 0.9, 0.04, CLOTH[team]); }
        else k.rubble(s * (x - e * 7), s * (z - 7), 1.7, STONE);
      }

      // ---------- Bergfried: Halle mit Pfeilern, Dach über zwei Außentreppen ----------
      for (const e of [-1, 1]) {
        for (const [a, b] of [[1.5, 4.2], [5.2, 10]]) box(e * (a + b) / 2, 0, KEEP - 0.5, b - a, UP - 0.4, 1, STONE);                    // Schießscharte zwischen den Stücken
        box(e * 4.7, 0, KEEP - 0.5, 1, 1, 1, STONE); box(e * 4.7, 2.2, KEEP - 0.5, 1, UP - 2.6, 1, STONE);
        for (const z of [4.6]) { box(e * 4.6, 0, z, 1.2, UP - 0.4, 1.2, STONE_DARK); k.deco(s * e * 4.6, 0, s * z, 1.5, 0.4, 1.5, STONE); }
        k.deco(s * e * 2.4, 2.6, s * (KEEP + 0.06), 1, 2.6, 0.06, CLOTH[team]);
        k.lantern(s * e * 1.9, 2.4, s * (KEEP - 1.2));
      }
      box(0, 2.8, KEEP - 0.5, 3, UP - 3.2, 1, STONE);
      box(KEEP - 0.5, 0, 0, 1, UP - 0.4, 18, STONE);
      box(5.6, 0, 1.4, 1.2, 0.9, 3.4, WOOD); box(-6.4, 0, 7.4, 2.6, 1.1, 1, WOOD_DARK); box(8.2, 0, 6.6, 1.4, 1.8, 2.2, WOOD_DARK);
      k.bags(s * 2.2, s * 3, 2.4, 0.6, 1, 0);
      crown(false, KEEP - 0.25, -KEEP, KEEP); crown(true, KEEP - 0.25, -5.2, 9.5); 
      stairs(KEEP + 1.5, -7, 0, 1, 3);
      box(0, UP, 3.6, 4.4, 1.1, 0.7, STONE_DARK);                                                                                         // Deckung auf dem Dach
      // Holzbrücke vom Dach zur Mauer, auf Böcken
      box((KEEP + WX - 2) / 2, UP - 0.25, -8.5, WX - 2 - KEEP, 0.25, 3, WOOD);
      for (let x = KEEP + 4; x < WX - 3; x += 5) for (const e of [-1, 1]) { box(x, 0, -8.5 + e * 1.3, 0.3, UP - 0.25, 0.3, WOOD_DARK); }
      box((KEEP + 3 + WX - 2) / 2, UP, -9.9, WX - 5 - KEEP, 0.9, 0.12, WOOD_DARK); box((KEEP + 3 + WX - 2) / 2, UP, -7.1, WX - 5 - KEEP, 0.9, 0.12, WOOD_DARK);

      // ---------- Burghof ----------
      box(26, 0, 21.6, 10, 0.4, 5, STONE_DARK);                                                                                            // Kapelle ohne Dach
      for (const [x, z, a, h, b] of [[21.4, 19.6, 0.7, 3.6, 5], [30.6, 19, 0.7, 2.2, 4], [28.4, 24.2, 5, 4.6, 0.7]]) box(x, 0, z, a, h, b, STONE_LIGHT);
      box(24, 0.4, 21, 3, 0.45, 0.6, WOOD); box(27.6, 0.4, 20, 3, 0.45, 0.6, WOOD);
      for (const [x, z] of [[-29.6, 12], [-29.6, 18], [-24.4, 12], [-24.4, 18]]) box(x, 0, z, 0.3, 2.8, 0.3, WOOD_DARK);                   // Stall
      box(-27, 2.8, 15, 6.4, 0.2, 7.4, ROOF); box(-30, 0, 15, 0.3, 2.8, 6, WOOD); box(-27.4, 0, 15, 4, 1, 0.3, WOOD);
      for (const [x, z] of [[-28, 13], [-26, 17.2], [17, 15], [18.4, 15.6]]) { box(x, 0, z, 1.6, 1.1, 1.2, HAY); k.prop(k.B(1.5, 0.5, 1.1), HAY, s * x, 1.3, s * z, [0, roll(-0.4, 0.4), 0]); }
      k.prop(new THREE.CylinderGeometry(1.1, 1.2, 0.95, 10), STONE_LIGHT, s * -17, 0.47, s * 17.5, [0, 0, 0], true); k.collider(s * -17, 0, s * 17.5, 2.1, 0.95, 2.1);   // Brunnen
      for (const e of [-1, 1]) k.deco(s * -17 + e, 0.9, s * 17.5, 0.14, 1.9, 0.14, WOOD_DARK);
      k.prop(cone(1.7, 0.9, 4), ROOF, s * -17, 3.2, s * 17.5, [0, Math.PI / 4, 0]);
      k.bags(s * 5, s * 15.4, 4, 0.6, 1); k.bags(s * -5.5, s * 18, 4, 0.6, 1); k.bags(s * -20, s * 6, 0.6, 3.4, 1); k.bags(s * 23, s * 2.5, 0.6, 3.4, 1);

      // ---------- Vorfeld: Dorf, Belagerungsgerät, Gräben aus Sandsäcken ----------
      k.house(s * -30, s * 52, s, { W: 12, D: 12, floors: 2, wall: 0xa39a88, trim: WOOD_DARK, roof: true });
      k.house(s * 26, s * 56, s, { W: 12, D: 12, floors: 2, wall: 0x8f8a7c, trim: WOOD_DARK, roof: false });
      k.house(s * 58, s * 30, s, { W: 12, D: 12, floors: 1, wall: 0xa39a88, trim: WOOD_DARK, roof: true });
      for (const [x, z] of [[8, 48], [-56, 34]]) {   // Tribock
        for (const e of [-1, 1]) { box(x + e * 1.3, 0, z, 0.35, 0.5, 6, WOOD_DARK); for (const t of [-1, 1]) k.prop(k.B(0.26, 4.6, 0.26), WOOD, s * (x + e * 1.3), 2.2, s * (z + t * 1.1), [s * t * -0.45, 0, 0], true); }
        k.prop(k.B(0.34, 0.34, 8.4), WOOD, s * x, 4.6, s * (z - 1.2), [s * 0.55, 0, 0], true);
        k.prop(k.B(1.5, 1.5, 1.3), STONE_DARK, s * x, 2.2, s * (z + 1.9), [0, 0, 0], true);
        k.collider(s * x, 0, s * z, 3, 1.4, 6);
        for (const [a, b] of [[2.6, 1], [3, -0.4], [2.7, 2.2]]) k.prop(new THREE.IcosahedronGeometry(0.42, 0), STONE, s * (x + a), 0.35, s * (z + b), [a, b, 0]);
      }
      for (const [x, z] of [[-10, 62], [44, 50], [-50, 58]]) {   // Zelte
        k.prop(cone(2.6, 2.6, 4), CLOTH[team], s * x, 1.3, s * z, [0, Math.PI / 4, 0], true); k.collider(s * x, 0, s * z, 2.6, 1.6, 2.6);
      }
      for (const [x, z, a, b] of [[-3.5, 41, 6, 0.6], [9, 39, 5, 0.6], [-18, 40, 5, 0.6], [22, 42, 5, 0.6], [46, 14, 0.6, 5], [-46, 12, 0.6, 5], [0, 56, 5, 0.6], [-42, 42, 5, 0.6], [40, 38, 5, 0.6], [66, 8, 0.6, 5], [-64, 14, 0.6, 5]]) k.bags(s * x, s * z, a, b, 1.05);
      k.wire(s * -30, s * -20, s * 35); k.wire(s * 12, s * 22, s * 35);
      for (const [x, z] of [[-9, 34.5], [6.5, 35], [50, 22], [-52, 22]]) k.hedgehog(s * x, s * z);
      for (const [x, z, r] of [[-12, 47, 1.6], [34, 46, 1.5], [52, 6, 1.7], [-58, 4, 1.8], [16, 50, 1.4]]) k.rubble(s * x, s * z, r, STONE);
      k.wreck(s * -14, s * 53, s); k.car(s * 16, s * 63, false, 0x4c5a35); k.smoke(s * 36, s * 60); k.smoke(s * -24, s * 5);
      for (let i = 0; i < 26; i++) {   // Wald am Rand
        const a = i % 2 ? roll(66, 77) : roll(-77, -66), b = roll(4, 76);
        if (Math.hypot(Math.abs(a) - 58, b - 30) > 10) k.pine(s * a, s * b, false);
      }
      for (const [x, z] of [[-33, 43], [20, 47], [13, 22], [-12, 14], [48, 33], [-40, 6]]) w.crate(s * x, s * z, 1.1);

      w.mgs.push([s * 0, UP, s * (WZ + 0.6), s > 0 ? 0 : Math.PI]);   // über dem eigenen Tor, zielt in den Hof
      w.mgs.push([s * -3.5, 0, s * 42.4, s > 0 ? 0 : Math.PI]);
      // Stände der Bots: eigene Seite und Mitte (2 = beide)
      const yaw = s > 0 ? 0 : Math.PI;
      for (const [x, z, y, both] of [[9, 40.2, 0], [-18, 41.2, 0], [22, 43.2, 0], [0, 57.2, 0], [40, 39.2, 0], [-42, 43.2, 0], [47.2, 14, 0], [-44.8, 12, 0], [12, 28, UP], [-14, 28, UP], [26, 28, UP], [-26, 28, UP], [36, 26, UP], [-36, 26, UP],
        [5, 16.6, 0, 1], [-5.5, 19.2, 0, 1], [24.2, 2.5, 0, 1], [-18.8, 6, 0, 1], [4.7, 8.2, 0, 1], [0, 4.8, UP, 1], [6, 8.6, UP, 1], [36, -4, UP, 1]]) w.posts.push([s * x, s * z, y, yaw, both ? 2 : team]);
    }
    w.box(0, UP - 0.4, 0, KEEP * 2, 0.4, KEEP * 2, STONE_DARK);   // Dach des Bergfrieds
    k.deco(0, 0.02, 0, 18, 0.03, 18, STONE_LIGHT);
    k.deco(0, UP, 0, 0.14, 7, 0.14, WOOD_DARK); k.deco(1.3, UP + 5.4, 0, 2.6, 1.4, 0.05, 0x2b2826);
    drums(w, 7, 1242);
  }

  FPS.MAPS.castle = {
    name: 'IRON KEEP', sim: true, step: 'soil',
    info: 'REALISTIC only: a besieged castle in the evening mist, 160 × 160 m. Fight for the gate or climb through the breach, hold the battlements, cross the bridges to the roof of the keep.',
    half: HALF, sky: 0x9a8f8c, fog: [45, 190], sides: true,
    spawns: [[0, 74, 0], [0, -74, Math.PI], [-24, 72, 0], [24, -72, Math.PI], [34, 72, 0], [-34, -72, Math.PI], [-44, 68, 0], [44, -68, Math.PI]],
    zone: [0, 0, 0, 7], stand: [0, 0, UP],
    packs: [[2, 0, 6], [-2, 0, 6], [27, 8], [-27, -8], [-8, 46], [8, -46], [52, 40], [-52, -40]],
    madVehicles: [['tank', -20, 76, 0, 0], ['tank', 20, -76, Math.PI, 1], ['heli', 52, 70, 0, 0], ['heli', -52, -70, Math.PI, 1]],
    build: castle, targets: {}
  };
})();
