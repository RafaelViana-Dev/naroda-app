import { Platform } from 'react-native';

type AudioCtxCtor = typeof AudioContext;

class RushAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || Platform.OS !== 'web' || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const win = window as unknown as {
        AudioContext?: AudioCtxCtor;
        webkitAudioContext?: AudioCtxCtor;
      };
      const Ctor = win.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playShoot(isLocal = true): void {
    const vol = isLocal ? 0.14 : 0.06;
    this.playTone(isLocal ? 780 : 620, 145, 0.09, 'sawtooth', vol);
    this.playTone(260, 90, 0.07, 'triangle', vol * 0.8);
  }

  public playDash(): void {
    this.playTone(240, 620, 0.12, 'triangle', 0.12);
    this.playTone(460, 180, 0.14, 'sine', 0.08, 0.04);
  }

  public playReload(): void {
    this.playTone(520, 660, 0.06, 'square', 0.06);
    this.playTone(720, 980, 0.07, 'triangle', 0.07, 0.09);
  }

  public playHit(): void {
    this.playTone(960, 420, 0.07, 'triangle', 0.13);
  }

  public playWallHit(): void {
    this.playTone(290, 120, 0.045, 'square', 0.045);
  }

  public playPickup(): void {
    this.playTone(523.25, 659.25, 0.09, 'sine', 0.1);
    this.playTone(659.25, 880, 0.11, 'sine', 0.11, 0.07);
  }

  public playHeal(): void {
    this.playTone(523.25, 659.25, 0.12, 'triangle', 0.1);
    this.playTone(659.25, 783.99, 0.12, 'triangle', 0.11, 0.09);
    this.playTone(783.99, 1046.5, 0.18, 'sine', 0.12, 0.18);
  }

  public playKill(): void {
    this.playTone(440, 220, 0.14, 'sawtooth', 0.14);
    this.playTone(660, 880, 0.16, 'triangle', 0.12, 0.08);
  }

  public playCountdown(isGo = false): void {
    if (isGo) {
      this.playTone(587.33, 880, 0.22, 'triangle', 0.14);
    } else {
      this.playTone(440, 440, 0.1, 'sine', 0.09);
    }
  }
}

export const rushAudio = new RushAudioEngine();
