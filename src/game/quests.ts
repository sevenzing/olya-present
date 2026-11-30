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
    objectId: 'laptop-work-room',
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
  position: [number, number, number];
  hitPadding?: number;
};
export const objects: InteractiveObject[] = [
  {
    id: 'guitar',
    label: ru.objects.guitar,
    names: ['guitar-big-room'],
    action: 'message',
    message: ru.objects.guitarMessage,
    position: [-2, 0.8, 1],
    hitPadding: 0.18,
  },
  {
    id: 'laptop-work-room',
    label: ru.objects.laptop,
    names: ['laptop-work-room', 'laptop'],
    action: 'quest',
    position: [1.5, 0.8, -1],
  },
  {
    id: 'laptop-big-room',
    label: ru.objects.laptop,
    names: ['laptop-big-room'],
    action: 'message',
    message: ru.objects.laptopMessage,
    position: [1.5, 0.8, -1],
  },
  {
    id: 'fridge',
    label: ru.objects.fridge,
    names: ['refrigerator', 'fridge'],
    action: 'message',
    message: ru.objects.fridgeMessage,
    position: [-3, 1, -2],
    hitPadding: 0.06,
  },
  {
    id: 'coffee-machine',
    label: ru.objects.coffeeMachine,
    names: ['coffee-maker', 'coffee machine'],
    action: 'coffee',
    position: [2.5, 0.8, -2],
  },
];
