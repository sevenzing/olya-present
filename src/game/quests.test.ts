import { describe, expect, it } from 'vitest';
import { objects } from './quests';

describe('interactive object monologues', () => {
  it('provides a localized description for every configured object', () => {
    expect(objects.length).toBeGreaterThan(0);
    expect(objects.every(({ monologue }) => Boolean(monologue?.trim()))).toBe(true);
  });

  it('maps the portable props from the current apartment model', () => {
    const objectNames = objects.flatMap(({ names }) => names);

    expect(objectNames).toEqual(expect.arrayContaining(['chicken', 'microwave', 'toaster']));
  });
});
