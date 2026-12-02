import type { InteractiveObject } from '../game/quests';
import { ru } from '../config/locale';

export type RoomId =
  'big-room' | 'work-room' | 'laundry-room' | 'bathroom-one' | 'bathroom-two' | 'bedroom';

export type DoorDefinition = {
  id: string;
  roomId: Exclude<RoomId, 'big-room'> | null;
  isExterior: boolean;
  label: string;
  closedAngle: number;
  openAngle: number;
  pivotOffset: [number, number, number];
};

export type RoomFogBounds = {
  roomId: Exclude<RoomId, 'big-room'>;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

const rightAngle = Math.PI / 2;

export const doors: DoorDefinition[] = [
  {
    id: 'door-hinge-interior-01',
    roomId: 'work-room',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: 0,
    openAngle: rightAngle,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-interior-02',
    roomId: 'laundry-room',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: 0,
    openAngle: rightAngle,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-interior-03',
    roomId: 'bathroom-one',
    isExterior: false,
    label: ru.game.interiorDoor,
    // The GLB leaf extends +0.7169 on local X while its frame opening lies along local Z.
    closedAngle: rightAngle,
    openAngle: 0,
    pivotOffset: [0.7169141769, 0, 0],
  },
  {
    id: 'door-hinge-interior-04',
    roomId: 'bathroom-two',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: 0,
    openAngle: rightAngle,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-interior-05',
    roomId: 'bedroom',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: 0,
    openAngle: rightAngle,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-entrance',
    roomId: null,
    isExterior: true,
    label: ru.game.entranceDoor,
    closedAngle: 0,
    openAngle: 0,
    pivotOffset: [0, 0, 0],
  },
];

export const roomFogBounds: RoomFogBounds[] = [
  { roomId: 'work-room', minX: -25, maxX: -10, minZ: -24, maxZ: -8 },
  { roomId: 'laundry-room', minX: -20, maxX: -10, minZ: 6, maxZ: 22 },
  { roomId: 'bathroom-one', minX: -25, maxX: -15, minZ: -5, maxZ: 6 },
  { roomId: 'bathroom-two', minX: -10, maxX: 1, minZ: -20, maxZ: -9 },
  { roomId: 'bedroom', minX: 1, maxX: 22, minZ: -16, maxZ: -4 },
];

const roomNameTokens: Array<[string, Exclude<RoomId, 'big-room'>]> = [
  ['work-room', 'work-room'],
  ['laundry', 'laundry-room'],
  ['washing', 'laundry-room'],
  ['bathroom-one', 'bathroom-one'],
  ['bathroom-two', 'bathroom-two'],
  ['bedroom', 'bedroom'],
];

const bigRoomObjectIds = new Set(['guitar', 'laptop-big-room', 'fridge', 'coffee-machine']);

export function getRoomForObject(object: InteractiveObject): RoomId {
  const searchableName = [object.id, ...object.names].join(' ').toLowerCase();
  const room = roomNameTokens.find(([token]) => searchableName.includes(token))?.[1];

  if (room) return room;
  if (bigRoomObjectIds.has(object.id)) return 'big-room';

  return 'big-room';
}

export function canInteractWithRoom(roomId: RoomId, openedRooms: ReadonlySet<RoomId>): boolean {
  return roomId === 'big-room' || openedRooms.has(roomId);
}

export function findDoor(id: string): DoorDefinition | undefined {
  return doors.find((door) => door.id === id);
}

export function getDoorMenuState(door: DoorDefinition, isOpen: boolean) {
  return {
    canOpen: !door.isExterior && !isOpen,
    canClose: !door.isExterior && isOpen,
  };
}

export function isDoorFrameName(name: string): boolean {
  return /^(?:b|l|r|t)_frame_/i.test(name);
}
