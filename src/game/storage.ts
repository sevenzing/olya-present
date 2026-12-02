export type Save = { brewed: boolean; endingSeen: boolean };

const emptySave: Save = { brewed: false, endingSeen: false };

export function loadSave(key: string): Save {
  if (typeof window === 'undefined') return emptySave;

  try {
    const storedValue = JSON.parse(window.localStorage.getItem(key) ?? '{}');

    return {
      brewed: Boolean(storedValue.brewed),
      endingSeen: Boolean(storedValue.endingSeen),
    };
  } catch {
    return emptySave;
  }
}

export function saveGame(state: Save, key: string): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(state));
  }
}
