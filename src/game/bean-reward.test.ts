import { describe, expect, it } from 'vitest';
import { getBeanFlightParticleCount, MAX_BEAN_FLIGHT_PARTICLES } from './bean-reward';

describe('bean reward flight particles', () => {
  it('shows one particle per bean up to the visual cap', () => {
    expect(getBeanFlightParticleCount(3)).toBe(3);
    expect(getBeanFlightParticleCount(100)).toBe(MAX_BEAN_FLIGHT_PARTICLES);
  });

  it('does not create particles for non-positive rewards', () => {
    expect(getBeanFlightParticleCount(0)).toBe(0);
    expect(getBeanFlightParticleCount(-2)).toBe(0);
  });
});
