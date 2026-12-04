import 'server-only';

export type ToasterPhoto = {
  year: number;
  src: string;
};

export type ToasterPuzzleConfig = {
  photos: { index: number; src: string }[];
  terminals: string[];
  helperMapping: { letter: string; year: number }[];
  correctConnections: Record<number, string>;
};

const photosByYear: ToasterPhoto[] = [
  { year: 2000, src: '/quests/toaster/0.jpg' },
  { year: 2004, src: '/quests/toaster/1.jpg' },
  { year: 2007, src: '/quests/toaster/2.jpg' },
  { year: 2009, src: '/quests/toaster/3.jpg' },
  { year: 2017, src: '/quests/toaster/4.jpg' },
  { year: 2018, src: '/quests/toaster/5.jpg' },
  { year: 2020, src: '/quests/toaster/6.jpg' },
  { year: 2021, src: '/quests/toaster/7.jpg' },
  { year: 2022, src: '/quests/toaster/8.jpg' },
  { year: 2025, src: '/quests/toaster/9.jpg' },
];

const shuffledTerminalYears = [2021, 2007, 2025, 2004, 2017, 2000, 2022, 2009, 2020, 2018];

function terminalLabel(index: number) {
  let value = index + 1;
  let label = '';

  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }

  return label;
}

export function createToasterPuzzleConfig(
  sourcePhotos: ToasterPhoto[],
  terminalYearOrder: number[],
): ToasterPuzzleConfig {
  const years = sourcePhotos.map((photo) => photo.year);
  const activeYears = new Set(years);
  const uniquePhotoYears = activeYears.size === years.length;
  const orderedActiveYears = terminalYearOrder.filter((year) => activeYears.has(year));

  if (!uniquePhotoYears || orderedActiveYears.length !== sourcePhotos.length) {
    throw new Error('Each toaster photo needs one unique year and a configured terminal position.');
  }

  const helperMapping = orderedActiveYears.map((year, index) => ({
    letter: terminalLabel(index),
    year,
  }));
  const letterByYear = new Map(helperMapping.map(({ letter, year }) => [year, letter]));
  const photos = sourcePhotos.map(({ src }, index) => ({ index, src }));
  const correctConnections = Object.fromEntries(
    sourcePhotos.map(({ year }, index) => [index, letterByYear.get(year)!]),
  );

  return {
    photos,
    terminals: helperMapping.map(({ letter }) => letter),
    helperMapping,
    correctConnections,
  };
}

export function getToasterPuzzleConfig() {
  return createToasterPuzzleConfig(photosByYear, shuffledTerminalYears);
}

export function validateToasterConnections(
  value: unknown,
  config: ToasterPuzzleConfig,
  requireComplete: boolean,
): Record<number, string> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > config.photos.length) return null;

  const photoIndexes = new Set(config.photos.map(({ index }) => index));
  const usedTerminals = new Set<string>();
  const connections: Record<number, string> = {};

  for (const [indexText, letter] of entries) {
    const index = Number(indexText);
    if (
      !Number.isInteger(index) ||
      !photoIndexes.has(index) ||
      typeof letter !== 'string' ||
      !config.terminals.includes(letter) ||
      usedTerminals.has(letter)
    ) {
      return null;
    }

    usedTerminals.add(letter);
    connections[index] = letter;
  }

  if (requireComplete && entries.length !== config.photos.length) return null;
  return connections;
}

export function getCorrectToasterConnections(
  connections: Record<number, string>,
  config: ToasterPuzzleConfig,
) {
  return Object.fromEntries(
    Object.entries(connections).filter(
      ([index, letter]) => config.correctConnections[Number(index)] === letter,
    ),
  );
}

export function isCorrectToasterSolution(
  connections: Record<number, string>,
  config: ToasterPuzzleConfig,
) {
  return (
    Object.keys(connections).length === config.photos.length &&
    config.photos.every(({ index }) => connections[index] === config.correctConnections[index])
  );
}
