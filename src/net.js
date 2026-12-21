// Multiplayer-Grundgerüst: Peer-to-Peer über WebRTC (PeerJS), der Host verteilt alles weiter.
// Synchronisiert nur Position, Blickrichtung und Namen – Treffer und Schaden laufen noch lokal.
(() => {
  const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const SEND_RATE = 1 / 15;   // Sekunden zwischen zwei Positionspaketen
  const TIMEOUT = 5;          // Sekunden ohne Paket → Mitspieler gilt als weg
  const roomId = (code) => `kickback-room-${code}`;

  let peerjsLoading = null;
  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    peerjsLoading = peerjsLoading || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = PEERJS_URL;
      script.onload = resolve;
      script.onerror = () => { peerjsLoading = null; reject(new Error('Could not load PeerJS (no internet?)')); };
      document.head.appendChild(script);
    });
    return peerjsLoading;
  }

  // Namensschild über dem Kopf.
  function nameSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 34px Bahnschrift, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeText(text, 128, 32);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, 128, 32);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
    sprite.scale.set(1.6, 0.4, 1);
    sprite.position.y = 2.25;
    return sprite;
  }

  function avatar(name, id) {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const color = new THREE.Color().setHSL((hash % 360) / 360, 0.65, 0.55);
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.45), FPS.util.flat(color));
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), FPS.util.flat(0xf1c9a5));
    head.position.y = 1.7;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), FPS.util.flat(0x101722));
    visor.position.set(0, 1.74, -0.23);   // Blickrichtung -Z, wie die Kamera
    for (const mesh of [body, head, visor]) {
      mesh.castShadow = true;
      group.add(mesh);
    }
    group.add(nameSprite(name));
    // Waffe in der Hand (Länge und Farbe je nach Waffe, siehe GUNS) – Index 4, Kopf/Visier bleiben 1/2
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1), new THREE.MeshStandardMaterial({ color: 0x22262e, flatShading: true }));   // eigenes Material: util.flat teilt Materialien
    gun.position.set(0.32, 1.15, -0.3);
    gun.castShadow = true;
    group.add(gun);
    return group;
  }

  // Aussehen der Waffe am Mitspieler: [Länge, Farbe]
  const GUNS = { ar15: [0.75, 0x22262e], sniper: [1.15, 0x4b5d3a], rail: [1, 0x35e8ff], nova: [0.9, 0xb48cff], ragnarok: [1.1, 0xff3b1f] };
  function showGun(group, weapon) {
    const [length, color] = GUNS[weapon];
    const gun = group.children[4];
    gun.scale.z = length;
    gun.position.z = -0.1 - length / 2;
    gun.material.color.setHex(color);
  }

  class Net {
    constructor(scene, player) {
      this.scene = scene;
      this.player = player;
      this.peer = null;
      this.links = new Map();     // peerId → DataConnection (Host: alle Clients, Client: nur der Host)
      this.remotes = new Map();   // Spieler-ID → { group, name, target, yaw, seen }
      this.session = null;
      this.sender = 0;            // setInterval statt Spielschleife: läuft auch in Hintergrund-Tabs (ca. 1×/s) weiter
      this.onChange = null;       // () => {} wenn Spieler kommen/gehen oder die Verbindung abbricht
      this.lastError = '';
      this.map = null;            // aktuelle Map-ID; der Host schickt sie mit, Gäste übernehmen sie
      this.onMap = null;          // (id) => {} wenn der Host eine andere Map spielt
      this.gameMode = 'dm';       // in der Lobby gewählter Spielmodus; der Host schickt ihn mit
      this.rules = '';            // Party-Regeln als Buchstaben (FPS.RULES), ebenfalls vom Host
      this.score = 0;             // eigene Punkte im Match, gehen mit jedem Positionspaket raus
      this.weapon = 'ar15';       // eigene Waffe, damit die anderen sie an der Figur sehen
      this.onEvent = null;        // (id, msg) => {} für Match-Nachrichten (hit, died, start, end)
      this.onJoin = null;         // (id) => {} wenn ein neuer Mitspieler auftaucht
    }

    /** Match-Nachricht an alle (Gäste schicken sie an den Host, der verteilt sie weiter). */
    event(msg) {
      if (this.peer) this.broadcast({ ...msg, id: this.peer.id });
    }

    /** Treffbare Teile der Mitspieler (ohne Namensschild: Sprites brauchen beim Raycast eine Kamera). */
    hittables() {
      const list = [];
      for (const remote of this.remotes.values()) remote.group.traverse((o) => { if (o.isMesh && !o.userData.xray) list.push(o); });   // Wallhack-Silhouette ist kein Ziel
      return list;
    }

    get count() { return this.remotes.size + 1; }

    // Verbindet für 'host' bzw. 'join'. Wirft einen Fehler mit deutscher Meldung, wenn es nicht klappt.
    async connect(session) {
      this.leave();
      this.session = session;
      await loadPeerJS();
      const isHost = session.mode === 'host';
      const peer = new window.Peer(isHost ? roomId(session.room) : undefined);
      this.peer = peer;

      await new Promise((resolve, reject) => {
        const fail = (err) => {
          const messages = {
            'unavailable-id': 'This room code is already taken – please create a new one.',
            'peer-unavailable': `Room ${session.room} not found.`,
            network: 'No connection to the matchmaking server.',
            'server-error': 'Matchmaking server unreachable.'
          };
          reject(new Error(messages[err.type] || `Connection error (${err.type || err.message})`));
        };
        peer.on('error', fail);
        peer.on('open', () => {
          if (isHost) {
            peer.on('connection', (conn) => this.attach(conn));
            resolve();
            return;
          }
          const conn = peer.connect(roomId(session.room), { reliable: false });
          conn.on('open', () => { this.attach(conn); resolve(); });
          setTimeout(() => fail({ type: 'peer-unavailable' }), 8000);   // kein Fehler-Event bei manchen Netzen
        });
      });
      // Nach dem Verbinden: Fehler nur noch melden, nicht mehr werfen.
      peer.off('error');
      peer.on('error', (err) => this.report(`Network error: ${err.type}`));
      // Vermittlungsserver weg → neu anmelden; laufende Verbindungen bleiben. Nicht nach leave(), sonst lebt der Raum weiter.
      peer.on('disconnected', () => { if (this.peer === peer) peer.reconnect(); });
      this.sender = setInterval(() => this.send(), SEND_RATE * 1000);
    }

    send() {
      const p = this.player.position;
      const host = this.session.mode === 'host';
      this.broadcast({ id: this.peer.id, name: this.session.name, p: [p.x, p.y, p.z, this.player.yaw], s: this.score, w: this.weapon, c: this.player.crouchBlend > 0.5 ? 1 : 0, m: host ? this.map : undefined, g: host ? this.gameMode : undefined, r: host ? this.rules : undefined });
    }

    attach(conn) {
      this.links.set(conn.peer, conn);
      conn.on('data', (msg) => this.receive(conn.peer, msg));
      conn.on('close', () => {
        this.links.delete(conn.peer);
        if (this.session && this.session.mode === 'join') {
          this.report('Lost connection to the host.');
          this.clearRemotes();
        } else {
          this.drop(conn.peer);
          this.broadcast({ id: conn.peer, gone: true });
        }
      });
    }

    receive(from, msg) {
      // trust boundary: Daten kommen von fremden Browsern – nur erwartete Felder und Typen übernehmen.
      if (!msg || typeof msg !== 'object' || !this.peer) return;   // !peer: Nachzügler nach leave()
      const isHost = this.session && this.session.mode === 'host';
      // Der Host stempelt die Absender-ID selbst, damit niemand fremde Figuren steuert.
      const id = isHost ? from : String(msg.id || '');
      if (!id || id === this.peer.id) return;
      if (typeof msg.e === 'string') {
        // Start und Ende eines Matches nur vom Host; der stempelt weitergeleitete Nachrichten mit der echten Absender-ID.
        const hostOnly = msg.e === 'start' || msg.e === 'end';
        if (hostOnly && (isHost || id !== roomId(this.session.room))) return;
        if (this.onEvent) this.onEvent(id, msg);
        if (isHost) this.broadcast({ id, e: msg.e, to: msg.to, d: msg.d, by: msg.by, k: msg.k, a: msg.a, w: msg.w, n: msg.n, p: msg.p }, from);
        return;
      }
      // Map und Modus nur vom Host übernehmen (Gäste reden nur mit dem Host, und der leitet kein m/g weiter).
      if (!isHost && typeof msg.m === 'string' && msg.m !== this.map && FPS.MAPS && Object.hasOwn(FPS.MAPS, msg.m) && this.onMap) this.onMap(msg.m);
      const rulesOk = typeof msg.r === 'string' && /^[blih]{0,4}$/.test(msg.r);
      if (!isHost && ((typeof msg.g === 'string' && msg.g !== this.gameMode && FPS.MODES && Object.hasOwn(FPS.MODES, msg.g)) || (rulesOk && msg.r !== this.rules))) {
        if (Object.hasOwn(FPS.MODES, msg.g)) this.gameMode = msg.g;
        if (rulesOk) this.rules = msg.r;
        if (this.onChange) this.onChange();
      }
      if (msg.gone) {
        this.drop(id);
      } else if (Array.isArray(msg.p) && msg.p.length === 4 && msg.p.every(Number.isFinite)) {
        this.place(id, String(msg.name || 'Player').slice(0, 16), msg.p, Number.isInteger(msg.s) && msg.s >= 0 && msg.s < 1000 ? msg.s : 0);
        const remote = this.remotes.get(id);
        if (Object.hasOwn(GUNS, msg.w) && remote.weapon !== msg.w) showGun(remote.group, remote.weapon = msg.w);
        remote.group.scale.y = msg.c === 1 ? 0.7 : 1;   // geduckt / Slide
      } else {
        return;
      }
      if (isHost) {
        const { m, g, r, ...rest } = msg;   // nur der Host selbst darf Map, Modus und Regeln vorgeben
        this.broadcast({ ...rest, id }, from);
      }
    }

    place(id, name, [x, y, z, yaw], score = 0) {
      let remote = this.remotes.get(id);
      if (!remote) {
        remote = { group: avatar(name, id), name, target: new THREE.Vector3(x, y, z), yaw, seen: 0 };
        remote.group.traverse((o) => { o.userData.remote = id; });
        remote.group.children[1].userData.head = remote.group.children[2].userData.head = true;   // Kopf und Visier
        remote.group.position.set(x, y, z);
        this.scene.add(remote.group);
        this.remotes.set(id, remote);
        if (this.onChange) this.onChange();
        if (this.onJoin) this.onJoin(id);
      }
      remote.score = score;
      // Großer Sprung (Respawn) → sofort hin statt quer durch die Map gleiten
      if (remote.group.position.distanceTo(remote.target.set(x, y, z)) > 8) remote.group.position.copy(remote.target);
      remote.yaw = yaw;
      remote.seen = 0;
    }

    drop(id) {
      const remote = this.remotes.get(id);
      if (!remote) return;
      this.scene.remove(remote.group);
      remote.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
      this.remotes.delete(id);
      if (this.onChange) this.onChange();
    }

    clearRemotes() {
      for (const id of [...this.remotes.keys()]) this.drop(id);
    }

    broadcast(msg, except = null) {
      for (const [id, conn] of this.links) {
        if (id !== except && conn.open) conn.send(msg);
      }
    }

    report(text) {
      this.lastError = text;
      if (this.onChange) this.onChange();
    }

    // Jeden Frame: Mitspieler weich nachziehen.
    update(dt) {
      const blend = 1 - Math.exp(-12 * dt);
      for (const [id, remote] of this.remotes) {
        remote.seen += dt;
        if (remote.seen > TIMEOUT) { this.drop(id); continue; }
        remote.group.position.lerp(remote.target, blend);
        // kürzester Weg zum Zielwinkel
        const diff = Math.atan2(Math.sin(remote.yaw - remote.group.rotation.y), Math.cos(remote.yaw - remote.group.rotation.y));
        remote.group.rotation.y += diff * blend;
        // Hupe: Pirouette mit kleinem Hüpfer (der Hüpfer wird jeden Frame neu aufgesetzt, nicht aufaddiert)
        remote.group.position.y -= remote.hop || 0;
        remote.spin = Math.max(0, (remote.spin || 0) - dt);
        remote.hop = Math.sin(remote.spin * Math.PI) * 0.6;
        remote.group.position.y += remote.hop;
        remote.group.rotation.y += dt * 14 * remote.spin;
      }
    }

    leave() {
      clearInterval(this.sender);
      this.clearRemotes();
      for (const conn of this.links.values()) conn.close();
      this.links.clear();
      const peer = this.peer;
      this.peer = null;   // zuerst, damit der 'disconnected'-Handler beim destroy() nicht neu verbindet
      if (peer) peer.destroy();
      this.session = null;
      this.lastError = '';
    }
  }

  // Selbsttest der Eingangsprüfung: nur das gültige Paket darf eine Figur erzeugen.
  {
    const net = new Net({ add() {}, remove() {} }, null);
    net.peer = { id: 'me' };
    net.session = { mode: 'host' };
    net.receive('a', { p: [1, 2, 'x', 0] });
    net.receive('b', { p: [NaN, 0, 0, 0] });
    net.receive('c', { p: [1, 2, 3] });
    net.receive('d', 'broken');
    net.receive('e', { p: [1, 2, 3, 0.5], name: 'X'.repeat(50) });
    console.assert(net.remotes.size === 1 && net.remotes.has('e'), 'net: input validation');
    net.clearRemotes();
    // Gast übernimmt nur gültige Map-IDs vom Host.
    const maps = [];
    net.session = { mode: 'join' };
    net.onMap = (id) => maps.push(id);
    net.receive('h', { id: 'h', p: [0, 0, 0, 0], m: 'nope' });
    net.receive('h', { id: 'h', p: [0, 0, 0, 0], m: 'toString' });
    net.receive('h', { id: 'h', p: [0, 0, 0, 0], m: 'test' });
    console.assert(maps.length === 1 && maps[0] === 'test', 'net: map validation');
    net.clearRemotes();
    // Match-Start/-Ende nur vom Host; Treffer kommen durch.
    const events = [];
    net.onEvent = (id, msg) => events.push(`${id}:${msg.e}`);
    net.session = { mode: 'join', room: 'ABCDE' };
    net.receive('x', { id: 'guest', e: 'start', g: 'dm' });
    net.receive('x', { id: roomId('ABCDE'), e: 'start', g: 'dm' });
    net.receive('x', { id: 'guest', e: 'hit', to: 'me', d: 26 });
    net.session = { mode: 'host', room: 'ABCDE' };
    net.receive('guest', { e: 'end', w: 'cheater' });
    console.assert(events.join() === `${roomId('ABCDE')}:start,guest:hit`, 'net: host-only events');
  }

  FPS.Net = Net;
})();
