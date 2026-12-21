// Tastatur, Maus und Pointer Lock.
(() => {
  class Input {
    constructor(element) {
      this.element = element;
      this.keys = new Set();
      this.pressed = new Set();   // nur im aktuellen Frame gedrückt
      this.fire = false;
      this.firePressed = false;
      this.aim = false;
      this.dx = 0;
      this.dy = 0;
      this.onLockChange = null;

      window.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;   // Chat, Name, Raumcode
        if (this.locked && (e.code === 'Tab' || e.code === 'Space' || e.ctrlKey)) e.preventDefault();
        if (e.code === 'Tab' && this.locked) {
          document.exitPointerLock();
          return;
        }
        if (!e.repeat) this.pressed.add(e.code);
        this.keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));

      window.addEventListener('mousedown', (e) => {
        if (!this.locked) return;
        e.preventDefault();
        if (e.button === 0) {
          this.fire = true;
          this.firePressed = true;
        }
        if (e.button === 2) this.aim = true;
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.fire = false;
        if (e.button === 2) this.aim = false;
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
      window.addEventListener('wheel', () => { if (this.locked) this.pressed.add('Wheel'); }, { passive: true });
      window.addEventListener('contextmenu', (e) => e.preventDefault());
      window.addEventListener('blur', () => this.reset());

      document.addEventListener('pointerlockchange', () => {
        this.reset();
        if (this.onLockChange) this.onLockChange(this.locked);
      });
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
