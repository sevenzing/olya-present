const KEY = 'olya-sims-quest-v1';
export type Save = { completed: string[]; brewed: boolean };
export function loadSave(): Save {
  if (typeof window === 'undefined') {
    return { completed: [], brewed: false };
  }

  try {
    const storedValue = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');

    return {
      completed: Array.isArray(storedValue.completed) ? storedValue.completed : [],
      brewed: Boolean(storedValue.brewed),
    };
  } catch {
    return { completed: [], brewed: false };
  }
}

export function saveGame(state: Save): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  }
}
