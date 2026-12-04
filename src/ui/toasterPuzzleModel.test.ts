import { describe, expect, it } from 'vitest';
import { connectPhotoToTerminal, getTerminalLetters } from './toasterPuzzleModel';

describe('toaster puzzle model', () => {
  it('creates one terminal per photo and continues after Z', () => {
    expect(getTerminalLetters(0)).toEqual([]);
    expect(getTerminalLetters(3)).toEqual(['A', 'B', 'C']);
    expect(getTerminalLetters(10)).toHaveLength(10);
    expect(getTerminalLetters(28).slice(-3)).toEqual(['Z', 'AA', 'AB']);
  });

  it('keeps each photo and terminal in at most one connection', () => {
    const initial = { 0: 'A', 1: 'B' };

    expect(connectPhotoToTerminal(initial, 0, 'B')).toEqual({ 0: 'B' });
    expect(connectPhotoToTerminal(initial, 1, null)).toEqual({ 0: 'A' });
    expect(initial).toEqual({ 0: 'A', 1: 'B' });
  });
});
