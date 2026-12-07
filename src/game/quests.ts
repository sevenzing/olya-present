import { ru } from '../config/locale';
import type { DialogueSpeech } from '../config/dialogue-types';

export type ObjectDialogue = string | readonly DialogueSpeech[];

export type InteractiveObject = {
  id: string;
  label: string;
  names: string[];
  action: 'quest' | 'inspect' | 'coffee';
  dialogue?: ObjectDialogue;
  hitPadding?: number;
};
export const objects: InteractiveObject[] = [
  {
    id: 'guitar-big-room',
    label: ru.objects.guitar,
    names: ['guitar-big-room'],
    action: 'inspect',
    dialogue: ru.objects.guitarDescription,
    hitPadding: 0.18,
  },
  {
    id: 'quest-empty-frame-above-sofa',
    label: ru.objects.painting,
    names: ['empty-frame'],
    action: 'inspect',
    dialogue: ru.objects.paintingDescription,
  },
  {
    id: 'quest-open-notebook-big-room',
    label: ru.objects.notebook,
    names: ['open-notebook'],
    action: 'inspect',
    dialogue: ru.objects.notebookDescription,
  },
  {
    id: 'quest-iphone-work-room',
    label: ru.objects.phone,
    names: ['phone'],
    action: 'inspect',
    dialogue: ru.objects.phoneDescription,
  },
  {
    id: 'quest-connect-four-big-room',
    label: ru.objects.connectFour,
    names: ['connect-four'],
    action: 'inspect',
    dialogue: ru.objects.connectFourDescription,
  },
  {
    id: 'quest-red-book-sofa-right-arm',
    label: ru.objects.redBook,
    names: ['red-book'],
    action: 'inspect',
    dialogue: ru.objects.redBookDescription,
  },
  {
    id: 'quest-blister-pack-divider',
    label: ru.objects.blister,
    names: ['blister-pack'],
    action: 'inspect',
    dialogue: ru.objects.blisterDescription,
  },
  {
    id: 'quest-exercise-book-work-room',
    label: ru.objects.exerciseBook,
    names: ['olya-notes'],
    action: 'inspect',
    dialogue: ru.objects.exerciseBookDescription,
  },
  {
    id: 'laptop-work-room-model',
    label: ru.objects.laptop,
    names: ['olya-laptop'],
    action: 'quest',
    dialogue: ru.objects.workRoomLaptopDescription,
  },
  {
    id: 'laptop-big-room-model',
    label: ru.objects.laptop,
    names: ['lev-laptop'],
    action: 'inspect',
    dialogue: ru.objects.laptopDescription,
  },
  {
    id: 'fridge',
    label: ru.objects.fridge,
    names: ['refrigerator', 'fridge'],
    action: 'inspect',
    dialogue: ru.objects.fridgeDescription,
    hitPadding: 0.06,
  },
  {
    id: 'washing-machine',
    label: ru.objects.washingMachine,
    names: ['washing-machine'],
    action: 'quest',
    dialogue: ru.objects.washingMachineDescription,
  },
  {
    id: 'oven',
    label: ru.objects.oven,
    names: ['oven'],
    action: 'inspect',
    dialogue: ru.objects.ovenDescription,
  },
  {
    id: 'rest-chair-work-room',
    label: ru.objects.workRoomChair,
    names: ['rest-chair-work-room'],
    action: 'inspect',
    dialogue: ru.objects.workRoomChairDescription,
  },
  {
    id: 'shower-cabinet',
    label: ru.objects.showerCabinet,
    names: ['shower-cabinet'],
    action: 'inspect',
    dialogue: ru.objects.showerCabinetDescription,
  },
  {
    id: 'toilet-bathroom-one',
    label: ru.objects.bathroomToilet,
    names: ['toilet-bathroom-one'],
    action: 'inspect',
    dialogue: ru.objects.bathroomToiletDescription,
  },
  {
    id: 'toilet-bathroom-two',
    label: ru.objects.bathroomToilet,
    names: ['toilet-bathroom-two'],
    action: 'inspect',
    dialogue: ru.objects.bathroomToiletDescription,
  },
  {
    id: 'coffee-machine',
    label: ru.objects.coffeeMachine,
    names: ['coffee-maker', 'coffee machine'],
    action: 'coffee',
    dialogue: ru.objects.coffeeMachineDescription,
  },
  {
    id: 'chicken',
    label: ru.objects.chicken,
    names: ['chicken'],
    action: 'quest',
    dialogue: ru.objects.chickenDescription,
  },
  {
    id: 'microwave',
    label: ru.objects.microwave,
    names: ['microwave'],
    action: 'inspect',
    dialogue: ru.objects.microwaveDescription,
  },
  {
    id: 'toaster',
    label: ru.objects.toaster,
    names: ['toaster'],
    action: 'quest',
    dialogue: ru.objects.toasterDescription,
  },
  {
    id: 'ottoman-work-room',
    label: ru.objects.ottomanWorkRoom,
    names: ['ottoman-work-room'],
    action: 'inspect',
    dialogue: ru.objects.ottomanWorkRoomDescription,
  },
  {
    id: 'lamp-work-room',
    label: ru.objects.lampWorkRoom,
    names: ['lamp-work-room'],
    action: 'inspect',
    dialogue: ru.objects.lampWorkRoomDescription,
  },
  {
    id: 'wardrobe-work-room',
    label: ru.objects.wardrobeWorkRoom,
    names: ['wardrobe-work-room'],
    action: 'inspect',
    dialogue: ru.objects.wardrobeWorkRoomDescription,
  },
  {
    id: 'tv',
    label: ru.objects.tv,
    names: ['tv-big-room'],
    action: 'inspect',
    dialogue: ru.objects.tvDescription,
  },
  {
    id: 'lamp-big-room',
    label: ru.objects.lampBigRoom,
    names: ['lamp-big-room'],
    action: 'inspect',
    dialogue: ru.objects.lampBigRoomDescription,
  },
  {
    id: 'radiator-work-room',
    label: ru.objects.radiatorWorkRoom,
    names: ['radiator-work-room'],
    action: 'inspect',
    dialogue: ru.objects.radiatorWorkRoomDescription,
  },
  {
    id: 'nightstand-left',
    label: ru.objects.nightstandBedroom,
    names: ['nightstand-left'],
    action: 'inspect',
    dialogue: ru.objects.nightstandBedroomDescription,
  },
  {
    id: 'nightstand-right',
    label: ru.objects.nightstandBedroom,
    names: ['nightstand-right'],
    action: 'inspect',
    dialogue: ru.objects.nightstandBedroomDescription,
  },
];
