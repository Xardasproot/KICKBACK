// Startbildschirm: Hauptmenü (Name, Solo/Raum) → Waffenauswahl.
(() => {
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O und 1/I, damit man Codes vorlesen kann
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const cleanName = (text) => text.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16);
  const cleanCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  console.assert(cleanCode(' ab-1c2 ') === 'AB1C2' && cleanName('<b>Dan</b>') === 'bDanb' && randomCode().length === 5, 'menu helpers');

  // Das Menü trennt zwei Spiele: Movement-Shooter und Krieg (alle Modi mit real). Jede Map gehört zu einem davon.
  const isWar = (mode) => !!FPS.MODES[mode].real;
  const STARS = ['frontline', 'summit'];   // Hauptmaps der Kriegssimulation; die letzte steht in der Liste ganz oben
  const isWarMap = (id) => !!FPS.MAPS[id].sim || id === 'frontline' || id === 'valley';
  /** Passt diese Map zu diesem Modus? only: eigener Modus (Schießplatz), not: dafür ist kein Platz (Zug). */
  const fits = (mode, id) => {
    const { sim, only, flags, not = [] } = FPS.MAPS[id];
    return mode === 'drill' ? only === 'drill' : isWarMap(id) === isWar(mode) && (!sim || !!flags || !!FPS.MODES[mode].sim) && !only && !not.includes(mode);
  };
  console.assert(fits('dm', 'rush') && !fits('dm', 'frontline') && fits('conq', 'valley') && fits('conq', 'summit') && !fits('convoy', 'summit') && !fits('conq', 'city') && !fits('real', 'rush')
    && Object.entries(FPS.MODES).every(([id, mode]) => !mode.map || fits(id, mode.map)), 'menu: fits');
  // Kurzbeschreibung auf den Modus-Knöpfen der Kriegssimulation
  const MODE_TAGS = {
    real: 'Red vs Blue, 20 minutes', conq: 'Capture flags, drive tanks', brk: 'Attack or hold, sector by sector', convoy: 'Escort or stop the truck',
    elim: 'Rounds without respawn', sab: 'Plant or defuse the charge', wave: 'Survive 8 waves', dead: '10 waves of zombies',
    drill: 'Try every weapon in peace', mad: 'All weapons, crazy events', race: 'New weapon every third kill'
  };
  // Waffen der Kriegssimulation nach Art, damit nie alle auf einmal zu sehen sind
  const GUN_GROUPS = {
    RIFLES: ['ar15', 'ak', 'famas', 'scar', 'val', 'stg', 'garand'], SMGS: ['smg', 'p90', 'mp40', 'thompson', 'ppsh'],
    SNIPERS: ['dmr', 'svd', 'sniper', 'amr', 'kar'], 'MACHINE GUNS': ['lmg', 'pkm', 'mg42', 'bar'],
    SHOTGUNS: ['pump', 'aa12'], SPECIAL: ['crossbow', 'm79', 'rocket'], CRAZY: FPS.milsim.CRAZY
  };
  const gunGroup = (id) => Object.keys(GUN_GROUPS).find((group) => GUN_GROUPS[group].includes(id));
  console.assert(FPS.milsim.PRIMARIES.every((id) => gunGroup(id) && gunGroup(id) !== 'CRAZY') && Object.keys(FPS.MODES).every((id) => isWar(id) === id in MODE_TAGS), 'menu: war tables');
  const make = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  };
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
    constructor({ net, sound, input, video, onSelect, onStart, onMap, onMatch, onStop, onFit, onBots, onGear, note }) {
      this.net = net;
      net.onChange = () => this.info();
      this.root = document.getElementById('menu');
      this.pick = document.getElementById('pick');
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
      this.lobbyMapInfo = document.getElementById('lobby-map-info');
      // Kriegsmaps gibt es nur in der Lobby
      this.mapButtons = ['maps', 'lobby-maps'].flatMap((box) => Object.entries(FPS.MAPS).sort(([a], [b]) => STARS.indexOf(b) - STARS.indexOf(a)).filter(([id]) => !isWarMap(id) || box === 'lobby-maps').map(([id, map]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.dataset.map = id;
        button.textContent = STARS.includes(id) ? `★ ${map.name} ★` : map.name;
        button.addEventListener('click', () => this.patient(id, () => this.pickMap(id)));
        document.getElementById(box).appendChild(button);
        return button;
      }));
      this.buildLook();
      let savedMap = null;
      try { savedMap = localStorage.getItem('kickback.map'); } catch (err) { /* kein Speicher verfügbar */ }
      this.homeMap = FPS.MAPS[savedMap] && !isWarMap(savedMap) ? savedMap : Object.keys(FPS.MAPS)[0];
      // Spielwahl auf der Startseite: welches Spiel läuft, ergibt sich danach immer aus dem gewählten Modus
      for (const button of this.pick.querySelectorAll('[data-game]')) {
        button.addEventListener('click', () => {
          const war = button.dataset.game === 'war';
          if (war !== isWar(net.gameMode)) this.setMode(war ? 'real' : 'dm');
          this.screen('home');
        });
      }
      document.getElementById('home-back').addEventListener('click', () => this.screen('pick'));
      this.switchButton = document.getElementById('lobby-switch');
      this.switchButton.addEventListener('click', () => this.setMode(isWar(net.gameMode) ? 'dm' : 'real'));
      this.pickMap(this.homeMap, false);
      for (const card of this.home.querySelectorAll('.feature')) {   // ohne Umweg zur Ausrüstung
        const [mode, map] = card.dataset.play.split(' ');
        card.addEventListener('click', () => this.patient(map, async () => {
          this.setMode(mode);
          this.pickMap(map, false);
          await this.choose('bots');
          onMatch(mode);
        }));
      }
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
      const order = Object.keys(MODE_TAGS);   // schon nach Gruppen sortiert, die Movement-Modi (-1) davor
      let group = '';
      this.modeButtons = Object.entries(FPS.MODES).sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([id, mode]) => {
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
        button.textContent = mode.name;
        if (mode.real) button.append(make('small', '', MODE_TAGS[id]));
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
      // Anzahl und Stärke der Bots: allein mindestens einer, im Raum mit Freunden stellt der Host freiwillig welche dazu
      this.botCounts = { bots: 5, host: 0 };
      this.botField = document.getElementById('bot-field');
      this.botCount = document.getElementById('bot-count');
      this.botCount.max = FPS.MAX_BOTS;
      this.botLevel = document.getElementById('bot-level');
      for (const [id, level] of Object.entries(FPS.BOT_LEVELS)) this.botLevel.add(new Option(level.name, id, id === 'normal', id === 'normal'));
      this.setBots = () => {
        document.getElementById('bot-number').textContent = this.botCounts[this.session.mode] = this.botCount.value;
        onBots(Number(this.botCount.value), this.botLevel.value);
      };
      this.botCount.addEventListener('input', this.setBots);
      for (const el of [this.botCount, this.botLevel]) el.addEventListener('change', () => { this.setBots(); el.blur(); });
      this.lobbyStart.addEventListener('click', () => onMatch(this.net.gameMode));
      this.lobbyFree = document.getElementById('lobby-free');
      this.lobbyFree.addEventListener('click', () => this.screen('loadout'));
      this.lobbyStop = document.getElementById('lobby-stop');
      this.lobbyStop.addEventListener('click', onStop);
      document.getElementById('lobby-leave').addEventListener('click', () => this.quit());

      this.startButton = document.getElementById('start');
      this.hint = document.getElementById('menu-hint');
      this.selected = null;
      this.side = 'pistol';   // Zweitwaffe im Modus REALISTIC
      this.parts = document.getElementById('parts');
      try { if (FPS.milsim.SIDEARMS.includes(localStorage.getItem('kickback.sidearm'))) this.side = localStorage.getItem('kickback.sidearm'); } catch (err) { /* kein Speicher verfügbar */ }

      this.buildGear();
      this.cards = [...this.root.querySelectorAll('.card:not(.side)')];
      this.onSelect = onSelect;
      this.onGear = onGear;      // Zweitwaffe oder Rolle gewählt
      this.note = note;          // Hinweis, wenn die Wahl erst im nächsten Leben gilt
      this.gearNote = document.getElementById('gear-note');
      for (const card of this.cards) card.addEventListener('click', () => this.select(card.dataset.weapon));
      this.onFit = onFit;
      this.showParts('deagle');   // die Zweitwaffe ist immer dabei, auch bevor eine Hauptwaffe gewählt ist
      this.buildSettings({ sound, input, video });
      this.buildBinds();

      this.screen('pick');
      this.startButton.addEventListener('click', () => {
        if (!this.selected) return;
        this.startButton.blur();   // sonst löst die Leertaste den Knopf erneut aus
        onStart(this.selected, this.session);
      });
    }

    /** Aufsätze der Waffe (Haupt- oder Zweitwaffe): pro Platz eine Spalte mit Karten, darunter die Werte als Balken. */
    showParts(weapon) {
      const { SLOTS, PARTS, PAINTS, options, list, stats, changes, apply, choose, paint, paintable } = FPS.attachments;
      const button = (className, on, click, ...content) => {
        const b = make('button', className);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(on));
        b.append(...content);
        b.addEventListener('click', click);
        return b;
      };
      const base = FPS.gun(weapon);
      const active = list(weapon);
      const fit = (...picks) => () => {
        for (const [slot, id] of picks) choose(weapon, slot, id);
        this.onFit(weapon);
        this.showParts(weapon);
        this.drawGuns(weapon);
      };

      const head = make('div', 'parts-head');
      const second = this.sim ? this.side : 'deagle';
      for (const id of new Set([this.selected || second, second])) {
        const n = list(id).length;
        head.append(button('', id === weapon, () => this.showParts(id), `${id === second ? '2 · ' : '1 · '}${FPS.gun(id).name}`, make('small', '', n ? `${n} fitted` : 'standard')));
      }
      const clear = button('parts-clear', false, fit(...Object.keys(SLOTS).map((slot) => [slot, null])), 'REMOVE ALL');
      clear.disabled = !active.length;
      head.append(clear);
      const picture = make('canvas', 'gun-picture');   // große Ansicht mit allen Aufsätzen
      if (this.sim) this.pictures.order(weapon, picture); else picture.hidden = true;

      const slots = make('div', 'parts-slots');
      for (const [slot, label] of Object.entries(SLOTS)) {
        const ids = options(weapon, slot);
        if (!ids.length) continue;
        const column = make('div');
        column.append(make('h3', '', label), button('', !ids.some((id) => active.includes(id)), fit([slot, null]), 'STANDARD'));
        for (const id of ids) {
          const list = changes(base, apply(base, [id]));
          if (PARTS[id].plus) list.unshift([PARTS[id].plus, true]);
          if (PARTS[id].minus) list.push([PARTS[id].minus, false]);
          const card = button('', active.includes(id), fit([slot, id]), PARTS[id].name, ...list.map(([text, good]) => make('small', good ? 'good' : 'bad', text)));
          card.title = PARTS[id].info;
          column.append(card);
        }
        slots.append(column);
      }

      const paints = make('div', 'parts-paints');   // Anstrich: nur Optik, keine Werte
      if (paintable(weapon)) {
        paints.append(make('h3', '', 'PAINT'), button('', !paint(weapon), fit(['paint', null]), 'FACTORY'));
        for (const [id, { name, colors }] of Object.entries(PAINTS)) {
          const swatch = make('i');
          const [a, b, c] = colors.map((v) => `#${v.toString(16).padStart(6, '0')}`);
          swatch.style.background = `linear-gradient(115deg, ${a} 40%, ${b} 40% 70%, ${c} 70%)`;
          paints.append(button('', paint(weapon) === id, fit(['paint', id]), swatch, name));
        }
      }

      // Balken: die Mitte ist die Waffe ohne Aufsätze, nach rechts wird es besser
      const table = make('div', 'parts-stats');
      const before = stats(base);
      stats(apply(base, active)).forEach(([name, value, unit, more], i) => {
        const change = value / before[i][1] - 1;
        const same = Math.abs(change) < 0.005;
        const good = (change > 0) === more;
        const row = make('div', same ? '' : good ? 'good' : 'bad');
        const bar = make('span', 'parts-bar');
        const fill = make('u');
        const width = same ? 0 : Math.min(50, Math.abs(change) * 80);
        fill.style.cssText = `width:${width}%;left:${good ? 50 : 50 - width}%`;
        bar.append(fill);
        row.append(make('span', '', name), bar, make('b', '', value > 9999 ? '∞' : `${Number(value.toFixed(value < 10 ? 2 : 0))}${unit}`),
          make('i', '', same ? '' : `${change > 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}%`));
        table.append(row);
      });
      this.parts.replaceChildren(head, picture, paints, slots, table);
      this.drawGear();
    }

    /** Ausrüstung in Reitern: Waffen, Aufsätze, Tasten; in der Kriegssimulation dazu Waffen nach Art, Zweitwaffe, Rolle. */
    buildGear() {
      this.pictures = new FPS.GunPictures();
      /** Waffenkarte: Bild der Waffe (malt drawGuns), dazu Kaliber und Magazine. */
      const gunCard = (id, className) => {
        const gun = FPS.milsim.GUNS[id];
        const card = make('button', `card sim ${className}`);
        card.type = 'button';
        card.dataset.weapon = id;
        const picture = make('canvas', 'gun-picture');
        picture.setAttribute('aria-hidden', 'true');
        const list = make('ul');
        const mags = gun.shells ? `${gun.magSize} + ${gun.mags}` : `${gun.mags} × ${gun.magSize}`;
        if (gun.caliber) list.append(make('li', '', gun.caliber));
        list.append(make('li', '', mags), make('li', '', gun.modes.join(' / ').toUpperCase()), make('li', '', `${gun.weight} kg`));
        card.append(picture, make('h2', '', gun.name), make('small', '', gun.kind), make('p', '', gun.info), list);
        return card;
      };
      const choice = (text, pick, info = '') => {
        const button = make('button', '', text);
        button.type = 'button';
        button.setAttribute('role', 'radio');
        if (info) button.append(make('small', '', info));
        button.addEventListener('click', pick);
        return button;
      };
      const panel = (name, className, label = '') => {
        const node = make('div', className);
        node.dataset.panel = name;
        if (label) {
          node.setAttribute('role', 'radiogroup');
          node.setAttribute('aria-label', label);
        }
        return node;
      };

      this.gearTabs = panel('', 'gear-tabs', 'Equipment');
      this.gunGroups = panel('weapon', 'maps gun-groups war-only hidden', 'Weapon type');
      for (const group of Object.keys(GUN_GROUPS)) this.gunGroups.append(choice(group, () => this.showGroup(group)));
      this.simCards = panel('weapon', 'cards war hidden');
      for (const id of FPS.milsim.PRIMARIES) this.simCards.append(gunCard(id, ''));
      for (const id of FPS.milsim.CRAZY) this.simCards.append(gunCard(id, 'crazy hidden'));
      this.sideCards = panel('side', 'cards war war-only');
      for (const id of FPS.milsim.SIDEARMS) {
        const card = gunCard(id, 'side');
        card.addEventListener('click', () => this.pickSide(id));
        this.sideCards.append(card);
      }
      this.roles = panel('role', 'maps roles war-only', 'Role');   // gelten ab dem nächsten Leben
      for (const { id, name, info } of Object.values(FPS.milsim.ROLES)) {
        this.roles.append(choice(name, () => this.pickRole(id), info));
        this.roles.lastChild.dataset.role = id;
      }
      this.keyList = panel('keys', 'key-list');
      const cards = this.root.querySelector('.cards');
      cards.before(this.gearTabs, this.gunGroups);
      cards.after(this.simCards, this.sideCards, this.roles);
      this.parts.after(this.keyList);

      this.armed = true;
      this.gear = 'weapon';
      this.showGroup('RIFLES');
      this.markSide();
      let role = null;
      try { role = localStorage.getItem('kickback.role'); } catch (err) { /* kein Speicher verfügbar */ }
      this.pickRole(Object.hasOwn(FPS.milsim.ROLES, role || '') ? role : 'rifleman');
    }

    /** Reiter der Ausrüstung öffnen. */
    showGear(id) {
      this.gear = id;
      this.drawGear();
    }

    /** Reiter mit der jeweiligen Wahl darunter; nur die, die der Modus braucht. */
    drawGear() {
      this.showNote();
      const gun = (id) => (id ? FPS.gun(id).name : '–');
      const fitted = [this.selected, this.sim ? this.side : 'deagle'].reduce((n, id) => n + (id ? FPS.attachments.list(id).length : 0), 0);
      const tabs = [
        this.armed && ['weapon', 'WEAPON', gun(this.selected)],
        this.armed && this.sim && ['side', 'SIDEARM', gun(this.side)],
        this.armed && ['parts', 'ATTACHMENTS', fitted ? `${fitted} fitted` : 'none'],
        this.sim && ['role', 'ROLE', this.role.name],
        ['keys', 'CONTROLS', 'all keys']
      ].filter(Boolean);
      if (!tabs.some(([id]) => id === this.gear)) this.gear = tabs[0][0];
      this.gearTabs.classList.toggle('hidden', tabs.length < 2);   // GUN GAME: nur die Tasten
      this.gearTabs.replaceChildren(...tabs.map(([id, title, value]) => {
        const button = make('button', '', title);
        button.type = 'button';
        button.dataset.gear = id;
        button.setAttribute('role', 'radio');
        button.setAttribute('aria-checked', String(id === this.gear));
        button.append(make('small', '', value));
        button.addEventListener('click', () => this.showGear(id));
        return button;
      }));
      for (const node of this.loadout.querySelectorAll('[data-panel]')) node.classList.toggle('off', !!node.dataset.panel && node.dataset.panel !== this.gear);
      this.drawKeys();
    }

    /** Alle Tasten des gewählten Spiels, mit der eigenen Belegung. */
    drawKeys() {
      const key = FPS.keys.name;
      const war = isWar(this.net.gameMode);
      const skis = FPS.MAPS[this.net.map].skis ? [[key('KeyK'), 'Skis on or off · look downhill to ride, S brakes']] : [];
      const both = [...skis, [key('KeyF'), 'Machine gun, artillery · hold: revive a mate'], [key('KeyE'), 'Get into or out of a vehicle'], ['3 / 4 / 5', 'Recon, barrage, air strike'], [key('KeyI'), 'Heavy MG you place yourself'], [key('KeyU'), 'Guided missile'], [key('KeyP'), 'Gunship'], [key('KeyJ'), 'A-10 gun run'], ['1 / 2 / WHEEL', 'Switch weapon'], [key('KeyM'), 'Big map'], [key('KeyN'), 'Hold: scoreboard'], ['ENTER', 'Chat (with friends)'], ['TAB / ESC', 'This menu']];
      const wasd = [['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(key).join(' '), 'Move'];
      const { KILLS } = FPS.Missile;
      const climb = [`HOLD ${key('Space')}`, 'Climb a ledge (with W)'];
      const keys = !war ? [
        wasd, [key('ShiftLeft'), 'Sprint'], [key('Space'), 'Jump · in the air: double jump · along a wall: wallrun'], [key('KeyC'), 'Crouch · while running: slide · in the air: slam'], [key('KeyZ'), 'Lie down · again, C or jump: get up'],
        [key('KeyQ'), 'Dash'], [key('KeyE'), 'Grappling hook · pulls you to walls or enemies to you'], [key('KeyV'), 'Kick · in the air: push off a wall'], ['LMB / RMB', 'Shoot (Supernova, Ragnarök, Moonfall, Big Bang: hold) / aim'],
        [key('KeyR'), 'Reload'], ['1 / 2 / WHEEL', 'Switch to the Deagle and back'], [key('KeyH'), 'Bounce grenade · throws everyone around, you too'], [key('KeyF'), 'Use a heavy MG'],
        [key('KeyX'), `Missile · ${KILLS} streak points (a kill gives 2)`], [key('KeyJ'), `A-10 gun run · ${FPS.CONFIG.gunrun.kills} points`], [key('KeyB'), `Place a heavy MG · ${FPS.CONFIG.turret.kills} points`], [key('KeyG'), `Gunship · ${FPS.CONFIG.gunship.kills} points`],
        [key('KeyM'), 'Big map'], [key('KeyN'), 'Hold: scoreboard'], [key('KeyT'), 'Honk'], ['ENTER', 'Chat (with friends)'], ['TAB / ESC', 'This menu']
      ] : this.sim ? [
        wasd, [key('ShiftLeft'), 'Sprint · while aiming: hold breath'], [key('KeyC'), 'Crouch'], [key('KeyZ'), 'Prone'], climb, [`${key('KeyQ')} / ${key('KeyE')}`, 'Lean left / right'],
        [key('KeyR'), 'Reload · hold: check the magazine'], [key('KeyB'), 'Fire mode'], [key('KeyH'), 'Hold: bandage a wound'], [key('KeyT'), 'Report contact'],
        [key('KeyG'), 'Grenade'], [key('KeyX'), 'Smoke'], ['6', 'Claymore'], ['7', 'Drone'], [key('KeyL'), 'Night vision (at night) · tactical light, if fitted'], [key('KeyO'), 'Squad orders'], ...both
      ] : [
        wasd, [key('ShiftLeft'), 'Sprint'], [key('KeyC'), 'Crouch'], [key('KeyZ'), 'Prone'], climb, [key('KeyQ'), 'Spot an enemy'], [key('KeyR'), 'Reload'], [key('KeyG'), 'Grenade'], [key('KeyX'), 'Smoke'], ...both
      ];
      this.keyList.replaceChildren(...keys.map(([name, text]) => {
        const row = make('div');
        row.append(make('b', '', name), make('span', '', text));
        return row;
      }));
      document.getElementById('help').textContent = keys.map(([name, text]) => `${name} ${text.split(/ [·(]/)[0]}`).join(' · ');   // Zeile unten im Spiel
    }

    /** Waffenbilder malen: die sichtbaren Karten, jede nur einmal (redraw: diese Waffe neu, ihre Aufsätze haben sich geändert). */
    drawGuns(redraw) {
      if (!this.sim) return;
      for (const card of [...this.simCards.children, ...this.sideCards.children]) {
        const id = card.dataset.weapon;
        if (card.classList.contains('hidden') || (card.drawn && id !== redraw)) continue;
        card.drawn = true;
        this.pictures.order(id, card.firstChild);
      }
    }

    showGroup(group) {
      for (const b of this.gunGroups.children) b.setAttribute('aria-checked', String(b.textContent === group));
      for (const card of this.simCards.children) card.classList.toggle('off', gunGroup(card.dataset.weapon) !== group);
    }

    /** Waffenauswahl für die Kriegssimulation zeigen (oder wieder die normale); fun: MAYHEM mit allen Waffen. */
    setSim(on, fun = false) {
      for (const card of this.simCards.querySelectorAll('.crazy')) card.classList.toggle('hidden', !fun);
      this.gunGroups.lastChild.classList.toggle('hidden', !fun);
      this.sim = on;
      this.root.querySelector('.cards').classList.toggle('hidden', on);
      this.simCards.classList.toggle('hidden', !on);
      this.gunGroups.classList.toggle('hidden', !on);
      const shown = this.selected && this.cards.some((c) => c.dataset.weapon === this.selected && c.classList.contains('sim') === on);
      if (this.selected && !shown) this.deselect();
      this.showParts(this.selected || (on ? this.side : 'deagle'));
      this.drawGuns();
    }

    pickRole(id) {
      this.role = FPS.milsim.ROLES[id];
      for (const b of this.roles.children) b.setAttribute('aria-checked', String(b.dataset.role === id));
      try { localStorage.setItem('kickback.role', id); } catch (err) { /* kein Speicher verfügbar */ }
      this.onGear?.();   // fehlt noch, während das Menü entsteht
      this.drawGear();
    }

    pickSide(id) {
      this.side = id;
      try { localStorage.setItem('kickback.sidearm', id); } catch (err) { /* kein Speicher verfügbar */ }
      this.markSide();
      this.onGear();
      this.showParts(this.selected || id);
    }

    markSide() {
      for (const card of this.sideCards.children) card.classList.toggle('selected', card.dataset.weapon === this.side);
    }

    /** Hauptwaffe wählen. */
    select(id) {
      this.selected = id;
      this.cards.forEach((c) => c.classList.toggle('selected', c.dataset.weapon === id));
      if (gunGroup(id)) this.showGroup(gunGroup(id));
      this.startButton.disabled = false;
      this.info();
      this.hint.textContent = '';
      this.onSelect(id);
      this.showParts(id);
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
      const { map } = FPS.MODES[id];
      const change = id !== this.net.gameMode;
      this.net.gameMode = id;
      // Jeder Kriegsmodus bringt die Map mit, für die er gebaut ist; andere bleiben danach wählbar
      if (!this.running && ((map && change) || !fits(id, this.map))) this.pickMap(map || this.homeMap, false);
      this.info();
    }

    /** Markiert die Map im Menü und lädt sie (save = Auswahl im Browser merken). Wird auch aufgerufen, wenn der Host die Map vorgibt. */
    /** Riesige Maps laden 1 bis 2 Sekunden, solange steht alles: erst den Hinweis zeigen, dann laden. */
    patient(id, load) {
      if (id === this.map || FPS.MAPS[id].half < 250) return load();
      const note = document.getElementById('loading');
      note.textContent = `LOADING ${FPS.MAPS[id].name}`;
      note.classList.remove('hidden');
      setTimeout(async () => { try { await load(); } finally { note.classList.add('hidden'); } }, 60);   // der Browser muss den Hinweis erst zeichnen
    }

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
      if (mode === 'bots' || mode === 'host') {
        this.botCount.min = mode === 'bots' ? 1 : 0;
        this.botCount.value = this.botCounts[mode];
        this.setBots();
      }
      this.screen(mode === 'solo' ? 'loadout' : 'lobby');
      this.info();
    }

    info() {
      const { mode, name, room } = this.session || {};
      const war = isWar(this.net.gameMode);
      this.root.classList.toggle('war', war);
      if (this.selected) this.startButton.textContent = war ? 'DEPLOY' : 'CLICK & OPEN FIRE';
      this.root.classList.toggle('local', mode === 'bots');
      this.switchButton.textContent = `⇄ Switch to ${war ? 'MOVEMENT SHOOTER' : 'WAR SIMULATION'}`;
      this.switchButton.classList.toggle('hidden', mode === 'join' || !!this.running);
      this.lobbyMapInfo.textContent = FPS.MAPS[this.map].info;
      if (!mode) return void this.mapButtons.forEach((b) => { b.disabled = false; b.classList.remove('hidden'); });
      const error = this.net.lastError ? ` · ${this.net.lastError}` : '';
      const map = FPS.MAPS[this.map].name;
      const bots = this.net.remotes.size + 1 - this.net.count;
      this.sessionInfo.textContent = war
        ? `${FPS.MODES[this.net.gameMode].name} · ${map}${room ? ` · ROOM ${room}` : ''} – check your gear, then deploy.${error}`
        : mode === 'solo'
        ? `PRACTICE · ${map} – pick your weapon.`
        : !this.armed ? `GUN GAME · ${map} – the mode gives you the weapons: every third kill the next one.`
        : mode === 'bots' ? `${name} · VS ${this.net.remotes.size} BOTS · ${map} – pick your weapon.`
        : `${name} · ROOM ${room}${mode === 'host' ? ' (Host – share the code)' : ''} · ${map} · ${this.net.count} ${this.net.count === 1 ? 'player' : 'players'}${bots ? ` + ${bots} ${bots === 1 ? 'bot' : 'bots'}` : ''}${error}`;
      if (mode === 'solo') return void this.mapButtons.forEach((b) => { b.disabled = false; });

      const local = mode === 'bots';
      const host = mode === 'host' || local;
      this.botField.classList.toggle('hidden', !host);
      this.botCount.disabled = this.botLevel.disabled = !!this.running;
      const { running } = this;
      this.lobbyStart.textContent = running ? 'RESTART MATCH' : 'START MATCH';
      this.lobbyStart.classList.toggle('alt', !!running);
      this.lobbyFree.textContent = running ? 'BACK TO THE MATCH' : 'FREE ROAM';
      this.lobbyFree.classList.toggle('alt', !running);
      this.lobbyFree.classList.toggle('hidden', !running && (local || war));
      this.lobbyStop.classList.toggle('hidden', !running || !host);
      this.lobbyInfo.textContent = (war ? 'WAR SIMULATION · ' : 'MOVEMENT SHOOTER · ') + (local ? `VS BOTS · ${map}` : `ROOM ${room}${host ? ' – share the code' : ''} · ${map}${error}`);
      this.lobbyPlayers.replaceChildren(...[`${name} (you)`, ...[...this.net.remotes].map(([id, r]) => (local || !FPS.isBot(id) ? r.name : `${r.name} (bot)`))].map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      document.querySelector('[data-group="ONLY VS BOTS"]').classList.toggle('hidden', !local || !war);
      for (const title of document.querySelectorAll('[data-group]:not([data-group="ONLY VS BOTS"])')) title.classList.toggle('hidden', !war);
      for (const b of this.modeButtons) {
        b.classList.toggle('hidden', isWar(b.dataset.mode) !== war || (!!FPS.MODES[b.dataset.mode].solo && !local));
        b.setAttribute('aria-checked', String(b.dataset.mode === this.net.gameMode));
        b.disabled = !host || !!this.running;   // die Map bleibt im laufenden Match, also auch der Modus
      }
      for (const b of this.mapButtons) {
        b.disabled = !host || this.running;   // laufendes Match: Map bleibt
        b.classList.toggle('hidden', !fits(this.net.gameMode, b.dataset.map));
      }
      for (const box of this.ruleBoxes) {
        box.checked = this.net.rules.includes(box.dataset.rule);
        box.disabled = !host || !!running;   // gelten erst ab dem nächsten Start
        box.parentElement.classList.toggle('hidden', !FPS.ruleFits(box.dataset.rule, this.net.gameMode));
      }
      this.modeInfo.textContent = FPS.MODES[this.net.gameMode].info + (running ? (host ? ' · Match is running: end it to change mode, map or rules.' : '') : host ? '' : ' · Waiting for the host to start …');
      this.lobbyStart.classList.toggle('hidden', !host);
    }

    /** Match läuft (oder nicht mehr): verbotene Waffen sperren (allowed), aus der Lobby direkt zur Waffenwahl. */
    setMatch(running, allowed = () => true) {
      this.running = running;
      this.armed = !running || !['race', 'gg'].includes(this.net.gameMode);   // ARMS RACE und GUN GAME geben die Waffe vor
      this.info();
      for (const card of this.cards) card.disabled = !allowed(card.dataset.weapon);
      if (this.selected && !allowed(this.selected)) this.deselect();
      if (running && !this.selected) this.select('ar15');
      if (running) this.showGear(this.armed ? 'weapon' : 'role');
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
      if (which === 'settings') this.returnTo = ['pick', 'home', 'lobby', 'loadout'].find((name) => !this[name].classList.contains('hidden')) || 'pick';
      this.pick.classList.toggle('hidden', which !== 'pick');
      this.home.classList.toggle('hidden', which !== 'home');
      if (which === 'home') document.getElementById('career').textContent = FPS.career.summary();
      this.lobby.classList.toggle('hidden', which !== 'lobby');
      this.loadout.classList.toggle('hidden', which !== 'loadout');
      if (which === 'loadout') {
        if (!this.selected) this.select('ar15');
        this.drawKeys();   // Tasten können sich seit dem letzten Mal geändert haben
      }
      this.settings.classList.toggle('hidden', which !== 'settings');
      this.homeHint.textContent = '';
      this.hint.textContent = '';
      this.root.scrollTop = 0;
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
      this.showNote();
    }

    showNote() {
      if (!this.note) return;   // Menü entsteht gerade
      const text = this.note();
      this.gearNote.textContent = text;
      this.gearNote.classList.toggle('hidden', !text);
    }

    /** Wählbare Hauptwaffen nach Art: [[Art, [Waffen]]]. */
    get choices() {
      const ids = this.cards.filter((c) => c.classList.contains('sim') === !!this.sim && !c.disabled && !c.classList.contains('hidden')).map((c) => c.dataset.weapon);
      if (!this.sim) return [['', ids]];
      return Object.entries(GUN_GROUPS).map(([group, list]) => [group, list.filter((id) => ids.includes(id))]).filter(([, list]) => list.length);
    }

    message(text) {
      this.hint.textContent = text;
    }
  }

  FPS.Menu = Menu;
})();
