import type { ReactNode } from 'react';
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
    title: 'A number to remember',
    description:
      'Olya, this one lives in your own head. Enter your Serbian phone number to prove you have it this time 😉',
    objectId: 'laptop-work-room',
    kind: 'phone',
    reward: 1,
    hint: 'A tiny memory test for Olya',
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
    label: 'Guitar',
    names: ['guitar-big-room'],
    action: 'message',
    message: 'A familiar tune drifts through the room. Maybe save a song for after coffee.',
    position: [-2, 0.8, 1],
    hitPadding: 0.18,
  },
  {
    id: 'laptop-work-room',
    label: 'Laptop',
    names: ['laptop-work-room', 'laptop'],
    action: 'quest',
    position: [1.5, 0.8, -1],
  },
  {
    id: 'laptop-big-room',
    label: 'Laptop',
    names: ['laptop-big-room'],
    action: 'message',
    message: 'A familiar screen waits for you. Maybe there is a little quest nearby.',
    position: [1.5, 0.8, -1],
  },
  {
    id: 'fridge',
    label: 'Fridge',
    names: ['refrigerator', 'fridge'],
    action: 'message',
    message: 'A chilly little reminder: the best quests deserve a snack break.',
    position: [-3, 1, -2],
    hitPadding: 0.06,
  },
  {
    id: 'coffee-machine',
    label: 'Coffee machine',
    names: ['coffee-maker', 'coffee machine'],
    action: 'coffee',
    position: [2.5, 0.8, -2],
  },
];
