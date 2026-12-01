import { describe, expect, it } from 'vitest';
import { createQuestAssignments, QUEST_IDS, shuffleQuestIds } from './quest-assignment';

describe('quest assignments', () => {
  it('uses a stable shuffle for the same seed', () => {
    expect(shuffleQuestIds(1337)).toEqual(shuffleQuestIds(1337));
    expect(shuffleQuestIds(1337)).not.toEqual(QUEST_IDS);
  });

  it.each([
    { participantCount: 1, expected: [11] },
    { participantCount: 3, expected: [4, 4, 3] },
    { participantCount: 7, expected: [2, 2, 2, 2, 1, 1, 1] },
    { participantCount: 9, expected: [2, 2, 1, 1, 1, 1, 1, 1, 1] },
  ])(
    'distributes all 11 quests across $participantCount participants',
    ({ participantCount, expected }) => {
      const participantIds = Array.from(
        { length: participantCount },
        (_, index) => `agent-${index}`,
      );
      const assignments = createQuestAssignments(participantIds, 4242);
      const assignedQuestIds = assignments.map(({ quest_id }) => quest_id);

      expect(assignedQuestIds).toEqual(shuffleQuestIds(4242));
      expect(new Set(assignedQuestIds).size).toBe(QUEST_IDS.length);
      expect([...new Set(assignments.map(({ participant_id }) => participant_id))]).toEqual(
        participantIds,
      );
      expect(
        participantIds.map(
          (participantId) =>
            assignments.filter(({ participant_id }) => participant_id === participantId).length,
        ),
      ).toEqual(expected);
    },
  );

  it('rejects an empty or oversized roster', () => {
    expect(() => createQuestAssignments([], 1)).toThrow();
    expect(() =>
      createQuestAssignments(
        Array.from({ length: 10 }, (_, index) => `${index}`),
        1,
      ),
    ).toThrow();
  });
});
