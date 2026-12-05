import { describe, expect, it } from 'vitest';
import {
  createQuestAssignments,
  HELPERS_PER_STANDARD_QUEST,
  MAZE_QUEST_ID,
  QUEST_IDS,
  shuffleQuestIds,
} from './quest-assignment';

describe('quest assignments', () => {
  it('uses a stable shuffle for the same seed', () => {
    expect(shuffleQuestIds(1337)).toEqual(shuffleQuestIds(1337));
    expect(shuffleQuestIds(1337)).not.toEqual(QUEST_IDS);
  });

  it.each([1, 2, 3, 7, 9])(
    'assigns one helper to every standard quest and at most three to the maze',
    (participantCount) => {
      const participantIds = Array.from(
        { length: participantCount },
        (_, index) => `agent-${index}`,
      );
      const assignments = createQuestAssignments(participantIds, 4242);
      const shuffledQuestIds = shuffleQuestIds(4242);
      const standardQuestIds = shuffledQuestIds.filter((questId) => questId !== MAZE_QUEST_ID);

      expect(new Set(assignments.map(({ quest_id }) => quest_id))).toEqual(new Set(QUEST_IDS));
      expect([...new Set(assignments.map(({ participant_id }) => participant_id))]).toEqual(
        participantIds,
      );

      for (const questId of standardQuestIds) {
        const questAssignments = assignments.filter(({ quest_id }) => quest_id === questId);
        expect(questAssignments).toHaveLength(
          Math.min(HELPERS_PER_STANDARD_QUEST, participantCount),
        );
        expect(new Set(questAssignments.map(({ participant_id }) => participant_id)).size).toBe(
          questAssignments.length,
        );
      }

      expect(assignments.filter(({ quest_id }) => quest_id === MAZE_QUEST_ID)).toHaveLength(
        Math.min(3, participantCount),
      );

      const countsByParticipant = participantIds.map(
        (participantId) =>
          assignments.filter(({ participant_id }) => participant_id === participantId).length,
      );
      expect(
        Math.max(...countsByParticipant) - Math.min(...countsByParticipant),
      ).toBeLessThanOrEqual(participantCount > 7 ? 2 : 1);

      for (const participantId of participantIds) {
        const orders = assignments
          .filter(({ participant_id }) => participant_id === participantId)
          .map(({ assignment_order }) => assignment_order);
        expect(new Set(orders).size).toBe(orders.length);
      }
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
