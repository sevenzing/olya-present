import { describe, expect, it } from 'vitest';
import { objects } from './quests';

describe('interactive object dialogue', () => {
  it('provides a localized description for every configured object', () => {
    expect(objects.length).toBeGreaterThan(0);
    expect(
      objects.every(({ dialogue }) => {
        if (typeof dialogue === 'string') return Boolean(dialogue.trim());
        return Boolean(
          dialogue?.length &&
          dialogue.every(({ speaker, text }) => Boolean(speaker && text.trim())),
        );
      }),
    ).toBe(true);
  });

  it('maps the named props from the current apartment model', () => {
    const objectNames = objects.flatMap(({ names }) => names);

    expect(objectNames).toEqual(
      expect.arrayContaining([
        'chicken',
        'microwave',
        'toaster',
        'ottoman-work-room',
        'lamp-work-room',
        'wardrobe-work-room',
        'tv-big-room',
        'lamp-big-room',
        'radiator-work-room',
      ]),
    );
  });

  it('supports alternating speakers and portrait states in object dialogue', () => {
    const tv = objects.find(({ id }) => id === 'tv');
    const lamp = objects.find(({ id }) => id === 'lamp-big-room');

    expect(tv?.dialogue).toMatchObject([
      { speaker: 'olya', state: 'talk' },
      { speaker: 'olya', state: 'surprise' },
      { speaker: 'villain', state: 'talk' },
    ]);
    expect(lamp?.dialogue).toMatchObject([
      { speaker: 'olya', state: 'talk' },
      { speaker: 'olya', state: 'surprise' },
      { speaker: 'villain', state: 'surprise' },
    ]);
  });
});
