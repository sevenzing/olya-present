import { describe, expect, it, vi } from 'vitest';
import {
  createToasterPuzzleConfig,
  getCorrectToasterConnections,
  isCorrectToasterSolution,
  validateToasterConnections,
} from './toaster-puzzle';

vi.mock('server-only', () => ({}));

describe('toaster puzzle configuration', () => {
  it.each([3, 10])('builds a zero-based puzzle with %i photo pairs', (count) => {
    const photos = Array.from({ length: count }, (_, index) => ({
      year: 2000 + index,
      src: `/photo-${index}.jpg`,
    }));
    const terminalYearOrder = [...photos].reverse().map(({ year }) => year);
    const config = createToasterPuzzleConfig(photos, terminalYearOrder);

    expect(config.photos.map(({ index }) => index)).toEqual(
      Array.from({ length: count }, (_, index) => index),
    );
    expect(config.terminals).toHaveLength(count);
    expect(new Set(Object.values(config.correctConnections)).size).toBe(count);
    expect(config.helperMapping).toHaveLength(count);
  });

  it('rejects malformed or incomplete answer sets and preserves only correct wires', () => {
    const config = createToasterPuzzleConfig(
      [
        { year: 2000, src: '/0.jpg' },
        { year: 2001, src: '/1.jpg' },
        { year: 2002, src: '/2.jpg' },
      ],
      [2001, 2002, 2000],
    );
    const solution = config.correctConnections;
    const wrong = { ...solution, 0: solution[1], 1: solution[0] };

    expect(validateToasterConnections({ 0: 'A', 1: 'A' }, config, false)).toBeNull();
    expect(validateToasterConnections({ 0: 'A' }, config, true)).toBeNull();
    expect(validateToasterConnections(wrong, config, true)).toEqual(wrong);
    expect(isCorrectToasterSolution(solution, config)).toBe(true);
    expect(isCorrectToasterSolution(wrong, config)).toBe(false);
    expect(getCorrectToasterConnections(wrong, config)).toEqual({ 2: solution[2] });
  });
});
