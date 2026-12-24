import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

/** Sons da Bomba de Palavras no celular (a versão web fica em bombaSound.web.ts). */

export type BombaSound = 'tick' | 'boom' | 'buzzer' | 'ding';

const SOURCES: Record<BombaSound, number> = {
  tick: require('../../assets/sounds/tick.wav') as number,
  boom: require('../../assets/sounds/boom.wav') as number,
  buzzer: require('../../assets/sounds/buzzer.wav') as number,
  ding: require('../../assets/sounds/ding.wav') as number,
};
/** No fim do pavio os tiques quase se encostam: três tocadores se revezam. */
const TICK_VOICES = 3;

let players: Partial<Record<BombaSound, AudioPlayer[]>> = {};
let nextTick = 0;

export function loadBombaSounds(): void {
  if (players.tick) return;
  try {
    // Toca mesmo com a chave de silencioso do iPhone ligada.
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    players = {
      tick: Array.from({ length: TICK_VOICES }, () => createAudioPlayer(SOURCES.tick)),
      boom: [createAudioPlayer(SOURCES.boom)],
      buzzer: [createAudioPlayer(SOURCES.buzzer)],
      ding: [createAudioPlayer(SOURCES.ding)],
    };
  } catch {
    players = {}; // Sem áudio, o jogo segue com vibração e visual
  }
}

export function playBombaSound(sound: BombaSound): void {
  const voices = players[sound];
  if (!voices) return;
  const player = sound === 'tick' ? voices[nextTick++ % voices.length] : voices[0];
  void player
    .seekTo(0)
    .then(() => player.play())
    .catch(() => undefined);
}

export function releaseBombaSounds(): void {
  Object.values(players).forEach((voices) => voices.forEach((player) => player.remove()));
  players = {};
}
