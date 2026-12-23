// Multiplayer-Grundgerüst: Peer-to-Peer über WebRTC (PeerJS), der Host verteilt alles weiter.
// Synchronisiert nur Position, Blickrichtung und Namen – Treffer und Schaden laufen noch lokal.
(() => {
  const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const SEND_RATE = 1 / 15;   // Sekunden zwischen zwei Positionspaketen
  const TIMEOUT = 5;          // Sekunden ohne Paket → Mitspieler gilt als weg
  const roomId = (code) => `kickback-room-${code}`;

  /** Bots tragen feste IDs (bots.js), echte Spieler die zufällige von PeerJS. */
  FPS.isBot = (id) => /^bot\d+$/.test(id);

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
    sprite.position.y = 2.75;
    return sprite;
  }

  /** Farbe ohne eigene Wahl: fest aus der Spieler-ID. */
  function hashColor(id) {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return hash % FPS.PLAYER_COLORS.length;
  }

  /** Figur, Waffe, Hut und Farbe eines Mitspielers auf den Stand des Pakets bringen. */
  function dress(remote, id, { w, h, o, k }) {
    const figure = remote.figure;
    const gun = FPS.GUN_IDS.includes(w) ? w : remote.weapon;
    const paint = typeof k === 'string' && Object.hasOwn(FPS.attachments.PAINTS, k) ? k : null;
    const hat = FPS.HAT_IDS[Number.isInteger(h) ? h : 0] || 'none';
    const color = Number.isInteger(o) && FPS.PLAYER_COLORS[o] !== undefined ? o : hashColor(id);
    if (gun === remote.weapon && paint === (remote.paint || null) && hat === remote.hat && color === remote.color) return;
    if (gun !== remote.weapon || paint !== (remote.paint || null)) figure.setGun(remote.weapon = gun, remote.paint = paint);
    if (hat !== remote.hat) figure.setHat(remote.hat = hat);
    if (color !== remote.color) figure.setMain(remote.mainMat = FPS.util.flat(FPS.PLAYER_COLORS[remote.color = color]));
    remote.wantMat = null;   // Match setzt danach die Teamfarbe neu
    remote.group.traverse((x) => { x.userData.remote = id; });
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
      this.hat = 0;               // Hut (Index in FPS.HAT_IDS) und Farbe (Index in FPS.PLAYER_COLORS, -1 = automatisch)
      this.color = -1;
      this.onEvent = null;        // (id, msg) => {} für Match-Nachrichten (hit, died, start, end)
      this.onSend = null;         // (msg) => {} eigene Nachrichten, für die Bots
      this.onGuest = null;        // (id, msg) => {} Host: Nachrichten der Gäste, ebenfalls für die Bots
      this.onBeat = null;         // () => {} läuft mit jedem Positionspaket, auch im Hintergrund-Tab
      this.onJoin = null;         // (id) => {} wenn ein neuer Mitspieler auftaucht
      this.onDrop = null;         // (id, Punkte) => {} wenn einer geht
    }

    /** Match-Nachricht an alle (Gäste schicken sie an den Host, der verteilt sie weiter). */
    event(msg) {
      if (this.peer) this.broadcast({ ...msg, id: this.peer.id });
      if (this.onSend) this.onSend(msg);
    }

    /** Raum ohne Netz: man ist selbst der Host, die Mitspieler sind Bots (bots.js speist sie über receive() ein). */
    startLocal(name) {
      this.leave();
      this.session = { mode: 'host', name, room: null, local: true };
      this.peer = { id: 'me', destroy() {} };
    }

    /** Treffbare Teile der Mitspieler (ohne Namensschild: Sprites brauchen beim Raycast eine Kamera). */
    hittables(wanted = () => true) {
      const list = [];
      for (const [id, remote] of this.remotes) if (!remote.stowed && wanted(id)) remote.group.traverse((o) => { if (o.isMesh && !o.userData.xray && !o.userData.ghost) list.push(o); });   // Wallhack-Silhouette, Hut und Krone sind kein Ziel
      return list;
    }

    /** Echte Spieler im Raum, ohne Bots. */
    get count() { return [...this.remotes.keys()].filter((id) => !FPS.isBot(id)).length + 1; }

    /** Dieser Rechner ist der Host (auch allein gegen Bots) und rechnet damit die Bots. */
    get hosting() { return !!this.session && this.session.mode === 'host'; }

    // Verbindet für 'host' bzw. 'join'. Wirft einen Fehler mit deutscher Meldung, wenn es nicht klappt.
    async connect(session) {
      this.leave();
      this.session = session;
      await loadPeerJS();
      const isHost = session.mode === 'host';
      const peer = new window.Peer(isHost ? roomId(session.room) : undefined, { config: { iceServers: FPS.CONFIG.iceServers } });
      this.peer = peer;

      await new Promise((resolve, reject) => {
        const fail = (err) => {
          const messages = {
            'unavailable-id': 'This room code is already taken – please create a new one.',
            'peer-unavailable': `Room ${session.room} not found.`,
            blocked: 'Room found, but a network blocks the connection. Try the same Wi-Fi or a phone hotspot.',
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
          // Einen falschen Code meldet der Vermittlungsserver selbst (nach etwa 5 s); alles andere heißt: kein Weg zum Host
          conn.on('error', () => fail({ type: 'blocked' }));
          setTimeout(() => fail({ type: 'blocked' }), 15000);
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
      if (this.onBeat) this.onBeat();
      const p = this.player.position;
      const pl = this.player;
      const pose = pl.prone ? 4 : pl.sliding ? 2 : pl.crouchBlend > 0.5 ? 1 : !pl.onGround ? 3 : 0;   // Haltung der Figur
      const host = this.session.mode === 'host';
      this.broadcast({ id: this.peer.id, name: this.session.name, p: [p.x, p.y, p.z, this.player.yaw], s: this.score, w: this.weapon, k: this.paint, c: pose + (pl.torch ? 8 : 0), l: pl.lean ? Math.round(pl.lean * 100) / 100 : undefined, f: this.loading ? 1 : undefined, u: Math.round(pl.pitch * 100) / 100, h: this.hat, o: this.color, m: host ? this.map : undefined, g: host ? this.gameMode : undefined, r: host ? this.rules : undefined });
    }

    attach(conn) {
      if (FPS.isBot(conn.peer)) return conn.close();   // trust boundary: niemand gibt sich als Bot aus
      this.links.set(conn.peer, conn);
      conn.on('data', (msg) => this.receive(conn.peer, msg));
      conn.on('close', () => {
        if (this.links.get(conn.peer) !== conn) return;   // selbst gegangen (leave)
        this.links.delete(conn.peer);
        if (this.session && this.session.mode === 'join') {
          this.clearRemotes();
          if (this.onLost) this.onLost();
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
        const hostOnly = ['start', 'end', 'bomb', 'boom', 'flag', 'vh', 'broke', 'chaos', 'infect', 'round', 'convoy', 'bridge', 'toys'].includes(msg.e);
        if (hostOnly && (isHost || id !== roomId(this.session.room))) return;
        if (this.onEvent) this.onEvent(id, msg);
        if (isHost && this.onGuest) this.onGuest(id, msg);
        if (isHost) this.broadcast({ id, e: msg.e, to: msg.to, d: msg.d, by: msg.by, k: msg.k, a: msg.a, w: msg.w, n: msg.n, p: msg.p }, from);
        return;
      }
      // Map und Modus nur vom Host übernehmen (Gäste reden nur mit dem Host, und der leitet kein m/g weiter).
      if (!isHost && typeof msg.m === 'string' && msg.m !== this.map && FPS.MAPS && Object.hasOwn(FPS.MAPS, msg.m) && this.onMap) this.onMap(msg.m);
      const rulesOk = typeof msg.r === 'string' && /^[blihcnf]{0,7}$/.test(msg.r);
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
        dress(remote, id, msg);
        remote.pose = msg.c & 7;
        remote.figure.beam((msg.c & 8) > 0);   // Lampe an der Waffe
        remote.lean = Number.isFinite(msg.l) ? FPS.util.clamp(msg.l, -1, 1) : 0;
        remote.pitch = Number.isFinite(msg.u) ? msg.u : 0;
        remote.loading = msg.f === 1;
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
        const figure = new FPS.Figure(FPS.PLAYER_COLORS[hashColor(id)]);
        const tag = nameSprite(name);
        figure.root.add(tag);
        remote = { group: figure.root, tag, figure, name, target: new THREE.Vector3(x, y, z), last: new THREE.Vector3(x, y, z), speed: 0, kick: 0, yaw, seen: 0 };
        dress(remote, id, {});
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
      if (this.onDrop) this.onDrop(id, remote.score);
      this.scene.remove(remote.group);
      remote.group.traverse((o) => {
        if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); }   // Farben teilen sich alle Figuren (util.flat)
        else if (o.geometry) o.geometry.dispose();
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
        // Laufanimation aus dem sichtbaren Tempo
        const at = remote.group.position;
        const mx = at.x - remote.last.x, mz = at.z - remote.last.z;
        const moved = dt > 0 ? Math.hypot(mx, mz) / dt : 0;
        if (moved > 0.4) remote.heading = Math.atan2(-mx, -mz) - remote.group.rotation.y;
        remote.speed = moved > 60 ? 0 : FPS.util.damp(remote.speed, moved, 12, dt);
        remote.last.copy(at);
        remote.kick = Math.max(0, remote.kick - dt * 2.6);
        remote.figure.animate(dt, { speed: remote.skis ? 0 : remote.speed, heading: Math.atan2(Math.sin(remote.heading || 0), Math.cos(remote.heading || 0)), turn: diff * 12, reload: remote.loading, air: remote.pose === 3, slide: remote.pose === 2, crouch: remote.pose === 1 || (remote.skis && remote.speed > 5), pitch: remote.pitch || 0, kick: remote.kick, prone: remote.pose === 4, lean: remote.lean });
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
      const links = [...this.links.values()];
      this.links.clear();
      for (const conn of links) conn.close();
      const peer = this.peer;
      this.peer = null;   // zuerst, damit der 'disconnected'-Handler beim destroy() nicht neu verbindet
      if (peer) peer.destroy();
      this.session = null;
      this.lastError = '';
    }
  }

  FPS.hashColor = hashColor;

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
