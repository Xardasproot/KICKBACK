// Low-Poly-Figur für Mitspieler und Übungsgegner: gepanzerter Kämpfer mit Gelenken, Waffe und Hut. Blickt nach -Z.
(() => {
  const { flat, damp, clamp } = FPS.util;

  const DARK = 0x2a303c;
  const DARKER = 0x1b1f28;
  const PLATE = 0xdfe5ee;
  const SKIN = 0xf1c9a5;

  // ---------- Hüte ---------- (Ursprung = Oberkante Helm)
  const cyl = (top, bottom, h, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);
  const HATS = {
    none: { name: 'No hat', build: () => [] },
    party: { name: 'Party hat', build: () => [[new THREE.ConeGeometry(0.15, 0.36, 7), 0xff5ce1, 0, 0.16, 0], [new THREE.IcosahedronGeometry(0.05, 0), 0xffd32a, 0, 0.36, 0]] },
    tophat: { name: 'Top hat', build: () => [[cyl(0.27, 0.27, 0.03, 10), 0x15181f, 0, 0.01, 0], [cyl(0.18, 0.16, 0.3, 10), 0x15181f, 0, 0.17, 0], [cyl(0.172, 0.168, 0.06, 10), 0xd9485f, 0, 0.06, 0]] },
    cone: { name: 'Traffic cone', build: () => [[new THREE.BoxGeometry(0.4, 0.03, 0.4), 0xff7a1a, 0, 0, 0], [cyl(0.04, 0.15, 0.4, 8), 0xff7a1a, 0, 0.2, 0], [cyl(0.082, 0.112, 0.1, 8), 0xffffff, 0, 0.21, 0]] },
    propeller: { name: 'Propeller', spin: 3, build: () => [[new THREE.SphereGeometry(0.21, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x1e90ff, 0, -0.05, 0], [new THREE.BoxGeometry(0.2, 0.02, 0.16), 0xffd32a, 0, -0.03, -0.22], [cyl(0.015, 0.015, 0.1, 5), 0xdfe5ee, 0, 0.2, 0], [new THREE.BoxGeometry(0.42, 0.015, 0.06), 0xff4757, 0, 0.25, 0]] },
    duck: { name: 'Rubber duck', build: () => [[new THREE.IcosahedronGeometry(0.16, 1), 0xffd32a, 0, 0.1, 0.03], [new THREE.IcosahedronGeometry(0.1, 1), 0xffd32a, 0, 0.27, -0.06], [new THREE.BoxGeometry(0.09, 0.03, 0.08), 0xff7a1a, 0, 0.26, -0.17], [new THREE.BoxGeometry(0.17, 0.03, 0.02), 0x15181f, 0, 0.31, -0.13]] },
    chef: { name: 'Chef hat', build: () => [[cyl(0.17, 0.16, 0.14, 9), 0xffffff, 0, 0.05, 0], [new THREE.IcosahedronGeometry(0.2, 1), 0xffffff, 0, 0.22, 0]] },
    viking: { name: 'Viking', build: () => [[cyl(0.24, 0.24, 0.06, 9), 0xc9a26b, 0, -0.03, 0], [new THREE.ConeGeometry(0.055, 0.28, 6), 0xf5ecd8, -0.28, 0.08, 0, 0, 0, 0.6], [new THREE.ConeGeometry(0.055, 0.28, 6), 0xf5ecd8, 0.28, 0.08, 0, 0, 0, -0.6]] },
    shark: { name: 'Shark fin', build: () => [[new THREE.ConeGeometry(0.16, 0.4, 4), 0x7f93a8, 0, 0.14, 0.06, 0.35, Math.PI / 4, 0]] },
    halo: { name: 'Halo', spin: 0, build: () => [[new THREE.TorusGeometry(0.17, 0.022, 5, 16), 0xfff3b0, 0, 0.17, 0, Math.PI / 2, 0, 0, 0xffd32a]] }
  };
  const HAT_IDS = Object.keys(HATS);

  // ---------- Waffen in der Hand ---------- [w, h, l, x, y, z, Farbe, Leuchten]
  const GUNS = {
    ar15: [[0.06, 0.09, 0.34, 0, 0, 0, 0x22262e], [0.05, 0.05, 0.3, 0, 0.01, -0.3, 0xc9a26b], [0.025, 0.025, 0.2, 0, 0.01, -0.52, 0x22262e], [0.05, 0.16, 0.07, 0, -0.11, -0.04, 0x3a404b], [0.05, 0.09, 0.18, 0, -0.02, 0.24, 0xc9a26b], [0.05, 0.06, 0.05, 0, 0.08, -0.03, 0x15181f]],
    deagle: [[0.055, 0.07, 0.32, 0, 0.02, -0.02, 0xc3cad4], [0.05, 0.14, 0.07, 0, -0.08, 0.08, 0x15181f], [0.045, 0.05, 0.03, 0, 0.09, 0.06, 0x15181f]],
    shotgun: [[0.08, 0.1, 0.18, 0, 0, 0, 0xe0b04a], [0.11, 0.11, 0.46, 0, 0.01, -0.3, 0x5b6472], [0.1, 0.05, 0.2, 0, -0.06, -0.24, 0x8a4b2a], [0.06, 0.1, 0.24, 0, -0.04, 0.2, 0x8a4b2a]],
    sniper: [[0.06, 0.09, 0.4, 0, 0, 0, 0x56683f], [0.035, 0.035, 0.66, 0, 0.02, -0.5, 0x3a404b], [0.06, 0.05, 0.1, 0, 0.02, -0.86, 0x15181f], [0.065, 0.065, 0.3, 0, 0.11, -0.04, 0x1d222b], [0.055, 0.12, 0.2, 0, -0.03, 0.26, 0x56683f]],
    ak: [[0.06, 0.085, 0.36, 0, 0, 0, 0x3a404b], [0.06, 0.06, 0.2, 0, 0.01, -0.27, 0x8a4b2a], [0.025, 0.025, 0.28, 0, 0.01, -0.5, 0x22262e], [0.045, 0.2, 0.08, 0, -0.13, -0.09, 0x4a3a30], [0.05, 0.1, 0.24, 0, -0.03, 0.27, 0x8a4b2a]],
    famas: [[0.06, 0.12, 0.42, 0, 0, 0.08, 0x262a31], [0.05, 0.07, 0.24, 0, 0, -0.22, 0x17191e], [0.025, 0.025, 0.16, 0, 0.01, -0.42, 0x22262e], [0.03, 0.03, 0.4, 0, 0.1, -0.06, 0x262a31], [0.04, 0.14, 0.07, 0, -0.12, 0.14, 0x3a404b]],
    smg: [[0.055, 0.08, 0.34, 0, 0.01, 0, 0x262a31], [0.055, 0.06, 0.14, 0, 0.01, -0.23, 0x17191e], [0.02, 0.02, 0.08, 0, 0.02, -0.34, 0x22262e], [0.035, 0.2, 0.05, 0, -0.12, -0.08, 0x3a404b], [0.04, 0.08, 0.16, 0, 0, 0.22, 0x17191e]],
    dmr: [[0.06, 0.09, 0.42, 0, 0, 0, 0x9c8a68], [0.06, 0.06, 0.22, 0, 0.01, -0.32, 0x9c8a68], [0.028, 0.028, 0.36, 0, 0.02, -0.58, 0x22262e], [0.045, 0.13, 0.09, 0, -0.1, -0.06, 0x3a404b], [0.06, 0.06, 0.24, 0, 0.11, -0.03, 0x1d222b], [0.055, 0.12, 0.18, 0, -0.03, 0.27, 0x9c8a68]],
    pump: [[0.055, 0.085, 0.24, 0, 0, 0, 0x262a31], [0.035, 0.035, 0.56, 0, 0.03, -0.38, 0x3a404b], [0.055, 0.05, 0.18, 0, -0.01, -0.3, 0x17191e], [0.05, 0.11, 0.26, 0, -0.05, 0.24, 0x17191e]],
    pistol: [[0.04, 0.05, 0.24, 0, 0.02, -0.03, 0x9c8a68], [0.04, 0.13, 0.06, 0, -0.07, 0.06, 0x9c8a68]],
    lmg: [[0.08, 0.1, 0.4, 0, 0, 0, 0x5d6647], [0.06, 0.06, 0.26, 0, 0.01, -0.32, 0x3a404b], [0.035, 0.035, 0.36, 0, 0.01, -0.6, 0x1b1e24], [0.12, 0.15, 0.15, -0.04, -0.12, -0.06, 0x5d6647], [0.06, 0.11, 0.2, 0, -0.03, 0.28, 0x5d6647]],
    rocket: [[0.12, 0.12, 0.95, 0, 0.08, -0.05, 0x5d6647], [0.15, 0.15, 0.16, 0, 0.08, -0.56, 0x4c5a35], [0.17, 0.17, 0.1, 0, 0.08, 0.44, 0x3a404b], [0.05, 0.12, 0.06, 0, -0.05, -0.05, 0x1b1e24]],
    scar: [[0.062, 0.1, 0.44, 0, 0, -0.06, 0xa8936a], [0.028, 0.028, 0.3, 0, 0.01, -0.42, 0x17191e], [0.045, 0.17, 0.09, 0, -0.12, -0.08, 0x3a404b], [0.05, 0.11, 0.2, 0, -0.02, 0.26, 0xa8936a], [0.04, 0.05, 0.05, 0, 0.08, 0, 0x17191e]],
    kar: [[0.05, 0.06, 0.62, 0, -0.01, -0.22, 0x7a4528], [0.028, 0.028, 0.34, 0, 0.02, -0.62, 0x3a404b], [0.05, 0.12, 0.26, 0, -0.05, 0.24, 0x7a4528], [0.09, 0.02, 0.02, 0.03, 0.02, 0.06, 0x3a404b]],
    p90: [[0.06, 0.11, 0.42, 0, 0, 0.02, 0x17191e], [0.045, 0.035, 0.36, 0, 0.07, 0, 0x5d5a48], [0.024, 0.024, 0.08, 0, 0.01, -0.23, 0x3a404b], [0.045, 0.08, 0.16, 0, -0.08, -0.06, 0x17191e]],
    m79: [[0.075, 0.075, 0.34, 0, 0.01, -0.24, 0x262a31], [0.05, 0.07, 0.14, 0, 0, 0, 0x3a404b], [0.05, 0.12, 0.26, 0, -0.05, 0.2, 0x7a4528], [0.06, 0.05, 0.16, 0, -0.05, -0.18, 0x7a4528]],
    revolver: [[0.035, 0.05, 0.2, 0, 0.03, -0.12, 0x3a404b], [0.06, 0.06, 0.07, 0, 0.01, 0, 0x4a515e], [0.04, 0.12, 0.06, 0, -0.07, 0.07, 0x7a4528]],
    g18: [[0.04, 0.06, 0.22, 0, 0.02, -0.04, 0x262a31], [0.038, 0.2, 0.055, 0, -0.1, 0.03, 0x17191e]],
    amr: [[0.066, 0.1, 0.5, 0, 0, -0.06, 0xa8936a], [0.034, 0.034, 0.56, 0, 0.01, -0.58, 0x3a404b], [0.09, 0.05, 0.07, 0, 0.01, -0.88, 0x17191e], [0.05, 0.16, 0.12, 0, -0.12, -0.08, 0x3a404b], [0.04, 0.05, 0.26, 0, 0.12, -0.08, 0x17191e], [0.05, 0.13, 0.18, 0, -0.02, 0.28, 0xa8936a]],
    val: [[0.05, 0.08, 0.32, 0, 0, 0, 0x262a31], [0.06, 0.06, 0.44, 0, 0.01, -0.36, 0x17191e], [0.036, 0.16, 0.07, 0, -0.11, -0.1, 0x262a31], [0.03, 0.05, 0.2, 0, 0, 0.26, 0x3a404b]],
    aa12: [[0.066, 0.1, 0.56, 0, 0, 0, 0x17191e], [0.045, 0.045, 0.2, 0, 0.01, -0.36, 0x3a404b], [0.07, 0.18, 0.18, 0, -0.13, -0.06, 0x262a31], [0.05, 0.12, 0.08, 0, -0.03, 0.3, 0x17191e]],
    mg42: [[0.066, 0.09, 0.36, 0, 0, 0.02, 0x3a404b], [0.056, 0.06, 0.54, 0, 0.01, -0.42, 0x4a515e], [0.03, 0.03, 0.14, 0, 0.01, -0.74, 0x17191e], [0.09, 0.14, 0.14, -0.08, -0.05, 0, 0x4c5a35], [0.05, 0.11, 0.18, 0, -0.03, 0.28, 0x7a4528]],
    cowgun: [[0.22, 0.22, 0.5, 0, 0, -0.08, 0xb9c2cc], [0.13, 0.12, 0.14, 0, 0, -0.38, 0xf4f0e6], [0.1, 0.05, 0.05, 0, -0.03, -0.46, 0xe8a0a0], [0.05, 0.12, 0.05, 0, -0.15, 0.08, 0x7a4528]],
    bowling: [[0.2, 0.08, 0.5, 0, -0.03, -0.1, 0x7a4528], [0.17, 0.17, 0.17, 0, 0.07, -0.24, 0x35208f], [0.05, 0.12, 0.05, 0, -0.13, 0.08, 0x3a404b]],
    hornets: [[0.18, 0.24, 0.18, 0, 0.02, -0.26, 0xc9a86a], [0.12, 0.08, 0.12, 0, 0.17, -0.26, 0xb08d50], [0.035, 0.035, 0.4, 0, -0.04, 0, 0x7a4528]],
    firework: [[0.06, 0.06, 0.46, -0.04, 0.04, -0.16, 0xff4757], [0.06, 0.06, 0.46, 0.04, 0.04, -0.16, 0x35e8ff], [0.06, 0.06, 0.46, 0, -0.03, -0.16, 0xffd32a], [0.05, 0.14, 0.05, 0, -0.12, 0.1, 0x7a4528]],
    garand: [[0.05, 0.06, 0.6, 0, -0.01, -0.2, 0x5e3520], [0.026, 0.026, 0.24, 0, 0.02, -0.6, 0x3a404b], [0.05, 0.12, 0.26, 0, -0.05, 0.24, 0x5e3520]],
    stg: [[0.055, 0.08, 0.36, 0, 0, -0.02, 0x3a404b], [0.05, 0.05, 0.2, 0, 0, -0.28, 0x3a404b], [0.025, 0.025, 0.2, 0, 0.01, -0.46, 0x262a31], [0.036, 0.2, 0.07, 0, -0.13, -0.12, 0x262a31], [0.045, 0.1, 0.24, 0, -0.03, 0.27, 0x7a4528]],
    bar: [[0.06, 0.09, 0.38, 0, 0, -0.02, 0x3a404b], [0.06, 0.06, 0.24, 0, 0, -0.32, 0x5e3520], [0.03, 0.03, 0.44, 0, 0.01, -0.62, 0x3a404b], [0.038, 0.16, 0.09, 0, -0.12, -0.1, 0x262a31], [0.05, 0.11, 0.26, 0, -0.04, 0.29, 0x5e3520]],
    mp40: [[0.05, 0.07, 0.34, 0, 0, 0, 0x262a31], [0.024, 0.03, 0.22, 0, 0.01, -0.28, 0x3a404b], [0.028, 0.22, 0.04, 0, -0.14, -0.12, 0x3a404b], [0.045, 0.03, 0.24, 0, -0.02, 0.28, 0x3a404b]],
    thompson: [[0.05, 0.075, 0.34, 0, 0, 0, 0x3a404b], [0.03, 0.03, 0.22, 0, 0.015, -0.3, 0x3a404b], [0.05, 0.045, 0.17, 0, -0.02, -0.26, 0x5e3520], [0.028, 0.2, 0.05, 0, -0.13, -0.08, 0x262a31], [0.045, 0.1, 0.24, 0, -0.045, 0.3, 0x5e3520]],
    luger: [[0.036, 0.04, 0.16, 0, 0.01, -0.02, 0x262a31], [0.02, 0.02, 0.12, 0, 0.018, -0.15, 0x3a404b], [0.036, 0.13, 0.055, 0, -0.07, 0.05, 0x5e3520]],
    ppsh: [[0.05, 0.06, 0.56, 0, 0.01, -0.16, 0x3a404b], [0.05, 0.05, 0.36, 0, -0.03, 0.02, 0x8a4a28], [0.05, 0.15, 0.15, 0, -0.1, -0.13, 0x262a31], [0.045, 0.1, 0.22, 0, -0.06, 0.28, 0x8a4a28]],
    svd: [[0.055, 0.07, 0.34, 0, 0, -0.04, 0x3a404b], [0.055, 0.05, 0.26, 0, 0, -0.34, 0x8a4a28], [0.024, 0.024, 0.5, 0, 0.01, -0.7, 0x262a31], [0.036, 0.12, 0.08, 0, -0.1, -0.08, 0x262a31], [0.045, 0.13, 0.26, 0, -0.05, 0.27, 0x8a4a28], [0.04, 0.05, 0.24, 0, 0.11, -0.06, 0x17191e]],
    pkm: [[0.066, 0.1, 0.4, 0, 0, -0.02, 0x3a404b], [0.034, 0.034, 0.56, 0, 0.01, -0.5, 0x3a404b], [0.1, 0.13, 0.17, 0.02, -0.12, -0.08, 0x4c5a35], [0.05, 0.12, 0.24, 0, -0.03, 0.27, 0x8a4a28]],
    crossbow: [[0.05, 0.05, 0.62, 0, -0.02, -0.12, 0x17191e], [0.44, 0.024, 0.04, 0, -0.01, -0.38, 0x4c5a35], [0.012, 0.012, 0.4, 0, 0.016, -0.2, 0xd9d2c0], [0.05, 0.11, 0.06, 0, -0.04, 0.28, 0x17191e]],
    coach: [[0.06, 0.05, 0.34, 0, 0.01, -0.14, 0x262a31], [0.036, 0.13, 0.055, 0, -0.06, 0.07, 0x5e3520]],
    cryo: [[0.09, 0.1, 0.34, 0, 0, 0.02, 0xd9dfe4], [0.09, 0.09, 0.2, 0, 0.09, 0.02, 0x3a78a8], [0.08, 0.08, 0.26, 0, 0.01, -0.32, 0x9fe8ff]],
    vacuum: [[0.17, 0.17, 0.24, 0, 0, 0.1, 0xd94f8a], [0.06, 0.06, 0.34, 0, 0, -0.2, 0x262a31], [0.26, 0.06, 0.1, 0, 0, -0.44, 0xd94f8a]],
    blunder: [[0.06, 0.07, 0.44, 0, -0.02, -0.08, 0x7a4528], [0.05, 0.05, 0.3, 0, 0.02, -0.38, 0xe0b04a], [0.13, 0.13, 0.1, 0, 0.02, -0.56, 0xe0b04a], [0.05, 0.12, 0.2, 0, -0.07, 0.24, 0x7a4528]],
    tesla: [[0.08, 0.1, 0.34, 0, 0, 0.04, 0x4a3a30], [0.08, 0.08, 0.36, 0, 0.01, -0.3, 0xb8693a], [0.09, 0.09, 0.09, 0, 0.01, -0.55, 0x7fe8ff]],
    blower: [[0.13, 0.15, 0.24, 0, 0, 0.08, 0xff7a3d], [0.09, 0.09, 0.46, 0, 0, -0.24, 0x262a31], [0.03, 0.05, 0.18, 0, 0.11, 0.08, 0x17191e]],
    minigun: [[0.15, 0.15, 0.28, 0, 0, 0.05, 0x262a31], [0.12, 0.12, 0.62, 0, 0, -0.38, 0x3a404b], [0.15, 0.18, 0.2, -0.14, -0.1, 0.05, 0x4c5a35], [0.14, 0.14, 0.04, 0, 0, -0.6, 0x17191e]],
    flamer: [[0.06, 0.06, 0.6, 0, 0, -0.24, 0x3a404b], [0.1, 0.1, 0.3, -0.05, -0.05, 0.12, 0xb5452c], [0.08, 0.08, 0.26, 0.06, -0.05, 0.12, 0xd9a72c], [0.09, 0.09, 0.12, 0, 0, -0.58, 0x17191e]],
    chicken: [[0.17, 0.17, 0.5, 0, 0, -0.12, 0x7a4528], [0.19, 0.19, 0.05, 0, 0, -0.38, 0xd9d2c0], [0.1, 0.1, 0.1, 0, 0.03, -0.44, 0xf4f0e6], [0.05, 0.08, 0.2, 0, -0.06, 0.22, 0x7a4528]],
    mgl: [[0.16, 0.16, 0.2, 0, -0.01, -0.06, 0x4c5a35], [0.07, 0.07, 0.3, 0, 0.02, -0.32, 0x262a31], [0.05, 0.11, 0.2, 0, -0.03, 0.2, 0x17191e]],
    davy: [[0.09, 0.09, 0.7, 0, 0, 0, 0x4c5a35], [0.22, 0.22, 0.3, 0, 0, -0.5, 0xd9b72c], [0.05, 0.12, 0.05, 0, -0.1, 0.02, 0x17191e]],
    rail: [[0.16, 0.17, 0.42, 0, 0, 0, 0x424a5c], [0.12, 0.12, 0.5, 0, 0, -0.42, 0x171a21], [0.18, 0.18, 0.05, 0, 0, -0.32, 0x35e8ff, 1], [0.18, 0.18, 0.05, 0, 0, -0.48, 0x35e8ff, 1], [0.19, 0.19, 0.08, 0, 0, -0.68, 0xd9662b]],
    nova: [[0.16, 0.18, 0.4, 0, 0, 0, 0x3b3352], [0.22, 0.22, 0.22, 0, 0, -0.34, 0x120a24], [0.28, 0.28, 0.04, 0, 0, -0.34, 0xb48cff, 1], [0.13, 0.13, 0.3, 0, 0, -0.58, 0x3b3352]],
    moon: [[0.17, 0.17, 0.44, 0, 0, 0, 0x232a4a], [0.03, 0.05, 0.4, 0.11, 0, -0.4, 0x9aa3b5], [0.03, 0.05, 0.4, -0.11, 0, -0.4, 0x9aa3b5], [0.15, 0.15, 0.15, 0, 0, -0.52, 0xffd98a, 1]],
    bigbang: [[0.16, 0.16, 0.44, 0, 0, 0, 0x2a2140], [0.2, 0.03, 0.24, 0, 0, -0.42, 0xb9c2d4], [0.03, 0.2, 0.24, 0, 0, -0.42, 0xb9c2d4], [0.15, 0.15, 0.15, 0, 0, -0.44, 0xb48cff, 1]],
    ragnarok: [[0.17, 0.18, 0.48, 0, 0, 0, 0x3a2024], [0.12, 0.12, 0.44, 0, 0, -0.44, 0x171a21], [0.07, 0.07, 0.1, 0, 0, -0.68, 0xff3b1f, 1], [0.24, 0.03, 0.2, 0, 0.16, 0.02, 0xdfe5ee]]
  };

  const add = (parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    geometry.computeBoundingSphere();
    mesh.castShadow = geometry.boundingSphere.radius > 0.15;   // Kleinteile im Schatten sieht niemand, sie kosten nur Zeichenaufrufe
    parent.add(mesh);
    return mesh;
  };
  const joint = (parent, x, y, z) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // Kegel mit der Spitze an der Lampe, nach vorn verblassend
  const BEAM = new THREE.ConeGeometry(1.5, 8, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, -4);
  BEAM.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: BEAM.attributes.position.count }, (_, i) => Array(3).fill(BEAM.attributes.position.getZ(i) > -4 ? 0.32 : 0)).flat(), 3));
  const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xfff0c8, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const LENS = new THREE.SphereGeometry(0.05, 8, 6);
  const HELD_METAL = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.2 });
  const HELD_MATT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.02 });
  const HELD_LIT = new THREE.MeshBasicMaterial({ vertexColors: true });
  const LENS_MAT = new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false });

  // ---------- Echte Waffenmodelle in der Hand ----------
  const held = new Map();   // Waffe, Anstrich und Farbton → { parts: [[Geometrie, Material], …], hands }, geteilt von allen Figuren

  /** Meshes zu einer Geometrie verschmelzen, ihre Farben in die Ecken schreiben. */
  function painted(meshes) {
    const geometry = FPS.util.merge(meshes, (mesh) => mesh.matrixWorld);
    const colors = meshes.flatMap((mesh) => Array(mesh.geometry.attributes.position.count).fill(mesh.material.color.toArray())).flat();
    return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  // ---------- Feldausrüstung der Kriegssimulation ---------- (statt Leuchtvisier und Schubdüsen; einmal gebaut, von allen geteilt)
  const DOME = new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1, 1.12).translate(0, 0.175, 0.015);
  let kit = null;
  function fieldKit() {
    if (kit) return kit;
    const OLIVE = 0x4d523c, STRAP = 0x33372b, CLOTH = 0x6a6450, SKIN_FIELD = 0xc79a78;
    const build = (list) => {
      const meshes = list.map(([geometry, color, x, y, z, rx = 0, ry = 0, rz = 0]) => {
        const mesh = new THREE.Mesh(geometry, flat(color));
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, rz);
        mesh.updateMatrixWorld();
        return mesh;
      });
      return painted(meshes);
    };
    const head = build([
      [new THREE.IcosahedronGeometry(0.158, 2).scale(0.94, 1.08, 1), SKIN_FIELD, 0, 0.12, -0.03],
      [new THREE.CylinderGeometry(0.15, 0.165, 0.13, 10).scale(1, 1, 1.05), CLOTH, 0, 0.035, -0.03],     // Halstuch bis übers Kinn
      [B(0.036, 0.05, 0.04), SKIN_FIELD, 0, 0.105, -0.19, 0.25],                                          // Nase
      [cyl(0.204, 0.21, 0.035, 14).scale(1, 1, 1.12), STRAP, 0, 0.152, 0.015],                           // Helmrand
      [B(0.27, 0.085, 0.07), 0x202226, 0, 0.158, -0.175],                                                // Schutzbrille
      [B(0.1, 0.055, 0.02), 0x3d4b55, -0.063, 0.158, -0.208], [B(0.1, 0.055, 0.02), 0x3d4b55, 0.063, 0.158, -0.208],
      [B(0.05, 0.06, 0.03), 0x202226, 0, 0.265, -0.195, -0.35],                                          // Halter fürs Nachtsichtgerät
      ...[-0.196, 0.196].flatMap((x) => [[cyl(0.06, 0.06, 0.05, 10), 0x2a2d31, x, 0.12, 0.02, 0, 0, Math.PI / 2], [B(0.012, 0.14, 0.02), STRAP, x * 0.86, 0.03, -0.05, -0.35]])
    ]);
    const pouch = (x) => [[B(0.095, 0.14, 0.055), OLIVE, x, 0.17, -0.2, -0.06], [B(0.1, 0.04, 0.06), STRAP, x, 0.232, -0.203, -0.06]];
    const torso = build([
      [B(0.37, 0.29, 0.065), OLIVE, 0, 0.355, -0.205, -0.1],                                             // Plattenträger
      ...[0.3, 0.35, 0.4].map((y) => [B(0.34, 0.014, 0.07), STRAP, 0, y, -0.21 - (0.355 - y) * -0.1, -0.1]),
      ...[-0.108, 0, 0.108].flatMap(pouch),
      ...[-0.14, 0.14].map((x) => [B(0.07, 0.035, 0.42), OLIVE, x, 0.52, 0.0]),                          // Schultergurte
      [B(0.07, 0.13, 0.06), 0x202226, -0.2, 0.42, -0.2, -0.1], [cyl(0.006, 0.006, 0.2, 5), 0x17191e, -0.22, 0.56, -0.19],   // Funkgerät
      [B(0.35, 0.4, 0.15), OLIVE, 0, 0.32, 0.26], [B(0.24, 0.17, 0.07), 0x434834, 0, 0.23, 0.36], [B(0.37, 0.06, 0.17), STRAP, 0, 0.42, 0.26],   // Rucksack
      [cyl(0.062, 0.062, 0.38, 10), CLOTH, 0, 0.56, 0.26, 0, 0, Math.PI / 2],
      ...[-0.12, 0.12].map((x) => [cyl(0.066, 0.066, 0.025, 10), STRAP, x, 0.56, 0.26, 0, 0, Math.PI / 2])
    ]);
    return kit = { head, torso };
  }

  /** Ego-Modell ohne Hände und Glas, zu ein bis drei Meshes verschmolzen; die Farben stecken in den Ecken. */
  function heldGun(id, paint, sim) {
    const key = [id, paint, !!sim].join();
    if (held.has(key)) return held.get(key);
    const model = FPS.viewmodels[id](), { group } = model;
    group.userData.paint = paint ? FPS.attachments.PAINTS[paint].colors : null;
    FPS.viewmodelKit.tone(group, false, sim);
    if (model.animate) model.animate({ reload: 0, ammo: 1, sinceShot: 9, time: 0, dt: 0 });
    group.updateMatrixWorld(true);
    const kinds = new Map();   // Material des Ganzen → Teile
    const skip = (o) => { for (let p = o; p; p = p.parent) if (p.userData.hand || !p.visible) return true; return false; };
    group.traverse((o) => {
      if (!o.isMesh || o.material.isShaderMaterial || skip(o)) return;
      const { material } = o;
      const kind = material.customProgramCacheKey() === 'camo' ? material : material.isMeshBasicMaterial ? HELD_LIT : material.metalness > 0.3 ? HELD_METAL : HELD_MATT;
      kinds.set(kind, [...(kinds.get(kind) || []), o]);
    });
    const parts = [...kinds].map(([material, meshes]) => [painted(meshes), material]);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    const hands = {};   // wo rechte und linke Hand zufassen
    for (const o of group.children) if (o.userData.hand) hands[o.userData.hand.left ? 'left' : 'right'] = o.userData.hand.at;
    const gun = { parts, hands };
    held.set(key, gun);
    return gun;
  }

  // ---------- Arme ----------
  const DOWN = new THREE.Vector3(0, -1, 0);
  const GUN_AT = new THREE.Vector3(0.1, -0.12, -0.34);
  const GRIP = new THREE.Vector3(0.01, -0.1, 0.06), FORE = new THREE.Vector3(-0.01, -0.07, -0.25);
  const euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  const BELT = [euler(0.2, 0, 0.2), euler(0.9, 0, 0.15)];   // Oberarm, Unterarm: Griff zum Gürtel
  const UPPER = 0.28, LOWER = 0.27;

  /** Drehung von Ober- und Unterarm, damit die Hand von der Schulter aus nach hand reicht (so weit der Arm eben geht); Ellbogen nach unten außen. */
  function reach(shoulder, hand) {
    const way = hand.clone().sub(shoulder);
    const length = Math.min(way.length(), UPPER + LOWER - 0.005);
    way.normalize();
    const bend = Math.acos(clamp((UPPER * UPPER + length * length - LOWER * LOWER) / (2 * UPPER * length), -1, 1));
    const pole = new THREE.Vector3(Math.sign(shoulder.x) * 0.6, -1, 0.2);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const upper = way.clone().multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend));
    const lower = way.multiplyScalar(length).addScaledVector(upper, -UPPER).normalize();
    const arm = new THREE.Quaternion().setFromUnitVectors(DOWN, upper);
    return [arm, arm.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, lower))];
  }

  class Figure {
    /** color: Farbe (Hex). dummy: Übungsgegner ohne Waffe und Rucksack, mit Zielscheibe auf der Brust. */
    constructor(color, { dummy = false } = {}) {
      this.root = new THREE.Group();
      this.dummy = dummy;
      this.tint = [];    // Teile in Spielerfarbe
      this.glow = [];    // leuchtende Teile (Visier, Düsen)
      this.phase = 0;
      this.pose = { slide: 0, crouch: 0, air: 0, run: 0, kick: 0, prone: 0, lean: 0, twist: 0, back: 1, reload: 0, land: 0, busy: 0 };
      this.shot = 0;     // 1 nach einem Schuss, Treffer oder Waffenwechsel, klingt in animate() ab
      this.flinch = 0;
      this.swap = 0;
      this.time = Math.random() * 9;
      const main = flat(color);
      const dark = flat(DARK);
      const darker = flat(DARKER);
      const plate = flat(dummy ? 0xf5f6fa : PLATE);
      const light = flat(0x0f2a33, { emissive: dummy ? 0xff9a3d : 0x35e8ff, emissiveIntensity: 1.3 });
      const tinted = (mesh) => { this.tint.push(mesh); return mesh; };

      // Beine: Hüfte und Knie sind Gelenke
      this.hips = joint(this.root, 0, 0.9, 0);
      this.legs = [];
      this.knees = [];
      for (const x of [-0.14, 0.14]) {
        const leg = joint(this.hips, x, 0, 0);
        add(leg, cyl(0.115, 0.09, 0.44, 6), dark, 0, -0.21, 0);
        tinted(add(leg, B(0.1, 0.2, 0.05), main, x * 0.5, -0.17, -0.1));      // Oberschenkelplatte
        const knee = joint(leg, 0, -0.43, 0);
        add(knee, new THREE.IcosahedronGeometry(0.085, 0), plate, 0, 0, -0.045);
        add(knee, cyl(0.085, 0.07, 0.36, 6), darker, 0, -0.2, 0);
        tinted(add(knee, B(0.12, 0.24, 0.05), main, 0, -0.2, -0.075));        // Schienbeinschutz
        add(knee, B(0.15, 0.1, 0.3), darker, 0, -0.42, -0.05);                // Stiefel
        add(knee, B(0.16, 0.035, 0.32), light, 0, -0.455, -0.05);             // Leuchtsohle
        this.legs.push(leg);
        this.knees.push(knee);
      }
      add(this.hips, B(0.38, 0.16, 0.25), dark, 0, 0.04, 0);
      add(this.hips, B(0.42, 0.06, 0.28), darker, 0, 0.11, 0);
      for (const x of [-0.17, 0.17]) add(this.hips, B(0.1, 0.11, 0.08), plate, x, 0.07, -0.14);
      add(this.hips, B(0.08, 0.06, 0.03), light, 0, 0.11, -0.145);

      // Oberkörper
      this.torso = joint(this.hips, 0, 0.13, 0);
      add(this.torso, cyl(0.21, 0.19, 0.2, 6), darker, 0, 0.07, 0).scale.z = 0.75;
      tinted(add(this.torso, cyl(0.33, 0.22, 0.38, 6), main, 0, 0.32, 0)).scale.z = 0.72;
      add(this.torso, B(0.36, 0.2, 0.07), plate, 0, 0.36, -0.2, -0.12);
      add(this.torso, B(0.26, 0.09, 0.06), dark, 0, 0.2, -0.185, -0.1);
      if (dummy) {
        // Zielscheibe auf der Brust
        for (const [r, c, z] of [[0.12, 0xff4757, -0.243], [0.08, 0xf5f6fa, -0.25], [0.04, 0xff4757, -0.257]]) add(this.torso, cyl(r, r, 0.012, 12), flat(c), 0, 0.36, z, Math.PI / 2 - 0.12);
        add(this.torso, B(0.3, 0.3, 0.1), dark, 0, 0.32, 0.22);
      } else {
        add(this.torso, B(0.1, 0.05, 0.03), light, 0.09, 0.4, -0.24, -0.12);
        // Schubdüsen auf dem Rücken: daher der Doppelsprung
        this.back = [add(this.torso, B(0.3, 0.34, 0.12), dark, 0, 0.32, 0.24)];
        for (const x of [-0.12, 0.12]) {
          tinted(add(this.torso, cyl(0.075, 0.085, 0.36, 7), main, x, 0.3, 0.32));
          this.glow.push(add(this.torso, cyl(0.06, 0.04, 0.07, 7), light, x, 0.09, 0.32));
          this.back.push(...this.torso.children.slice(-2));
        }
      }
      add(this.torso, cyl(0.12, 0.17, 0.09, 7), darker, 0, 0.54, 0);

      // Kopf mit Helm und Visier
      this.head = joint(this.torso, 0, 0.56, 0);
      const skull = [
        add(this.head, new THREE.IcosahedronGeometry(0.15, 1), flat(SKIN), 0, 0.12, -0.03),
        tinted(add(this.head, new THREE.IcosahedronGeometry(0.215, 1), main, 0, 0.18, 0.02)),
        add(this.head, B(0.34, 0.12, 0.12), light, 0, 0.17, -0.155),
        add(this.head, B(0.37, 0.035, 0.14), darker, 0, 0.245, -0.15),
        add(this.head, B(0.2, 0.07, 0.08), darker, 0, 0.06, -0.155),
        add(this.head, B(0.07, 0.06, 0.34), plate, 0, 0.37, 0.03)
      ];
      this.glow.push(skull[2]);
      this.helmet = skull[1];
      this.civil = skull.slice();   // verschwindet unter der Feldausrüstung, ebenso der Rücken
      for (const x of [-0.21, 0.21]) skull.push(add(this.head, cyl(0.07, 0.07, 0.05, 7), dark, x, 0.17, 0.02, 0, 0, Math.PI / 2));
      for (const mesh of skull) mesh.userData.head = true;
      const belly = this.torso.children[0];
      this.hatSlot = joint(this.head, 0, 0.385, 0.02);
      this.hat = null;

      // Schultern, Arme und Waffe: kippen zusammen mit der Blickrichtung
      this.aim = joint(this.torso, 0, 0.44, 0);
      this.arms = [];
      this.elbows = [];
      for (const x of [-0.36, 0.36]) {
        const arm = joint(this.aim, x, 0.02, 0);
        tinted(add(arm, new THREE.IcosahedronGeometry(0.135, 0), main, Math.sign(x) * 0.02, 0.02, 0)).scale.set(1, 0.85, 1.1);
        add(arm, cyl(0.07, 0.06, 0.28, 6), dark, 0, -0.15, 0);
        const elbow = joint(arm, 0, -0.28, 0);
        tinted(add(elbow, cyl(0.075, 0.06, 0.22, 6), main, 0, -0.11, 0));
        add(elbow, B(0.1, 0.12, 0.11), darker, 0, -0.27, 0);
        this.arms.push(arm);
        this.elbows.push(elbow);
      }
      this.gun = null;
      if (!dummy) this.setGun('ar15');

      this.meshes = [];
      this.root.traverse((o) => { if (o.isMesh) this.meshes.push(o); });
      const muted = new Map([[light, flat(0x1c211c)], [plate, flat(0x5a5f4a)]]);
      this.fieldParts = this.meshes.filter((m) => muted.has(m.material)).map((m) => [m, m.material, muted.get(m.material)]);
      // Trefferzonen für REALISTIC: 1 Kopf, 2 Brust, 3 Arm, 4 Bein, 5 Bauch (Waffe und Hut haben keine)
      const zones = [[this.hips, 5], [this.torso, 2], [this.head, 1], ...this.legs.map((l) => [l, 4]), ...this.arms.map((a) => [a, 3])];
      for (const [group, zone] of zones) group.traverse((o) => { if (o.isMesh) o.userData.zone = zone; });
      belly.userData.zone = 5;
      if (this.gun) this.gun.traverse((o) => { delete o.userData.zone; });
    }

    /** Feldanzug (REALISTIC): kein Leuchten, keine weißen Platten, kein Hut. Tauscht Materialien, denn flat() teilt sie im ganzen Spiel. */
    setField(on) {
      if (on === !!this.field) return;
      this.field = on;
      for (const [mesh, normal, field] of this.fieldParts) mesh.material = on ? field : normal;
      this.hatSlot.visible = !on;
      if (this.dummy) return;
      if (!this.kit) {   // Treffer zählen weiter gegen die alten Teile, die Ausrüstung ist nur Schmuck
        const { head, torso } = fieldKit();
        const dome = add(this.head, DOME, this.helmet.material);
        this.kit = [add(this.head, head, HELD_MATT), add(this.torso, torso, HELD_MATT), dome];
        this.tint.push(dome);
        for (const mesh of this.kit) { mesh.raycast = () => {}; mesh.userData.shared = true; }
      }
      for (const mesh of this.kit) mesh.visible = on;
      for (const mesh of [...this.civil, ...this.back]) mesh.visible = !on;
    }

    setMain(material) {
      for (const mesh of this.tint) mesh.material = material;
    }

    clear(group) {
      if (!group) return;
      group.removeFromParent();
      group.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    }

    /** Taktische Lampe: Lichtkegel vor der Waffe (nur ansehen, beleuchtet nichts). */
    beam(on) {
      if (!on && !this.cone) return;
      if (!this.cone) {
        this.cone = new THREE.Group();
        const ray = new THREE.Mesh(BEAM, BEAM_MAT), lens = new THREE.Mesh(LENS, LENS_MAT);
        ray.raycast = lens.raycast = () => {};
        this.cone.position.set(GUN_AT.x, -0.14, -0.86);
        this.cone.add(ray, lens);
        this.aim.add(this.cone);
      }
      this.cone.visible = on;
    }

    /** paint: Anstrich aus dem Aufsatz-Menü (nur Kriegsmodi) */
    setGun(id, paint = null, sim = FPS.sim) {
      this.clear(this.gun);
      this.gunId = id;
      this.gunPaint = paint;
      this.swap = 1;
      this.gun = joint(this.aim, ...GUN_AT.toArray());
      let hands = {};
      if (Object.hasOwn(FPS.milsim.GUNS, id)) {
        const model = heldGun(id, paint, sim);
        hands = model.hands;
        for (const [geometry, material] of model.parts) add(this.gun, geometry, material).userData.shared = true;
      } else for (const [w, h, l, x, y, z, color, lit] of GUNS[id]) add(this.gun, B(w, h, l), flat(color, lit ? { emissive: color, emissiveIntensity: 0.9 } : undefined), x, y, z);
      if (paint) for (const mesh of this.gun.children) if (!mesh.userData.shared && !mesh.material.emissive.getHex() && FPS.viewmodelKit.painted(mesh)) mesh.material = FPS.viewmodelKit.camo(FPS.attachments.PAINTS[paint].colors, mesh.material);
      // beide Hände an die Waffe
      this.hold = [[0, hands.left || FORE], [1, hands.right || GRIP]].map(([i, at]) => {
        const pose = reach(this.arms[i].position, at.clone().add(GUN_AT));
        this.arms[i].quaternion.copy(pose[0]);
        this.elbows[i].quaternion.copy(pose[1]);
        return pose;
      });
    }

    /** Linke Hand beim Nachladen (0..1): holt ein Magazin am Gürtel und schiebt es ein, die Waffe kippt dazu. */
    handle(reload) {
      const fetch = reload * (0.5 + 0.5 * Math.sin(this.time * 4.6));
      this.arms[0].quaternion.slerpQuaternions(this.hold[0][0], BELT[0], fetch);
      this.elbows[0].quaternion.slerpQuaternions(this.hold[0][1], BELT[1], fetch);
      this.gun.rotation.set(reload * 0.2, 0, reload * 0.5);
      this.gun.position.z = GUN_AT.z + this.shot * 0.05;
    }

    setHat(id) {
      this.clear(this.hat);
      this.hatId = id;
      this.hat = joint(this.hatSlot, 0, 0, 0);
      for (const [geometry, color, x, y, z, rx = 0, ry = 0, rz = 0, emissive] of HATS[id].build()) add(this.hat, geometry, flat(color, emissive ? { emissive } : undefined), x, y, z, rx, ry, rz);
      this.hatSpin = HATS[id].spin || 0;
      this.hat.traverse((o) => { o.userData.ghost = true; });   // nur Schmuck, kein Trefferziel
    }

    /** Krone des Führenden (über dem Hut). */
    setCrown(on) {
      if (!this.crown) {
        if (!on) return;
        const gold = flat(0xffd32a, { emissive: 0x8a5a00, metalness: 0.5, roughness: 0.35 });
        this.crown = joint(this.head, 0, 0.95, 0);
        add(this.crown, cyl(0.19, 0.16, 0.1, 8), gold);
        for (let i = 0; i < 5; i++) add(this.crown, new THREE.ConeGeometry(0.045, 0.14, 4), gold, Math.cos(i * 1.2566) * 0.15, 0.1, Math.sin(i * 1.2566) * 0.15);
        this.crown.traverse((o) => { o.userData.ghost = true; });   // nur Schmuck, kein Trefferziel
      }
      this.crown.visible = on;
    }

    /**
     * Bewegung: speed in m/s, heading = Laufrichtung zum Blick (0 vorwärts, + nach links, ±π rückwärts), turn = Drehtempo (rad/s),
     * air/slide/crouch/reload als Wahrheitswerte, pitch = Blick hoch/runter, kick 1 → 0 zieht das rechte Bein hoch.
     */
    animate(dt, { speed = 0, heading = 0, turn = 0, air = false, slide = false, crouch = false, reload = false, pitch = 0, kick = 0, prone = false, lean = 0 }) {
      const p = this.pose;
      p.slide = damp(p.slide, slide ? 1 : 0, 12, dt);
      p.crouch = damp(p.crouch, crouch && !slide ? 1 : 0, 12, dt);
      if (p.air > 0.6 && !air) p.land = 1;
      p.air = damp(p.air, air && !slide ? 1 : 0, 9, dt);
      p.land = damp(p.land, 0, 7, dt);
      const shuffle = speed < 0.5 ? clamp((Math.abs(turn) - 0.8) / 4, 0, 0.3) : 0;   // tritt beim Drehen auf der Stelle nach
      p.run = damp(p.run, Math.max(shuffle, clamp(speed / 7, 0, 1.25)), 10, dt);
      p.kick = kick;
      p.reload = damp(p.reload, reload ? 1 : 0, 9, dt);
      // Beim Seitwärts- und Rückwärtslaufen drehen sich Hüfte und Beine in die Laufrichtung, der Oberkörper bleibt am Ziel
      const back = Math.cos(heading) < -0.2;
      const twist = speed > 0.5 && !prone && !slide ? clamp(back ? Math.atan2(-Math.sin(heading), -Math.cos(heading)) : heading, -1.1, 1.1) : 0;
      p.twist = damp(p.twist, twist, 9, dt);
      p.back = damp(p.back, back ? -1 : 1, 9, dt);
      this.time += dt;
      this.shot = damp(this.shot, 0, 16, dt);
      this.flinch = damp(this.flinch, 0, 8, dt);
      this.swap = damp(this.swap, 0, 7, dt);
      this.phase += dt * (Math.min(speed, 13) * (prone ? 5 : 1.35) + shuffle * 22) * p.back;
      const ground = (1 - p.slide) * (1 - p.air);
      const s = Math.sin(this.phase);
      const low = Math.max(p.slide, p.crouch);

      [s, -s].forEach((w, i) => {
        const lift = Math.max(0, i ? -Math.cos(this.phase) : Math.cos(this.phase));   // Knie hoch beim Vorschwingen
        let thigh = w * 0.75 * p.run * ground;
        let knee = -(0.12 + lift * 1.15 * p.run) * ground;
        thigh += p.air * (i ? 0.95 : 0.25) + p.slide * (i ? 1.45 : 1.1) + p.crouch * (1.05 + w * 0.2 * p.run);
        knee += -p.air * (i ? 1.35 : 0.75) - p.slide * (i ? 0.1 : 0.9) - p.crouch * 1.75;
        if (i === 1 && kick > 0) {
          thigh += (1.75 - thigh) * Math.min(1, kick * 2);
          knee += (-0.05 - knee) * Math.min(1, kick * 2);
        }
        this.legs[i].rotation.x = thigh;
        this.knees[i].rotation.x = knee;
      });
      const breath = Math.sin(this.time * 1.7) * (1 - Math.min(1, p.run)) * (1 - p.air);
      [0, 1].forEach((i) => { this.legs[i].rotation.x += p.land * 0.55; this.knees[i].rotation.x -= p.land * 1.05; });   // federt die Landung ab
      this.hips.position.y = 0.9 - low * (p.slide > p.crouch ? 0.62 : 0.36) + Math.abs(Math.cos(this.phase)) * 0.055 * p.run * ground - p.land * 0.14 + breath * 0.006;
      this.hips.rotation.y = p.twist;
      this.hips.rotation.z = -s * 0.05 * p.run * ground;
      this.torso.rotation.x = -0.2 * p.run * ground * p.back - 0.12 * p.air + p.slide * 0.5 - p.crouch * 0.2 + kick * 0.35 - p.land * 0.22 + breath * 0.018 + this.shot * 0.07 + this.flinch * 0.3;
      this.torso.rotation.y = s * 0.12 * p.run * ground - p.twist;
      const look = clamp(pitch, -1.2, 1.2);
      this.aim.rotation.x = look - this.torso.rotation.x + this.shot * 0.1 - this.swap * 0.7 - p.reload * 0.25;     // Waffe bleibt auf dem Ziel, egal wie der Körper kippt
      const facing = -this.torso.rotation.y - p.twist;
      this.aim.rotation.y = facing;
      this.aim.position.z = this.shot * 0.06;
      if (this.gun) this.handle(p.reload);
      this.head.rotation.x = clamp(look, -0.7, 0.7) - this.torso.rotation.x - p.reload * 0.3 + this.flinch * 0.25;
      this.head.rotation.y = facing;
      // Liegen und Lehnen (nur REALISTIC): Körper flach nach vorn, Waffe und Kopf bleiben auf dem Ziel
      p.prone = damp(p.prone, prone ? 1 : 0, 8, dt);
      p.lean = damp(p.lean, lean, 10, dt);
      this.hips.rotation.x = -p.prone * 1.5;
      this.hips.position.x = p.lean * 0.12;
      this.torso.rotation.z = -p.lean * 0.5 - this.hips.rotation.z + this.flinch * 0.18;
      if (p.prone > 0.01) {
        this.hips.position.y += (0.16 - this.hips.position.y) * p.prone;
        this.hips.position.z = p.prone * 0.45;
        this.torso.rotation.x *= 1 - p.prone;
        this.aim.rotation.x += p.prone * 1.5;
        this.head.rotation.x += p.prone * 1.4;
        // Kriechen: Becken schaukelt, ein Knie nach dem anderen wird seitlich angezogen
        const crawl = Math.min(1, speed / 0.6) * p.prone;
        this.hips.rotation.z = s * 0.12 * crawl;
        this.legs.forEach((leg, i) => { const pull = Math.max(0, i ? -s : s) * crawl; leg.rotation.x = leg.rotation.x * (1 - p.prone * 0.9) + pull * 0.25; leg.rotation.z = (i ? 1 : -1) * (0.22 * p.prone + pull * 0.75); });
        this.knees.forEach((knee, i) => { knee.rotation.x = knee.rotation.x * (1 - p.prone * 0.8) - Math.max(0, i ? -s : s) * crawl * 0.9; });
        this.aim.position.z += s * 0.05 * crawl;
      } else if (this.hips.position.z) {
        this.hips.position.z = 0;
        for (const leg of this.legs) leg.rotation.z = 0;
      }
      if (this.hatSpin) this.hat.rotation.y += dt * this.hatSpin * (1 + p.run * 5);
      if (this.crown) {
        this.crown.rotation.y += dt * 1.5;
        this.crown.position.y = 0.95 + Math.sin(this.phase * 0.2 + this.crown.rotation.y * 2) * 0.03;
      }
    }
  }

  const COLORS = [0xff4757, 0xff7a1a, 0xffd32a, 0x2ed573, 0x2fb3a8, 0x35b8ff, 0x3d6bff, 0xa55eea, 0xff5ce1, 0xf5f6fa, 0x8a5424, 0x3a404b];

  FPS.Figure = Figure;
  FPS.HATS = HATS;
  FPS.HAT_IDS = HAT_IDS;
  FPS.GUN_IDS = Object.keys(GUNS);
  FPS.FIGURE_GUNS = GUNS;
  FPS.PLAYER_COLORS = COLORS;
})();
