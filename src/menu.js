// Startbildschirm: Hauptmenü (Name, Solo/Raum) → Waffenauswahl.
(() => {
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne 0/O und 1/I, damit man Codes vorlesen kann
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const cleanName = (text) => text.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16);
  const cleanCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  console.assert(cleanCode(' ab-1c2 ') === 'AB1C2' && cleanName('<b>Dan</b>') === 'bDanb' && randomCode().length === 5, 'menu helpers');

  class Menu {
    constructor({ net, onSelect, onStart, onMap }) {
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
      this.mapButtons = Object.entries(FPS.MAPS).map(([id, map]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.dataset.map = id;
        button.textContent = map.name;
        button.addEventListener('click', () => this.pickMap(id));
        document.getElementById('maps').appendChild(button);
        return button;
      });
      let savedMap = null;
      try { savedMap = localStorage.getItem('kickback.map'); } catch (err) { /* kein Speicher verfügbar */ }
      this.pickMap(FPS.MAPS[savedMap] ? savedMap : Object.keys(FPS.MAPS)[0], false);
      for (const button of this.home.querySelectorAll('[data-mode]')) {
        button.addEventListener('click', () => this.choose(button.dataset.mode));
      }
      document.getElementById('back').addEventListener('click', () => {
        this.net.leave();
        this.screen('home');
      });

      this.startButton = document.getElementById('start');
      this.hint = document.getElementById('menu-hint');
      this.cards = [...this.root.querySelectorAll('.card')];
      this.selected = null;

      for (const card of this.cards) {
        card.addEventListener('click', () => {
          this.selected = card.dataset.weapon;
          this.cards.forEach((c) => c.classList.toggle('selected', c === card));
          this.startButton.disabled = false;
          this.startButton.textContent = 'CLICK & OPEN FIRE';
          this.hint.textContent = '';
          onSelect(this.selected);
        });
      }
      // Sichtfeld-Regler: ändert das Grund-FOV (Zielen, Tempo und Rückstoß bauen darauf auf)
      // und merkt sich den Wert im Browser.
      this.fov = document.getElementById('fov');
      this.fovValue = document.getElementById('fov-value');
      let saved = NaN;
      try { saved = Number(localStorage.getItem('kickback.fov')); } catch (err) { /* kein Speicher verfügbar */ }
      this.setFov(saved >= 60 && saved <= 120 ? saved : FPS.CONFIG.camera.fov);
      this.fov.addEventListener('input', () => this.setFov(Number(this.fov.value), true));
      this.fov.addEventListener('change', () => this.fov.blur());

      this.startButton.addEventListener('click', () => {
        if (!this.selected) return;
        this.startButton.blur();   // sonst löst die Leertaste den Knopf erneut aus
        onStart(this.selected, this.session);
      });
    }

    /** Markiert die Map im Menü und lädt sie (save = Auswahl im Browser merken). Wird auch aufgerufen, wenn der Host die Map vorgibt. */
    pickMap(id, save = true) {
      this.map = id;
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
      this.session = { mode, name, room };
      if (mode !== 'solo') {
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
      this.screen('loadout');
      this.info();
    }

    info() {
      const { mode, name, room } = this.session || {};
      if (!mode) return;
      const error = this.net.lastError ? ` · ${this.net.lastError}` : '';
      const map = FPS.MAPS[this.map].name;
      this.sessionInfo.textContent = mode === 'solo'
        ? `${name} · SOLO · ${map} – pick your weapon.`
        : `${name} · ROOM ${room}${mode === 'host' ? ' (Host – share the code)' : ''} · ${map} · ${this.net.count} ${this.net.count === 1 ? 'player' : 'players'}${error}`;
    }

    screen(which) {
      this.home.classList.toggle('hidden', which !== 'home');
      this.loadout.classList.toggle('hidden', which !== 'loadout');
      this.homeHint.textContent = '';
      this.hint.textContent = '';
    }

    setFov(value, save = false) {
      FPS.CONFIG.camera.fov = value;
      this.fov.value = value;
      this.fovValue.textContent = `${value}°`;
      if (save) {
        try { localStorage.setItem('kickback.fov', String(value)); } catch (err) { /* kein Speicher verfügbar */ }
      }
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
