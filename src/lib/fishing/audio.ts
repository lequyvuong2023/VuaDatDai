// Procedural audio requested in the brief; one bounded context per fishing screen.
export class FishingAudio {
  private context: AudioContext | null = null;
  private bus: GainNode | null = null;
  muted = false;
  async resume() {
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 12;
      limiter.connect(ctx.destination);
      this.bus = ctx.createGain();
      this.bus.gain.value = 0.13;
      this.bus.connect(limiter);
    }
    if (this.context.state === "suspended") await this.context.resume();
  }
  play(kind: "cast" | "bite" | "catch" | "miss") {
    const ctx = this.context,
      bus = this.bus;
    if (!ctx || !bus || this.muted || document.hidden || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const tones =
      kind === "bite"
        ? [880, 1320]
        : kind === "catch"
          ? [660, 880, 1100]
          : kind === "miss"
            ? [260, 180]
            : [210, 90];
    tones.forEach((frequency, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = kind === "cast" ? "sine" : "triangle";
      osc.frequency.setValueAtTime(frequency, now + i * 0.09);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, frequency * 0.5),
        now + i * 0.09 + 0.17,
      );
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.45, now + i * 0.09 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.24);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    });
  }
  close() {
    void this.context?.close();
    this.context = null;
    this.bus = null;
  }
}
