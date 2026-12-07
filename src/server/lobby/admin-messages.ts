import 'server-only';
import type { DialogueSpeech } from '@/src/config/dialogue-types';

export const adminMessages: { id: string; title: string; lines: DialogueSpeech[] }[] = [
  {
    id: 'still-watching',
    title: 'если говорят что это лев злодей',
    lines: [
      {
        speaker: 'villain',
        state: 'scary',
        text: 'Кхм, до меня дошли слухи, что кто-то в этой комнате подозревает, что Я - это Лев. Для протокола - Лымаренко Льва Николаевича 05.07.2001 года рождения, родившегося в городе Новосибиск, паспортные даные 76 7124524 - Я НЕ ЗНАЮ И НИКОГДА НЕ ВИДЕЛ!!!',
      },
    ],
  },
  {
    id: 'evil-laugh',
    title: 'если не понимает что двери надо открывать',
    lines: [
      {
        speaker: 'villain',
        state: 'talk',
        text: 'Кхм, извините за вторжение, просто хочу сказать, что в этой игре можно открывать двери, чтобы открывать другие локации.',
      },
    ],
  },
  {
    id: 'little-encouragement',
    title: 'я-сама-разберусь',
    lines: [
      { speaker: 'villain', state: 'scary', text: 'Бугага! Как продвигается? Нужна помощь?' },
      { speaker: 'olya', state: 'talk', text: 'Нет, я сама разберусь, спасибо, мистер Злюкинс' },
    ],
  },
  {
    id: 'walls-reminder',
    title: 'про стены',
    lines: [
      {
        speaker: 'villain',
        state: 'scary',
        text: 'Бууу! Кстати, если стены мешают, их можно выключить в настройках! Шестеренка сверху справа. Мухахахаха!',
      },
    ],
  },
  {
    id: 'fucked-up',
    title: 'если что-то пошло не так, лев починит',
    lines: [
      {
        speaker: 'villain',
        state: 'surprise',
        text: 'Черт! Кажется что-то пошло не по плану... Сейчас позвоню своему помощнику и мы все исправим',
      },
    ],
  },
];
