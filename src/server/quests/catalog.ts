import 'server-only';

export type ServerQuest = {
  id: string;
  title: string;
  answerType: string;
  objectId: string;
  showCode: string;
  instruction: string;
  accepts: (answer: string) => boolean;
};

export const serverQuests: ServerQuest[] = [
  {
    id: 'laptop-pinned-messages',
    title: 'Сколько важного',
    answerType: 'Ответ в формате числа',
    objectId: 'laptop-big-room',
    showCode: 'show-4242',
    instruction: 'Сколько запиненных сообщений в телеграмм диалоге Льва и Оли?',
    accepts: (answer) => {
      const value = Number(answer.trim());
      return Number.isInteger(value) && value >= 25 && value <= 27;
    },
  },
];

export function normalizeQuestCode(value: string) {
  const code = value.trim().toLowerCase();
  return /^\d{4}$/.test(code) ? `show-${code}` : code;
}
