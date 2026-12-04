export type LiveQuest = {
  id: string;
  objectId: string;
  title: string;
  answerType: string;
  reward: number;
  showCode: string;
  completed: boolean;
  answerLockSeconds: number;
  helpers: { helper_slug: string; helper_emoji: string }[];
};

export type LiveGameSnapshot = {
  quests: LiveQuest[];
  beanCount: number;
  beanTotal: number;
};

export type QuestModalDetails = {
  title: string;
  instructions: string;
  showCode: string;
  reward: number;
  helpers: LiveQuest['helpers'];
};
