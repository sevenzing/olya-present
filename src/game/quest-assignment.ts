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
  'chicken-betrayal',
  'toaster-time-machine',
] as const;

export const MAZE_QUEST_ID = 'washing-machine-maze' satisfies QuestId;
export const MAZE_HELPER_COUNT = 3;
export const HELPERS_PER_STANDARD_QUEST = 1;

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

  const assignments: QuestAssignment[] = [];
  const assignmentCounts = new Array<number>(participantIds.length).fill(0);
  let nextParticipantIndex = 0;

  for (const quest_id of shuffleQuestIds(seed)) {
    const assignedParticipantCount =
      quest_id === MAZE_QUEST_ID
        ? Math.min(MAZE_HELPER_COUNT, participantIds.length)
        : Math.min(HELPERS_PER_STANDARD_QUEST, participantIds.length);

    const selectedParticipants = new Set<number>();
    let lastParticipantIndex = nextParticipantIndex;

    for (let index = 0; index < assignedParticipantCount; index += 1) {
      let participantIndex = -1;

      if (quest_id !== MAZE_QUEST_ID) {
        for (let offset = 0; offset < participantIds.length; offset += 1) {
          const candidateIndex = (nextParticipantIndex + offset) % participantIds.length;

          if (selectedParticipants.has(candidateIndex)) continue;
          if (
            participantIndex === -1 ||
            assignmentCounts[candidateIndex] < assignmentCounts[participantIndex]
          ) {
            participantIndex = candidateIndex;
          }
        }
      } else {
        participantIndex = index;
      }

      selectedParticipants.add(participantIndex);
      const participant_id = participantIds[participantIndex];

      assignmentCounts[participantIndex] += 1;
      assignments.push({
        quest_id,
        assignment_order: assignmentCounts[participantIndex],
        participant_id,
      });
      lastParticipantIndex = participantIndex;
    }

    if (quest_id !== MAZE_QUEST_ID) {
      nextParticipantIndex = (lastParticipantIndex + 1) % participantIds.length;
    }
  }

  return assignments;
}
