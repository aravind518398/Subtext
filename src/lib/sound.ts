const MUTE_STORAGE_KEY = 'subtext_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      } catch {
        this.muted = false;
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(params: {
    freqStart: number;
    freqEnd?: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    delay?: number;
  }) {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + (params.delay ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freqStart, startTime);
    if (params.freqEnd && params.freqEnd !== params.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        params.freqEnd,
        startTime + params.duration
      );
    }

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(params.gain, startTime + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + params.duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + params.duration + 0.01);
  }

  playClick() {
    this.playTone({ freqStart: 540, freqEnd: 340, duration: 0.035, gain: 0.045, type: 'triangle' });
  }

  playToggle(on: boolean) {
    this.playTone({
      freqStart: on ? 440 : 540,
      freqEnd: on ? 620 : 380,
      duration: 0.06,
      gain: 0.05,
      type: 'sine',
    });
  }

  playPlayerJoined() {
    this.playTone({ freqStart: 523.25, duration: 0.11, gain: 0.055, type: 'sine', delay: 0 });
    this.playTone({ freqStart: 659.25, duration: 0.16, gain: 0.055, type: 'sine', delay: 0.08 });
  }

  playReveal() {
    this.playTone({ freqStart: 392, freqEnd: 440, duration: 0.18, gain: 0.05, type: 'sine', delay: 0 });
    this.playTone({ freqStart: 587.33, duration: 0.22, gain: 0.04, type: 'triangle', delay: 0.04 });
  }

  playHide() {
    this.playTone({ freqStart: 340, freqEnd: 240, duration: 0.08, gain: 0.035, type: 'sine' });
  }

  playRoundStart() {
    this.playTone({ freqStart: 440, duration: 0.1, gain: 0.055, type: 'sine', delay: 0 });
    this.playTone({ freqStart: 554.37, duration: 0.12, gain: 0.055, type: 'sine', delay: 0.07 });
    this.playTone({ freqStart: 659.25, duration: 0.22, gain: 0.06, type: 'sine', delay: 0.14 });
  }

  playTimerWarning() {
    this.playTone({ freqStart: 880, duration: 0.07, gain: 0.05, type: 'triangle', delay: 0 });
    this.playTone({ freqStart: 880, duration: 0.07, gain: 0.05, type: 'triangle', delay: 0.11 });
  }

  playResultsReveal() {
    this.playTone({ freqStart: 523.25, duration: 0.12, gain: 0.055, type: 'sine', delay: 0 });
    this.playTone({ freqStart: 659.25, duration: 0.12, gain: 0.055, type: 'sine', delay: 0.09 });
    this.playTone({ freqStart: 783.99, duration: 0.28, gain: 0.065, type: 'sine', delay: 0.18 });
  }
}

export const soundEngine = new SoundEngine();
