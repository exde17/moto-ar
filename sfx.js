// Efectos de sonido generados con Web Audio (sin archivos de audio).
// En iPhone el audio solo arranca después de un toque: llama a unlock() dentro de un click.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.lastClank = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      // ruido blanco reutilizable
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  get ready() { return this.ctx && this.ctx.state === 'running'; }

  _env(gain, t0, attack, peak, decay) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  _noise(t0, dur) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(t0, Math.random());
    s.stop(t0 + dur);
    return s;
  }

  // Ráfaga de aire cuando la moto se desarma
  whoosh() {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    const src = this._noise(t, 1.2);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(250, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
    bp.frequency.exponentialRampToValueAtTime(600, t + 1.1);
    const g = c.createGain();
    this._env(g, t, 0.12, 0.9, 1.0);
    src.connect(bp).connect(g).connect(this.master);
  }

  // Golpe metálico de una pieza encajando
  clank() {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    if (t - this.lastClank < 0.06) return;
    this.lastClank = t;
    const base = 420 + Math.random() * 700;
    const out = c.createGain();
    out.gain.value = 0.22;
    out.connect(this.master);
    [1, 2.76, 5.4, 8.93].forEach((r, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * r;
      const g = c.createGain();
      this._env(g, t, 0.002, 0.5 / (i + 1), 0.12 + 0.18 / (i + 1));
      o.connect(g).connect(out);
      o.start(t); o.stop(t + 0.4);
    });
    const click = this._noise(t, 0.04);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const cg = c.createGain(); this._env(cg, t, 0.001, 0.4, 0.03);
    click.connect(hp).connect(cg).connect(out);
  }

  // Motor que acelera cuando la moto termina de armarse
  rev() {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime, dur = 2.2;
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(3 * x); }
    shaper.curve = curve;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4;
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(2200, t + 0.55);
    lp.frequency.exponentialRampToValueAtTime(700, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.setValueAtTime(0.5, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // "putt-putt" del motor
    const trem = c.createGain(); trem.gain.value = 0.6;
    const lfo = c.createOscillator(); lfo.type = 'square';
    lfo.frequency.setValueAtTime(14, t);
    lfo.frequency.exponentialRampToValueAtTime(46, t + 0.55);
    lfo.frequency.exponentialRampToValueAtTime(20, t + dur);
    const lfoAmt = c.createGain(); lfoAmt.gain.value = 0.4;
    lfo.connect(lfoAmt).connect(trem.gain);
    [[1, 'sawtooth'], [0.5, 'square'], [1.01, 'sawtooth']].forEach(([m, type]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(48 * m, t);
      o.frequency.exponentialRampToValueAtTime(150 * m, t + 0.55);
      o.frequency.exponentialRampToValueAtTime(70 * m, t + dur);
      o.connect(shaper);
      o.start(t); o.stop(t + dur);
    });
    lfo.start(t); lfo.stop(t + dur);
    shaper.connect(lp).connect(trem).connect(g).connect(this.master);
  }

  // Sonido del holograma al aparecer / desaparecer
  holo(on = true) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(on ? 180 : 900, t);
    o.frequency.exponentialRampToValueAtTime(on ? 900 : 160, t + 0.5);
    const o2 = c.createOscillator(); o2.type = 'sine';
    o2.frequency.setValueAtTime(on ? 187 : 905, t);
    o2.frequency.exponentialRampToValueAtTime(on ? 1810 : 170, t + 0.5);
    const g = c.createGain(); this._env(g, t, 0.05, 0.18, 0.55);
    o.connect(g); o2.connect(g); g.connect(this.master);
    o.start(t); o2.start(t); o.stop(t + 0.7); o2.stop(t + 0.7);
  }

  // Destellos al final
  sparkle() {
    if (!this.ready) return;
    const c = this.ctx, t0 = c.currentTime;
    [1318.5, 1568, 1975.5, 2637].forEach((f, i) => {
      const t = t0 + i * 0.07;
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = c.createGain(); this._env(g, t, 0.005, 0.12, 0.5);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 0.6);
    });
  }
}
