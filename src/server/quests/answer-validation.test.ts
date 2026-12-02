import { describe, expect, it } from 'vitest';
import {
  aksCodeAnswer,
  exactVariants,
  integerRange,
  normalizeAksCode,
  normalizeSerbianPhoneNumber,
  serbianPhoneAnswer,
} from './answer-validation';

describe('integer range answers', () => {
  const acceptsExpectedRange = integerRange(25, 27);

  it('accepts integers inside and on the configured boundaries', () => {
    expect(acceptsExpectedRange('25')).toBe(true);
    expect(acceptsExpectedRange('26')).toBe(true);
    expect(acceptsExpectedRange('27')).toBe(true);
  });

  it('rejects values outside the range and non-integer input', () => {
    expect(acceptsExpectedRange('24')).toBe(false);
    expect(acceptsExpectedRange('28')).toBe(false);
    expect(acceptsExpectedRange('26.5')).toBe(false);
    expect(acceptsExpectedRange('twenty-six')).toBe(false);
    expect(acceptsExpectedRange('')).toBe(false);
  });
});

describe('exact answer variants', () => {
  const acceptsAnswer = exactVariants('21:45', 'aks-1337');

  it('accepts configured variants as complete answers', () => {
    expect(acceptsAnswer('21:45')).toBe(true);
    expect(acceptsAnswer('aks-1337')).toBe(true);
  });

  it('rejects partial matches and unconfigured variants', () => {
    expect(acceptsAnswer('21:4')).toBe(false);
    expect(acceptsAnswer('21:45 extra')).toBe(false);
    expect(acceptsAnswer('aks-1338')).toBe(false);
  });

  it('ignores whitespace surrounding the entered answer', () => {
    expect(acceptsAnswer(' 21:45 ')).toBe(true);
  });
});

describe('aks answer codes', () => {
  it('adds the prefix to four digits and lowercases prefixed input', () => {
    expect(normalizeAksCode('1337')).toBe('aks-1337');
    expect(normalizeAksCode(' AKS-1337 ')).toBe('aks-1337');
    expect(aksCodeAnswer('aks-1337')('1337')).toBe(true);
    expect(aksCodeAnswer('1337')('AKS-1337')).toBe(true);
  });

  it('does not add the prefix to values that are not exactly four digits', () => {
    expect(normalizeAksCode('133')).toBe('133');
    expect(normalizeAksCode('13370')).toBe('13370');
    expect(aksCodeAnswer('1337')('133')).toBe(false);
    expect(aksCodeAnswer('1337')('1338')).toBe(false);
  });
});

describe('Serbian phone answers', () => {
  it('normalizes international, local, and unprefixed forms to one canonical value', () => {
    expect(normalizeSerbianPhoneNumber('+381 63 804 1416')).toBe('381638041416');
    expect(normalizeSerbianPhoneNumber('063 804 1416')).toBe('381638041416');
    expect(normalizeSerbianPhoneNumber('63 804 1416')).toBe('381638041416');
    expect(normalizeSerbianPhoneNumber('0638041416')).toBe('381638041416');
  });

  it('matches equivalent forms and rejects malformed or different numbers', () => {
    const acceptsExpectedPhone = serbianPhoneAnswer('+381638041416');

    expect(acceptsExpectedPhone('063 804 1416')).toBe(true);
    expect(acceptsExpectedPhone('638041416')).toBe(true);
    expect(acceptsExpectedPhone('+381 64 804 1416')).toBe(false);
    expect(normalizeSerbianPhoneNumber('063804141')).toBe(null);
    expect(normalizeSerbianPhoneNumber('number 0638041416')).toBe(null);
  });

  it('rejects an invalid configured phone number', () => {
    expect(() => serbianPhoneAnswer('123')).toThrow();
  });
});
