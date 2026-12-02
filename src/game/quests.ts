import { ru } from '../config/locale';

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
    message: ru.objects.paintingMessage,
  },
  {
    id: 'quest-open-notebook-big-room',
    label: ru.objects.notebook,
    names: ['quest-open-notebook-big-room'],
    action: 'message',
    message: ru.objects.notebookMessage,
  },
  {
    id: 'quest-iphone-work-room',
    label: ru.objects.phone,
    names: ['quest-iphone-work-room'],
    action: 'message',
    message: ru.objects.phoneMessage,
  },
  {
    id: 'quest-connect-four-big-room',
    label: ru.objects.connectFour,
    names: ['quest-connect-four-big-room'],
    action: 'message',
    message: ru.objects.connectFourMessage,
  },
  {
    id: 'quest-red-book-sofa-right-arm',
    label: ru.objects.redBook,
    names: ['quest-red-book-sofa-right-arm'],
    action: 'message',
    message: ru.objects.redBookMessage,
  },
  {
    id: 'quest-blister-pack-divider',
    label: ru.objects.blister,
    names: ['quest-blister-pack-divider'],
    action: 'message',
    message: ru.objects.blisterMessage,
  },
  {
    id: 'quest-exercise-book-work-room',
    label: ru.objects.exerciseBook,
    names: ['quest-exercise-book-work-room'],
    action: 'message',
    message: ru.objects.exerciseBookMessage,
  },
  {
    id: 'laptop-work-room-model',
    label: ru.objects.laptop,
    names: ['laptop-work-room-model', 'laptop-work-room', 'laptop'],
    action: 'quest',
    message: ru.objects.workRoomLaptopMessage,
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
    message: ru.objects.coffeeMachineMessage,
  },
];
