export const QUEST_IDS = [
  'guitar-stickers',
  'painting-brown-objects',
  'notebook-code',
  'phone-telegram-bio',
  'connect-four-red-counters',
  'red-book-last-page',
  'laptop-pinned-messages',
  'laptop-phone-number',
  'pill-time',
  'washing-machine-maze',
  'exercise-book-question',
] as const;

export type QuestId = (typeof QUEST_IDS)[number];

export type QuestAssignment = {
  quest_id: QuestId;
  assignment_order: number;
  participant_id: string;
};

function createRandom(seed: number) {
  let state = seed >>> 0;

  return () => {
    let value = (state += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleQuestIds(seed: number): QuestId[] {
  const shuffled = [...QUEST_IDS];
  const random = createRandom(seed);

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

export function createQuestAssignments(participantIds: string[], seed: number): QuestAssignment[] {
  if (participantIds.length === 0 || participantIds.length > 9) {
    throw new Error('Quest assignments require between one and nine participants.');
  }

  return shuffleQuestIds(seed).map((quest_id, index) => ({
    quest_id,
    assignment_order: index + 1,
    participant_id: participantIds[index % participantIds.length],
  }));
}
