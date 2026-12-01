const KEY = 'olya-sims-quest-v1';
export const MOCK_KEY = 'olya-sims-quest-mock-v1';
export type Save = { completed: string[]; brewed: boolean };
export function loadSave(key = KEY): Save {
  if (typeof window === 'undefined') {
    return { completed: [], brewed: false };
  }

  try {
    const storedValue = JSON.parse(window.localStorage.getItem(key) ?? '{}');

    return {
      completed: Array.isArray(storedValue.completed) ? storedValue.completed : [],
      brewed: Boolean(storedValue.brewed),
    };
  } catch {
    return { completed: [], brewed: false };
  }
}

export function saveGame(state: Save, key = KEY): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(state));
  }
}
