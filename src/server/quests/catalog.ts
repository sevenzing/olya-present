import 'server-only';

export type ServerQuest = {
  id: string;
  title: string;
  description: string;
  objectId: string;
  showCode: string;
  instruction: string;
  accepts: (answer: string) => boolean;
};

export const serverQuests: ServerQuest[] = [
  {
    id: 'laptop-pinned-messages',
    title: 'Ноутбук в большой комнате',
    description: 'Попроси помощников прочитать задание и введи сюда свой ответ.',
    objectId: 'laptop-big-room',
    showCode: 'show-4242',
    instruction:
      'Помоги Оле вспомнить, сколько сообщений закреплено в вашем диалоге Telegram. Она может проверить это в приложении. Ответ: число от 25 до 27.',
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
