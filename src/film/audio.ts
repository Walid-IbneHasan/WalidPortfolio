/**
 * Synthesised ambience: a low hall drone, air that rises with travel speed,
 * soft footsteps while walking and a chime on arrival. No audio files.
 */
export class FilmAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private airGain: GainNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastStep = -1;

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

    // Shared noise buffer for air and footsteps.
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    this.noise = buffer;

    const air = context.createBufferSource();
    air.buffer = buffer;
    air.loop = true;
    const airFilter = context.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.value = 500;
    airFilter.Q.value = 0.6;
    const airGain = context.createGain();
    airGain.gain.value = 0;
    air.connect(airFilter).connect(airGain).connect(master);
    air.start();
    this.airFilter = airFilter;
    this.airGain = airGain;
  }

  /** Call every frame with the normalised speed (0..1) and the playhead. */
  update(speed: number, playhead: number, walking: boolean) {
    if (!this.context || !this.running || !this.airGain || !this.airFilter) return;
    const now = this.context.currentTime;
    this.airGain.gain.setTargetAtTime(Math.min(0.22, speed * 0.3), now, 0.12);
    this.airFilter.frequency.setTargetAtTime(420 + speed * 1500, now, 0.15);
    const step = Math.floor(playhead / 11);
    if (walking && speed > 0.03 && step !== this.lastStep) this.footstep(speed);
    this.lastStep = step;
  }

  private footstep(speed: number) {
    if (!this.context || !this.master || !this.noise) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16 + speed * 0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now, Math.random() * 1.5, 0.2);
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
