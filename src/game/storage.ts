const KEY = 'olya-sims-quest-v1';
export const MOCK_KEY = 'olya-sims-quest-mock-v1';

export type Save = { completed: string[]; brewed: boolean; endingSeen: boolean };

const emptySave: Save = { completed: [], brewed: false, endingSeen: false };

export function loadSave(key = KEY): Save {
  if (typeof window === 'undefined') return emptySave;

  try {
    const storedValue = JSON.parse(window.localStorage.getItem(key) ?? '{}');

    return {
      completed: Array.isArray(storedValue.completed) ? storedValue.completed : [],
      brewed: Boolean(storedValue.brewed),
      endingSeen: Boolean(storedValue.endingSeen),
    };
  } catch {
    return emptySave;
  }
}

export function saveGame(state: Save, key = KEY): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(state));
  }
}
