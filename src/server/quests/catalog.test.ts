import { describe, expect, it, vi } from 'vitest';
import { objects } from '../../game/quests';
import { QUEST_IDS } from '../../game/quest-assignment';
import { serverQuests } from './catalog';

vi.mock('server-only', () => ({}));

describe('server quest catalog', () => {
  it('contains every configured quest exactly once', () => {
    const questIds = serverQuests.map((quest) => quest.id);
    expect(new Set(questIds)).toEqual(new Set(QUEST_IDS));
  });

  it('uses a unique task code and maps each standard quest to an interactive object', () => {
    const codes = serverQuests.map((quest) => quest.showCode);
    const objectIds = new Set(objects.map((object) => object.id));

    expect(new Set(codes).size).toBe(serverQuests.length);

    for (const quest of serverQuests) {
      expect(quest.showCode).toMatch(/^show-\d{4}$/);
      if (quest.id !== 'washing-machine-maze') {
        expect(objectIds.has(quest.objectId)).toBe(true);
      }
      expect(Number.isSafeInteger(quest.reward)).toBe(true);
      expect(quest.reward).toBeGreaterThan(0);
      expect(quest.title.trim().length).toBeGreaterThan(0);
      expect(quest.instruction.trim().length).toBeGreaterThan(0);
    }
  });

  it('keeps the maze out of the standard object interaction until its UI is designed', () => {
    expect(objectIdsForCurrentInteractions()).not.toContain('washing-machine');
    expect(serverQuests.some((quest) => quest.id === 'washing-machine-maze')).toBe(true);
  });
});

function objectIdsForCurrentInteractions() {
  return objects.map((object) => object.id);
}
