import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSave, saveGame, type Save } from './storage';

const storageKey = 'olya-sims-quest-v1';

function createLocalStorage() {
  const values = new Map<string, string>();

  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe('game progress storage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createLocalStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts with empty progress when no save exists', () => {
    expect(loadSave()).toEqual({ completed: [], brewed: false, endingSeen: false });
  });

  it('round-trips collected quests and ending state', () => {
    const state: Save = { completed: ['remember-number'], brewed: true, endingSeen: true };

    saveGame(state);

    expect(window.localStorage.getItem(storageKey)).toBe(JSON.stringify(state));
    expect(loadSave()).toEqual(state);
  });

  it('recovers from malformed or incompatible stored data', () => {
    window.localStorage.setItem(storageKey, '{not valid json');
    expect(loadSave()).toEqual({ completed: [], brewed: false, endingSeen: false });

    window.localStorage.setItem(storageKey, JSON.stringify({ completed: 'wrong shape' }));
    expect(loadSave()).toEqual({ completed: [], brewed: false, endingSeen: false });
  });

  it('does not require browser storage during server rendering', () => {
    vi.stubGlobal('window', undefined);

    expect(loadSave()).toEqual({ completed: [], brewed: false, endingSeen: false });
    expect(() => saveGame({ completed: [], brewed: false, endingSeen: false })).not.toThrow();
  });
});
