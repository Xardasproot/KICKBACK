// Startbildschirm: Hauptmenü (Name, Solo/Raum) → Waffenauswahl.
(() => {
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O und 1/I, damit man Codes vorlesen kann
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const cleanName = (text) => text.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16);
  const cleanCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  console.assert(cleanCode(' ab-1c2 ') === 'AB1C2' && cleanName('<b>Dan</b>') === 'bDanb' && randomCode().length === 5, 'menu helpers');

  // Das Menü trennt zwei Spiele: Movement-Shooter und Krieg (alle Modi mit real). Jede Map gehört zu einem davon.
  const isWar = (mode) => !!FPS.MODES[mode].real;
  const isWarMap = (id) => !!FPS.MAPS[id].sim || id === 'frontline' || id === 'valley';
  /** Passt diese Map zu diesem Modus? only: eigener Modus (Schießplatz), not: dafür ist kein Platz (Zug). */
  const fits = (mode, id) => {
    const { sim, only, not = [] } = FPS.MAPS[id];
    return mode === 'drill' ? only === 'drill' : isWarMap(id) === isWar(mode) && (!sim || !!FPS.MODES[mode].sim) && !only && !not.includes(mode);
  };
  console.assert(fits('dm', 'rush') && !fits('dm', 'frontline') && fits('conq', 'valley') && !fits('conq', 'city') && !fits('real', 'rush')
    && Object.entries(FPS.MODES).every(([id, mode]) => !mode.map || fits(id, mode.map)), 'menu: fits');
  const modeGroup = ({ real, solo, fun }) => (!real ? '' : solo ? 'ONLY VS BOTS' : fun ? 'PURE CHAOS' : 'BATTLES');

  // Einstellungen: das Menü baut daraus die Regler, Werte bleiben im Browser (localStorage 'kickback.<id>').
  // range: Schieberegler · toggle: Haken · options: Auswahlliste. apply(wert, sound) setzt den Wert im Spiel.
  const BASE_SENS = FPS.CONFIG.player.sensitivity;
  const times = (v) => `${v.toFixed(2)}×`;
  const SETTINGS = [
    { id: 'sens', label: 'Mouse sensitivity', range: [0.1, 3, 0.05], value: 1, show: times, apply: (v) => { FPS.CONFIG.player.sensitivity = BASE_SENS * v; } },
    { id: 'ads', label: 'Aim (ADS) sensitivity', range: [0.2, 1.5, 0.05], value: 1, show: times, apply: (v) => { FPS.CONFIG.player.adsSensitivity = v; } },
    { id: 'invert', label: 'Invert mouse Y', toggle: true, value: false, apply: (v) => { FPS.CONFIG.player.invertY = v; } },
    { id: 'fov', label: 'Field of view (FOV)', range: [60, 120, 1], value: FPS.CONFIG.camera.fov, show: (v) => `${v}°`, apply: (v) => { FPS.CONFIG.camera.fov = v; } },
    { id: 'volume', label: 'Volume', range: [0, 100, 5], value: 100, show: (v) => `${v}%`, apply: (v, { sound }) => sound.setVolume(v / 100) },
    { id: 'voice', label: 'Announcer voice', toggle: true, value: true, apply: (v, { sound }) => { sound.voice = v; } },
    { id: 'toggleAim', label: 'Toggle aim (instead of hold)', toggle: true, value: false, apply: (v, { input }) => { input.toggleAim = v; input.aim = false; } },
    { id: 'toggleCrouch', label: 'Toggle crouch', toggle: true, value: false, apply: (v, { input }) => { input.toggleCrouch = v; } },
    { id: 'quality', label: 'Resolution', value: '1', options: { 'Full': '1', 'High (75%)': '0.75', 'Medium (60%)': '0.6', 'Low (45%)': '0.45' }, apply: (v, { video }) => video({ scale: Number(v) }) },
    { id: 'shadows', label: 'Shadows', value: '3072', options: { High: '3072', Medium: '1536', Off: '0' }, apply: (v, { video }) => video({ shadows: Number(v) }) },
    { id: 'fps', label: 'Show FPS', toggle: true, value: false, apply: (v) => document.getElementById('fps').classList.toggle('hidden', !v) },
    { id: 'shake', label: 'Camera shake', range: [0, 100, 10], value: 100, show: (v) => `${v}%`, apply: (v) => { FPS.CONFIG.camera.shake = v / 100; } },
    {
      id: 'crosshair', label: 'Crosshair color', value: '#ffffff',
      options: { White: '#ffffff', Green: '#3dff7a', Yellow: '#ffd32a', Cyan: '#35e8ff', Pink: '#ff5ce1' },
      apply: (v) => document.getElementById('crosshair').style.setProperty('--ch-color', v)
    }
  ];

  /** Gespeicherten Wert lesen; alles Unpassende (alt, kaputt, außerhalb des Bereichs) fällt auf den Standard zurück. */
  function loadSetting(s) {
    let raw = null;
    try { raw = localStorage.getItem(`kickback.${s.id}`); } catch (err) { /* kein Speicher verfügbar */ }
    if (raw === null) return s.value;
    if (s.toggle) return raw === 'true';
    if (s.options) return Object.values(s.options).includes(raw) ? raw : s.value;
    const v = Number(raw);
    return Number.isFinite(v) && v >= s.range[0] && v <= s.range[1] ? v : s.value;
  }
  console.assert(loadSetting({ id: '__test', value: 7 }) === 7, 'loadSetting default');

  class Menu {
    constructor({ net, sound, input, video, onSelect, onStart, onMap, onMatch, onFit, onBots }) {
      this.net = net;
      net.onChange = () => this.info();
      this.root = document.getElementById('menu');
      this.home = document.getElementById('home');
      this.loadout = document.getElementById('loadout');
      this.homeHint = document.getElementById('home-hint');
      this.sessionInfo = document.getElementById('session-info');
      this.nameInput = document.getElementById('player-name');
      this.codeInput = document.getElementById('room-code');
      this.session = null;   // { mode: 'solo' | 'host' | 'join', name, room }
      this.busy = false;

      try { this.nameInput.value = localStorage.getItem('kickback.name') || ''; } catch (err) { /* kein Speicher verfügbar */ }
      this.codeInput.addEventListener('input', () => { this.codeInput.value = cleanCode(this.codeInput.value); });

      // Map-Auswahl: ein Knopf pro Map aus dem Pool, die Welt hinter dem Menü wechselt sofort mit.
      this.onMap = onMap;
      this.mapInfo = document.getElementById('map-info');
      // Kriegsmaps gibt es nur in der Lobby
      this.mapButtons = ['maps', 'lobby-maps'].flatMap((box) => Object.entries(FPS.MAPS).filter(([id]) => !isWarMap(id) || box === 'lobby-maps').map(([id, map]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.dataset.map = id;
        button.textContent = map.name;
        button.addEventListener('click', () => this.pickMap(id));
        document.getElementById(box).appendChild(button);
        return button;
      }));
      this.buildLook();
      let savedMap = null;
      try { savedMap = localStorage.getItem('kickback.map'); } catch (err) { /* kein Speicher verfügbar */ }
      this.homeMap = FPS.MAPS[savedMap] && !isWarMap(savedMap) ? savedMap : Object.keys(FPS.MAPS)[0];
      // Spielwahl (oben im Startmenü und in der Lobby): ergibt sich immer aus dem gewählten Modus
      this.gameButtons = [...this.root.querySelectorAll('[data-game]')];
      for (const button of this.gameButtons) {
        button.addEventListener('click', () => {
          const { game } = button.dataset;
          if ((game === 'war') === isWar(net.gameMode)) return;
          try { localStorage.setItem('kickback.game', game); } catch (err) { /* kein Speicher verfügbar */ }
          this.setMode(game === 'war' ? 'real' : 'dm');
        });
      }
      try { if (localStorage.getItem('kickback.game') === 'war') net.gameMode = 'real'; } catch (err) { /* kein Speicher verfügbar */ }
      this.pickMap(FPS.MODES[net.gameMode].map || this.homeMap, false);
      for (const button of this.home.querySelectorAll('[data-mode]')) {
        button.addEventListener('click', () => this.choose(button.dataset.mode));
      }
      document.getElementById('back').addEventListener('click', () => {
        if (this.session.mode !== 'solo') return this.screen('lobby');
        this.quit();
      });

      // Lobby: Spielerliste, Modus (wählt nur der Host), Start
      this.lobby = document.getElementById('lobby');
      this.lobbyInfo = document.getElementById('lobby-info');
      this.lobbyPlayers = document.getElementById('lobby-players');
      this.modeInfo = document.getElementById('mode-info');
      this.lobbyStart = document.getElementById('lobby-start');
      const modes = document.getElementById('modes');
      const groups = ['', 'BATTLES', 'ONLY VS BOTS', 'PURE CHAOS'];
      let group = '';
      this.modeButtons = Object.entries(FPS.MODES).sort(([, a], [, b]) => groups.indexOf(modeGroup(a)) - groups.indexOf(modeGroup(b))).map(([id, mode]) => {
        if (modeGroup(mode) !== group) {
          group = modeGroup(mode);
          const title = document.createElement('small');
          title.dataset.group = group;
          title.textContent = group;
          modes.appendChild(title);
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.dataset.mode = id;
        button.textContent = mode.name.replace('REALISTIC: ', '');
        button.addEventListener('click', () => this.setMode(id));
        modes.appendChild(button);
        return button;
      });
      this.ruleBoxes = Object.entries(FPS.RULES).map(([key, text]) => {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.dataset.rule = key;
        box.addEventListener('change', () => {
          this.net.rules = this.ruleBoxes.filter((b) => b.checked).map((b) => b.dataset.rule).join('');
          box.blur();
        });
        label.append(box, text);
        document.getElementById('rules').appendChild(label);
        return box;
      });
      // Einzelspieler: Anzahl und Stärke der Bots
      this.botField = document.getElementById('bot-field');
      this.botCount = document.getElementById('bot-count');
      this.botCount.max = FPS.MAX_BOTS;
      this.botLevel = document.getElementById('bot-level');
      for (const [id, level] of Object.entries(FPS.BOT_LEVELS)) this.botLevel.add(new Option(level.name, id, id === 'normal', id === 'normal'));
      this.setBots = () => {
        document.getElementById('bot-number').textContent = this.botCount.value;
        onBots(Number(this.botCount.value), this.botLevel.value);
      };
      this.botCount.addEventListener('input', this.setBots);
      for (const el of [this.botCount, this.botLevel]) el.addEventListener('change', () => { this.setBots(); el.blur(); });
      this.lobbyStart.addEventListener('click', () => onMatch(this.net.gameMode));
      document.getElementById('lobby-free').addEventListener('click', () => this.screen('loadout'));
      document.getElementById('lobby-leave').addEventListener('click', () => this.quit());

      this.startButton = document.getElementById('start');
      this.hint = document.getElementById('menu-hint');
      this.buildSimCards();
      this.cards = [...this.root.querySelectorAll('.card')];
      this.selected = null;
      this.side = 'pistol';   // Zweitwaffe im Modus REALISTIC
      try { if (FPS.milsim.SIDEARMS.includes(localStorage.getItem('kickback.sidearm'))) this.side = localStorage.getItem('kickback.sidearm'); } catch (err) { /* kein Speicher verfügbar */ }

      for (const card of this.cards) {
        card.addEventListener('click', () => {
          this.selected = card.dataset.weapon;
          this.cards.forEach((c) => c.classList.toggle('selected', c.dataset.weapon === card.dataset.weapon));
          this.startButton.disabled = false;
          this.startButton.textContent = 'CLICK & OPEN FIRE';
          this.hint.textContent = '';
          this.showParts(this.selected);
          onSelect(this.selected);
        });
      }
      this.onFit = onFit;
      this.parts = document.getElementById('parts');
      this.showParts('deagle');   // die Zweitwaffe ist immer dabei, auch bevor eine Hauptwaffe gewählt ist
      this.buildSettings({ sound, input, video });
      this.buildBinds();

      this.screen('home');
      this.startButton.addEventListener('click', () => {
        if (!this.selected) return;
        this.startButton.blur();   // sonst löst die Leertaste den Knopf erneut aus
        onStart(this.selected, this.session);
      });
    }

    /** Aufsätze der Waffe (Haupt- oder Zweitwaffe) zum Umschalten, daneben die geänderten Werte. */
    showParts(weapon) {
      const { SLOTS, PARTS, options, list, stats, apply, choose } = FPS.attachments;
      const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
      };
      const button = (text, on, click, title = '') => {
        const b = el('button', '', text);
        b.type = 'button';
        b.title = title;
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', click);
        return b;
      };
      const base = FPS.gun(weapon);
      const tabs = el('div', 'parts-tabs');
      const seconds = this.sim ? FPS.milsim.SIDEARMS : ['deagle'];
      for (const id of new Set([this.selected || seconds[0], ...seconds])) {
        const second = seconds.includes(id);
        tabs.append(button(`${second ? '2 · ' : '1 · '}${FPS.gun(id).name}${this.sim && id === this.side ? ' ✓' : ''}`, id === weapon, () => {
          if (this.sim && second) this.pickSide(id);
          this.showParts(id);
        }, this.sim ? FPS.gun(id).info : ''));
      }

      const slots = el('div', 'parts-slots');
      const active = list(weapon);
      for (const [slot, label] of Object.entries(SLOTS)) {
        const ids = options(weapon, slot);
        if (!ids.length) continue;
        const row = el('div', 'parts-row');
        const pick = (id) => () => {
          choose(weapon, slot, id);
          this.onFit(weapon);
          this.showParts(weapon);
        };
        row.append(el('span', '', label), button('NONE', !ids.some((id) => active.includes(id)), pick(null)),
          ...ids.map((id) => button(PARTS[id].name, active.includes(id), pick(id), PARTS[id].info)),
          el('small', '', active.filter((id) => ids.includes(id)).map((id) => PARTS[id].info).join('')));
        slots.append(row);
      }

      const table = el('div', 'parts-stats');
      const before = stats(base);
      stats(apply(base, active)).forEach(([name, value, unit, more], i) => {
        const change = value / before[i][1] - 1;
        const row = el('div', Math.abs(change) < 0.005 ? '' : (change > 0) === more ? 'good' : 'bad');
        row.append(el('span', '', name), el('b', '', `${Number(value.toFixed(value < 10 ? 2 : 0))}${unit}`),
          el('i', '', row.className ? `${change > 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}%` : ''));
        table.append(row);
      });
      this.parts.replaceChildren(tabs, slots, table);
    }

    /** Waffenkarten des Modus REALISTIC: Umriss aus den Teilen der Figurenwaffe, dazu Kaliber und Magazine. */
    buildSimCards() {
      this.simCards = document.createElement('div');
      this.simCards.className = 'cards war hidden';
      const el = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };
      const svg = (tag, attributes) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
      };
      for (const id of [...FPS.milsim.PRIMARIES, ...FPS.milsim.CRAZY]) {
        const gun = FPS.milsim.GUNS[id];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `card sim${gun.crazy ? ' crazy hidden' : ''}`;
        card.title = gun.info;
        card.dataset.weapon = id;
        const picture = svg('svg', { viewBox: '-0.85 -0.27 1.4 0.49', 'aria-hidden': 'true' });
        for (const [, h, l, , y, z] of FPS.FIGURE_GUNS[id]) picture.append(svg('rect', { x: z - l / 2, y: -y - h / 2, width: l, height: h }));
        const list = document.createElement('ul');
        const mags = gun.shells ? `${gun.magSize} + ${gun.mags}` : `${gun.mags} × ${gun.magSize}`;
        if (gun.caliber) list.append(el('li', gun.caliber));
        list.append( el('li', mags), el('li', gun.modes.join(' / ').toUpperCase()), el('li', `${gun.weight} kg`));
        card.append(picture, el('h2', gun.name), el('small', gun.kind), el('p', gun.info), list);
        this.simCards.append(card);
      }
      this.root.querySelector('.cards').after(this.simCards);
      // Rollen: gelten ab dem nächsten Leben
      this.roles = document.createElement('div');
      this.roles.className = 'maps roles hidden';
      this.roles.setAttribute('role', 'radiogroup');
      this.roles.setAttribute('aria-label', 'Role');
      const pickRole = (id) => {
        FPS.milsim.role = FPS.milsim.ROLES[id];
        for (const b of this.roles.children) b.setAttribute('aria-checked', String(b.dataset.role === id));
        try { localStorage.setItem('kickback.role', id); } catch (err) { /* kein Speicher verfügbar */ }
      };
      for (const { id, name, info } of Object.values(FPS.milsim.ROLES)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.dataset.role = id;
        const small = document.createElement('small');
        small.textContent = info;
        button.append(name, small);
        button.addEventListener('click', () => pickRole(id));
        this.roles.append(button);
      }
      let role = null;
      try { role = localStorage.getItem('kickback.role'); } catch (err) { /* kein Speicher verfügbar */ }
      pickRole(Object.hasOwn(FPS.milsim.ROLES, role || '') ? role : 'rifleman');
      this.simCards.after(this.roles);
      this.keysText = this.loadout.querySelector('.keys');
      this.simKeys = document.createElement('p');
      this.simKeys.className = 'keys hidden';
      this.keysText.after(this.simKeys);
    }

    /** Waffenauswahl für den Modus REALISTIC zeigen (oder wieder die normale); fun: MAYHEM mit allen Waffen. */
    setSim(on, fun = false) {
      for (const card of this.simCards.querySelectorAll('.crazy')) card.classList.toggle('hidden', !fun);
      this.sim = on;
      this.root.querySelector('.cards').classList.toggle('hidden', on);
      this.simCards.classList.toggle('hidden', !on);
      this.roles.classList.toggle('hidden', !on);
      this.keysText.classList.toggle('hidden', on);
      this.simKeys.classList.toggle('hidden', !on);
      const key = FPS.keys.name;
      this.simKeys.textContent = `${key('KeyC')} crouch · ${key('KeyZ')} prone · ${key('KeyQ')} / ${key('KeyE')} lean · ${key('ShiftLeft')} sprint, while aiming hold breath · ${key('KeyR')} reload, hold to check the magazine · ${key('KeyB')} fire mode · hold ${key('KeyH')} to bandage · ${key('KeyT')} report contact · ${key('KeyG')} grenade · ${key('KeyX')} smoke · ${key('KeyF')} machine gun, artillery, revive · 1 / 2 / wheel weapon · 3 – 5 support calls · 6 claymore · 7 drone · ${key('KeyL')} night vision (WHITEOUT) · ${key('KeyO')} squad orders · ${key('KeyM')} map · ${key('KeyN')} scoreboard. Supply crates refill magazines and bandages.`;
      const shown = this.selected && this.cards.some((c) => c.dataset.weapon === this.selected && c.classList.contains('sim') === on);
      if (this.selected && !shown) this.deselect();
      this.showParts(this.selected || (on ? this.side : 'deagle'));
    }

    pickSide(id) {
      this.side = id;
      try { localStorage.setItem('kickback.sidearm', id); } catch (err) { /* kein Speicher verfügbar */ }
    }

    deselect() {
      this.selected = null;
      this.cards.forEach((c) => c.classList.remove('selected'));
      this.startButton.disabled = true;
      this.startButton.textContent = 'Pick a weapon first';
    }

    /** Hut und Farbe: im Browser gemerkt, gehen mit jedem Positionspaket an die anderen. */
    buildLook() {
      const read = (key, max, fallback) => {
        let v = NaN;
        try { v = parseInt(localStorage.getItem(`kickback.${key}`), 10); } catch (err) { /* kein Speicher verfügbar */ }
        return v >= 0 && v < max ? v : fallback;
      };
      this.hat = read('hat', FPS.HAT_IDS.length, 0);
      this.color = read('color', FPS.PLAYER_COLORS.length, Math.floor(Math.random() * FPS.PLAYER_COLORS.length));
      const select = document.getElementById('hat');
      FPS.HAT_IDS.forEach((id, i) => select.add(new Option(FPS.HATS[id].name, String(i))));
      select.value = String(this.hat);
      select.addEventListener('change', () => { this.hat = Number(select.value); select.blur(); this.applyLook(true); });
      this.colorButtons = FPS.PLAYER_COLORS.map((color, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.setAttribute('aria-label', `Color ${i + 1}`);
        button.style.background = `#${color.toString(16).padStart(6, '0')}`;
        button.addEventListener('click', () => { this.color = i; this.applyLook(true); });
        document.getElementById('colors').appendChild(button);
        return button;
      });
    }

    applyLook(save = false) {
      this.colorButtons.forEach((b, i) => b.setAttribute('aria-checked', String(i === this.color)));
      if (save) {
        try {
          localStorage.setItem('kickback.hat', this.hat);
          localStorage.setItem('kickback.color', this.color);
        } catch (err) { /* kein Speicher verfügbar */ }
      }
      if (this.onLook) this.onLook(this.hat, this.color);
    }

    /** Modus wählen und, wenn nötig, eine passende Map dazu. */
    setMode(id) {
      this.net.gameMode = id;
      const { map } = FPS.MODES[id];
      if (!this.running && !(FPS.MAPS[this.map].sim && fits(id, this.map))) {
        if (map) this.pickMap(map, false);   // dafür ist die Map gebaut, andere bleiben wählbar
        else if (!fits(id, this.map)) this.pickMap(this.homeMap, false);
      }
      this.info();
    }

    /** Markiert die Map im Menü und lädt sie (save = Auswahl im Browser merken). Wird auch aufgerufen, wenn der Host die Map vorgibt. */
    pickMap(id, save = true) {
      this.map = id;
      if (!isWarMap(id)) this.homeMap = id; else save = false;
      for (const b of this.mapButtons) b.setAttribute('aria-checked', String(b.dataset.map === id));
      this.mapInfo.textContent = FPS.MAPS[id].info;
      if (save) {
        try { localStorage.setItem('kickback.map', id); } catch (err) { /* kein Speicher verfügbar */ }
      }
      this.onMap(id);
      this.info();
    }

    async choose(mode) {
      if (this.busy) return;
      const name = cleanName(this.nameInput.value) || 'Player';
      this.nameInput.value = name;
      try { localStorage.setItem('kickback.name', name); } catch (err) { /* kein Speicher verfügbar */ }

      let room = null;
      if (mode === 'host') room = randomCode();
      if (mode === 'join') {
        room = cleanCode(this.codeInput.value);
        if (room.length !== 5) {
          this.homeHint.textContent = 'Please enter a 5-character room code.';
          this.codeInput.focus();
          return;
        }
      }
      if (mode !== 'bots' && FPS.MODES[this.net.gameMode].solo) this.setMode('real');   // ohne Bots geht das nicht
      this.session = { mode, name, room };
      if (mode === 'bots') this.net.startLocal(name);
      else if (mode !== 'solo') {
        this.busy = true;
        this.homeHint.textContent = 'Connecting …';
        try {
          await this.net.connect(this.session);
        } catch (err) {
          this.net.leave();
          this.homeHint.textContent = err.message;
          return;
        } finally {
          this.busy = false;
        }
      }
      this.onMap(this.map);   // neu laden: Spawnpunkt hängt davon ab, ob man Host oder Gast ist
      if (mode === 'bots') this.setBots();
      this.screen(mode === 'solo' ? 'loadout' : 'lobby');
      this.info();
    }

    info() {
      const { mode, name, room } = this.session || {};
      const war = isWar(this.net.gameMode);
      this.root.classList.toggle('war', war);
      for (const b of this.gameButtons) {
        b.setAttribute('aria-checked', String((b.dataset.game === 'war') === war));
        b.disabled = mode === 'join' || !!this.running;
      }
      if (!mode) return void this.mapButtons.forEach((b) => { b.disabled = false; b.classList.remove('hidden'); });
      const error = this.net.lastError ? ` · ${this.net.lastError}` : '';
      const map = FPS.MAPS[this.map].name;
      this.sessionInfo.textContent = mode === 'solo'
        ? `${name} · SOLO · ${map} – pick your weapon.`
        : mode === 'bots' ? `${name} · VS ${this.net.count - 1} BOTS · ${map} – pick your weapon.`
        : `${name} · ROOM ${room}${mode === 'host' ? ' (Host – share the code)' : ''} · ${map} · ${this.net.count} ${this.net.count === 1 ? 'player' : 'players'}${error}`;
      if (mode === 'solo') return void this.mapButtons.forEach((b) => { b.disabled = false; });

      const local = mode === 'bots';
      const host = mode === 'host' || local;
      this.botField.classList.toggle('hidden', !local);
      this.botCount.disabled = this.botLevel.disabled = !!this.running;
      document.getElementById('lobby-free').classList.toggle('hidden', local);
      this.lobbyInfo.textContent = local ? `SOLO VS BOTS · ${map}` : `ROOM ${room}${host ? ' – share the code' : ''} · ${map}${error}`;
      this.lobbyPlayers.replaceChildren(...[`${name} (you)`, ...[...this.net.remotes.values()].map((r) => r.name)].map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      document.querySelector('[data-group="ONLY VS BOTS"]').classList.toggle('hidden', !local || !war);
      for (const title of document.querySelectorAll('[data-group]:not([data-group="ONLY VS BOTS"])')) title.classList.toggle('hidden', !war);
      for (const b of this.modeButtons) {
        b.classList.toggle('hidden', isWar(b.dataset.mode) !== war || (!!FPS.MODES[b.dataset.mode].solo && !local));
        b.setAttribute('aria-checked', String(b.dataset.mode === this.net.gameMode));
        b.disabled = !host;
      }
      for (const b of this.mapButtons) {
        b.disabled = !host || this.running;   // laufendes Match: Map bleibt
        b.classList.toggle('hidden', !fits(this.net.gameMode, b.dataset.map));
      }
      for (const box of this.ruleBoxes) {
        box.checked = this.net.rules.includes(box.dataset.rule);
        box.disabled = !host;
        if ('nf'.includes(box.dataset.rule)) box.parentElement.classList.toggle('hidden', !FPS.MODES[this.net.gameMode].sim);
      }
      this.modeInfo.textContent = FPS.MODES[this.net.gameMode].info + (host ? '' : ' · Waiting for the host to start …');
      this.lobbyStart.classList.toggle('hidden', !host);
    }

    /** Match läuft (oder nicht mehr): verbotene Waffen sperren (allowed), aus der Lobby direkt zur Waffenwahl. */
    setMatch(running, allowed = () => true) {
      this.running = running;
      this.info();
      for (const card of this.cards) card.disabled = !allowed(card.dataset.weapon);
      if (this.selected && !allowed(this.selected)) this.deselect();
      if (running && !this.lobby.classList.contains('hidden')) this.screen('loadout');
    }

    /** Raum verlassen, zurück ins Startmenü. */
    quit(text = '') {
      this.net.leave();
      this.session = null;
      this.setMatch(false);
      if (!fits(this.net.gameMode, this.map)) this.setMode(this.net.gameMode);
      this.screen('home');
      this.homeHint.textContent = text;
    }

    screen(which) {
      if (which === 'settings') this.returnTo = ['home', 'lobby', 'loadout'].find((name) => !this[name].classList.contains('hidden')) || 'home';
      this.home.classList.toggle('hidden', which !== 'home');
      if (which === 'home') document.getElementById('career').textContent = FPS.career.summary();
      this.lobby.classList.toggle('hidden', which !== 'lobby');
      this.loadout.classList.toggle('hidden', which !== 'loadout');
      this.settings.classList.toggle('hidden', which !== 'settings');
      this.homeHint.textContent = '';
      this.hint.textContent = '';
    }

    /** Baut die Einstellungs-Seite aus SETTINGS und wendet die gespeicherten Werte sofort an. */
    buildSettings(parts) {
      this.settings = document.getElementById('settings');
      const list = document.getElementById('settings-list');
      const controls = SETTINGS.map((s) => {
        const row = document.createElement('label');
        const name = document.createElement('span');
        name.textContent = s.label;
        let input;
        if (s.options) {
          input = document.createElement('select');
          for (const [text, value] of Object.entries(s.options)) input.add(new Option(text, value));
        } else {
          input = document.createElement('input');
          input.type = s.toggle ? 'checkbox' : 'range';
          if (s.range) [input.min, input.max, input.step] = s.range;
        }
        const out = document.createElement('output');
        row.append(name, input, out);
        list.appendChild(row);

        const set = (value, save) => {
          if (s.toggle) input.checked = value; else input.value = value;
          out.textContent = s.show ? s.show(value) : '';
          s.apply(value, parts);
          if (save) {
            try { localStorage.setItem(`kickback.${s.id}`, String(value)); } catch (err) { /* kein Speicher verfügbar */ }
          }
        };
        const read = () => (s.toggle ? input.checked : s.options ? input.value : Number(input.value));
        input.addEventListener(s.range ? 'input' : 'change', () => set(read(), true));
        input.addEventListener('change', () => input.blur());   // sonst steuern Leertaste/Pfeile im Spiel noch den Regler
        set(loadSetting(s), false);
        return { s, set };
      });

      document.getElementById('settings-reset').addEventListener('click', () => controls.forEach(({ s, set }) => set(s.value, true)));
      document.getElementById('settings-back').addEventListener('click', () => this.screen(this.returnTo));
      for (const button of this.root.querySelectorAll('[data-open-settings]')) button.addEventListener('click', () => this.screen('settings'));
    }

    /** Tastenliste: Knopf anklicken, neue Taste (oder Maustaste 3–5) drücken. ESC bricht ab. */
    buildBinds() {
      const box = document.getElementById('binds');
      const { BINDS, bind, name, reset } = FPS.keys;
      let waiting = null;
      const draw = () => {
        waiting = null;
        for (const button of box.querySelectorAll('button')) button.textContent = name(button.dataset.action);
      };
      for (const [action, text] of Object.entries(BINDS)) {
        const row = document.createElement('div');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.action = action;
        button.setAttribute('aria-label', `Change key: ${text}`);
        button.addEventListener('click', () => { draw(); waiting = action; button.textContent = 'PRESS A KEY'; button.blur(); });
        row.append(document.createTextNode(text), button);
        box.append(row);
      }
      const take = (e, code) => {
        if (!waiting) return;
        e.preventDefault();
        e.stopPropagation();
        if (code !== 'Escape' && code !== 'Tab' && code !== 'Enter') bind(waiting, code);
        draw();
      };
      window.addEventListener('keydown', (e) => take(e, e.code), true);
      window.addEventListener('mousedown', (e) => { if (e.button === 1 || e.button > 2) take(e, `Mouse${e.button}`); }, true);
      document.getElementById('binds-reset').addEventListener('click', () => { reset(); draw(); });
      document.querySelectorAll('[data-open-settings]').forEach((b) => b.addEventListener('click', draw));   // Tastaturlayout ist beim Start noch unbekannt
      draw();
    }

    show(visible) {
      this.root.classList.toggle('hidden', !visible);
      if (visible) this.hint.textContent = '';
    }

    message(text) {
      this.hint.textContent = text;
    }
  }

  FPS.Menu = Menu;
})();
