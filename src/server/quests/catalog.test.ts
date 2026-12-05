import { describe, expect, it, vi } from 'vitest';
import { objects } from '../../game/quests';
import { QUEST_IDS } from '../../game/quest-assignment';
import { getTotalBeanReward, normalizeQuestCode, serverQuests } from './catalog';

vi.mock('server-only', () => ({}));

describe('server quest catalog', () => {
  it('contains every configured quest exactly once', () => {
    const questIds = serverQuests.map((quest) => quest.id);
    expect(new Set(questIds)).toEqual(new Set(QUEST_IDS));
  });

  it('uses a unique task code and maps each quest to an interactive object', () => {
    const codes = serverQuests.map((quest) => quest.showCode);
    const objectIds = new Set(objects.map((object) => object.id));

    expect(new Set(codes).size).toBe(serverQuests.length);

    for (const quest of serverQuests) {
      expect(quest.showCode).toMatch(/^show-\d{4}$/);
      expect(objectIds.has(quest.objectId)).toBe(true);
      expect(Number.isSafeInteger(quest.reward)).toBe(true);
      expect(quest.reward).toBeGreaterThan(0);
      expect(quest.title.trim().length).toBeGreaterThan(0);
      expect(quest.instruction.trim().length).toBeGreaterThan(0);
    }
  });

  it('keeps the configured maximum reward total at 146 beans', () => {
    expect(getTotalBeanReward()).toBe(146);
    expect(serverQuests.find((quest) => quest.id === 'pill-time')?.reward).toBe(5);
  });

  it('normalizes four digits without dropping a leading zero', () => {
    expect(normalizeQuestCode('0442')).toBe('show-0442');
  });

  it('configures the chicken physical code as a standard assigned quest', () => {
    const quest = serverQuests.find((item) => item.id === 'chicken-betrayal');
    const chicken = objects.find((object) => object.id === 'chicken');

    expect(quest).toBeDefined();
    expect(quest?.objectId).toBe('chicken');
    expect(quest?.showCode).toMatch(/^show-\d{4}$/);
    expect(quest?.accepts('1050')).toBe(true);
    expect(quest?.accepts('aks-1050')).toBe(true);
    expect(quest?.accepts('aks-1051')).toBe(false);
    expect(chicken?.action).toBe('quest');
    expect(chicken?.dialogue).toBeDefined();
  });
});
