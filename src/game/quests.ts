import type { ReactNode } from 'react';
import { ru } from '../config/locale';
export type Quest = {
  id: string;
  title: string;
  description: string;
  objectId: string;
  kind: 'phone' | 'text' | 'answer' | 'choice' | 'custom';
  reward: number;
  hint: string;
  prompt?: string;
  acceptedAnswers?: string[];
  choices?: string[];
  content?: ReactNode;
  custom?: (onComplete: () => void) => ReactNode;
};
export const quests: Quest[] = [
  {
    id: 'remember-number',
    title: ru.quest.questTitle,
    description: ru.quest.questDescription,
    objectId: 'laptop-work-room-model',
    kind: 'phone',
    reward: 1,
    hint: ru.quest.questHint,
  },
];
export type InteractiveObject = {
  id: string;
  label: string;
  names: string[];
  action: 'quest' | 'message' | 'coffee';
  message?: string;
  hitPadding?: number;
};
export const objects: InteractiveObject[] = [
  {
    id: 'guitar-big-room',
    label: ru.objects.guitar,
    names: ['guitar-big-room'],
    action: 'message',
    message: ru.objects.guitarMessage,
    hitPadding: 0.18,
  },
  {
    id: 'quest-empty-frame-above-sofa',
    label: ru.objects.painting,
    names: ['quest-empty-frame-above-sofa'],
    action: 'message',
  },
  {
    id: 'quest-open-notebook-big-room',
    label: ru.objects.notebook,
    names: ['quest-open-notebook-big-room'],
    action: 'message',
  },
  {
    id: 'quest-iphone-work-room',
    label: ru.objects.phone,
    names: ['quest-iphone-work-room'],
    action: 'message',
  },
  {
    id: 'quest-connect-four-big-room',
    label: ru.objects.connectFour,
    names: ['quest-connect-four-big-room'],
    action: 'message',
  },
  {
    id: 'quest-red-book-sofa-right-arm',
    label: ru.objects.redBook,
    names: ['quest-red-book-sofa-right-arm'],
    action: 'message',
  },
  {
    id: 'quest-blister-pack-divider',
    label: ru.objects.blister,
    names: ['quest-blister-pack-divider'],
    action: 'message',
  },
  {
    id: 'quest-exercise-book-work-room',
    label: ru.objects.exerciseBook,
    names: ['quest-exercise-book-work-room'],
    action: 'message',
  },
  {
    id: 'laptop-work-room-model',
    label: ru.objects.laptop,
    names: ['laptop-work-room-model', 'laptop-work-room', 'laptop'],
    action: 'quest',
  },
  {
    id: 'laptop-big-room-model',
    label: ru.objects.laptop,
    names: ['laptop-big-room-model', 'laptop-big-room'],
    action: 'message',
    message: ru.objects.laptopMessage,
  },
  {
    id: 'fridge',
    label: ru.objects.fridge,
    names: ['refrigerator', 'fridge'],
    action: 'message',
    message: ru.objects.fridgeMessage,
    hitPadding: 0.06,
  },
  {
    id: 'coffee-machine',
    label: ru.objects.coffeeMachine,
    names: ['coffee-maker', 'coffee machine'],
    action: 'coffee',
  },
];
