'use client';

import { useEffect, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { getBeanFlightParticleCount } from '../game/bean-reward';
import { CoffeeBeanIcon } from './CoffeeBeanIcon';

export type BeanFlight = {
  id: string;
  amount: number;
  baseCount: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
};

type BeanRewardFlightProps = {
  flight: BeanFlight | null;
  onComplete: () => void;
};

const FLIGHT_DURATION_MS = 850;
const PARTICLE_STAGGER_MS = 70;

export function BeanRewardFlight({ flight, onComplete }: BeanRewardFlightProps) {
  useEffect(() => {
    if (!flight) return;
    const timeout = window.setTimeout(
      onComplete,
      FLIGHT_DURATION_MS + (getBeanFlightParticleCount(flight.amount) - 1) * PARTICLE_STAGGER_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [flight, onComplete]);

  if (!flight || typeof document === 'undefined') return null;

  const particles = getBeanFlightParticleCount(flight.amount);
  const deltaX = flight.to.x - flight.from.x;
  const deltaY = flight.to.y - flight.from.y;

  return createPortal(
    <div className="bean-reward-flight" data-testid="bean-reward-flight" aria-hidden="true">
      {Array.from({ length: particles }, (_, index) => (
        <CoffeeBeanIcon
          className="bean-flight-particle"
          key={`${flight.id}-${index}`}
          style={
            {
              left: flight.from.x,
              top: flight.from.y,
              '--bean-flight-x': `${deltaX}px`,
              '--bean-flight-y': `${deltaY}px`,
              '--bean-flight-delay': `${index * PARTICLE_STAGGER_MS}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  );
}
