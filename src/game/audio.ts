import type { GameSettings, HumanRarity } from './types';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private settings: GameSettings = {
    musicMuted: false,
    sfxMuted: false,
    musicVolume: 0.38,
    sfxVolume: 0.72,
    cameraSensitivity: 1.0,
    shadowsEnabled: true,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applySettings(this.settings);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = { ...settings };
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(
      settings.musicMuted ? 0 : settings.musicVolume * 0.4,
      now,
      0.04,
    );
    this.sfxGain.gain.setTargetAtTime(
      settings.sfxMuted ? 0 : settings.sfxVolume * 0.65,
      now,
      0.03,
    );
  }

  public startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Tropical marimba/steel-drum arpeggio loop at ~136 BPM eighth notes
    const melodyNotes = [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
      523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33,
      587.33, 698.46, 880.0, 698.46, 987.77, 880.0, 783.99, 659.25,
      523.25, 587.33, 659.25, 783.99, 659.25, 523.25, 392.0, 440.0,
    ];
    const bassNotes = [
      130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
      130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0,
      146.83, 0, 220.0, 0, 196.0, 0, 246.94, 0,
      130.81, 0, 164.81, 0, 196.0, 0, 130.81, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.settings.musicMuted) {
        return;
      }
      const idx = this.step % melodyNotes.length;
      this.step++;
      const now = this.ctx.currentTime;

      // Steel pan / marimba lead
      const freq = melodyNotes[idx];
      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, now);

        const overGain = this.ctx.createGain();
        overGain.gain.setValueAtTime(0.18, now);

        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(env);
        overtone.connect(overGain);
        overGain.connect(env);
        env.connect(this.musicGain);
        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.25);
        overtone.stop(now + 0.25);
      }

      // Warm bass pluck
      const bass = bassNotes[idx];
      if (bass > 0) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bass, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    }, 220);
  }

  public stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.25,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainVal: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const env = ctx.createGain();
    const now = ctx.currentTime;
    env.gain.setValueAtTime(gainVal, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
  }

  public playCastNet(): void {
    this.playTone(260, 680, 0.16, 'triangle', 0.22);
    this.playNoiseBurst(0.18, 1200, 0.25);
  }

  public playSplash(): void {
    this.playNoiseBurst(0.28, 700, 0.34);
    this.playTone(240, 110, 0.18, 'sine', 0.18);
  }

  public playCatchHuman(rarity: HumanRarity): void {
    // Funny cartoon "woah-boing!" human surprise + bubble pop
    this.playTone(300, 740, 0.14, 'triangle', 0.26);
    this.playTone(540, 390, 0.16, 'sine', 0.22, 0.08);
    if (rarity === 'golden' || rarity === 'legendary') {
      this.playTone(880, 1320, 0.22, 'triangle', 0.24, 0.1);
      this.playTone(1174, 1760, 0.25, 'sine', 0.22, 0.18);
    }
  }

  public playDeliverCoins(count = 1): void {
    const clinks = Math.min(5, Math.max(1, count));
    for (let i = 0; i < clinks; i++) {
      const delay = i * 0.06;
      const base = 980 + i * 110;
      this.playTone(base, base * 1.45, 0.13, 'sine', 0.22, delay);
    }
  }

  public playDash(): void {
    this.playTone(220, 820, 0.2, 'sawtooth', 0.12);
    this.playNoiseBurst(0.22, 1600, 0.28);
  }

  public playUpgrade(): void {
    this.playTone(523.25, 659.25, 0.11, 'triangle', 0.24, 0);
    this.playTone(659.25, 783.99, 0.12, 'triangle', 0.24, 0.07);
    this.playTone(783.99, 1046.5, 0.2, 'triangle', 0.28, 0.14);
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.25, idx * 0.075);
    });
  }

  public playAchievement(): void {
    this.playTone(659.25, 659.25, 0.12, 'sine', 0.24, 0);
    this.playTone(880, 880, 0.14, 'sine', 0.24, 0.09);
    this.playTone(1318.5, 1318.5, 0.28, 'triangle', 0.26, 0.18);
  }

  public playButtonClick(): void {
    this.playTone(620, 840, 0.06, 'sine', 0.15);
  }

  public playError(): void {
    this.playTone(240, 140, 0.16, 'sawtooth', 0.14);
  }

  public playTrinketFound(): void {
    const notes = [659.25, 880, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.03, 0.22, 'sine', 0.22, i * 0.06);
    });
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const duration = 1.4;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public dispose(): void {
    this.stopMusicLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const gameAudio = new GameAudioEngine();
