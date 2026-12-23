// Sämtliche Sounds werden zur Laufzeit mit der Web-Audio-API synthetisiert.
(() => {
  class Sound {
    constructor() {
      this.ctx = null;
      this.volume = 1;   // 0..1 aus dem Settings-Menü
      this.voice = true;
    }

    setVolume(value) {
      this.volume = value;
      if (this.master) this.master.gain.value = 0.55 * value;
    }

    /** Motor des lautesten Fahrzeugs in der Nähe: läuft durch, level 0 = stumm. */
    engine(level, pitch) {
      if (!this.ctx) return;
      if (!this.motor) {
        const { ctx } = this;
        const [a, b] = [ctx.createOscillator(), ctx.createOscillator()];
        const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        a.type = 'sawtooth'; b.type = 'square';
        filter.type = 'lowpass'; filter.frequency.value = 260;
        gain.gain.value = 0;
        a.connect(filter); b.connect(filter); filter.connect(gain); gain.connect(this.master);
        a.start(); b.start();
        this.motor = { a, b, filter, gain };
      }
      const t = this.ctx.currentTime, { a, b, filter, gain } = this.motor;
      gain.gain.setTargetAtTime(level * 0.3, t, 0.08);
      if (level <= 0) return;
      a.frequency.setTargetAtTime(pitch, t, 0.1);
      b.frequency.setTargetAtTime(pitch * 0.503, t, 0.1);
      filter.frequency.setTargetAtTime(140 + pitch * 4, t, 0.1);
    }
    /** Regenrauschen als Dauerton, level 0 bis 1. */
    rain(level) {
      if (!this.ctx) return;
      if (!this.shower) {
        const source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
        source.buffer = this.noiseBuffer;
        source.loop = true;
        filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.4;
        gain.gain.value = 0;
        source.connect(filter); filter.connect(gain); gain.connect(this.master);
        source.start();
        this.shower = gain.gain;
      }
      this.shower.setTargetAtTime(level * 0.035, this.ctx.currentTime, 0.4);
    }
    /** Wind am Berg, bis zum Schneesturm. */
    wind(level) {
      if (!this.ctx || (!level && !this.gale)) return;
      if (!this.gale) {
        const source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain(), slow = this.ctx.createOscillator(), depth = this.ctx.createGain();
        source.buffer = this.noiseBuffer;
        source.loop = true;
        filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 1.6;
        slow.frequency.value = 0.13; depth.gain.value = 190;   // Böen
        slow.connect(depth); depth.connect(filter.frequency);
        gain.gain.value = 0;
        source.connect(filter); filter.connect(gain); gain.connect(this.master);
        source.start(); slow.start();
        this.gale = gain.gain;
      }
      this.gale.setTargetAtTime(level * 0.16, this.ctx.currentTime, 0.6);
    }
    /** Geschützdonner hinter dem Horizont. */
    rumble(delay) {
      this.noise({ duration: 2.4, gain: 0.16, from: 170, to: 40, delay, attack: 0.05, long: 0.9 });
    }
    cannon(distance) {
      const g = Math.max(0.05, 1 - distance / 260);
      this.noise({ duration: 0.5, gain: 1.1 * g, from: 500 + 2600 * g, to: 80, wet: 0.5 });
      this.tone({ from: 120, to: 26, duration: 0.5, gain: 1.3 * g });
    }
    launch(distance) {
      const g = Math.max(0, 1 - distance / 140);
      if (g < 0.03) return;
      this.noise({ duration: 0.7, gain: 0.8 * g, type: 'bandpass', from: 900, to: 2600, wet: 0.3 });
      this.tone({ from: 160, to: 45, duration: 0.25, gain: 0.8 * g });
    }
    // ---------- Modus MAYHEM ----------
    flame(distance) { const g = Math.max(0, 1 - distance / 60); if (g > 0.05) this.noise({ duration: 0.22, gain: 0.3 * g, type: 'bandpass', from: 700, to: 260, attack: 0.03 }); }
    buzz(distance, power) { const g = Math.max(0, 1 - distance / 70) ** 2; if (g > 0.02) this.tone({ wave: 'sawtooth', from: 150 + power * 170, to: 160 + power * 170, duration: 0.14, gain: 0.09 * g }); }
    flare() { this.tone({ wave: 'sine', from: 420, to: 1500, duration: 1.1, gain: 0.05 }); }
    thump(distance) { const g = Math.max(0, 1 - distance / 120); if (g > 0.05) { this.tone({ from: 190, to: 50, duration: 0.18, gain: 1.1 * g }); this.noise({ duration: 0.12, gain: 0.6 * g, from: 900, to: 200 }); } }
    cluck(distance = 0) {
      const g = Math.max(0, 1 - distance / 60);
      if (g < 0.05) return;
      for (let i = 0; i < 3; i++) this.tone({ wave: 'sawtooth', from: 620 + i * 60, to: i === 2 ? 1150 : 430, duration: i === 2 ? 0.2 : 0.07, gain: 0.2 * g, delay: i * 0.1 });
    }
    bowl() { this.tone({ from: 150, to: 55, duration: 0.25, gain: 0.9 }); this.click(420, 0, 0.6); }
    pins(distance) { const g = Math.max(0, 1 - distance / 110); if (g > 0.04) for (let i = 0; i < 10; i++) this.click(900 + Math.random() * 1500, Math.random() * 0.4, 0.7 * g); }
    sting(distance = 0) { const g = Math.max(0, 1 - distance / 35); if (g > 0.05) this.tone({ wave: 'sawtooth', from: 210 + Math.random() * 70, to: 170, duration: 0.22, gain: 0.11 * g }); }
    moo(distance) { const g = Math.max(0, 1 - distance / 130); if (g > 0.05) { this.tone({ wave: 'sawtooth', from: 150, to: 105, duration: 1.1, gain: 0.3 * g, wet: 0.4 }); this.tone({ wave: 'square', from: 76, to: 54, duration: 1.1, gain: 0.12 * g }); } }
    siren() { for (const [from, to, delay] of [[280, 620, 0], [620, 280, 1.5]]) this.tone({ wave: 'sawtooth', from, to, duration: 1.6, gain: 0.22, delay, wet: 0.5 }); }
    doom(distance) { const g = 1 / (1 + distance / 160); this.noise({ duration: 5, gain: 1.3 * g, from: 300, to: 30, delay: 0.2, long: 1 }); this.tone({ from: 52, to: 18, duration: 4, gain: 1.4 * g, delay: 0.1 }); }
    pianoCrash(distance) { const g = Math.max(0, 1 - distance / 130); if (g > 0.04) for (let i = 0; i < 14; i++) this.tone({ wave: 'triangle', from: 80 * 2 ** (Math.random() * 4.5), duration: 1.2 + Math.random(), gain: 0.16 * g, delay: Math.random() * 0.12, wet: 0.5 }); }
    beat(n) { this.tone({ from: 130, to: 42, duration: 0.18, gain: 0.8 }); this.noise({ duration: 0.05, gain: 0.25, type: 'highpass', from: 6000, delay: 0.24 }); this.tone({ wave: 'square', from: [220, 262, 330, 392, 330, 262, 294, 247][n % 8], duration: 0.16, gain: 0.14, delay: 0.24 }); }
    trainHorn() { for (const f of [311, 370, 415]) for (const [d, delay] of [[0.35, 0], [1.3, 0.5]]) this.tone({ wave: 'sawtooth', from: f, to: f * 0.97, duration: d, gain: 0.13, delay, wet: 0.6 }); }
    trainRoll(distance) { const g = Math.max(0, 1 - distance / 110); if (g > 0.04) { this.noise({ duration: 0.12, gain: 0.7 * g, from: 420, to: 90 }); this.click(900, 0.06, 0.3 * g); } }
    howl(distance) { const g = Math.max(0, 1 - distance / 110); if (g > 0.04) this.noise({ duration: 0.7, gain: 0.55 * g, type: 'bandpass', from: 260 + Math.random() * 160, to: 520, attack: 0.25 }); }
    abduct(distance) { const g = Math.max(0, 1 - distance / 120); if (g > 0.04) for (let i = 0; i < 9; i++) this.tone({ wave: 'sine', from: i % 2 ? 640 : 420, to: i % 2 ? 420 : 640, duration: 0.36, gain: 0.3 * g, delay: i * 0.35, wet: 0.5 }); }
    bombBeep(distance) { const g = Math.max(0, 1 - distance / 60); if (g > 0.03) this.tone({ wave: 'square', from: 1750, duration: 0.07, gain: 0.16 * g }); }
    diesel(distance, load) { const g = Math.max(0, 1 - distance / 70); if (g > 0.03) { this.tone({ wave: 'sawtooth', from: 42 + load * 26, to: 40 + load * 26, duration: 0.45, gain: 0.16 * g }); this.noise({ duration: 0.45, gain: 0.12 * g, type: 'lowpass', from: 240 + load * 200, to: 220 }); } }
    groan(distance, size) { const g = Math.max(0, 1 - distance / 45); if (g > 0.05) { const f = (95 + Math.random() * 45) / size; this.tone({ wave: 'sawtooth', from: f, to: f * 0.7, duration: 0.9, gain: 0.22 * g, wet: 0.3 }); this.noise({ duration: 0.9, gain: 0.3 * g, type: 'bandpass', from: 420 / size, to: 260, attack: 0.2 }); } }
    ping() { this.tone({ wave: 'triangle', from: 3300, to: 3150, duration: 0.7, gain: 0.3, delay: 0.05, wet: 0.4 }); this.tone({ wave: 'sine', from: 5100, duration: 0.4, gain: 0.12, delay: 0.05 }); }
    zapGun(distance = 0) { const g = Math.max(0, 1 - distance / 90); if (g > 0.03) { this.noise({ duration: 0.18, gain: 0.7 * g, type: 'highpass', from: 2400 }); this.tone({ wave: 'sawtooth', from: 110, to: 60, duration: 0.2, gain: 0.35 * g }); } }
    clink(distance) { const g = Math.max(0, 1 - distance / 40); if (g > 0.05) this.click(1900 + Math.random() * 500, 0, 0.4 * g); }
    fizz(distance) { const g = Math.max(0, 1 - distance / 70); if (g > 0.03) this.noise({ duration: 2.2, gain: 0.35 * g, type: 'bandpass', from: 3200, to: 1500, attack: 0.1 }); }
    boing(distance) { const g = Math.max(0, 1 - distance / 90); if (g > 0.03) { this.tone({ wave: 'triangle', from: 180, to: 760, duration: 0.28, gain: 0.8 * g }); this.tone({ wave: 'square', from: 90, to: 380, duration: 0.3, gain: 0.25 * g, delay: 0.03 }); } }
    throwing() { this.click(2200, 0, 0.3); this.noise({ duration: 0.16, gain: 0.2, type: 'bandpass', from: 500, to: 1500, delay: 0.05 }); }

    /** Mauer bricht (wall) oder Baum fällt. */
    crumble(distance, wall) {
      const g = Math.max(0, 1 - distance / 120);
      if (g < 0.03) return;
      this.noise({ duration: wall ? 0.7 : 0.9, gain: 0.6 * g, from: wall ? 1500 : 900, to: 120, wet: 0.3 });
      for (let i = 0; i < 3; i++) this.click(300 + Math.random() * 500, 0.05 + Math.random() * 0.4, 0.3 * g);
    }

    /** Sprecher: liest eine Ansage mit der Sprachausgabe des Browsers vor (abschaltbar). */
    say(text) {
      const speech = window.speechSynthesis;
      if (!this.voice || !speech || !this.volume) return;
      if (!this.speaker) {   // englische Stimme, die auf dem Gerät liegt; die Liste kommt manchmal verspätet
        const voices = speech.getVoices().filter((v) => v.lang.startsWith('en') && v.localService);
        this.speaker = voices.find((v) => /david|mark|george|male/i.test(v.name)) || voices[0];
        if (!this.speaker) return;
      }
      speech.cancel();
      const line = new SpeechSynthesisUtterance(text.toLowerCase());
      line.voice = this.speaker;
      line.pitch = 0.45;
      line.rate = 1.05;
      line.volume = this.volume;
      speech.speak(line);
    }

    /** Abschuss bestätigt: tiefer Schlag und heller Doppelton, deutlich anders als ein Treffer. */
    kill(head) {
      this.tone({ from: 210, to: 55, duration: 0.16, gain: 0.7 });
      this.tone({ wave: 'triangle', from: 1320, duration: 0.07, gain: 0.2, delay: 0.03 });
      this.tone({ wave: 'triangle', from: head ? 2640 : 1980, duration: 0.14, gain: 0.2, delay: 0.09, wet: 0.2 });
    }
    /** Bestätigung eines Abschusses in den ernsten Kriegsmodi. */
    killTick() {
      this.tone({ from: 170, to: 70, duration: 0.09, gain: 0.6 });
      this.tone({ wave: 'triangle', from: 940, to: 760, duration: 0.06, gain: 0.22, delay: 0.015 });
    }
    heartbeat() { for (const delay of [0, 0.17]) this.tone({ from: delay ? 62 : 74, to: 38, duration: 0.13, gain: delay ? 0.5 : 0.75, delay }); }
    /** Kugel zischt am Kopf vorbei. */
    spotted() { this.tone({ wave: 'square', from: 1500, duration: 0.05, gain: 0.12 }); this.tone({ wave: 'square', from: 2000, duration: 0.07, gain: 0.12, delay: 0.07 }); }
    flyby(distance) { const g = Math.max(0.25, 1 - distance / 400); this.noise({ duration: 3.6, gain: 0.9 * g, type: 'bandpass', from: 260, to: 900, attack: 1.8, wet: 0.4 }); this.tone({ wave: 'sawtooth', from: 74, to: 48, duration: 3.6, gain: 0.35 * g, attack: 1.6 }); }
    /** 30-mm-Granate schlägt ein. */
    shellHit(distance) { const g = Math.max(0, 1 - distance / 150); if (g > 0.03) { this.noise({ duration: 0.16, gain: 0.55 * g, from: 900 + 3200 * g, to: 160, wet: 0.2 }); this.tone({ wave: 'triangle', from: 130, to: 40, duration: 0.12, gain: 0.7 * g }); } }
    /** Bordkanone der A-10: ein einziges tiefes Schnarren, weil die Schüsse zu schnell für das Ohr kommen. Trifft nach der Schallzeit ein. */
    brrrt(distance, duration) {
      if (!this.ctx) return;
      const { ctx } = this;
      const g = Math.max(0.3, 1 - distance / 700), length = duration + 0.25;
      const voice = (source, level, cutoff) => {
        const { node, t } = this.envelope(level * g, length, Math.min(1.2, distance / 340), { drive: true, long: 0.7, wet: 0.2 });
        node.gain.cancelScheduledValues(t);   // Dauerton statt Ausklingen
        node.gain.setValueAtTime(0.0001, t);
        node.gain.exponentialRampToValueAtTime(level * g, t + 0.05);
        node.gain.setValueAtTime(level * g, t + duration);
        node.gain.exponentialRampToValueAtTime(0.0001, t + length);
        const beat = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), filter = ctx.createBiquadFilter();
        beat.gain.value = 0.55;
        lfo.type = 'sawtooth';
        lfo.frequency.value = 65;             // 3900 Schuss pro Minute
        depth.gain.value = 0.45;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, t);
        filter.frequency.exponentialRampToValueAtTime(cutoff * 0.6, t + length);
        source.connect(filter).connect(beat).connect(node);
        lfo.connect(depth).connect(beat.gain);
        for (const s of [source, lfo]) { s.start(t); s.stop(t + length + 0.05); }
      };
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const growl = ctx.createOscillator();
      growl.type = 'sawtooth';
      growl.frequency.value = 65;
      voice(noise, 0.9, 2600);
      voice(growl, 0.7, 700);
    }
    whizz(distance) {
      const g = Math.max(0.15, 1 - distance / 4);
      this.noise({ duration: 0.09, gain: 0.5 * g, type: 'bandpass', from: 5200, to: 1400 });
      this.click(3800, 0, 0.35 * g);
    }

    /** Muss aus einer Nutzeraktion heraus aufgerufen werden. */
    unlock() {
      if (this.ctx) {
        this.ctx.resume();
        return;
      }
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 6;
      compressor.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0.55 * this.volume;
      this.master.connect(compressor);
      this.out = compressor;

      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Künstlicher Hall für den Nachklang der Schüsse.
      const impulse = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const channel = impulse.getChannelData(c);
        for (let i = 0; i < channel.length; i++) {
          channel[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / channel.length, 3);
        }
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = impulse;
      this.reverb.connect(this.master);

      // Zweiter, sehr langer Hall für die Rail-Cannon.
      const hallImpulse = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const channel = hallImpulse.getChannelData(c);
        for (let i = 0; i < channel.length; i++) {
          channel[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / channel.length, 2.4);
        }
      }
      this.hall = ctx.createConvolver();
      this.hall.buffer = hallImpulse;
      this.hall.connect(this.master);

      // Nachhall im Stollen: kurz, dicht und ohne Höhen (cave: siehe place)
      const rock = ctx.createBuffer(2, ctx.sampleRate * 1.1, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const channel = rock.getChannelData(c);
        for (let i = 0, low = 0; i < channel.length; i++) {
          low += ((Math.random() * 2 - 1) - low) * 0.35;
          channel[i] = low * Math.pow(1 - i / channel.length, 2.2) * (i % 3300 < 260 ? 1.6 : 1);
        }
      }
      this.tunnel = ctx.createConvolver();
      this.tunnel.buffer = rock;
      this.tunnel.connect(this.master);

      // Verzerrer für den übersteuerten Knall.
      this.distortion = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 6);
      this.distortion.curve = curve;
      const trim = ctx.createGain();
      trim.gain.value = 0.6;
      this.distortion.connect(trim);
      trim.connect(this.master);
    }

    envelope(gain, duration, delay, { wet = 0, long = 0, drive = false, attack = 0.004 } = {}) {
      const ctx = this.ctx;
      const node = ctx.createGain();
      const t = ctx.currentTime + delay;
      node.gain.setValueAtTime(0.0001, t);
      node.gain.exponentialRampToValueAtTime(gain, t + attack);
      node.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      const out = drive ? this.distortion : this.master;
      let tail = node;
      if (this.muffled) {   // nur in place(): dazwischen liegt Fels
        tail = ctx.createBiquadFilter();
        tail.type = 'lowpass';
        tail.frequency.value = 420;
        node.connect(tail);
      }
      if (this.side) {   // nur in place(): Richtung des Geräuschs
        const pan = ctx.createStereoPanner();
        pan.pan.value = this.side;
        tail.connect(pan);
        pan.connect(out);
      } else tail.connect(out);
      for (const [amount, target] of [[wet, this.reverb], [long, this.hall], [this.cave && gain > 0.12 ? (this.muffled ? 0.15 : 0.4) : 0, this.tunnel]]) {
        if (amount <= 0) continue;
        const send = ctx.createGain();
        send.gain.value = amount;
        tail.connect(send);
        send.connect(target);
      }
      return { node, t };
    }

    /** Geräusch an einem Ort: in der Kriegssimulation hört man, ob es links oder rechts ist (ear = Kamera). */
    place(at, play) {
      if (FPS.sim && this.ear) {
        const { position: p, matrixWorld: { elements: m } } = this.ear;
        const x = at.x - p.x, z = at.z - p.z, d = Math.hypot(x, z);
        this.side = d < 0.5 ? 0 : (x * m[0] + z * m[2]) / d * 0.85 * Math.min(1, d / 4);
        this.muffled = !!this.inside && !!this.inside(at) !== !!this.cave;   // inside(at): liegt der Ort im Stollen? cave: steht man selbst in einem?
      }
      play();
      this.side = 0;
      this.muffled = false;
    }

    noise({ duration, gain, type = 'lowpass', from, to = from, delay = 0, ...routing }) {
      if (!this.ctx) return;
      const { node, t } = this.envelope(gain, duration, delay, routing);
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.playbackRate.value = 0.9 + Math.random() * 0.2;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + duration);
      source.connect(filter);
      filter.connect(node);
      source.start(t, Math.random());
      source.stop(t + duration + 0.05);
    }

    tone({ wave = 'sine', from, to = from, duration, gain, delay = 0, ...routing }) {
      if (!this.ctx) return;
      const { node, t } = this.envelope(gain, duration, delay, routing);
      const osc = this.ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + duration);
      osc.connect(node);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    }

    /** Erderschütternder Bass, verzerrter Knall, metallisches Scheppern, langer Nachhall. */
    railShot() {
      // Bass
      this.tone({ from: 85, to: 19, duration: 2.2, gain: 1.8, long: 0.7 });
      this.tone({ wave: 'triangle', from: 55, to: 24, duration: 1.4, gain: 1.3 });
      // Verzerrter Knall
      this.noise({ duration: 0.35, gain: 1.0, from: 6000, to: 700, drive: true, long: 0.5 });
      this.tone({ wave: 'sawtooth', from: 240, to: 35, duration: 0.45, gain: 0.7, drive: true });
      this.noise({ duration: 1.6, gain: 1.1, from: 1500, to: 70, long: 1 });
      // Metallisches Scheppern aus unharmonischen Teiltönen
      [523, 811, 1247, 1873, 2641].forEach((freq, i) => {
        this.tone({ wave: i % 2 ? 'square' : 'triangle', from: freq, to: freq * 0.96, duration: 1.1 - i * 0.14, gain: 0.14, delay: 0.015 * i, long: 0.6 });
      });
      for (let i = 0; i < 6; i++) {
        this.noise({ duration: 0.06, gain: 0.35 - i * 0.045, type: 'bandpass', from: 2800 - i * 250, delay: 0.14 + i * 0.075 + Math.random() * 0.03, long: 0.3 });
      }
    }

    /** Detonation am Einschlag; weiter entfernt leiser und dumpfer. */
    explosion(distance) {
      const near = 1 / (1 + distance / 30);
      const delay = Math.min(0.25, distance / 340);
      this.noise({ duration: 1.8, gain: 1.4 * near, from: 500 + 2000 * near, to: 50, delay, long: 0.8 });
      this.tone({ from: 110, to: 22, duration: 1.1, gain: 1.4 * near, delay });
      this.noise({ duration: 0.2, gain: 0.8 * near, from: 4000, to: 600, delay, drive: true });
      for (let i = 0; i < 7; i++) {
        this.noise({ duration: 0.08, gain: 0.25 * near, type: 'bandpass', from: 500 + Math.random() * 1800, delay: delay + 0.25 + i * 0.09 + Math.random() * 0.05, wet: 0.3 });
      }
    }

    kick() { this.noise({ duration: 0.16, gain: 0.4, type: 'bandpass', from: 500, to: 2200, attack: 0.02 }); }
    kickHit() { this.tone({ from: 190, to: 38, duration: 0.24, gain: 1.4 }); this.noise({ duration: 0.12, gain: 0.8, from: 2600, to: 300, drive: true }); this.click(700, 0, 0.5); }
    hook() { this.noise({ duration: 0.2, gain: 0.35, type: 'bandpass', from: 1200, to: 4200 }); this.click(1700, 0, 0.5); this.click(900, 0.12, 0.6); this.tone({ wave: 'sawtooth', from: 220, to: 620, duration: 0.5, gain: 0.06, delay: 0.1 }); }
    hookEnd() { this.click(1400, 0, 0.35); }
    gate() { this.noise({ duration: 0.35, gain: 0.4, type: 'bandpass', from: 600, to: 4200 }); this.tone({ wave: 'triangle', from: 330, to: 990, duration: 0.25, gain: 0.25, wet: 0.4 }); }
    chat() { this.tone({ from: 880, duration: 0.06, gain: 0.12 }); this.tone({ from: 1320, duration: 0.08, gain: 0.12, delay: 0.06 }); }
    power() { [440, 660, 880, 1320].forEach((from, i) => this.tone({ wave: 'triangle', from, duration: 0.16, gain: 0.25, delay: i * 0.06, wet: 0.3 })); }
    /** Bombe tickt; urgent 0..1 macht es höher und lauter. */
    tick(urgent) { this.tone({ wave: 'square', from: 900 + urgent * 900, duration: 0.04, gain: 0.08 + urgent * 0.14 }); }

    // ---------- Supernova ----------
    /** Anschwellendes Heulen beim Aufladen; lässt sich mit novaChargeStop() abwürgen. */
    novaCharge(duration) {
      if (!this.ctx) return;
      this.novaChargeStop(0.02);
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const swell = ctx.createGain();
      swell.gain.setValueAtTime(0.0001, t);
      swell.gain.exponentialRampToValueAtTime(0.55, t + duration * 0.95);
      const gate = ctx.createGain();
      swell.connect(gate);
      gate.connect(this.master);
      const reverb = ctx.createGain();
      reverb.gain.value = 0.35;
      swell.connect(reverb);
      reverb.connect(this.hall);
      const oscillators = [['sawtooth', 40, 760], ['sine', 80, 1900], ['triangle', 28, 340], ['square', 160, 3200]].map(([type, from, to], i) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, t);
        osc.frequency.exponentialRampToValueAtTime(to, t + duration);
        const level = ctx.createGain();
        level.gain.value = [0.5, 0.45, 0.7, 0.07][i];
        osc.connect(level);
        level.connect(swell);
        osc.start(t);
        return osc;
      });
      this.chargeVoice = { gate, oscillators };
    }

    // ---------- RAGNARÖK ----------
    /** Zielerfassung: tiefes Dröhnen plus ein Piepen, das immer schneller wird. Stoppt mit novaChargeStop(). */
    ragnarokCharge(duration) {
      if (!this.ctx) return;
      this.novaChargeStop(0.02);
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const gate = ctx.createGain();
      gate.connect(this.master);
      const send = ctx.createGain();
      send.gain.value = 0.3;
      gate.connect(send);
      send.connect(this.hall);
      const oscillators = [];
      const osc = (type, from, to, level, into = gate) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(from, t);
        o.frequency.exponentialRampToValueAtTime(to, t + duration);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(level, t + duration * 0.9);
        o.connect(g);
        g.connect(into);
        o.start(t);
        oscillators.push(o);
        return o;
      };
      osc('sawtooth', 32, 64, 0.5);
      osc('triangle', 48, 190, 0.5);
      osc('sine', 300, 2400, 0.12);
      // Piepen: Träger wird von einem Rechteck-LFO ein- und ausgeschaltet, der LFO wird schneller.
      const beep = ctx.createGain();
      beep.gain.value = 0;
      beep.connect(gate);
      const carrier = ctx.createOscillator();
      carrier.type = 'square';
      carrier.frequency.value = 1480;
      const carrierLevel = ctx.createGain();
      carrierLevel.gain.value = 0.09;
      carrier.connect(carrierLevel);
      carrierLevel.connect(beep);
      carrier.start(t);
      oscillators.push(carrier);
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(3, t);
      lfo.frequency.exponentialRampToValueAtTime(22, t + duration);
      lfo.connect(beep.gain);
      lfo.start(t);
      oscillators.push(lfo);
      this.chargeVoice = { gate, oscillators };
    }

    // ---------- Gunship ----------
    /** Dauerbrummen der Propeller, solange man im Gunship sitzt. */
    gunshipDrone(on) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      if (this.drone) {
        const old = this.drone;
        this.drone = null;
        old.gate.gain.setValueAtTime(old.gate.gain.value, t);
        old.gate.gain.linearRampToValueAtTime(0, t + 0.6);
        old.sources.forEach((s) => s.stop(t + 0.7));
      }
      if (!on) return;
      const gate = ctx.createGain();
      gate.gain.setValueAtTime(0, t);
      gate.gain.linearRampToValueAtTime(1, t + 1);
      gate.connect(this.master);
      const sources = [];
      // Propeller: Brummen mit leichtem Schwebeton, dazu gefiltertes Rauschen
      [[62, 'sawtooth', 0.12], [63.5, 'sawtooth', 0.1], [124, 'triangle', 0.06]].forEach(([freq, type, level]) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 380;
        const g = ctx.createGain();
        g.gain.value = level;
        osc.connect(filter);
        filter.connect(g);
        g.connect(gate);
        osc.start(t);
        sources.push(osc);
      });
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 260;
      const level = ctx.createGain();
      level.gain.value = 0.22;
      // Pulsieren der Rotorblätter
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 9;
      const depth = ctx.createGain();
      depth.gain.value = 0.1;
      lfo.connect(depth);
      depth.connect(level.gain);
      noise.connect(band);
      band.connect(level);
      level.connect(gate);
      noise.start(t);
      lfo.start(t);
      sources.push(noise, lfo);
      this.drone = { gate, sources };
    }

    gunshipEnter() {
      this.tone({ wave: 'square', from: 880, duration: 0.12, gain: 0.12 });
      this.tone({ wave: 'square', from: 1320, duration: 0.2, gain: 0.12, delay: 0.14 });
      this.noise({ duration: 0.9, gain: 0.5, type: 'bandpass', from: 3000, to: 300 });
    }

    /** Abschüsse der Bordkanonen, aus dem Flugzeug gehört. */
    gunshipShot(id) {
      if (id === '25') {
        this.noise({ duration: 0.06, gain: 0.45, from: 3000, to: 500 });
        this.tone({ wave: 'triangle', from: 160, to: 60, duration: 0.07, gain: 0.5 });
      } else if (id === '40') {
        this.tone({ from: 120, to: 40, duration: 0.35, gain: 1 });
        this.noise({ duration: 0.25, gain: 0.7, from: 2000, to: 200, wet: 0.3 });
      } else {
        this.tone({ from: 70, to: 18, duration: 1.6, gain: 1.8, long: 0.6 });
        this.noise({ duration: 0.4, gain: 1.1, from: 5000, to: 300, drive: true });
        this.noise({ duration: 1.4, gain: 0.8, from: 900, to: 60, long: 0.8 });
      }
    }

    /** Einschläge tief unten: dumpf und mit Verzögerung. */
    gunshipImpact(id) {
      if (id === '25') {
        this.noise({ duration: 0.12, gain: 0.18, from: 900, to: 200 });
      } else if (id === '40') {
        this.noise({ duration: 0.6, gain: 0.5, from: 700, to: 80, wet: 0.4 });
        this.tone({ from: 70, to: 30, duration: 0.4, gain: 0.5 });
      } else {
        this.explosion(35);
      }
    }

    /** Killstreak bereit */
    streakReady() {
      [660, 880, 1320].forEach((f, i) => this.tone({ wave: 'square', from: f, duration: 0.12, gain: 0.12, delay: i * 0.11 }));
    }

    /** Abschuss: der Uplink-Strahl jagt in den Himmel. */
    ragnarokShot() {
      this.tone({ from: 55, to: 10, duration: 4, gain: 2.6, long: 1 });
      this.tone({ wave: 'triangle', from: 120, to: 16, duration: 2.4, gain: 1.7, long: 0.6 });
      this.noise({ duration: 0.55, gain: 1.3, from: 8000, to: 400, drive: true, long: 0.6 });
      this.tone({ wave: 'sawtooth', from: 300, to: 26, duration: 0.8, gain: 1, drive: true });
      this.noise({ duration: 2.6, gain: 1.2, from: 1600, to: 50, long: 1 });
    }

    /** Uplink: Strahl steigt auf, kommt als Pfeifen zurück. */
    uplink() {
      this.tone({ wave: 'sawtooth', from: 120, to: 5200, duration: 0.5, gain: 0.35, long: 0.5 });
      this.tone({ from: 240, to: 8000, duration: 0.5, gain: 0.3 });
      this.tone({ from: 6000, to: 300, duration: 0.3, gain: 0.25, delay: 0.45 });
      this.noise({ duration: 0.7, gain: 0.4, type: 'bandpass', from: 400, to: 6000, long: 0.4 });
    }

    /** Einschlag der Lanze und ihr Dröhnen, solange sie brennt. */
    orbitalStrike(distance, duration) {
      const near = 1 / (1 + distance / 70);
      this.tone({ from: 70, to: 14, duration: 3, gain: 2.4 * near + 0.5, long: 1 });
      this.noise({ duration: 0.5, gain: 1.4 * near + 0.3, from: 9000, to: 500, drive: true, long: 0.6 });
      this.noise({ duration: 2.2, gain: 1.6 * near + 0.3, from: 3000, to: 60, long: 1 });
      // Dauerdröhnen
      this.tone({ wave: 'sawtooth', from: 46, to: 38, duration, gain: 0.55 * near + 0.2, attack: 0.1, long: 0.4 });
      this.tone({ wave: 'square', from: 92, to: 70, duration, gain: 0.1 * near + 0.04, attack: 0.1 });
      this.noise({ duration, gain: 0.9 * near + 0.25, from: 900, to: 300, attack: 0.1, long: 0.5 });
      this.noise({ duration, gain: 0.25 * near + 0.08, type: 'highpass', from: 4000, to: 2500, attack: 0.2 });
    }

    meteorStorm(duration) {
      this.noise({ duration: duration + 1, gain: 0.5, type: 'bandpass', from: 300, to: 1400, attack: 0.6, long: 0.6 });
    }

    meteorWhistle(distance) {
      const near = 1 / (1 + distance / 60);
      this.tone({ from: 2400, to: 260, duration: 0.95, gain: 0.12 * near + 0.04, attack: 0.2 });
    }

    /** Der Mond fällt: Sirenen und ein Grollen, das bis zum Einschlag anschwillt. */
    moonfall(duration) {
      this.siren();
      this.tone({ wave: 'sawtooth', from: 26, to: 70, duration, gain: 0.8, attack: duration * 0.8, long: 0.5 });
      this.tone({ from: 520, to: 90, duration, gain: 0.25, attack: duration * 0.7 });
      this.noise({ duration, gain: 1.1, from: 120, to: 1500, attack: duration * 0.9, long: 0.5 });
    }

    /** BIG BANG: alles läuft in einen Punkt, ein Akkord zieht sich nach oben und reißt ab. */
    universe(duration) {
      for (const [from, gain] of [[55, 0.5], [82.5, 0.35], [110, 0.3], [165, 0.2]]) this.tone({ wave: 'sawtooth', from, to: from * 4, duration, gain, attack: duration * 0.9, long: 0.4 });
      this.tone({ from: 40, to: 1600, duration, gain: 0.25, attack: duration * 0.8 });
      this.noise({ duration, gain: 0.9, type: 'bandpass', from: 200, to: 6000, attack: duration * 0.95, long: 0.3 });
    }

    /** Nach dem Urknall: ein heller Akkord, der lange ausklingt. */
    creation() {
      [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((from, i) => this.tone({ wave: 'triangle', from, duration: 6.5, gain: 0.3, delay: 0.5 + i * 0.12, attack: 1.2, long: 1 }));
    }

    /** Einschlag: Glockenschlag über dem Donner. */
    moonImpact() {
      for (const [from, gain] of [[62, 1.6], [93, 0.7], [148, 0.35]]) this.tone({ from, to: from * 0.97, duration: 7, gain, long: 1 });
      this.noise({ duration: 3.5, gain: 1.3, from: 2400, to: 40, long: 1 });
    }

    /** Vor dem Finale: Stille, dann ein schriller, steigender Ton. */
    finaleWhine() {
      this.tone({ from: 300, to: 11000, duration: 0.7, gain: 0.3, attack: 0.3 });
      this.tone({ wave: 'sawtooth', from: 30, to: 90, duration: 0.7, gain: 0.5, attack: 0.5 });
      this.noise({ duration: 0.7, gain: 0.35, type: 'highpass', from: 500, to: 10000, attack: 0.4 });
    }

    /** Finale: noch einmal tiefer und länger als die Supernova. */
    ragnarok(distance) {
      this.supernova(distance * 0.6);
      const near = 1 / (1 + distance / 80);
      this.tone({ from: 48, to: 8, duration: 6.5, gain: 2.4 * near + 0.6, long: 1 });
      this.tone({ wave: 'sawtooth', from: 180, to: 14, duration: 2.5, gain: 0.9 * near + 0.2, drive: true, long: 0.8 });
      for (let i = 0; i < 5; i++) {
        this.noise({ duration: 1.2, gain: 0.6 * near + 0.15, from: 2000, to: 80, delay: 0.5 + i * 0.45, long: 0.8 });
      }
    }

    novaChargeStop(fade = 0.15) {
      const voice = this.chargeVoice;
      if (!voice || !this.ctx) return;
      this.chargeVoice = null;
      const t = this.ctx.currentTime;
      voice.gate.gain.setValueAtTime(1, t);
      voice.gate.gain.linearRampToValueAtTime(0, t + fade);
      voice.oscillators.forEach((osc) => osc.stop(t + fade + 0.05));
    }

    novaAbort() {
      this.tone({ wave: 'sawtooth', from: 600, to: 40, duration: 0.4, gain: 0.3 });
      this.noise({ duration: 0.3, gain: 0.2, type: 'highpass', from: 3000, to: 400 });
    }

    /** Abschuss: tiefer als alles andere, dazu Scheppern und ein langer Nachhall. */
    novaShot() {
      this.tone({ from: 60, to: 12, duration: 3.6, gain: 2.4, long: 0.9 });
      this.tone({ wave: 'triangle', from: 110, to: 18, duration: 2.2, gain: 1.6, long: 0.6 });
      this.noise({ duration: 0.5, gain: 1.2, from: 7000, to: 500, drive: true, long: 0.6 });
      this.tone({ wave: 'sawtooth', from: 320, to: 28, duration: 0.7, gain: 0.9, drive: true });
      this.noise({ duration: 2.4, gain: 1.2, from: 1800, to: 50, long: 1 });
      [391, 633, 987, 1511, 2203, 3137].forEach((freq, i) => {
        this.tone({ wave: i % 2 ? 'square' : 'triangle', from: freq, to: freq * 0.93, duration: 1.5 - i * 0.18, gain: 0.13, delay: 0.02 * i, long: 0.7 });
      });
      for (let i = 0; i < 8; i++) {
        this.noise({ duration: 0.07, gain: 0.35 - i * 0.03, type: 'bandpass', from: 3000 - i * 250, delay: 0.18 + i * 0.09 + Math.random() * 0.04, long: 0.4 });
      }
    }

    /** Sog: ein wabernder Bass, ein Heulen, das ins Dunkle fällt. */
    novaPull(distance, duration) {
      const near = 1 / (1 + distance / 60);
      this.tone({ wave: 'sawtooth', from: 52, to: 30, duration: duration + 0.3, gain: 0.7 * near + 0.2, attack: 0.5, long: 0.5 });
      this.tone({ from: 900, to: 70, duration, gain: 0.35 * near + 0.1, attack: 0.3, long: 0.3 });
      this.noise({ duration: duration + 0.2, gain: 0.7 * near + 0.15, type: 'bandpass', from: 200, to: 2600, attack: 0.9, long: 0.5 });
      for (let i = 0; i < 9; i++) {
        this.noise({ duration: 0.12, gain: 0.18, type: 'bandpass', from: 500 + i * 250, delay: i * (duration / 9), long: 0.2 });
      }
    }

    /** Kollaps: kurz hochziehendes Pfeifen, dann Stille vor dem Knall. */
    novaCollapse() {
      this.tone({ from: 400, to: 9000, duration: 0.3, gain: 0.35 });
      this.noise({ duration: 0.3, gain: 0.4, type: 'highpass', from: 800, to: 9000 });
    }

    /** Die Detonation selbst. */
    supernova(distance) {
      const near = 1 / (1 + distance / 70);
      const delay = Math.min(0.25, distance / 340);
      this.tone({ from: 75, to: 11, duration: 5, gain: 3 * near + 0.5, delay, long: 1 });
      this.tone({ wave: 'triangle', from: 140, to: 20, duration: 3, gain: 2 * near + 0.3, delay, long: 0.8 });
      this.noise({ duration: 4, gain: 2 * near + 0.4, from: 3600, to: 40, delay, long: 1 });
      this.noise({ duration: 0.45, gain: 1.4 * near + 0.2, from: 9000, to: 500, delay, drive: true, long: 0.6 });
      this.tone({ wave: 'sawtooth', from: 400, to: 22, duration: 1, gain: 1.1 * near + 0.1, delay, drive: true });
      // Schwellender Nachbrand und prasselnde Trümmer
      this.noise({ duration: 2.4, gain: 0.7 * near + 0.15, type: 'bandpass', from: 700, to: 150, delay: delay + 0.4, long: 1 });
      for (let i = 0; i < 16; i++) {
        this.noise({ duration: 0.09, gain: 0.3 * near + 0.05, type: 'bandpass', from: 400 + Math.random() * 2400, delay: delay + 0.3 + i * 0.11 + Math.random() * 0.06, wet: 0.3, long: 0.3 });
      }
    }

    // ---------- Nachlademechanik der Rail-Cannon ----------
    heavyUnlock() { this.click(700, 0, 0.6); this.tone({ from: 160, to: 55, duration: 0.25, gain: 0.7 }); this.click(1400, 0.14, 0.4); }
    hiss() { this.noise({ duration: 0.8, gain: 0.3, type: 'highpass', from: 5000, to: 1800, wet: 0.2, attack: 0.05 }); }
    coreOut() { this.tone({ wave: 'sawtooth', from: 420, to: 70, duration: 0.5, gain: 0.2 }); this.click(900, 0.05, 0.5); }
    coreIn() { this.click(500, 0, 0.7); this.tone({ from: 130, to: 50, duration: 0.3, gain: 0.8 }); this.tone({ wave: 'triangle', from: 300, to: 620, duration: 0.3, gain: 0.2, delay: 0.1 }); }
    heavyLock() { this.click(600, 0, 0.8); this.tone({ from: 180, to: 40, duration: 0.35, gain: 1 }); this.tone({ wave: 'triangle', from: 1180, to: 1120, duration: 0.4, gain: 0.18, wet: 0.3 }); }
    chargeUp() {
      this.tone({ wave: 'sawtooth', from: 70, to: 980, duration: 1.05, gain: 0.22, attack: 0.8 });
      this.tone({ from: 140, to: 1960, duration: 1.05, gain: 0.25, attack: 0.8 });
    }
    ready() { this.click(2200, 0, 0.5); this.tone({ wave: 'square', from: 1320, duration: 0.09, gain: 0.14 }); this.tone({ wave: 'square', from: 1760, duration: 0.14, gain: 0.14, delay: 0.09 }); }

    shot(id, quiet) {
      if (quiet) {   // Schalldämpfer
        this.noise({ duration: 0.11, gain: 0.5, type: 'bandpass', from: 1500, to: 500 });
        this.tone({ from: 150, to: 60, duration: 0.09, gain: 0.45 });
        this.click(1900, 0.02, 0.22);
      } else if (id === 'deagle') {
        this.noise({ duration: 0.05, gain: 0.9, type: 'highpass', from: 2400 });
        this.noise({ duration: 0.34, gain: 1.2, from: 4200, to: 160, wet: 0.5, drive: true });
        this.tone({ from: 170, to: 34, duration: 0.26, gain: 1.3 });
      } else if (id === 'rocket') {
        this.launch(0);
        this.tone({ from: 200, to: 40, duration: 0.3, gain: 1.2 });
      } else if (id === 'lmg') {
        this.noise({ duration: 0.05, gain: 0.7, type: 'highpass', from: 1900 });
        this.noise({ duration: 0.2, gain: 1, from: 3000, to: 200, wet: 0.35, drive: true });
        this.tone({ from: 135, to: 42, duration: 0.13, gain: 1.05 });
      } else if (id === 'ragnarok' || id === 'moon' || id === 'bigbang') {
        this.ragnarokShot();
      } else if (id === 'nova') {
        this.novaShot();
      } else if (id === 'rail') {
        this.railShot();
      } else if (id === 'shotgun') {
        // Zwei Läufe kurz nacheinander, darunter ein satter Bass
        for (const delay of [0, 0.018]) {
          this.noise({ duration: 0.07, gain: 0.9, type: 'highpass', from: 1800, delay });
          this.noise({ duration: 0.5, gain: 1.3, from: 3000, to: 90, wet: 0.7, delay, drive: delay === 0 });
        }
        this.tone({ from: 150, to: 28, duration: 0.42, gain: 1.6 });
        this.tone({ wave: 'sawtooth', from: 110, to: 34, duration: 0.2, gain: 0.5, wet: 0.4 });
      } else if (id === 'sniper') {
        this.noise({ duration: 0.09, gain: 1.1, type: 'highpass', from: 2200 });
        this.noise({ duration: 0.75, gain: 1.4, from: 3600, to: 110, wet: 0.9 });
        this.tone({ from: 130, to: 26, duration: 0.55, gain: 1.4 });
        this.tone({ wave: 'sawtooth', from: 85, to: 30, duration: 0.25, gain: 0.5, wet: 0.5 });
      } else {
        this.noise({ duration: 0.04, gain: 0.6, type: 'highpass', from: 2800 });
        this.noise({ duration: 0.16, gain: 0.9, from: 5200, to: 420, wet: 0.25 });
        this.tone({ wave: 'triangle', from: 190, to: 45, duration: 0.11, gain: 0.9 });
      }
    }

    // ---------- Modus REALISTIC ----------
    /** Schuss einer MilSim-Waffe. Aus der Ferne kommt der Knall später und dumpfer, nah am Ohr scharf. */
    gunshot({ loud, caliber, pellets }, distance, quiet) {
      const reach = (quiet ? 45 : 320) * loud;
      const near = Math.max(0, 1 - distance / reach);
      if (near < 0.03) return;
      const g = near * near * loud, delay = distance / FPS.CONFIG.milsim.soundSpeed;
      if (quiet) {
        this.noise({ duration: 0.12, gain: 0.5 * g, type: 'bandpass', from: 1500, to: 500, delay });
        this.tone({ from: 150, to: 60, duration: 0.09, gain: 0.45 * g, delay });
        return;
      }
      const heavy = pellets || /7\.62|LAPUA|BMG|50 AE|30-06|× 57/.test(caliber) ? 1 : 0;
      if (distance < 70) this.noise({ duration: 0.05, gain: 0.8 * g, type: 'highpass', from: heavy ? 1900 : 2700, delay });
      this.noise({ duration: 0.16 + heavy * 0.14 + distance / 700, gain: g, from: 500 + 4200 * near ** 3, to: heavy ? 130 : 240, delay, wet: 0.3 + 0.6 * (1 - near) });
      this.tone({ wave: 'triangle', from: heavy ? 130 : 185, to: heavy ? 32 : 45, duration: 0.12 + heavy * 0.12, gain: 0.95 * g, delay });
    }
    /** Krähenschwarm fliegt auf. */
    caw(distance) {
      const g = Math.max(0, 1 - distance / 120) ** 2;
      if (g < 0.02) return;
      const delay = distance / FPS.CONFIG.milsim.soundSpeed;
      for (let i = 0; i < 6; i++) this.tone({ wave: 'sawtooth', from: 780 + Math.random() * 260, to: 520, duration: 0.17, gain: 0.13 * g, delay: delay + i * 0.19 + Math.random() * 0.1, wet: 0.4 });
      for (let i = 0; i < 9; i++) this.noise({ duration: 0.06, gain: 0.2 * g, type: 'bandpass', from: 900, to: 400, delay: delay + i * 0.075 });
    }
    bowstring() {
      this.tone({ wave: 'triangle', from: 240, to: 90, duration: 0.14, gain: 0.7 });
      this.noise({ duration: 0.09, gain: 0.3, type: 'bandpass', from: 2400, to: 700 });
    }
    /** Fremde Kugel am Kopf vorbei: Überschallknall oder dumpfes Surren. */
    crack(gap, supersonic) {
      const g = Math.max(0.12, 1 - gap / 5);
      if (supersonic) this.noise({ duration: 0.03, gain: 0.9 * g, type: 'highpass', from: 3400 });
      this.noise({ duration: 0.1, gain: 0.45 * g, type: 'bandpass', from: supersonic ? 4800 : 1900, to: 900, delay: 0.01 });
    }
    ricochet(distance) {
      const g = Math.max(0, 1 - distance / 60);
      if (g > 0.05) this.tone({ from: 2600 + Math.random() * 900, to: 700, duration: 0.4, gain: 0.12 * g, wet: 0.4 });
    }
    plate() { this.click(820, 0, 0.9); this.tone({ from: 190, to: 60, duration: 0.14, gain: 0.8 }); }
    flesh() { this.noise({ duration: 0.12, gain: 0.8, from: 600, to: 120 }); this.tone({ from: 110, to: 45, duration: 0.16, gain: 0.8 }); }
    cloth() { this.noise({ duration: 0.28, gain: 0.14, type: 'bandpass', from: 900, to: 1700, attack: 0.08 }); }
    selector() { this.click(2700, 0, 0.35); }
    breath(level) {
      this.noise({ duration: 0.42, gain: 0.05 + 0.12 * level, type: 'bandpass', from: 700, to: 1300, attack: 0.18 });
      this.noise({ duration: 0.5, gain: 0.04 + 0.1 * level, type: 'bandpass', from: 1100, to: 500, attack: 0.12, delay: 0.5 });
    }
    /** Taub nach einer Explosion: alles dumpf, dazu ein Pfeifen. level 0 stellt den normalen Weg wieder her. */
    deafen(level) {
      if (!this.ctx || (level <= 0 && !this.ringing)) return;
      if (!this.ringing) {
        const filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain(), osc = this.ctx.createOscillator();
        filter.type = 'lowpass';
        osc.frequency.value = 4100;
        gain.gain.value = 0;
        osc.connect(gain); gain.connect(this.out); osc.start();
        this.master.disconnect();
        this.master.connect(filter); filter.connect(this.out);
        this.ringing = { filter, gain, osc };
      }
      const { filter, gain, osc } = this.ringing;
      if (level <= 0) {
        osc.stop(); gain.disconnect(); filter.disconnect();
        this.master.disconnect();
        this.master.connect(this.out);
        this.ringing = null;
        return;
      }
      const now = this.ctx.currentTime;
      filter.frequency.setTargetAtTime(9000 * Math.pow(1 - Math.min(1, level), 2) + 350, now, 0.05);
      gain.gain.setTargetAtTime(0.035 * Math.min(1, level) * this.volume, now, 0.05);
    }

    /** Aufgestelltes MG, eigenes oder fremdes. */
    turretShot(distance) {
      const g = Math.max(0, 1 - distance / 130);
      if (g < 0.03) return;
      this.noise({ duration: 0.14, gain: 0.85 * g, from: 700 + 3200 * g, to: 200, wet: 0.25 });
      this.tone({ wave: 'triangle', from: 150, to: 38, duration: 0.12, gain: 1.1 * g });
      this.click(620, 0.02, 0.3 * g);
    }

    /** Hupe (Taunt): zweitönig, leiser mit Entfernung. */
    honk(distance) {
      const g = Math.max(0, 1 - distance / 80);
      if (g < 0.03) return;
      for (const [from, delay] of [[392, 0], [330, 0.16]]) {
        this.tone({ wave: 'square', from, duration: 0.15, gain: 0.25 * g, delay });
        this.tone({ wave: 'sawtooth', from: from * 1.26, duration: 0.15, gain: 0.12 * g, delay });
      }
    }

    /** Schuss eines Mitspielers: leiser und dumpfer, je weiter weg. */
    distantShot(distance) {
      const g = Math.max(0, 1 - distance / 90);
      if (g > 0.03) this.noise({ duration: 0.25, gain: 0.8 * g, from: 400 + 2400 * g, to: 150, wet: 0.6 });
    }

    click(freq, delay = 0, gain = 0.3) {
      this.noise({ duration: 0.035, gain, type: 'bandpass', from: freq, delay });
      this.tone({ wave: 'square', from: freq / 3, to: freq / 5, duration: 0.03, gain: gain * 0.35, delay });
    }

    breakOpen() { this.click(1100, 0, 0.55); this.noise({ duration: 0.12, gain: 0.25, type: 'bandpass', from: 900, to: 500, delay: 0.04 }); for (let i = 0; i < 4; i++) this.tone({ from: 1700 + Math.random() * 700, to: 1300, duration: 0.07, gain: 0.07, delay: 0.3 + i * 0.05 + Math.random() * 0.03, wet: 0.2 }); }
    shellsIn() { this.click(700, 0, 0.4); this.click(820, 0.06, 0.4); this.noise({ duration: 0.08, gain: 0.15, from: 700, delay: 0.02 }); }
    breakClose() { this.click(600, 0, 0.8); this.click(1900, 0.02, 0.45); this.tone({ from: 170, to: 60, duration: 0.12, gain: 0.6 }); }
    /** Waffe ans Auge heben / absetzen: Stoffrascheln und ein leises Klicken der Optik. */
    adsIn(glass) { this.noise({ duration: 0.13, gain: 0.09, type: 'bandpass', from: 500, to: 1700, attack: 0.03 }); if (glass) this.tone({ from: 2600, to: 3300, duration: 0.09, gain: 0.02, delay: 0.12, wet: 0.5 }); }
    adsOut() { this.noise({ duration: 0.1, gain: 0.06, type: 'bandpass', from: 1300, to: 450, attack: 0.02 }); }
    magOut() { this.click(1500); this.noise({ duration: 0.14, gain: 0.18, from: 900, delay: 0.03 }); }
    magIn() { this.click(900, 0, 0.45); this.click(2100, 0.07, 0.3); }
    charge() { this.click(2400, 0, 0.35); this.click(1300, 0.09, 0.45); }
    boltOpen() { this.click(2000, 0, 0.35); this.noise({ duration: 0.12, gain: 0.2, type: 'bandpass', from: 1200, to: 700, delay: 0.05 }); }
    boltClose() { this.noise({ duration: 0.09, gain: 0.2, type: 'bandpass', from: 800, to: 1400 }); this.click(1100, 0.09, 0.5); }
    casing() { this.tone({ from: 4200 + Math.random() * 900, duration: 0.09, gain: 0.05, delay: 0.32 }); }
    empty() { this.click(3000, 0, 0.3); }

    hit(head) {
      this.tone({ wave: 'square', from: head ? 1750 : 1150, to: head ? 1500 : 900, duration: 0.07, gain: 0.16 });
      if (head) this.tone({ from: 2600, duration: 0.18, gain: 0.14, delay: 0.04 });
    }

    shatter() {
      this.noise({ duration: 0.28, gain: 0.55, type: 'bandpass', from: 2600, to: 500, wet: 0.2 });
      [620, 470, 350].forEach((f, i) => this.tone({ wave: 'triangle', from: f, to: f * 0.7, duration: 0.1, gain: 0.2, delay: 0.04 * i }));
    }

    clang() {
      this.tone({ wave: 'triangle', from: 880, to: 840, duration: 0.5, gain: 0.3, wet: 0.3 });
      this.tone({ from: 1410, to: 1390, duration: 0.35, gain: 0.18 });
    }

    // Wallrunning: Aufprall an der Wand, Schleifen beim Laufen, Abstoßen.
    wallGrab() { this.noise({ duration: 0.16, gain: 0.5, from: 900, to: 220 }); this.tone({ from: 150, to: 60, duration: 0.14, gain: 0.5 }); }
    wallScrape() { this.noise({ duration: 0.12, gain: 0.07, type: 'bandpass', from: 1400 + Math.random() * 600, to: 800 }); }
    wallJump() { this.noise({ duration: 0.2, gain: 0.35, from: 2400, to: 500 }); this.tone({ from: 220, to: 420, duration: 0.14, gain: 0.3 }); this.click(1300, 0, 0.3); }

    // Movement
    slideStart(boosted) {
      this.noise({ duration: 0.28, gain: boosted ? 0.5 : 0.25, from: 2600, to: 700 });
      if (boosted) this.tone({ from: 140, to: 260, duration: 0.18, gain: 0.25 });
    }
    slideLoop(amount) { this.noise({ duration: 0.14, gain: 0.05 + amount * 0.09, type: 'bandpass', from: 900 + amount * 900 + Math.random() * 300, to: 600 }); }
    dash() {
      this.noise({ duration: 0.3, gain: 0.55, type: 'bandpass', from: 600, to: 3800 });
      this.tone({ wave: 'triangle', from: 180, to: 520, duration: 0.16, gain: 0.3 });
      this.noise({ duration: 0.08, gain: 0.3, from: 5000, to: 1500 });
    }
    doubleJump() { this.noise({ duration: 0.18, gain: 0.3, from: 900, to: 2600 }); this.tone({ wave: 'triangle', from: 300, to: 620, duration: 0.12, gain: 0.18 }); }
    slamStart() { this.noise({ duration: 0.35, gain: 0.4, type: 'bandpass', from: 2400, to: 500 }); this.tone({ wave: 'sawtooth', from: 400, to: 90, duration: 0.3, gain: 0.15 }); }
    slam() {
      this.tone({ from: 95, to: 28, duration: 0.6, gain: 1.3, long: 0.4 });
      this.noise({ duration: 0.5, gain: 0.9, from: 2600, to: 120, drive: true, long: 0.3 });
      this.click(400, 0, 0.8);
    }
    pad() {
      this.tone({ wave: 'triangle', from: 160, to: 900, duration: 0.35, gain: 0.35 });
      this.tone({ from: 80, to: 240, duration: 0.25, gain: 0.5 });
      this.noise({ duration: 0.3, gain: 0.3, type: 'bandpass', from: 500, to: 3000 });
    }
    mantle() { this.noise({ duration: 0.18, gain: 0.25, from: 500, to: 1400 }); this.click(700, 0.05, 0.3); }

    jump() { this.noise({ duration: 0.12, gain: 0.16, from: 700, to: 1500 }); }
    land() { this.noise({ duration: 0.13, gain: 0.3, from: 420, to: 130 }); }
    /** Fremder Stiefel in der Kriegssimulation. near 0–1, kind: Untergrund. */
    boot(near, kind) {
      const g = 0.32 * near;
      if (g < 0.01) return;
      if (kind === 'metal') { this.tone({ wave: 'triangle', from: 310, to: 170, duration: 0.09, gain: 0.5 * g, wet: 0.3 }); this.noise({ duration: 0.05, gain: g, type: 'bandpass', from: 2200, to: 1100 }); }
      else if (kind === 'wood') { this.tone({ from: 170, to: 80, duration: 0.09, gain: 1.4 * g }); this.noise({ duration: 0.05, gain: 0.5 * g, from: 900, to: 300 }); }
      else if (kind === 'snow') this.noise({ duration: 0.16, gain: 0.9 * g, type: 'bandpass', from: 2600, to: 1300, attack: 0.03 });
      else if (kind === 'stone') { this.noise({ duration: 0.05, gain: 1.2 * g, type: 'bandpass', from: 1500, to: 500, wet: 0.35 }); this.tone({ from: 130, to: 60, duration: 0.07, gain: g }); }
      else this.noise({ duration: 0.11, gain: 1.4 * g, from: 750, to: 180 });
    }
    step() { this.noise({ duration: 0.07, gain: 0.09, from: 600, to: 200 }); }
    select() { this.click(1800, 0, 0.25); this.click(1100, 0.08, 0.3); }
  }

  FPS.Sound = Sound;
})();
