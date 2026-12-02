import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSave, saveGame, type Save } from './storage';

const storageKey = 'olya-sims-quest:test-session';

function createLocalStorage() {
  const values = new Map<string, string>();

  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe('ending state storage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createLocalStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts with empty progress when no save exists', () => {
    expect(loadSave(storageKey)).toEqual({ brewed: false, endingSeen: false });
  });

  it('round-trips the ending state', () => {
    const state: Save = { brewed: true, endingSeen: true };

    saveGame(state, storageKey);

    expect(window.localStorage.getItem(storageKey)).toBe(JSON.stringify(state));
    expect(loadSave(storageKey)).toEqual(state);
  });

  it('recovers from malformed or incompatible stored data', () => {
    window.localStorage.setItem(storageKey, '{not valid json');
    expect(loadSave(storageKey)).toEqual({ brewed: false, endingSeen: false });

    window.localStorage.setItem(storageKey, JSON.stringify({ brewed: false, endingSeen: null }));
    expect(loadSave(storageKey)).toEqual({ brewed: false, endingSeen: false });
  });

  it('does not require browser storage during server rendering', () => {
    vi.stubGlobal('window', undefined);

    expect(loadSave(storageKey)).toEqual({ brewed: false, endingSeen: false });
    expect(() => saveGame({ brewed: false, endingSeen: false }, storageKey)).not.toThrow();
  });
});
