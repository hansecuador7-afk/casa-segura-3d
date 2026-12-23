// Sirena bitonal del sistema de alarma.
// - Escritorio / Android: Web Audio API (oscilador persistente + ganancia).
// - iPhone / iPad: elemento <audio> con un WAV bitonal generado en el navegador.
//   En iOS el Web Audio se silencia con el interruptor de timbre y puede quedar
//   "interrupted" al cambiar de app; un elemento multimedia sí suena y se comporta
//   como reproducción de medios. El WAV se arranca (en silencio) en el primer toque
//   y luego solo se sube el volumen cuando hay alarma.

export function detectIOS(nav) {
  if (!nav) return false;
  const ua = nav.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ en modo escritorio se presenta como Mac con pantalla táctil.
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1;
}

const TONE_MS = 380; // duración de cada tono (grave / agudo)
const TONE_REPEATS = 3; // 3 pares grave-agudo => 2,28 s en bucle
const WAV_SR = 22050;

/**
 * Genera un WAV PCM 16 bits mono con el patrón bitonal de la sirena (640 Hz / 920 Hz).
 * Devuelve un Blob listo para usar como src de un elemento <audio>.
 */
export function createSirenWavBlob() {
  const segDur = TONE_MS / 1000;
  const segments = TONE_REPEATS * 2;
  const total = Math.round(WAV_SR * segDur * segments); // 50274 muestras
  const buffer = new ArrayBuffer(44 + total * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + total * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // tamaño del bloque fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, WAV_SR, true);
  view.setUint32(28, WAV_SR * 2, true); // bytes por segundo
  view.setUint16(32, 2, true); // alineación de bloque
  view.setUint16(34, 16, true); // bits por muestra
  writeStr(36, 'data');
  view.setUint32(40, total * 2, true);

  for (let i = 0; i < total; i++) {
    const t = i / WAV_SR;
    const seg = Math.min(segments - 1, Math.floor(t / segDur));
    const local = t - seg * segDur;
    const freq = seg % 2 === 0 ? 640 : 920;
    const attack = Math.min(1, local / 0.014);
    const release = Math.min(1, (segDur - local) / 0.024);
    const env = Math.max(0, Math.min(attack, release));

    // Onda de sierra suavizada (suma de armónicos con decaimiento) para un timbre
    // parecido al del oscilador con filtro paso bajo del camino Web Audio.
    let value = 0;
    for (let h = 1; h <= 7; h++) {
      value += (Math.sin(2 * Math.PI * h * freq * local) / h) * Math.exp(-0.34 * (h - 1));
    }
    const sample = Math.max(-1, Math.min(1, value * 0.27 * env));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export class Siren {
  constructor() {
    // --- Web Audio (escritorio / Android)
    this.ctx = null;
    this.master = null;
    this.nodes = null;
    this._timer = null;
    this._hi = false;
    this._patternOn = false;
    this._gainTarget = -1;
    this._lastResume = 0;

    // --- ruta multimedia (iOS)
    this._ios = detectIOS(typeof navigator !== 'undefined' ? navigator : null);
    this._audioEl = null;
    this._mediaUrl = null;
    this._mediaTarget = -1;
    this._lastMediaPlay = 0;

    // --- estado común
    this.enabled = true;
    this.playing = false;

    if (typeof document !== 'undefined') {
      // Al volver del segundo plano intentamos reanudar la salida si ya estaba activada.
      this._onVisibility = () => {
        if (!document.hidden && (this.ctx || this._audioEl)) this.unlock();
      };
      document.addEventListener('visibilitychange', this._onVisibility);
    }
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
  }

  _configureSession() {
    // Safari 16.4+: declarar intención de reproducción hace que el audio suene
    // aunque el interruptor de timbre/silencio del iPhone esté activado.
    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      /* API experimental o restringida: se ignora */
    }
  }

  /**
   * Debe llamarse dentro de un gesto del usuario (pointerdown, click, keydown).
   * En iOS arranca el elemento <audio> en silencio; en el resto crea/reanuda el
   * AudioContext y deja el grafo de la sirena ya construido y en marcha (ganancia 0).
   */
  unlock() {
    this._configureSession();

    if (this._ios) {
      if (this._primeMedia()) {
        this._updateMedia(true);
        return Promise.resolve();
      }
      // Si el elemento multimedia no se pudiera crear, se intenta la ruta Web Audio.
    }

    return this._unlockWebAudio();
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.enabled) this.unlock();
    if (this._ios && this._audioEl) {
      this._updateMedia(false);
      return;
    }
    if (this._ios) return;
    this._applyGain();
  }

  setPlaying(on) {
    const next = !!on;
    if (next === this.playing) {
      if (next) this._refresh();
      return;
    }
    this.playing = next;
    if (next) this._beginPlaying();
    else this._stopPlaying();
  }

  _beginPlaying() {
    if (this._ios) {
      // Si aún no hubo un gesto, unlock() se encargará cuando ocurra.
      if (this._audioEl) this._updateMedia(false);
      return;
    }
    this._configureSession();
    this._ensureWebAudio();
    if (this.nodes) this._startPattern();
    this._applyGain();
  }

  _stopPlaying() {
    if (this._ios) {
      if (this._audioEl) this._updateMedia(false);
      return;
    }
    this._stopPattern();
    this._applyGain();
  }

  _refresh() {
    if (this._ios) {
      if (this._audioEl) this._updateMedia(false);
      return;
    }
    this._ensureWebAudio();
    this._applyGain();
  }

  // ------------------------------------------------------------ iOS (media)
  _primeMedia() {
    try {
      if (!this._audioEl) {
        this._mediaUrl = URL.createObjectURL(createSirenWavBlob());
        const el = new Audio();
        el.src = this._mediaUrl;
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
        el.playsInline = true;
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.setAttribute('aria-hidden', 'true');
        this._audioEl = el;
        this._mediaTarget = 0;
      }
      return true;
    } catch {
      this._audioEl = null;
      return false;
    }
  }

  _tryPlayMedia(force) {
    const el = this._audioEl;
    if (!el || !el.paused) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - this._lastMediaPlay < 600) return;
    this._lastMediaPlay = now;
    try {
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* se reintentará en el siguiente gesto */
    }
  }

  _updateMedia(forcePlay) {
    const el = this._audioEl;
    if (!el) return;
    const target = this.playing && this.enabled ? 0.8 : 0;
    if (this._mediaTarget !== target) {
      this._mediaTarget = target;
      try {
        el.volume = target;
      } catch {
        /* volumen no modificable: se ignora */
      }
    }
    // El elemento sigue reproduciéndose en bucle incluso en silencio para no perder
    // el permiso de reproducción otorgado en el primer gesto.
    this._tryPlayMedia(!!forcePlay);
  }

  // ------------------------------------------------------------ Web Audio
  _unlockWebAudio() {
    if (!this.supported) return Promise.resolve();
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
        this._gainTarget = 0;
        this.ctx.onstatechange = () => {
          if (this.ctx && this.ctx.state === 'running' && this.playing) this._applyGain(true);
        };
      }
      if (!this.nodes) this._buildNodes();
      if (this.ctx.state !== 'running') {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      this._applyGain();
    } catch {
      /* sin audio disponible */
    }
    return Promise.resolve();
  }

  _buildNodes() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 640;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.value = 0.9;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(); // queda en marcha con la ganancia general a 0 hasta que haya alarma

    this.nodes = { osc, filter, gain };
    if (this.playing) this._startPattern();
  }

  _ensureWebAudio() {
    if (!this.ctx) return;
    try {
      if (!this.nodes) this._buildNodes();
      if (this.ctx.state !== 'running') {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - this._lastResume > 700) {
          this._lastResume = now;
          const p = this.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      }
    } catch {
      /* se reintentará en el próximo gesto */
    }
  }

  _startPattern() {
    if (this._patternOn) return;
    this._patternOn = true;
    this._hi = false;
    try {
      if (this.nodes && this.ctx) {
        const t = this.ctx.currentTime;
        this.nodes.osc.frequency.cancelScheduledValues(t);
        this.nodes.osc.frequency.setValueAtTime(640, t);
      }
    } catch {
      /* frecuencia no disponible todavía */
    }
    this._timer = window.setInterval(() => {
      if (!this.nodes || !this.ctx) return;
      this._hi = !this._hi;
      try {
        this.nodes.osc.frequency.setTargetAtTime(this._hi ? 920 : 640, this.ctx.currentTime, 0.02);
      } catch {
        /* contexto cerrado */
      }
    }, TONE_MS);
  }

  _stopPattern() {
    if (this._timer) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
    this._patternOn = false;
  }

  _applyGain(force = false) {
    if (!this.ctx || !this.master) return;
    const target = this.playing && this.enabled ? 0.16 : 0;
    if (!force && this._gainTarget === target) return;
    this._gainTarget = target;
    const t = this.ctx.currentTime;
    try {
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(target, t, target > 0 ? 0.04 : 0.07);
    } catch {
      try {
        this.master.gain.value = target;
      } catch {
        /* nodo no disponible */
      }
    }
  }
}
