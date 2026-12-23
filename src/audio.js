// Sirena bitonal generada con Web Audio API (sin archivos de audio externos).

export class Siren {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.nodes = null;
    this.enabled = true;
    this.playing = false;
    this._timer = null;
    this._hi = false;
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
  }

  async unlock() {
    if (!this.supported) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* el navegador lo reintentará en el siguiente gesto */
      }
    }
    this._applyGain();
    if (this.playing && !this.nodes) this._start();
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.unlock();
    this._applyGain();
  }

  _applyGain() {
    if (!this.ctx || !this.master) return;
    const target = this.playing && this.enabled ? 0.16 : 0;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  setPlaying(on) {
    if (on === this.playing) return;
    this.playing = on;
    if (on) this._start();
    else this._stop();
    this._applyGain();
  }

  _start() {
    if (!this.ctx) {
      // Si aún no hay contexto, unlock() lo creará en el primer gesto del usuario.
      if (this.supported) this.unlock();
      return;
    }
    if (this.nodes) return;

    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 760;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.value = 0.9;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();

    this.nodes = { osc, filter, gain };
    this._hi = false;
    osc.frequency.setValueAtTime(640, ctx.currentTime);

    // Patrón bitonal clásico de sirena de alarma.
    this._timer = window.setInterval(() => {
      if (!this.nodes || !this.ctx) return;
      this._hi = !this._hi;
      this.nodes.osc.frequency.setTargetAtTime(this._hi ? 920 : 640, this.ctx.currentTime, 0.02);
    }, 380);
  }

  _stop() {
    if (this._timer) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
    const nodes = this.nodes;
    this.nodes = null;
    if (!nodes || !this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      nodes.gain.gain.setTargetAtTime(0, t, 0.03);
      nodes.osc.stop(t + 0.25);
    } catch {
      /* ya detenido */
    }
    window.setTimeout(() => {
      try {
        nodes.osc.disconnect();
        nodes.filter.disconnect();
        nodes.gain.disconnect();
      } catch {
        /* nodos ya liberados */
      }
    }, 400);
  }
}
