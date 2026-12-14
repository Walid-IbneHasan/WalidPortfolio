/**
 * Synthesised ambience: a low hall drone, a soft chord that swells while the camera
 * travels and fades when it rests, and a chime on arrival. No audio files.
 */

/**
 * Travel pad voices: [frequency Hz, level, beat Hz]. An open C chord with an added ninth, which
 * sits over the A drone and under both arrival chimes (C and G). Each voice is two sines a
 * fraction of a hertz apart, so the chord shimmers slowly instead of sounding like a held tone.
 */
const PAD_VOICES = [
  [130.81, 0.5, 0.31],
  [196.0, 0.42, 0.47],
  [261.63, 0.3, 0.6],
  [329.63, 0.26, 0.38],
  [392.0, 0.16, 0.71],
  [587.33, 0.07, 0.53],
] as const;
const PAD_LEVEL = 0.1;
export class FilmAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private padGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padLevel = 0;

  get running() {
    return this.context?.state === "running";
  }

  async start() {
    if (!this.context) this.build();
    await this.context?.resume();
    if (this.master && this.context) {
      this.master.gain.cancelScheduledValues(this.context.currentTime);
      this.master.gain.linearRampToValueAtTime(0.55, this.context.currentTime + 1.2);
    }
  }

  stop() {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.4);
    window.setTimeout(() => void this.context?.suspend(), 450);
  }

  private build() {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const context = new Ctor();
    this.context = context;
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    this.master = master;

    // Hall drone: two detuned low partials through a slow breathing filter.
    const droneFilter = context.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 220;
    const droneGain = context.createGain();
    droneGain.gain.value = 0.16;
    droneFilter.connect(droneGain).connect(master);
    for (const [frequency, type] of [[55, "sine"], [82.6, "triangle"], [110.4, "sine"]] as const) {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.value = type === "triangle" ? 0.25 : 0.6;
      oscillator.connect(gain).connect(droneFilter);
      oscillator.start();
    }
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(droneFilter.frequency);
    lfo.start();

    // Travel pad. Pitch never follows speed: a rising tone or rushing air reads as an engine.
    const padFilter = context.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 520;
    padFilter.Q.value = 0.3;
    const padGain = context.createGain();
    padGain.gain.value = 0;
    padFilter.connect(padGain).connect(master);
    for (const [frequency, level, beat] of PAD_VOICES) {
      for (const offset of [-beat / 2, beat / 2]) {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency + offset;
        const gain = context.createGain();
        gain.gain.value = level;
        oscillator.connect(gain).connect(padFilter);
        oscillator.start();
      }
    }
    this.padFilter = padFilter;
    this.padGain = padGain;
  }

  /** Call every frame with the normalised travel speed (0..1). */
  update(speed: number) {
    if (!this.context || !this.running || !this.padGain || !this.padFilter) return;
    const now = this.context.currentTime;
    const level = Math.min(1, speed * 1.6);
    // Swell in gently, fade out more slowly so the chord is still ringing under the arrival chime.
    const rising = level > this.padLevel;
    this.padLevel = level;
    this.padGain.gain.setTargetAtTime(level * PAD_LEVEL, now, rising ? 0.35 : 0.8);
    this.padFilter.frequency.setTargetAtTime(520 + level * 900, now, 0.5);
  }

  chime(accent = false) {
    if (!this.context || !this.master || !this.running) return;
    const now = this.context.currentTime;
    const base = accent ? 392 : 523.25;
    for (const [ratio, level, delay] of [[1, 0.09, 0], [1.5, 0.06, 0.07], [2, 0.035, 0.14]] as const) {
      const oscillator = this.context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = base * ratio;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(level, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.4);
      oscillator.connect(gain).connect(this.master);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + 1.5);
    }
  }

  dispose() {
    void this.context?.close();
    this.context = null;
  }
}
