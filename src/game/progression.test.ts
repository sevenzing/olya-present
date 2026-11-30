import { describe, expect, it } from 'vitest';
import { awardQuest } from './progression';
import type { Save } from './storage';

describe('quest rewards', () => {
  it('adds one completed quest and preserves the rest of the save', () => {
    const save: Save = { completed: [], brewed: true, endingSeen: false };

    expect(awardQuest(save, 'remember-number')).toEqual({
      completed: ['remember-number'],
      brewed: true,
      endingSeen: false,
    });
  });

  it('does not award a second bean when the quest is completed again', () => {
    const save: Save = { completed: ['remember-number'], brewed: false, endingSeen: false };

    expect(awardQuest(save, 'remember-number')).toBe(save);
    expect(awardQuest(save, 'remember-number').completed).toHaveLength(1);
  });
});
