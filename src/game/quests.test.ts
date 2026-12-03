import { describe, expect, it } from 'vitest';
import { objects } from './quests';

describe('interactive object monologues', () => {
  it('provides a localized description for every configured object', () => {
    expect(objects.length).toBeGreaterThan(0);
    expect(
      objects.every(({ monologue }) => {
        if (typeof monologue === 'string') return Boolean(monologue.trim());
        return Boolean(monologue?.length && monologue.every(({ text }) => text.trim()));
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
        'tv',
        'lamp-big-room',
        'radiator-work-room',
      ]),
    );
  });

  it('keeps the TV monologue as two Olya lines with explicit portrait states', () => {
    const tv = objects.find(({ id }) => id === 'tv');

    expect(Array.isArray(tv?.monologue)).toBe(true);
    expect(tv?.monologue).toMatchObject([{ state: 'talk' }, { state: 'surprise' }]);
  });
});
