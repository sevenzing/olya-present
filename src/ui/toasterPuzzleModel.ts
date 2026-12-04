export type ToasterConnections = Record<number, string>;

export function getTerminalLetters(count: number) {
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    let value = index + 1;
    let label = '';

    while (value > 0) {
      value -= 1;
      label = String.fromCharCode(65 + (value % 26)) + label;
      value = Math.floor(value / 26);
    }

    return label;
  });
}

export function connectPhotoToTerminal(
  connections: ToasterConnections,
  photoIndex: number,
  terminal: string | null,
): ToasterConnections {
  const next = { ...connections };
  delete next[photoIndex];

  if (terminal === null) return next;

  for (const [connectedPhoto, connectedTerminal] of Object.entries(next)) {
    if (connectedTerminal === terminal) delete next[Number(connectedPhoto)];
  }

  next[photoIndex] = terminal;
  return next;
}
