// Tastatur, Maus und Pointer Lock.
(() => {
  // Aktionen heißen im ganzen Spiel wie ihre Standardtaste. Umbelegen übersetzt nur gedrückte Taste → Aktion.
  const BINDS = {
    KeyW: 'Forward', KeyS: 'Backward', KeyA: 'Left', KeyD: 'Right', Space: 'Jump', ShiftLeft: 'Sprint', KeyC: 'Crouch · Slide · Slam', KeyZ: 'Lie down',
    KeyQ: 'Dash · War: lean left, spot', KeyE: 'Hook · War: lean right, vehicle', KeyF: 'Use MG · War: revive, artillery', KeyV: 'Kick · War: knife', KeyR: 'Reload', KeyG: 'Gunship · War: grenade',
    KeyH: 'Bounce grenade · War: bandage', KeyX: 'Missile · War: smoke', KeyB: 'Heavy MG · War: fire mode', KeyJ: 'A-10 gun run', KeyT: 'Honk · War: report contact', KeyL: 'War: night vision', KeyO: 'War: squad orders', KeyK: 'War: skis (COLD SUMMIT)', KeyU: 'War: guided missile', KeyI: 'War: heavy MG', KeyP: 'War: gunship', KeyM: 'Big map', KeyN: 'Scoreboard (hold)'
  };
  const held = {};      // Aktion → gedrückte Taste, nur Abweichungen vom Standard
  let actions = {};     // gedrückte Taste → Aktion
  const keyOf = (action) => held[action] || action;
  const store = () => { try { localStorage.setItem('kickback.binds', JSON.stringify(held)); } catch (err) { /* kein Speicher verfügbar */ } };
  function rebuild() {
    actions = {};
    // umbelegte zuletzt: kommt später eine Aktion mit derselben Standardtaste dazu, behält die eigene Belegung recht
    for (const action of Object.keys(BINDS).sort((a, b) => !!held[a] - !!held[b])) actions[keyOf(action)] = action;
  }
  try {
    for (const [action, code] of Object.entries(JSON.parse(localStorage.getItem('kickback.binds')) || {})) {
      if (Object.hasOwn(BINDS, action) && typeof code === 'string') held[action] = code;
    }
  } catch (err) { /* kaputt oder kein Speicher: Standardtasten */ }
  rebuild();

  /** Aktion auf eine Taste legen. War die Taste belegt, tauschen beide Aktionen. */
  function bind(action, code) {
    const other = Object.keys(BINDS).find((a) => a !== action && keyOf(a) === code);
    if (other) held[other] = keyOf(action);
    held[action] = code;
    for (const a of Object.keys(held)) if (held[a] === a) delete held[a];
    rebuild();
    store();
  }
  function resetBinds() {
    for (const a of Object.keys(held)) delete held[a];
    rebuild();
    store();
  }
  /** Gedrückte Taste → Aktion. Eine Standardtaste, deren Aktion woanders liegt, tut nichts. */
  const translate = (code) => actions[code] || (Object.hasOwn(BINDS, code) ? '' : code);

  let layout = null;   // Beschriftung der echten Tastatur (Y/Z), wo der Browser sie kennt
  if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((map) => { layout = map; }, () => {});
  /** Anzeigename der Taste, auf der eine Aktion liegt. */
  function keyName(action) {
    const code = keyOf(action);
    const label = layout && layout.get(code);
    if (label) return label.toUpperCase();
    return { ShiftLeft: 'SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'CTRL', Space: 'SPACE', Mouse1: 'MOUSE 3', Mouse3: 'MOUSE 4', Mouse4: 'MOUSE 5' }[code] || code.replace(/^(Key|Digit|Arrow)/, '').toUpperCase();
  }
  {
    const before = { ...held };
    resetBinds();
    bind('KeyE', 'KeyF');
    console.assert(translate('KeyF') === 'KeyE' && translate('KeyE') === 'KeyF' && translate('Digit1') === 'Digit1', 'input: swap keys');
    bind('KeyE', 'F9');
    console.assert(translate('F9') === 'KeyE' && translate('KeyE') === 'KeyF' && translate('KeyF') === '', 'input: free key');
    for (const a of Object.keys(held)) delete held[a];
    Object.assign(held, before);
    rebuild();
    store();
  }
  FPS.keys = { BINDS, bind, reset: resetBinds, name: keyName };

  class Input {
    constructor(element) {
      this.element = element;
      this.toggleAim = false;     // Settings: Zielen und Ducken umschalten statt halten
      this.toggleCrouch = false;
      this.keys = new Set();
      this.pressed = new Set();   // nur im aktuellen Frame gedrückt
      this.fire = false;
      this.firePressed = false;
      this.aim = false;
      this.dx = 0;
      this.dy = 0;
      this.wheel = 1;             // Richtung des letzten Drehs am Mausrad
      this.onLockChange = null;

      window.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;   // Chat, Name, Raumcode
        if (this.locked && (e.code === 'Tab' || e.code === 'Space' || e.ctrlKey)) e.preventDefault();
        if (e.code === 'Tab' && this.locked) {
          document.exitPointerLock();
          return;
        }
        if (!e.repeat) this.press(translate(e.code));
      });
      window.addEventListener('keyup', (e) => this.release(translate(e.code)));

      window.addEventListener('mousedown', (e) => {
        if (!this.locked) return;
        e.preventDefault();
        if (e.button === 0) {
          this.fire = true;
          this.firePressed = true;
        }
        if (e.button === 2) this.aim = this.toggleAim ? !this.aim : true;
        const action = translate(`Mouse${e.button}`);
        if (!action.startsWith('Mouse')) this.press(action);
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.fire = false;
        if (e.button === 2 && !this.toggleAim) this.aim = false;
        const action = translate(`Mouse${e.button}`);
        if (!action.startsWith('Mouse')) this.release(action);
      });
      // Chrome/Edge unter Windows liefern mit Pointer Lock gelegentlich einzelne, riesige
      // Mausausschläge (bekannter Browserfehler). Solche Ausreißer verwerfen wir: ein Ereignis,
      // das viel größer ist als die zuletzt gemessene Bewegung, kann keine echte Handbewegung sein.
      this.recent = 0;          // gleitender Mittelwert der Bewegung pro Ereignis (Pixel)
      this.dropped = 0;         // Zähler für verworfene Ausreißer (Testmodus)
      window.addEventListener('mousemove', (e) => {
        if (!this.locked) return;
        const size = Math.hypot(e.movementX, e.movementY);
        if (size > 600 || (size > 120 && size > this.recent * 7 + 60)) {
          this.dropped++;
          return;
        }
        this.recent += (size - this.recent) * 0.2;
        this.dx += e.movementX;
        this.dy += e.movementY;
      });
      window.addEventListener('wheel', (e) => { if (this.locked) { this.pressed.add('Wheel'); this.wheel = Math.sign(e.deltaY) || 1; } }, { passive: true });
      window.addEventListener('contextmenu', (e) => e.preventDefault());
      window.addEventListener('blur', () => this.reset());

      document.addEventListener('pointerlockchange', () => {
        this.reset();
        if (this.onLockChange) this.onLockChange(this.locked);
      });
    }

    press(action) {
      if (!action) return;
      this.pressed.add(action);
      if (action === 'KeyC' && this.toggleCrouch && this.keys.has(action)) this.keys.delete(action);
      else this.keys.add(action);
    }

    release(action) {
      if (action !== 'KeyC' || !this.toggleCrouch) this.keys.delete(action);
    }

    get locked() {
      return document.pointerLockElement === this.element;
    }

    down(code) {
      return this.keys.has(code);
    }

    /** Liefert true, wenn die Anfrage abgesetzt werden konnte. */
    async lock() {
      this.recent = 0;
      // Rohdaten der Maus (ohne Windows-Mausbeschleunigung) vermeiden die Sprünge meist ganz.
      try {
        await this.element.requestPointerLock({ unadjustedMovement: true });
        return true;
      } catch (err) {
        if (err && err.name !== 'NotSupportedError') return false;
      }
      try {
        await this.element.requestPointerLock();
        return true;
      } catch (err) {
        return false;
      }
    }

    reset() {
      this.keys.clear();
      this.pressed.clear();
      this.fire = this.firePressed = this.aim = false;
      this.dx = this.dy = 0;
    }

    endFrame() {
      this.pressed.clear();
      this.firePressed = false;
      this.dx = this.dy = 0;
    }
  }

  FPS.Input = Input;
})();
