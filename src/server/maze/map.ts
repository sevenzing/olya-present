import 'server-only';

// Coordinates are zero-based, with the origin in the top left. Each cell is
// three characters wide. Use '---' for horizontal walls and '|' for vertical
// walls. Keep the dots as cell centers and replace walls with spaces to open
// passages. The top opening must sit immediately above the finish cell.
export const mazeMap = {
  start: { x: 4, y: 4 },
  finish: { x: 4, y: 0 },
  diagram: [
    '+---+---+---+---+   +---+---+---+---+',
    '| .   .   . | .   . | .   .   .   . |',
    '+   +---+   +   +---+---+   +---+---+',
    '| . | .   . | . | .   .   . | .   . |',
    '+   +   +---+   +---+---+   +   +   +',
    '| . | .   . | .   .   . | .   . | . |',
    '+   +---+   +---+---+   +---+---+   +',
    '| .   . | . | .   . | . | .   .   . |',
    '+---+   +   +   +   +   +   +---+   +',
    '| .   . | . | .   . | .   . | .   . |',
    '+   +---+   +---+   +---+---+   +---+',
    '| . | . | .   .   .   .   . | .   . |',
    '+   +   +   +---+---+   +   +---+   +',
    '| . | .   .   . | .   . | . | .   . |',
    '+   +   +---+   +---+---+---+   +---+',
    '| .   . | .   .   .   . | .   .   . |',
    '+---+   +   +---+---+   +   +---+   +',
    '| .   . | .   .   . | .   . | .   . |',
    '+---+---+---+---+---+---+---+---+---+',
  ],
} as const;
