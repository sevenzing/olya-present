import { describe, expect, it } from 'vitest';
import levSpriteSheet from '../../public/dialogue/lev-sims.json';
import olyaSpriteSheet from '../../public/dialogue/olya-sims.json';
import { ru } from './locale';

const spriteSheets = {
  olya: olyaSpriteSheet,
  villain: levSpriteSheet,
};

describe('dialogue sprite sheets', () => {
  it('contains a frame for every expression used by the dialogue', () => {
    for (const entry of [...ru.dialogue.opening, ...ru.dialogue.ending]) {
      if (!('speaker' in entry) || !entry.speaker) continue;

      const frames =
        entry.speaker === 'olya' ? spriteSheets.olya.frames : spriteSheets.villain.frames;
      expect(frames.some((frame) => frame.name === entry.state)).toBe(true);
    }
  });

  it('keeps every crop inside its sprite sheet', () => {
    for (const sheet of Object.values(spriteSheets)) {
      for (const frame of sheet.frames) {
        expect(frame.offsetX).toBeGreaterThanOrEqual(0);
        expect(frame.offsetY).toBeGreaterThanOrEqual(0);
        expect(frame.offsetX + sheet.charSize.w).toBeLessThanOrEqual(sheet.fullSize.w);
        expect(frame.offsetY + sheet.charSize.h).toBeLessThanOrEqual(sheet.fullSize.h);
      }
    }
  });
});
