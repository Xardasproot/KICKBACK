// Alle Stellschrauben des Spiels an einem Ort. Winkel in Radiant, Zeiten in Sekunden.
window.FPS = window.FPS || {};

FPS.CONFIG = {
  // Spielfeld: halbe Kantenlänge (Meter) und Startpunkt.
  arena: { half: 45, spawn: [0, 30] },

  // Multiplayer: STUN findet den direkten Weg zwischen zwei Netzen. Sperrt ein Netz den (Schule, Firma, Handynetz), hilft nur ein TURN-Relay:
  // { urls: 'turns:HOST:443?transport=tcp', username: '…', credential: '…' }. Die Relays, die PeerJS selbst mitbringt, gibt es nicht mehr.
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],

  player: {
    eyeHeight: 1.62,
    height: 1.8,
    radius: 0.38,
    speed: 7,
    adsSpeedFactor: 0.55,
    jumpVelocity: 7.4,
    gravity: 20,
    sensitivity: 0.0022,     // Grundwert; das Settings-Menü multipliziert ihn
    adsSensitivity: 1,       // Faktor beim Zielen (Settings-Menü)
    invertY: false,          // Maus-Y umkehren (Settings-Menü)
    // Wallrunning: in der Luft an einer Wand entlanglaufen (W gedrückt halten, Wand im Blick).
    wallrun: {
      speed: 10,           // Lauftempo an der Wand (m/s)
      maxTime: 2.1,        // so lange hält man sich an der Wand
      gravity: 0.1,        // Anteil der Schwerkraft während des Laufs
      fallLimit: 2.5,      // maximale Sinkgeschwindigkeit
      entryLift: 2.6,      // kleiner Ruck nach oben beim Anspringen
      reach: 0.32,         // so nah (Meter) muss die Wand sein
      minAlign: 0.3,       // Blickrichtung muss mindestens so parallel zur Wand sein (0..1)
      stick: 2.5,          // Druck gegen die Wand
      jumpOut: 8.2,        // Absprung von der Wand: Tempo weg von der Wand
      jumpUp: 8.8,         // und nach oben
      jumpAlong: 0.7,      // Anteil des Lauftempos, der beim Absprung erhalten bleibt
      cooldown: 0.22,      // Pause nach dem Loslassen
      sameWallLock: 1.1,   // dieselbe Wand ist so lange gesperrt
      tilt: 0.2,           // Kamerarollen (Radiant)
      fov: 7               // zusätzliches Sichtfeld beim Laufen
    },
    // Movement-Shooter: Sprint, Slide, Doppelsprung, Dash, Slam, Bunnyhop, Klettern.
    move: {
      sprint: 10.5,          // Tempo mit Shift
      crouchSpeed: 0.5,      // Anteil des Tempos geduckt
      crouchEye: 0.95,       // Augenhöhe geduckt / im Slide
      crouchHeight: 1.15,    // Körperhöhe geduckt / im Slide
      maxSpeed: 34,          // horizontale Höchstgeschwindigkeit (ohne Rückstoß)
      coyote: 0.1,           // so lange nach dem Verlassen einer Kante darf man noch springen
      jumpBuffer: 0.12,      // zu früh gedrückter Sprung wird so lange gemerkt
      bhopGrace: 0.12,       // so kurz nach der Landung bremst der Boden noch nicht (Bunnyhop)
      overspeedGrip: 3.2,    // wie schnell Übertempo am Boden abgebaut wird
      speedFov: 16,          // zusätzliches Sichtfeld bei hohem Tempo
      air: {
        cap: 1.6,            // Air-Strafe: so viel Tempo darf pro Richtung dazukommen (Quake-Stil)
        accel: 70,           // Beschleunigung in der Luft
        grip: 3,             // Steuerung in der Luft unterhalb des Grundtempos
        turn: 1.1            // so schnell (rad/s) dreht W/A/S/D die Flugrichtung bei hohem Tempo
      },
      airJumps: 1,           // Doppelsprung
      airJump: { velocity: 7.6, redirect: 0.8 },
      slide: {
        minSpeed: 5.5,       // ab diesem Tempo wird aus Ducken ein Slide
        boost: 6,            // Schub beim Ansetzen
        startSpeed: 14,      // Mindesttempo direkt nach dem Ansetzen
        maxEntry: 26,        // höchstes Tempo durch den Schub
        cooldown: 0.9,       // so lange gibt es keinen neuen Schub
        friction: 0.6,       // Abbremsen pro Sekunde (Anteil)
        drag: 1.6,           // konstantes Abbremsen (m/s²)
        downhill: 1.8,       // Hangabtrieb bergab (× Schwerkraft), nur auf Maps mit Gelände
        uphill: 0.4,         // … und bergauf
        glide: 0.45,         // so viel Reibung bleibt auf Gelände übrig: der Schwung reicht über den nächsten Hügel
        crest: 13,           // so schnell geht es höchstens nach oben, wenn man über eine Kuppe schießt
        steer: 2.2,          // Lenken während des Slides (rad/s)
        endSpeed: 4.2,       // darunter endet der Slide
        jumpBoost: 1.5,      // Slide-Jump: zusätzliches Tempo
        tilt: 0.07,          // Kamerarollen
        fov: 6
      },
      dash: {
        charges: 2,
        recharge: 1.35,      // Sekunden pro Ladung
        speed: 25,           // Tempo direkt nach dem Dash
        time: 0.16,          // so lange ohne Schwerkraft
        lift: 1.2,
        fovKick: 14
      },
      slam: {
        speed: 36,           // Sturzgeschwindigkeit nach unten
        minAirTime: 0.12,    // so lange muss man schon in der Luft sein
        slideBoost: 7,       // zusätzlicher Slide-Schub, wenn man C beim Aufprall hält
        radius: 6,           // Druckwelle beim Aufprall
        launchSpeed: 12,
        launchLift: 11,
        shake: 0.7
      },
      // Greifhaken (E): zieht einen zu Wänden und Decken – oder Gegner zu einem hin.
      hook: {
        range: 60,
        speed: 31,           // Zugtempo (m/s)
        pull: 5,             // wie hart er anzieht
        release: 2.4,        // löst sich so nah am Ziel
        maxTime: 2.4,
        cooldown: 1.5,
        jump: 9.5            // Leertaste: Absprung vom Seil
      },
      // Tritt (V): kurze Reichweite, schleudert alles davon; an der Wand ein Abstoß.
      kick: { range: 3.4, damage: 55, cooldown: 0.75, speed: 36, lift: 10, wallJump: 12, wallLift: 9 },
      gateSpeed: 27,         // Mindesttempo nach einem Boost-Ring
      ventSpeed: 15,         // Steigtempo im Aufwind
      mantle: {
        reach: 2.1,          // Kanten bis so hoch über den Füßen werden erklommen
        time: 0.26,
        exitSpeed: 7
      }
    }
  },

  // Modus REALISTIC: diese Werte ersetzen im Match die gleichnamigen unter player. 0 / Infinity = abgeschaltet.
  realistic: {
    speed: 3.4,
    jumpVelocity: 5.2,
    wallrun: { maxTime: 0 },
    move: {
      sprint: 5.6,
      bhopGrace: 0,
      overspeedGrip: 10,
      speedFov: 0,
      airJumps: 0,
      air: { cap: 0.4, accel: 10, grip: 1.5, turn: 0.2 },
      slide: { minSpeed: Infinity },
      dash: { charges: 0 },
      slam: { minAirTime: Infinity },
      hook: { range: 0 },
      kick: { wallJump: 0 },       // der Tritt bleibt als Nahkampf
      mantle: { time: 0.6, exitSpeed: 2 }
    }
  },
  realism: { damage: 1.7, prone: 0.55, push: 0.15, hipSpread: 0.03, deathTime: 7 },   // mehr Schaden, kaum Wegschleudern, ungenau aus der Hüfte; prone: Splitterschaden im Liegen

  // Geschütze auf der Map FRONTLINE (F): Ziel von oben wählen, Granate fliegt ein paar Sekunden.
  // fade: Schadensverlust bis zum Rand, scatter: Streuung je Meter Entfernung, shells/refill: Vorrat und Sekunden bis zur nächsten Granate
  // (tödlich ist ein Einschlag bis knapp 4 m, weiter draußen verwundet er; vehicle: Schaden an Fahrzeugen)
  artillery: { name: 'HOWITZER', radius: 8, damage: 100, fade: 0.9, vehicle: 150, flight: 3.4, reload: 11, spread: 2, scatter: 0.018, shells: 6, refill: 24, minRange: 45, maxRange: 999, reach: 3, launchSpeed: 20, launchLift: 16, shockwaveTime: 0.6, debris: 110 },
  // Mörser: nur, was sich vom Geschütz unterscheidet
  mortar: { name: 'MORTAR', radius: 5.5, damage: 75, vehicle: 50, flight: 4, reload: 4.5, spread: 1.6, scatter: 0.022, shells: 10, refill: 10, minRange: 18, maxRange: 115, debris: 50 },

  // Eisenbahngeschütz in der Halle von COLD SUMMIT: ein Schuss, dann lange laden; reicht über die ganze Map
  siege: { name: 'RAILWAY GUN', radius: 15, damage: 240, fade: 0.85, vehicle: 600, flight: 6, reload: 75, spread: 2.5, scatter: 0.01, shells: 1, refill: 75, minRange: 55, debris: 170 },

  // Wiederbeleben (F halten). time: Sekunden, reach: Meter, hp: Leben danach, skip: so lange wartet man mindestens, help: Umkreis, aus dem Bots kommen, show: Sichtweite des Kreuzes
  revive: { time: 2, reach: 2.4, hp: 50, skip: 2.5, help: 14, show: 70 },

  // Modus CONQUEST. captureTime: Sekunden von neutral bis erobert (allein), bleedTime: Takt, in dem das schwächere Team Tickets verliert.
  conquest: { tickets: 500, captureTime: 9, maxCrew: 3, bleedTime: 5 },
  // BREAKTHROUGH: Tickets der Angreifer, Nachschub pro eroberter Flagge; pace = so viel schneller als in CONQUEST wechselt eine Flagge; Maps überschreiben Werte mit push: {…}; hold = so viele Sekunden länger warten Verteidiger auf den Wiedereinstieg; line = Grenze des mittleren Abschnitts (Anteil der halben Map)
  breakthrough: { tickets: 140, reward: 24, pace: 0.75, hold: 8, line: 0.1 },
  // Unterstützung in REALISTIC und CONQUEST: Kosten in Punkten (Kill 1, Flagge 2, Fahrzeug 2), dazu Granaten pro Leben. boing: Sekunden zwischen zwei Schleudergranaten.
  support: { recon: 2, barrage: 4, strike: 6, gunrun: 5, max: 9, reconTime: 25, shells: 10, spotTime: 7, frags: 2, smokes: 1, boing: 5,
    // Killstreaks des Movement Shooters im Krieg: Preis in Punkten, schwächer als dort, Wände und Dächer schützen, Kills damit bringen keine Punkte.
    mg: 5, missile: 5, gunship: 9,
    rocket: { id: 'm', radius: 6.5, damage: 130, fade: 0.9, vehicle: 260, launchSpeed: 18, launchLift: 11 },
    plane: {
      duration: 12,
      guns: [
        { id: '25', name: '25 MM', auto: true, interval: 0.11, spread: 0.012, velocity: 520, radius: 1.6, damage: 16, fade: 0.6, vehicle: 6, launchSpeed: 4, launchLift: 2, kick: 0.08, tracer: 0.12 },
        { id: '40', name: '40 MM', auto: false, interval: 0.9, spread: 0.004, velocity: 380, radius: 3.5, damage: 60, fade: 0.8, vehicle: 45, launchSpeed: 10, launchLift: 6, kick: 0.35, tracer: 0.22 },
        { id: '105', name: '105 MM', auto: false, interval: 5, spread: 0, velocity: 240, radius: 7, damage: 115, fade: 0.9, vehicle: 190, launchSpeed: 18, launchLift: 11, kick: 1, tracer: 0 }
      ]
    }
  },

  // Geschosse mit Flugbahn. vehicle: Schaden an Fahrzeugen, cover: Wände schützen, soft: bricht keine Mauern, jump: Schub für den Schützen selbst (m/s)
  projectiles: {
    shell:  { speed: 120, gravity: 5, radius: 6, damage: 130, vehicle: 330, life: 5, launchSpeed: 20, launchLift: 11, shockwaveTime: 0.45, debris: 70, cover: true },
    rocket: { speed: 58, gravity: 2.5, radius: 5.5, damage: 120, vehicle: 360, life: 6, trail: true, launchSpeed: 26, launchLift: 15, shockwaveTime: 0.45, debris: 60, jump: 27 },
    frag:   { speed: 19, gravity: 15, radius: 7, damage: 130, vehicle: 60, fuse: 3, launchSpeed: 16, launchLift: 9, shockwaveTime: 0.4, debris: 45, cover: true, soft: true },
    smoke:  { speed: 17, gravity: 15, radius: 0, damage: 0, fuse: 2 },
    boing:  { speed: 22, gravity: 14, radius: 8, damage: 5, vehicle: 0, fuse: 1.1, launchSpeed: 42, launchLift: 26, soft: true, jump: 34 }
  },

  // Fahrzeuge (nur auf Maps, die welche aufstellen). turn: rad/s, climb: steilster Hang, turret: Drehtempo des Turms, repair: HP pro Sekunde ohne Beschuss
  vehicles: {
    abandon: 45,           // Sekunden, nach denen ein herrenloses Fahrzeug ersetzt wird
    mg: { damage: 24, headMultiplier: 1.5, fireInterval: 0.09, spread: 0.007 },
    tank: { name: 'TANK', hp: 1000, speed: 11, reverse: 6, accel: 7, brake: 16, turn: 0.95, pivot: true, climb: 0.85, width: 3.4, length: 6.2, height: 2.6, turret: 1.25, reload: 3.2, respawn: 25, repair: 12, crush: true, bullet: 0 },
    // Helikopter: lift = Steigen (m/s), height = Flughöhe über Grund, rockets = Raketen pro Ladung
    heli: { name: 'HELICOPTER', hp: 480, speed: 27, lift: 10, ceiling: 65, turn: 1.7, width: 3, length: 7, height: 3, rockets: 6, salvo: 0.28, reload: 7, respawn: 35, repair: 8, bullet: 0.2 },
    // Motorschlitten (COLD SUMMIT): schnell, klettert steil, hebt an Kuppen ab, schützt vor nichts
    sled: { name: 'SNOWMOBILE', hp: 170, speed: 27, reverse: 6, accel: 14, brake: 22, turn: 2.2, pivot: false, climb: 1.2, width: 1.2, length: 3, height: 1.2, turret: 3, respawn: 12, repair: 10, crush: false, bullet: 0.5, jump: true },
    jeep: { name: 'JEEP', hp: 320, speed: 23, reverse: 9, accel: 11, brake: 24, turn: 1.7, pivot: false, climb: 0.8, width: 1.9, length: 4.1, height: 1.7, turret: 3, respawn: 15, repair: 10, crush: false, bullet: 0.35 }
  },

  camera: { fov: 78, viewFov: 58, shake: 1 },   // shake: Faktor aus dem Settings-Menü

  // Killstreak: nach so vielen Abschüssen lässt sich mit G das Gunship rufen.
  gunship: {
    kills: 10,             // benötigte Abschüsse (Abschüsse aus dem Gunship zählen nicht)
    duration: 15,          // Sekunden in der Luft
    altitude: 80,          // Flughöhe in Metern
    orbitRadius: 60,       // Radius des Kreisflugs
    orbitSpeed: 0.09,      // rad/s
    fov: 46,
    zoomFov: 16,           // mit Rechtsklick
    guns: [
      { id: '25', name: '25 MM', auto: true, interval: 0.075, spread: 0.006, velocity: 520, radius: 2.4, launchSpeed: 14, launchLift: 10, kick: 0.08, tracer: 0.12 },
      { id: '40', name: '40 MM', auto: false, interval: 0.5, spread: 0.002, velocity: 380, radius: 5, launchSpeed: 20, launchLift: 15, kick: 0.35, tracer: 0.22 },
      { id: '105', name: '105 MM', auto: false, interval: 2.6, spread: 0, velocity: 240, radius: 11, launchSpeed: 30, launchLift: 22, kick: 1, tracer: 0 }
    ]
  },

  // Gun Run (J): eine A-10 beschießt eine Bahn aus dem Tiefflug. damage und radius gelten je Granate, Wände schützen.
  gunrun: {
    kills: 7,              // Killstreak-Punkte, einmal pro Anlauf zum Gunship (Kriegsmodi: support.gunrun)
    length: 60,            // Länge der Bahn in Metern
    width: 7,
    rounds: 64,            // Granaten pro Anflug
    time: 1.9,             // Sekunden Dauerfeuer
    speed: 105,            // Tempo des Flugzeugs (m/s)
    damage: 95, radius: 4.2, vehicle: 140, launchSpeed: 9, launchLift: 6
  },

  // Killstreak: MG zum Aufstellen (B), jeder kann es benutzen (F).
  // Flak (nur fest auf Maps): langsamer als das MG, jede Granate platzt beim Einschlag. Rest wie turret.
  flak: { id: 'flak', name: 'FLAK CANNON', damage: 60, fireInterval: 0.26, spread: 0.006, heat: 0.05, burst: { radius: 3.2, damage: 34, fade: 0.8, vehicle: 60, launchSpeed: 9, launchLift: 5, shockwaveTime: 0.25, debris: 12 } },

  // Festungskanone in den Kasematten von COLD SUMMIT: ein Schuss, dann laden. Rest wie turret.
  fort: { id: 'fort', name: '75 MM FORTRESS GUN', damage: 260, fireInterval: 3.6, spread: 0.0012, heat: 0, recoil: { pitch: 0.035, yaw: 0.006, permanent: 0, recover: 5, shake: 0.95, fovKick: 7, roll: 0.02 }, burst: { radius: 5.5, damage: 110, fade: 0.85, vehicle: 260, launchSpeed: 16, launchLift: 9, shockwaveTime: 0.45, debris: 60 } },

  turret: {
    kills: 8,              // Killstreak-Punkte, einmal pro Anlauf zum Gunship
    time: 60,              // Sekunden, dann verschwindet es
    damage: 45,
    headMultiplier: 1.6,
    fireInterval: 0.065,
    spread: 0.004,
    heat: 0.011,           // Hitze pro Schuss (1 = überhitzt)
    cool: 0.4,             // Abkühlung pro Sekunde
    jam: 2.2,              // Sekunden Zwangspause nach dem Überhitzen
    reach: 2.4,            // so nah muss man zum Aufsteigen sein
    throwOff: 9,           // ab diesem Tempo (m/s) wirft ein Treffer den Schützen herunter
    zoomFov: 45,
    recoil: { pitch: 0.004, yaw: 0.004, permanent: 0, recover: 9, shake: 0.2, fovKick: 1.2, roll: 0.006 }
  },

  weapons: {
    ar15: {
      id: 'ar15',
      name: 'AR-15',
      auto: true,
      magSize: 30,
      fireInterval: 0.09,
      reloadTime: 2.0,
      damage: 26,
      headMultiplier: 2.2,
      adsFov: 50,
      adsTime: 0.16,
      spread: { base: 0.007, ads: 0.002, perShot: 0.012, max: 0.09, recover: 0.17, move: 0.02, air: 0.05 },
      recoil: {
        pitch: 0.019,        // Kamera-Kick nach oben pro Schuss
        yaw: 0.012,          // seitlicher Zufalls-Kick
        escalation: 0.14,    // Zuwachs pro Schuss in Folge
        maxHeat: 14,
        permanent: 0.35,     // Anteil, der NICHT von selbst zurückfedert
        recover: 6.5,
        shake: 0.34,
        fovKick: 4.5,
        roll: 0.022,
        knockback: 0.45
      },
      viewKick: { back: 0.085, up: 0.014, rise: 0.15, roll: 0.09, side: 0.022 }
    },

    // Zweitwaffe, immer dabei (Taste 2 oder Mausrad)
    deagle: {
      id: 'deagle',
      name: 'DEAGLE',
      auto: false,
      magSize: 7,
      fireInterval: 0.2,
      reloadTime: 1.5,
      damage: 55,
      headMultiplier: 2,
      adsFov: 56,
      adsTime: 0.13,
      spread: { base: 0.014, ads: 0.0012, perShot: 0.035, max: 0.1, recover: 0.24, move: 0.015, air: 0.03 },
      recoil: { pitch: 0.085, yaw: 0.022, escalation: 0, maxHeat: 0, permanent: 0.15, recover: 7, shake: 0.55, fovKick: 7, roll: 0.035, knockback: 1.5 },
      viewKick: { back: 0.13, up: 0.03, rise: 0.5, roll: 0.12, side: 0.02 }
    },

    lmg: {
      id: 'lmg',
      name: 'LMG',
      auto: true,
      magSize: 100,
      fireInterval: 0.082,
      reloadTime: 4.4,
      damage: 24,
      headMultiplier: 1.7,
      adsFov: 54,
      adsTime: 0.34,
      moveSpeedFactor: 0.84,
      spread: { base: 0.026, ads: 0.0035, perShot: 0.006, max: 0.075, recover: 0.15, move: 0.03, air: 0.06 },
      recoil: { pitch: 0.013, yaw: 0.013, escalation: 0.05, maxHeat: 18, permanent: 0.3, recover: 6, shake: 0.4, fovKick: 3.5, roll: 0.018, knockback: 0.5 },
      viewKick: { back: 0.07, up: 0.012, rise: 0.1, roll: 0.06, side: 0.02 }
    },

    // Verschießt ein Geschoss (projectiles.rocket); damage ist nur der Vergleichswert im Menü.
    rocket: {
      id: 'rocket',
      name: 'ROCKET LAUNCHER',
      auto: false,
      magSize: 1,
      fireInterval: 0.3,
      reloadTime: 2.5,
      autoReloadDelay: 0.35,
      projectile: 'rocket',
      damage: 120,
      headMultiplier: 1,
      adsFov: 46,
      adsTime: 0.3,
      moveSpeedFactor: 0.88,
      spread: { base: 0.012, ads: 0.0015, perShot: 0, max: 0.05, recover: 0.3, move: 0.02, air: 0.02 },
      recoil: { pitch: 0.07, yaw: 0.02, escalation: 0, maxHeat: 0, permanent: 0.2, recover: 6, shake: 0.9, fovKick: 9, roll: 0.03, knockback: 2 },
      viewKick: { back: 0.2, up: 0.03, rise: 0.4, roll: 0.1, side: 0.02 }
    },

    // Vier Läufe, zwei pro Schuss: vernichtend auf kurze Distanz, darüber fast wirkungslos.
    shotgun: {
      id: 'shotgun',
      name: 'SUPER SHOTGUN',
      auto: false,
      magSize: 2,
      fireInterval: 0.34,
      reloadTime: 1.45,
      autoReloadDelay: 0.32,
      pellets: 16,             // Schrotkugeln pro Schuss
      damage: 11,              // Schaden pro Kugel
      headMultiplier: 1.5,
      falloff: [9, 34],        // voller Schaden bis …, nur noch 10 % ab … (Meter)
      push: { speed: 58, lift: 20 },  // schleudert Getroffene weg (volle Garbe)
      adsFov: 62,
      adsTime: 0.17,
      spread: { base: 0.092, ads: 0.07, perShot: 0.012, max: 0.03, recover: 0.12, move: 0.006, air: 0.006 },
      recoil: {
        pitch: 0.17,
        yaw: 0.045,
        escalation: 0,
        maxHeat: 0,
        permanent: 0.2,
        recover: 5,
        shake: 0.95,
        fovKick: 13,
        roll: 0.07,
        knockback: 0           // ersetzt durch "launch" unten
      },
      viewKick: { back: 0.2, up: 0.05, rise: 0.55, roll: 0.22, side: 0.03 },
      launch: { impulse: 36, lift: 6, maxRise: 28 }   // schleudert den Schützen entgegen der Schussrichtung (Shotgun-Jump)
    },

    sniper: {
      id: 'sniper',
      name: 'SNIPER',
      auto: false,
      magSize: 5,
      fireInterval: 1.35,
      reloadTime: 2.8,
      damage: 160,
      headMultiplier: 2,
      adsFov: 17,
      adsTime: 0.26,
      breath: 0.0024,          // Atembewegung im Zielfernrohr (Radiant)
      vignette: 1,             // Abdunkelung rund um die Optik (0..1)
      boltUnscopeDelay: 0.5,   // so lange sieht man den Rückstoß in der Optik, dann wird repetiert
      spread: { base: 0.055, ads: 0.0002, perShot: 0.11, max: 0.17, recover: 0.13, move: 0.05, air: 0.1 },
      recoil: {
        pitch: 0.27,
        yaw: 0.07,
        escalation: 0,
        maxHeat: 0,
        permanent: 0.22,
        recover: 3.4,
        shake: 1.15,
        fovKick: 15,
        roll: 0.09,
        knockback: 10
      },
      // ads: Anteil des Rückstoßes, der beim Zielen an der Optik ankommt
      viewKick: { back: 0.3, up: 0.07, rise: 0.7, roll: 0.3, side: 0.04, ads: { back: 0.22, rise: 0.45, shift: 0.4 } }
    },

    // Völlig übertrieben. Alle Extremwerte stehen hier zum Drehen.
    rail: {
      id: 'rail',
      name: 'RAIL-CANNON',
      auto: false,
      magSize: 2,
      fireInterval: 0.9,
      reloadTime: 4.6,
      autoReloadDelay: 1.1,  // lädt nach dem letzten Schuss von selbst nach
      moveSpeedFactor: 0.72, // die Kanone ist schwer
      damage: 1000,
      headMultiplier: 1,
      adsFov: 46,
      adsTime: 0.34,
      breath: 0.004,
      vignette: 0.55,
      spread: { base: 0.012, ads: 0.0004, perShot: 0.15, max: 0.19, recover: 0.11, move: 0.04, air: 0.02 },
      recoil: {
        pitch: 0.62,         // Kamera wird um rund 35° hochgerissen
        yaw: 0.13,
        escalation: 0,
        maxHeat: 0,
        permanent: 0.18,
        recover: 2.4,
        shake: 1.9,
        fovKick: 34,         // FOV-Punch in Grad
        fovRecover: 5,       // wie schnell das FOV zurückschnappt
        roll: 0.24,
        knockback: 0         // ersetzt durch "launch" unten
      },
      viewKick: { back: 0.17, up: 0.09, rise: 0.75, roll: 0.34, side: 0.07, tempo: 0.62 },
      // Selbst-Schleuderung beim Abfeuern
      launch: {
        impulse: 25,         // Geschwindigkeit entgegen der Schussrichtung (m/s)
        lift: 7,             // zusätzlicher Auftrieb
        maxRise: 27          // Deckel für die Steiggeschwindigkeit
      },
      // Einschlag
      explosion: {
        radius: 12,          // Meter, in denen Ziele weggeschleudert werden
        hitstop: 0.055,      // Freeze-Frame in Sekunden
        shockwaveTime: 0.55,
        debris: 120,         // Würfeltrümmer
        launchSpeed: 27,     // Schleudertempo der Ziele
        launchLift: 13,
        shake: 1.5,          // Kamerawackeln durch die Detonation
        flash: 0.9,          // weißes Aufblitzen (0..1)
        missDistance: 70     // Luftexplosion, falls nichts getroffen wird
      }
    },

    // Noch größer als die Rail-Cannon: lädt auf, verschießt eine Singularität, die alles ansaugt
    // und dann als Supernova über die ganze Arena detoniert. Alle Extremwerte zum Drehen.
    nova: {
      id: 'nova',
      name: 'SUPERNOVA',
      auto: false,
      magSize: 1,
      fireInterval: 1.2,
      reloadTime: 6.8,
      autoReloadDelay: 2.4,
      moveSpeedFactor: 0.6,  // schwerer als alles andere
      damage: 9999,
      headMultiplier: 1,
      adsFov: 54,
      adsTime: 0.42,
      breath: 0.005,
      vignette: 0.4,
      // Halten = aufladen, loslassen = feuern
      charge: {
        time: 1.8,           // Sekunden bis zur vollen Ladung
        hold: 1.1,           // so lange kann man die volle Ladung halten, dann löst sie von selbst aus
        minimum: 0.3,        // darunter bricht das Aufladen beim Loslassen ab
        minPower: 0.5,       // Stärke bei knapper Ladung (volle Ladung = 1)
        slow: 0.45,          // Tempo beim Aufladen (Faktor)
        shake: 0.62,         // Dauerwackeln bei voller Ladung
        fovPull: 11          // Sichtfeld zieht sich um so viele Grad zusammen
      },
      spread: { base: 0.01, ads: 0.0005, perShot: 0.2, max: 0.22, recover: 0.1, move: 0.04, air: 0.02 },
      recoil: {
        pitch: 0.95,         // rund 55° Kamerakick
        yaw: 0.2,
        escalation: 0,
        maxHeat: 0,
        permanent: 0.1,
        recover: 1.9,
        shake: 2.1,
        fovKick: 52,         // FOV-Punch in Grad
        fovRecover: 3.6,
        roll: 0.4,
        knockback: 0
      },
      viewKick: { back: 0.26, up: 0.12, rise: 0.85, roll: 0.4, side: 0.09, tempo: 0.55 },
      // Selbst-Schleuderung beim Abfeuern
      launch: { impulse: 36, lift: 10, maxRise: 32 },
      // Das Geschoss: eine fliegende Singularität
      singularity: {
        speed: 46,           // m/s
        maxFlight: 1.35,     // danach geht sie in der Luft hoch
        coreRadius: 4.4,     // Größe des schwarzen Lochs beim Saugen
        pullTime: 1.7,       // so lange saugt sie
        collapseTime: 0.3,
        pullRadius: 48,      // Reichweite des Sogs in Metern
        pullStrength: 54,    // Beschleunigung der Ziele zum Zentrum (m/s²)
        playerPull: 60,      // Sog auf den Spieler (m/s²)
        debrisRate: 170,     // Trümmer pro Sekunde, die ins Zentrum gesaugt werden
        darkness: 0.88,      // wie stark sich der Himmel verdunkelt (0..1)
        // Detonation
        blast: {
          radius: 40,        // Metern, die ganze Arena ist 60 m breit
          hitstop: 0.14,     // Freeze-Frame in Sekunden
          shockwaveTime: 1.05,
          debris: 300,       // Würfeltrümmer der ersten Welle
          launchSpeed: 46,   // Schleudertempo der Ziele
          launchLift: 22,
          shake: 2.2,
          flash: 1,          // weißes Aufblitzen (0..1)
          fovPunch: 30,
          playerImpulse: 34, // Wucht auf den Spieler in der Nähe
          playerLift: 14,
          playerMaxRise: 30
        }
      }
    },

    // Über der Supernova: markiert ein Ziel per Laser und ruft eine Orbitallanze vom Himmel,
    // die man mit der Maus durch die Arena zieht. Danach Meteoritenhagel und ein Finale in Zeitlupe.
    ragnarok: {
      id: 'ragnarok',
      name: 'RAGNARÖK',
      auto: false,
      magSize: 1,
      fireInterval: 1.5,
      reloadTime: 7.5,
      autoReloadDelay: 9,    // lädt erst nach, wenn der Weltuntergang vorbei ist
      moveSpeedFactor: 0.55,
      damage: 99999,
      headMultiplier: 1,
      adsFov: 58,
      adsTime: 0.45,
      breath: 0.005,
      vignette: 0.35,
      charge: {
        time: 2.2,           // Sekunden, bis die Satelliten ausgerichtet sind
        hold: 1.6,
        minimum: 0.35,
        minPower: 0.55,
        slow: 0.4,
        shake: 0.75,
        fovPull: 14
      },
      spread: { base: 0.01, ads: 0.0005, perShot: 0.2, max: 0.22, recover: 0.1, move: 0.04, air: 0.02 },
      recoil: {
        pitch: 1.1,          // rund 63° Kamerakick
        yaw: 0.22,
        escalation: 0,
        maxHeat: 0,
        permanent: 0.08,
        recover: 1.7,
        shake: 2.4,
        fovKick: 60,
        fovRecover: 3.2,
        roll: 0.45,
        knockback: 0
      },
      viewKick: { back: 0.3, up: 0.14, rise: 0.95, roll: 0.45, side: 0.1, tempo: 0.5 },
      launch: { impulse: 30, lift: 16, maxRise: 36 },
      orbital: {
        uplinkTime: 0.75,    // so lange braucht der Strahl hoch zum Satelliten und zurück
        beamTime: 4.2,       // so lange brennt die Lanze (volle Ladung)
        beamRadius: 3.2,     // Dicke der Lanze in Metern
        killRadius: 6.5,     // alles in diesem Umkreis fliegt weg
        followSpeed: 30,     // so schnell (m/s) folgt die Lanze dem Fadenkreuz
        anchorTime: 0.6,     // so lange bleibt sie erst am markierten Punkt
        tick: 0.08,          // Sekunden zwischen zwei Treffern
        blastEvery: 0.38,    // Sekunden zwischen zwei großen Explosionen entlang der Spur
        launchSpeed: 30,
        launchLift: 26,
        playerReach: 9,      // so nah darf man der Lanze kommen, bevor sie einen wegschleudert
        playerImpulse: 26,
        playerLift: 18,
        tint: 0.85,          // Himmel färbt sich so rot (0..1)
        meteors: 18,         // Meteoriten nach der Lanze
        meteorTime: 2.2,     // über so viele Sekunden verteilt
        meteorRadius: 9,
        // Finale am Ende der Lanze
        finale: {
          radius: 46,
          hitstop: 0.18,
          slowmo: 1.4,       // Sekunden Zeitlupe (Echtzeit)
          slowScale: 0.28,   // Tempo der Welt in der Zeitlupe
          shockwaveTime: 1.2,
          debris: 320,
          launchSpeed: 52,
          launchLift: 28,
          shake: 2.6,
          flash: 1,
          fovPunch: 38,
          playerImpulse: 38,
          playerLift: 20,
          playerMaxRise: 34
        }
      }
    },

    moon: {
      id: 'moon',
      name: 'MOONFALL',
      auto: false,
      magSize: 1,
      fireInterval: 1.5,
      reloadTime: 11,
      autoReloadDelay: 12,   // lädt erst nach, wenn der Staub sich legt
      moveSpeedFactor: 0.5,
      damage: 99999,
      headMultiplier: 1,
      adsFov: 58,
      adsTime: 0.5,
      breath: 0.005,
      vignette: 0.35,
      charge: { time: 3, hold: 1.6, minimum: 0.97, minPower: 1, slow: 0.45, shake: 0.8, fovPull: 16 },   // nur voll geladen
      spread: { base: 0.01, ads: 0.0005, perShot: 0.2, max: 0.22, recover: 0.1, move: 0.04, air: 0.02 },
      recoil: { pitch: 0.7, yaw: 0.16, escalation: 0, maxHeat: 0, permanent: 0.08, recover: 1.9, shake: 2, fovKick: 48, fovRecover: 3.2, roll: 0.35, knockback: 0 },
      viewKick: { back: 0.3, up: 0.12, rise: 0.8, roll: 0.4, side: 0.1, tempo: 0.5 },
      launch: { impulse: 20, lift: 12, maxRise: 28 },
      moon: {
        radius: 26,          // Größe des Mondes in Metern
        hookTime: 0.9,       // so lange braucht die Kette hinauf
        fallTime: 6,
        lift: 0.7,           // Anteil der Schwerkraft, den der Mond kurz vor dem Einschlag aufhebt
        core: 66,            // in diesem Umkreis stirbt jeder
        reach: 140,          // so weit läuft die Bodenwelle (größte Arena: 127 m bis in die Ecke)
        waveHeight: 6,       // wer mit der Körpermitte höher ist, überlebt sie
        waveTime: 1.5,
        launchSpeed: 60,
        launchLift: 32
      }
    },

    bigbang: {
      id: 'bigbang',
      name: 'BIG BANG',
      auto: false,
      magSize: 1,
      fireInterval: 1.5,
      reloadTime: 14,
      autoReloadDelay: 14,   // lädt erst nach, wenn das neue Universum steht
      moveSpeedFactor: 0.5,
      damage: 99999,
      headMultiplier: 1,
      adsFov: 58,
      adsTime: 0.5,
      breath: 0.005,
      vignette: 0.35,
      flash: 9,
      charge: { time: 3.5, hold: 1.6, minimum: 0.97, minPower: 1, slow: 0.45, shake: 0.9, fovPull: 20 },   // nur voll geladen
      spread: { base: 0.01, ads: 0.0005, perShot: 0.2, max: 0.22, recover: 0.1, move: 0.04, air: 0.02 },
      recoil: { pitch: 0.6, yaw: 0.16, escalation: 0, maxHeat: 0, permanent: 0.08, recover: 1.9, shake: 2.2, fovKick: 52, fovRecover: 3.2, roll: 0.35, knockback: 0 },
      viewKick: { back: 0.3, up: 0.12, rise: 0.7, roll: 0.4, side: 0.1, tempo: 0.5 },
      launch: { impulse: 20, lift: 12, maxRise: 28 },
      bang: {
        height: 24,          // so hoch hängt der Punkt über der Arena
        gatherTime: 8,       // so lange kann man den Schützen noch aufhalten
        voidTime: 0.6,       // Schwarz und Stille
        bangTime: 0.9,       // so schnell läuft die Front bis reach
        reach: 270,          // größte Arena: 255 m von Ecke zu Ecke, also entkommt niemand
        afterTime: 6,        // so lange steht das neue Universum am Himmel
        lift: 0.75,          // Anteil der Schwerkraft, den der Punkt am Ende aufhebt
        launchSpeed: 60,
        launchLift: 36
      }
    }
  }
};
