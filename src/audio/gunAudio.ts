export type WeaponSoundType = '9mm' | 'm16' | 'reload' | 'empty';

const BASE = import.meta.env.BASE_URL || './';

const SOUND_PATHS: Record<WeaponSoundType, string> = {
  '9mm': `${BASE}audio/9mm_shot.mp3`,
  'm16': `${BASE}audio/m16_shot.mp3`,
  'reload': `${BASE}audio/reload.mp3`,
  'empty': `${BASE}audio/empty_click.mp3`,
};

// Audio pool so rapid M16 bursts overlap cleanly without cutting off
const POOL_SIZE = 6;
const pools: Partial<Record<WeaponSoundType, HTMLAudioElement[]>> = {};
const poolIndices: Record<WeaponSoundType, number> = {
  '9mm': 0,
  'm16': 0,
  'reload': 0,
  'empty': 0,
};

export function initGunAudio() {
  (Object.keys(SOUND_PATHS) as WeaponSoundType[]).forEach((key) => {
    pools[key] = Array.from({ length: POOL_SIZE }, () => {
      const audio = new Audio(SOUND_PATHS[key]);
      audio.preload = 'auto';
      return audio;
    });
  });
}

export function playWeaponSound(type: WeaponSoundType, volume = 0.85) {
  if (!pools[type]) {
    initGunAudio();
  }

  const list = pools[type]!;
  const idx = poolIndices[type];
  const sound = list[idx];
  poolIndices[type] = (idx + 1) % POOL_SIZE;

  sound.currentTime = 0;
  // Slight pitch/volume variation makes rapid gunfire sound realistic
  sound.volume = Math.min(1, Math.max(0, volume * (0.95 + Math.random() * 0.1)));
  sound.playbackRate = 0.96 + Math.random() * 0.08;

  sound.play().catch(() => {
    // Ignore autoplay block before first user tap/click
  });
}
