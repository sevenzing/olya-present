export const MAX_BEAN_FLIGHT_PARTICLES = 6;

export function getBeanFlightParticleCount(reward: number) {
  return Math.min(Math.max(0, Math.floor(reward)), MAX_BEAN_FLIGHT_PARTICLES);
}
