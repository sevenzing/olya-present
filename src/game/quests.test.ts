import { describe, expect, it } from 'vitest';
import { objects } from './quests';

describe('interactive object monologues', () => {
  it('provides a localized description for every configured object', () => {
    expect(objects.length).toBeGreaterThan(0);
    expect(objects.every(({ monologue }) => Boolean(monologue?.trim()))).toBe(true);
  });
});
