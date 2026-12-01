// Synthesised table sounds. Created lazily from a user gesture; never touched during SSR.
export class PoolAudio {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    this.noise = buf;
  }
  private burst(freq: number, q: number, gain: number, len: number) {
    const c = this.ctx; if (!c || !this.noise || gain < 0.01) return;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(Math.min(0.9, gain), t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(c.destination); src.start(t); src.stop(t + len + 0.02);
  }
  private tone(freq: number, gain: number, len: number) {
    const c = this.ctx; if (!c || gain < 0.01) return;
    const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime;
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  cue(v: number) { this.burst(1800, 4, 0.25 + v * 0.5, 0.06); this.tone(420, 0.15 * v, 0.05); }
  ball(v: number) { this.burst(3200, 6, 0.15 + v * 0.8, 0.05); this.tone(1900, 0.1 * v, 0.03); }
  rail(v: number) { this.tone(130, 0.35 * v, 0.12); this.burst(500, 1.5, 0.2 * v, 0.08); }
  pocket(v: number) { this.tone(220, 0.35, 0.18); this.burst(700, 2, 0.25 + v * 0.3, 0.16); }
}
