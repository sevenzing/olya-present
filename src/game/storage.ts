const KEY = 'olya-sims-quest-v1';
export type Save = { completed: string[]; brewed: boolean; endingSeen: boolean };
export function loadSave(): Save {
  if (typeof window === 'undefined') {
    return { completed: [], brewed: false, endingSeen: false };
  }

  try {
    const storedValue = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');

    return {
      completed: Array.isArray(storedValue.completed) ? storedValue.completed : [],
      brewed: Boolean(storedValue.brewed),
      endingSeen: Boolean(storedValue.endingSeen),
    };
  } catch {
    return { completed: [], brewed: false, endingSeen: false };
  }
}

export function saveGame(state: Save): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  }
}
