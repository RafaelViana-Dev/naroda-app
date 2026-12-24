/** Sons da Bomba de Palavras no navegador, gerados na hora com Web Audio. */

export type BombaSound = 'tick' | 'boom' | 'buzzer' | 'ding';

let ctx: AudioContext | null = null;

/** Precisa ser chamada dentro de um toque: o navegador só libera som assim. */
export function loadBombaSounds(): void {
  try {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!ctx && Ctor) ctx = new Ctor();
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => undefined);
  } catch {
    ctx = null; // Sem áudio, o jogo segue com vibração e visual
  }
}

function tone(
  audio: AudioContext,
  from: number,
  to: number,
  seconds: number,
  type: OscillatorType,
  volume: number,
  delay = 0,
): void {
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds);
}

function noise(audio: AudioContext, seconds: number, volume: number): void {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1800, audio.currentTime);
  filter.frequency.exponentialRampToValueAtTime(80, audio.currentTime + seconds);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audio.destination);
  source.start();
}

export function playBombaSound(sound: BombaSound): void {
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  if (sound === 'tick') {
    tone(ctx, 1900, 950, 0.05, 'triangle', 0.35);
  } else if (sound === 'boom') {
    noise(ctx, 1.2, 0.8);
    tone(ctx, 120, 32, 0.9, 'sine', 0.7);
  } else if (sound === 'buzzer') {
    tone(ctx, 155, 150, 0.6, 'square', 0.16);
    tone(ctx, 207, 200, 0.6, 'square', 0.12);
  } else {
    tone(ctx, 660, 660, 0.14, 'sine', 0.25);
    tone(ctx, 990, 990, 0.35, 'sine', 0.25, 0.12);
  }
}

export function releaseBombaSounds(): void {
  void ctx?.close().catch(() => undefined);
  ctx = null;
}
