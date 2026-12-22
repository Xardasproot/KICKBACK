// Wegweiser in den Stollen von COLD SUMMIT: hängen quer im Gang, beidseitig beschriftet. Alle zusammen sind ein Mesh mit einer Textur.
(() => {
  const { G1, G2 } = FPS.summitPlan;
  const WIDE = 2.7, HIGH = 0.46, PX = 768, ROW = 128;

  // [x, z, Ebene, dx, dz, Text für den, der in Richtung (dx, dz) läuft, Text für die Gegenrichtung]. Die andere Berghälfte ist um 180° gedreht, die Pfeile passen dort genauso.
  const SIGNS = [
    [0, 74.5, 0, 0, -1, '↑ FORTRESS HALL', '↑ VALLEY'],
    [-12.5, 57, 0, 0, -1, '← BARRACKS   ↑ HALL', '↑ VALLEY'],
    [-12.5, 48, 0, 0, 1, '↑ VALLEY   BARRACKS →', '↑ HALL'],
    [0, 26, 0, 0, -1, '↑ FORTRESS HALL', '← HOSPITAL   ↑ VALLEY'],
    [-80, 88, 0, 0, -1, '↑ HALL · GALLERY', '↑ VALLEY'],
    [-67.5, 61.5, 0, 0, -1, '↑ HALL · GALLERY   BARRACKS →', '↑ VALLEY'],
    [-67.5, 51, 0, 0, -1, '← GALLERY   ↑ HALL', '← BARRACKS   ↑ VALLEY'],
    [75, 88, 0, 0, -1, '↑ HALL · DEPOT', '↑ VALLEY'],
    [72.5, 32, 0, 0, -1, '← GALLERY   ↑ HALL · DEPOT', '↑ VALLEY'],
    [72.5, 12, 0, 0, 1, '↑ VALLEY   GALLERY →', '← HALL   DEPOT →'],
    [25, 0, 0, 1, 0, '↑ DEPOT · GENERATOR', '↑ FORTRESS HALL'],
    [79, 0, 0, 1, 0, '↑ DEPOT · GENERATOR', '← VALLEY   ↑ HALL'],
    [113, 0, 0, 1, 0, '↑ GENERATOR', '↑ DEPOT · HALL'],
    [171, -5, 0, 1, 0, '↑ GENERATOR', '↑ DEPOT · HALL'],
    [210, 84, 0, 0, -1, '↑ GENERATOR', '↑ VALLEY'],
    [55, 66, G1, 0, 1, '← UPPER GALLERY   HALL →', '↑ TUNNELS'],
    [-5, 64, G1, 0, -1, '↑ HALL BALCONY', '↑ CASEMATES'],
    [-90, 12.5, G1, 1, 0, 'UPPER GALLERY · CASEMATES →', '↑ TUNNELS'],
    [-80, 27, G1, 0, -1, '← TUNNELS   UPPER GALLERY →', '↑ CASEMATES'],
    [80, 27, G1, 0, -1, '← UPPER GALLERY', '↑ CASEMATES'],
    [-39, 22.5, G2, 1, 0, '↑ SUMMIT   BATTERY →', '↑ GALLERY'],
    [41, 22.5, G2, -1, 0, '← CASEMATE   ↑ SUMMIT', '↑ GALLERY']
  ];

  let texture = null;
  const rows = [...new Set(SIGNS.flatMap((s) => [s[5], s[6]]))];

  function draw() {
    const canvas = document.createElement('canvas');
    canvas.width = PX; canvas.height = ROW * rows.length;
    const pen = canvas.getContext('2d');
    rows.forEach((text, i) => {
      const y = i * ROW;
      pen.fillStyle = '#26333b'; pen.fillRect(0, y, PX, ROW);
      pen.strokeStyle = '#e8c65a'; pen.lineWidth = 7; pen.strokeRect(7, y + 7, PX - 14, ROW - 14);
      pen.fillStyle = '#f3eedd'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      let size = 62;
      do pen.font = `bold ${size -= 2}px Bahnschrift, "Arial Narrow", sans-serif`; while (pen.measureText(text).width > PX - 56);
      pen.fillText(text, PX / 2, y + ROW / 2 + 3);
    });
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
  }

  FPS.summitSigns = (w) => {
    if (!texture) draw();
    const position = [], normal = [], uv = [], index = [];
    for (const s of [1, -1]) for (const [x, z, y, dx, dz, front, back] of SIGNS) {
      const cx = x * s, cz = z * s, cave = w.space.cave(cx, cz, y + 1), top = Math.min(cave ? cave.top : y + 4, y + 5) - 0.36;
      console.assert(cave, 'summit-signs: sign inside the rock', x, z, y);
      const [sx, sz] = dx ? [0.09, WIDE] : [WIDE, 0.09];
      w.box(cx, top - HIGH - 0.03, cz, sx, HIGH + 0.06, sz, 0x24272b, { solid: false, collide: false });
      for (const [text, e] of [[front, 1], [back, -1]]) {   // e = 1: für den, der in Richtung d läuft, also mit Vorderseite gegen d
        const fx = dx * s * e, fz = dz * s * e, base = position.length / 3, row = rows.indexOf(text);
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const side = (u - 0.5) * WIDE;
          position.push(cx - fx * 0.055 - fz * side, top - HIGH + v * HIGH, cz - fz * 0.055 + fx * side);
          normal.push(-fx, 0, -fz);
          uv.push(u, 1 - (row + 1 - v) / rows.length);
        }
        index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    w.root.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.22 })));
  };
})();
