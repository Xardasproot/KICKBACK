// Textchat im Raum: Enter öffnet die Eingabe im Spiel, in der Lobby ist sie immer da.
(() => {
  const MAX = 90;        // Zeichen pro Nachricht
  const LINES = 7;

  class Chat {
    constructor({ net, input, sound, playing }) {
      Object.assign(this, { net, input, sound, playing });
      this.root = document.getElementById('chat');
      this.log = document.getElementById('chat-log');
      this.field = document.getElementById('chat-input');
      this.field.maxLength = MAX;

      window.addEventListener('keydown', (e) => {
        if (e.code !== 'Enter' || !this.online || !this.playing() || document.activeElement === this.field) return;
        this.input.reset();       // sonst läuft die Figur beim Tippen weiter
        this.root.classList.add('typing');
        this.field.focus();
        e.preventDefault();
      });
      this.field.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') this.close();
        if (e.code !== 'Enter') return;
        e.stopPropagation();
        const text = this.field.value.trim().slice(0, MAX);
        if (text) {
          this.net.event({ e: 'chat', n: text });
          this.line(`${this.net.session.name}: ${text}`, true);
        }
        this.close();
      });
    }

    close() {
      this.field.value = '';
      this.root.classList.remove('typing');
      if (this.playing()) this.field.blur();
    }

    /** Nachricht eines Mitspielers (trust boundary: nur Text, gekürzt, als textContent). */
    receive(name, text) {
      if (typeof text !== 'string' || !text.trim()) return;
      this.line(`${name}: ${text.slice(0, MAX)}`);
      this.sound.chat();
    }

    line(text, own = false) {
      const p = document.createElement('p');
      p.textContent = text;
      if (own) p.className = 'own';
      this.log.appendChild(p);
      while (this.log.children.length > LINES) this.log.firstElementChild.remove();
    }

    update() {
      const online = !!(this.net.peer && this.net.session && !this.net.session.local);   // gegen Bots liest niemand mit
      if (online !== this.online) {
        this.online = online;
        this.root.classList.toggle('hidden', !online);
        if (!online) this.log.replaceChildren();
      }
      const playing = this.playing();
      if (playing !== this.wasPlaying) {
        this.wasPlaying = playing;
        this.root.classList.toggle('ingame', playing);
        this.close();
      }
    }
  }

  FPS.Chat = Chat;
})();
