import 'server-only';
import {
  aksCodeAnswer,
  exactVariants,
  integerRange,
  serbianPhoneAnswer,
  type AnswerValidator,
} from './answer-validation';

export type ServerQuest = {
  id: string;
  title: string;
  answerType: string;
  objectId: string;
  showCode: string;
  instruction: string;
  reward: 1;
  accepts: AnswerValidator;
};

export const serverQuests: ServerQuest[] = [
  {
    id: 'guitar-stickers',
    title: 'Наклейки на гитаре',
    answerType: 'Ответ в формате числа',
    objectId: 'guitar-big-room',
    showCode: 'show-5907',
    instruction:
      'Попроси Олю посчитать наклейки на гитаре. Некоторые наклейки можно посчитать по-разному — пусть назовёт число, которое получилось у неё.',
    reward: 1,
    accepts: integerRange(33, 38),
  },
  {
    id: 'painting-brown-objects',
    title: 'Коричневые объекты на картине',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-empty-frame-above-sofa',
    showCode: 'show-4371',
    instruction:
      'Попроси Олю найти настоящую картину и посчитать коричневые предметы на ней. В виртуальной квартире рамка пустая.',
    reward: 1,
    accepts: exactVariants('8'),
  },
  {
    id: 'notebook-code',
    title: 'Код в тетради',
    answerType: 'Ответ в формате кода aks-####',
    objectId: 'quest-open-notebook-big-room',
    showCode: 'show-8154',
    instruction:
      'Попроси Олю найти открытую тетрадь на компьютерном столе и ввести код, записанный на одной из страниц.',
    reward: 1,
    accepts: aksCodeAnswer('aks-5256'),
  },
  {
    id: 'phone-telegram-bio',
    title: 'Код в описании Telegram',
    answerType: 'Ответ в формате кода aks-####',
    objectId: 'quest-iphone-work-room',
    showCode: 'show-5892',
    instruction:
      'В описании Telegram одного из помощников спрятан код. Попроси Олю проверить описания и ввести найденный код.',
    reward: 1,
    accepts: aksCodeAnswer('aks-1913'),
  },
  {
    id: 'connect-four-red-counters',
    title: 'Красные фишки',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-connect-four-big-room',
    showCode: 'show-8457',
    instruction: 'Попроси Олю посчитать красные фишки в вашей игре Connect Four и назвать число.',
    reward: 1,
    accepts: exactVariants('20'),
  },
  {
    id: 'red-book-last-page',
    title: 'Последняя страница красной книги',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-red-book-sofa-right-arm',
    showCode: 'show-5097',
    instruction: 'Попроси Олю найти красную книгу на кровати и назвать номер последней страницы.',
    reward: 1,
    accepts: exactVariants('387'),
  },
  {
    id: 'laptop-pinned-messages',
    title: 'Закреплённые сообщения',
    answerType: 'Ответ в формате числа',
    objectId: 'laptop-big-room-model',
    showCode: 'show-4242',
    instruction:
      'Сколько сообщений закреплено в переписке Льва и Оли в Telegram? Попроси Олю назвать число.',
    reward: 1,
    accepts: integerRange(25, 27),
  },
  {
    id: 'laptop-phone-number',
    title: 'Сербский номер телефона',
    answerType: 'Ответ в формате номера телефона',
    objectId: 'laptop-work-room-model',
    showCode: 'show-0442',
    instruction:
      'Попроси Олю ввести свой сербский номер телефона. Не подсказывай номер — пусть попробует вспомнить сама.',
    reward: 1,
    accepts: serbianPhoneAnswer('+381638041416'),
  },
  {
    id: 'pill-time',
    title: 'Время таблеток',
    answerType: 'Ответ в формате времени',
    objectId: 'quest-blister-pack-divider',
    showCode: 'show-3270',
    instruction: 'Попроси Олю назвать точное время, когда она любит принимать таблетки.',
    reward: 1,
    accepts: exactVariants('21:45'),
  },
  {
    id: 'washing-machine-maze',
    title: 'Лабиринт без видимых стен',
    answerType: 'Кооперативное задание',
    objectId: 'washing-machine',
    showCode: 'show-6854',
    instruction:
      'Помоги Оле выйти из лабиринта: она не видит стены, а тебе доступна только часть карты. Подсказывай направление словами и не показывай экран телефона.',
    reward: 1,
    accepts: () => false,
  },
  {
    id: 'exercise-book-question',
    title: 'А я ... или ...?',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-exercise-book-work-room',
    showCode: 'show-7368',
    instruction:
      'Прочитай Оле список фраз. Попроси её назвать номер той, которую она никогда не задавала Льву: 1. А я ёжик или грибочек? 2. А я крем или посыпка из апельсина? 3. Я сбитень или микро-пельмени? 4. А я микро-снег или нано-снег? 5. А я сироп от кашля или шипучая таблетка или кашляющая креветка в фарфалле? 6. А я коровка или курочка? 7. Я стекляшка или носик для капель? 8. Я мармеладный червячок в кислой посыпке или зефирка? 9. А я кисель или адронный коллайдер? 10. А я озон или вкусвилл? 11. Я фундук, миндаль, кокос или фисташка?',
    reward: 1,
    accepts: exactVariants('9'),
  },
];

export function normalizeQuestCode(value: string) {
  const code = value.trim().toLowerCase();
  return /^\d{4}$/.test(code) ? `show-${code}` : code;
}
