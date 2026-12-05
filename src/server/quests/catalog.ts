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
  reward: number;
  accepts: AnswerValidator;
};

export const serverQuests: ServerQuest[] = [
  {
    id: 'guitar-stickers',
    title: 'Наклейка раз, наклейка два...',
    answerType: 'Ответ в формате числа',
    objectId: 'guitar-big-room',
    showCode: 'show-5907',
    instruction: 'Сколько Лев наклеил наклеек на свою гитару? Рисунки не считаем!',
    reward: 4,
    accepts: integerRange(33, 38),
  },
  {
    id: 'painting-brown-objects',
    title: 'Картина неизвестного художника',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-empty-frame-above-sofa',
    showCode: 'show-4371',
    instruction: 'Надо посчитать сколько коричневых объектов изображено на настоящей картине.',
    reward: 4,
    accepts: exactVariants('8'),
  },
  {
    id: 'notebook-code',
    title: 'Лев, а можно посмотреть?',
    answerType: 'Ответ в формате даты, например 07.12.1999',
    objectId: 'quest-open-notebook-big-room',
    showCode: 'show-8154',
    instruction:
      'Ходят слухи, что дата, когда был пожертвован первый листок из красной тетради Льва, выглядит особенно зловеще...',
    reward: 7,
    accepts: exactVariants('07.11.26', '07.11.2026', '7.11.26', '7.11.2026'),
  },
  {
    id: 'phone-telegram-bio',
    title: 'СЕКРЕТНЫЙ АГЕНТ',
    answerType: 'Ответ в формате кода aks-####',
    objectId: 'quest-iphone-work-room',
    showCode: 'show-5892',
    instruction: 'Я точно видел, что у одного из помощников в телеграмме необычное описание...',
    reward: 12,
    accepts: aksCodeAnswer('aks-0711'),
  },
  {
    id: 'connect-four-red-counters',
    title: 'Все на красное!',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-connect-four-big-room',
    showCode: 'show-8457',
    instruction:
      'Количество красных фишек в каждой игре Connect-4 одинаковое. Но сколько их в нашей игре?',
    reward: 13,
    accepts: exactVariants('16'),
  },
  {
    id: 'red-book-last-page',
    title: 'Страница за страницей',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-red-book-sofa-right-arm',
    showCode: 'show-5097',
    instruction:
      'Как-то раз я узнал номер у последней страницы Олиной книги "Смешная история"... после этого я не мог уснуть...',
    reward: 4,
    accepts: integerRange(387, 389),
  },
  {
    id: 'laptop-pinned-messages',
    title: 'Важные события',
    answerType: 'Ответ в формате числа',
    objectId: 'laptop-big-room-model',
    showCode: 'show-4242',
    instruction:
      'Сколько же важных запиненных сообщений в нашем с Олей диалоге... А и правда, сколько?',
    reward: 4,
    accepts: integerRange(25, 27),
  },
  {
    id: 'laptop-phone-number',
    title: 'Ало, это сербская Оля?',
    answerType: 'Ответ в формате номера телефона',
    objectId: 'laptop-work-room-model',
    showCode: 'show-0442',
    instruction: 'За этим артефактом охотятся все журналисты... сербский номер телефона Ольги А.',
    reward: 12,
    accepts: serbianPhoneAnswer('+381638041416'),
  },
  {
    id: 'pill-time',
    title: 'Время для взрослых вещей',
    answerType: 'Ответ в формате времени, например 13:20',
    objectId: 'quest-blister-pack-divider',
    showCode: 'show-3270',
    instruction:
      'Да вы время видели вообще? На моих часах осталось ровно СЕМЬ МИНУТ до того, как Оля пойдет пить таблетки. Сколько сейчас времени?',
    reward: 5,
    accepts: exactVariants('21:38'),
  },
  {
    id: 'washing-machine-maze',
    title: 'Братик, я застряла в стиралке!',
    answerType: 'Пройти лабиринт и выбраться из стиралки',
    objectId: 'washing-machine',
    showCode: 'show-6854',
    instruction:
      'Помоги Оле выйти из лабиринта стиральной машины: она не видит стены, а тебе доступна только часть карты.\nОбъединяйся с другими помощниками, но не показывай Оле экран смартфона!',
    reward: 25,
    accepts: () => false,
  },
  {
    id: 'exercise-book-question',
    title: 'А я B2B или AI-67?',
    answerType: 'Ответ в формате числа',
    objectId: 'quest-exercise-book-work-room',
    showCode: 'show-7368',
    instruction:
      'Прочитай Оле список фраз. Попроси её назвать номер той, которую она никогда не задавала Льву:\n\n1. А я ёжик или грибочек?\n2. А я крем или посыпка из апельсина?\n3. Я сбитень или микро-пельмени?\n4. А я микро-снег или нано-снег?\n5. А я сироп от кашля или шипучая таблетка или кашляющая креветка в фарфалле?\n6. А я коровка или курочка?\n7. Я стекляшка или носик для капель?\n8. Я мармеладный червячок в кислой посыпке или зефирка?\n9. А я кисель или адронный коллайдер?\n10. А я озон или вкусвилл?\n11. Я фундук, миндаль, кокос или фисташка?',
    reward: 22,
    accepts: exactVariants('9'),
  },
  {
    id: 'chicken-betrayal',
    title: 'Куриное предательство',
    answerType: 'Ответ в формате кода aks-####',
    objectId: 'chicken',
    showCode: 'show-5010',
    instruction:
      'Говорят, что курица без головы может жить еще несколько минут! Интересно, сколько может прожить Лего курица без головы?',
    reward: 12,
    accepts: aksCodeAnswer('aks-1050'),
  },
  {
    id: 'toaster-time-machine',
    title: 'Сломанная машина времени',
    answerType: 'Соедини провода от фотографий к буквенным клеммам',
    objectId: 'toaster',
    showCode: 'show-0160',
    instruction:
      'Помоги Оле соединить фотографии с годом когда они были сделаны. Она видит только фотографии и буквы, а ты знаешь какой год скрывается за буквой. Не показывай ей экран телефона.',
    reward: 22,
    accepts: () => false,
  },
];

export function countBeansForQuests(completedQuestIds: Iterable<string>) {
  const completedIds = new Set(completedQuestIds);

  return serverQuests.reduce(
    (total, quest) => total + (completedIds.has(quest.id) ? quest.reward : 0),
    0,
  );
}

export function getTotalBeanReward() {
  return serverQuests.reduce((total, quest) => total + quest.reward, 0);
}

export function normalizeQuestCode(value: string) {
  const code = value.trim().toLowerCase();
  return /^\d{4}$/.test(code) ? `show-${code}` : code;
}
