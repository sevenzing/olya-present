export type GameSound = 'quest-completed' | 'select-action' | 'gift-reveal';

export function playGameSound(sound: GameSound) {
  const audio = new Audio(`/audio/sfx/${sound}.mp3`);
  audio.volume = 0.8;
  void audio.play().catch(() => {});
}
