import type { Save } from './storage';

export function awardQuest(save: Save, questId: string): Save {
  if (save.completed.includes(questId)) return save;

  return {
    ...save,
    completed: [...save.completed, questId],
  };
}
