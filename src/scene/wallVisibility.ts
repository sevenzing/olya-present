/** Names are evaluated on a runtime clone; the source GLB remains untouched. */
const normalize = (name: string) => name.toLowerCase().replace(/[ _-]/g, '');

export function isWallName(name: string): boolean {
  const normalized = normalize(name);
  return (
    normalized.includes('externalwalls') ||
    normalized.includes('interiorwall') ||
    normalized.includes('partitionwall') ||
    normalized.startsWith('innerside')
  );
}

export function isWallCapName(name: string): boolean {
  return normalize(name).startsWith('floorfillertop');
}
