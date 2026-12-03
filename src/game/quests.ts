import { ru } from '../config/locale';
import type { OlyaMonologueLine } from '../config/dialogue-types';

export type ObjectMonologue = string | readonly OlyaMonologueLine[];

export type InteractiveObject = {
  id: string;
  label: string;
  names: string[];
  action: 'quest' | 'inspect' | 'coffee';
  monologue?: ObjectMonologue;
  hitPadding?: number;
};
export const objects: InteractiveObject[] = [
  {
    id: 'guitar-big-room',
    label: ru.objects.guitar,
    names: ['guitar-big-room'],
    action: 'inspect',
    monologue: ru.objects.guitarDescription,
    hitPadding: 0.18,
  },
  {
    id: 'quest-empty-frame-above-sofa',
    label: ru.objects.painting,
    names: ['empty-frame'],
    action: 'inspect',
    monologue: ru.objects.paintingDescription,
  },
  {
    id: 'quest-open-notebook-big-room',
    label: ru.objects.notebook,
    names: ['open-notebook'],
    action: 'inspect',
    monologue: ru.objects.notebookDescription,
  },
  {
    id: 'quest-iphone-work-room',
    label: ru.objects.phone,
    names: ['phone'],
    action: 'inspect',
    monologue: ru.objects.phoneDescription,
  },
  {
    id: 'quest-connect-four-big-room',
    label: ru.objects.connectFour,
    names: ['connect-four'],
    action: 'inspect',
    monologue: ru.objects.connectFourDescription,
  },
  {
    id: 'quest-red-book-sofa-right-arm',
    label: ru.objects.redBook,
    names: ['red-book'],
    action: 'inspect',
    monologue: ru.objects.redBookDescription,
  },
  {
    id: 'quest-blister-pack-divider',
    label: ru.objects.blister,
    names: ['blister-pack'],
    action: 'inspect',
    monologue: ru.objects.blisterDescription,
  },
  {
    id: 'quest-exercise-book-work-room',
    label: ru.objects.exerciseBook,
    names: ['olya-notes'],
    action: 'inspect',
    monologue: ru.objects.exerciseBookDescription,
  },
  {
    id: 'laptop-work-room-model',
    label: ru.objects.laptop,
    names: ['olya-laptop'],
    action: 'quest',
    monologue: ru.objects.workRoomLaptopDescription,
  },
  {
    id: 'laptop-big-room-model',
    label: ru.objects.laptop,
    names: ['lev-laptop'],
    action: 'inspect',
    monologue: ru.objects.laptopDescription,
  },
  {
    id: 'fridge',
    label: ru.objects.fridge,
    names: ['refrigerator', 'fridge'],
    action: 'inspect',
    monologue: ru.objects.fridgeDescription,
    hitPadding: 0.06,
  },
  {
    id: 'washing-machine',
    label: ru.objects.washingMachine,
    names: ['washing-machine'],
    action: 'quest',
    monologue: ru.objects.washingMachineDescription,
  },
  {
    id: 'coffee-machine',
    label: ru.objects.coffeeMachine,
    names: ['coffee-maker', 'coffee machine'],
    action: 'coffee',
    monologue: ru.objects.coffeeMachineDescription,
  },
  {
    id: 'chicken',
    label: ru.objects.chicken,
    names: ['chicken'],
    action: 'inspect',
    monologue: ru.objects.chickenDescription,
  },
  {
    id: 'microwave',
    label: ru.objects.microwave,
    names: ['microwave'],
    action: 'inspect',
    monologue: ru.objects.microwaveDescription,
  },
  {
    id: 'toaster',
    label: ru.objects.toaster,
    names: ['toaster'],
    action: 'inspect',
    monologue: ru.objects.toasterDescription,
  },
  {
    id: 'ottoman-work-room',
    label: ru.objects.ottomanWorkRoom,
    names: ['ottoman-work-room'],
    action: 'inspect',
    monologue: ru.objects.ottomanWorkRoomDescription,
  },
  {
    id: 'lamp-work-room',
    label: ru.objects.lampWorkRoom,
    names: ['lamp-work-room'],
    action: 'inspect',
    monologue: ru.objects.lampWorkRoomDescription,
  },
  {
    id: 'wardrobe-work-room',
    label: ru.objects.wardrobeWorkRoom,
    names: ['wardrobe-work-room'],
    action: 'inspect',
    monologue: ru.objects.wardrobeWorkRoomDescription,
  },
  {
    id: 'tv',
    label: ru.objects.tv,
    names: ['tv'],
    action: 'inspect',
    monologue: ru.objects.tvDescription,
  },
  {
    id: 'lamp-big-room',
    label: ru.objects.lampBigRoom,
    names: ['lamp-big-room'],
    action: 'inspect',
    monologue: ru.objects.lampBigRoomDescription,
  },
  {
    id: 'radiator-work-room',
    label: ru.objects.radiatorWorkRoom,
    names: ['radiator-work-room'],
    action: 'inspect',
    monologue: ru.objects.radiatorWorkRoomDescription,
  },
];
