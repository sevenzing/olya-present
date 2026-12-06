import type { InteractiveObject } from '../game/quests';
import { ru } from '../config/locale';
import * as THREE from 'three';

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

export type RoomFogPoint = {
  x: number;
  z: number;
  floorY: number;
};

export type RoomFogRegion = {
  roomId: Exclude<RoomId, 'big-room'>;
  points: RoomFogPoint[];
};

const fogRoomIds: Exclude<RoomId, 'big-room'>[] = [
  'work-room',
  'laundry-room',
  'bathroom-one',
  'bathroom-two',
  'bedroom',
];

const roomContentGroups: Record<RoomId, string | null> = {
  'big-room': 'RoomContent_BigRoom',
  'work-room': 'RoomContent_WorkRoom',
  'laundry-room': 'RoomContent_LaundryRoom',
  'bathroom-one': 'RoomContent_BathroomOne',
  'bathroom-two': 'RoomContent_BathroomTwo',
  bedroom: 'RoomContent_Bedroom',
};

const rightAngle = Math.PI / 2;

export const doors: DoorDefinition[] = [
  {
    id: 'door-hinge-interior-01',
    roomId: 'work-room',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: rightAngle,
    openAngle: 0,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-interior-02',
    roomId: 'laundry-room',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: rightAngle,
    openAngle: 0,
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
    closedAngle: rightAngle,
    openAngle: 0,
    pivotOffset: [0, 0, 0],
  },
  {
    id: 'door-hinge-interior-05',
    roomId: 'bedroom',
    isExterior: false,
    label: ru.game.interiorDoor,
    closedAngle: rightAngle,
    openAngle: 0,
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

function markerIndex(name: string): number {
  const suffix = name.match(/_(\d+)$/);
  return suffix ? Number(suffix[1]) : Number.POSITIVE_INFINITY;
}

export function readRoomFogRegions(scene: THREE.Object3D): RoomFogRegion[] {
  scene.updateMatrixWorld(true);
  const regions: RoomFogRegion[] = [];

  for (const roomId of fogRoomIds) {
    const root = scene.getObjectByName(`FogBounds_${roomId}`);
    if (!root) continue;

    const markers: THREE.Object3D[] = [];
    root.traverse((node) => {
      if (node !== root && node.name.startsWith(`${root.name}_`)) markers.push(node);
    });
    markers.sort((left, right) => markerIndex(left.name) - markerIndex(right.name));

    if (markers.length < 3) continue;

    const points = markers.map((marker) => {
      const position = marker.getWorldPosition(new THREE.Vector3());
      return { x: position.x, z: position.z, floorY: position.y };
    });
    if (points.some((point) => !Number.isFinite(point.x + point.z + point.floorY))) continue;

    regions.push({ roomId, points });
  }

  return regions;
}

const roomNameTokens: Array<[string, Exclude<RoomId, 'big-room'>]> = [
  ['work-room', 'work-room'],
  ['laundry', 'laundry-room'],
  ['washing', 'laundry-room'],
  ['bathroom-one', 'bathroom-one'],
  ['bathroom-two', 'bathroom-two'],
  ['bedroom', 'bedroom'],
];

const bigRoomObjectIds = new Set([
  'guitar-big-room',
  'laptop-big-room-model',
  'fridge',
  'coffee-machine',
]);
const objectRooms: Partial<Record<InteractiveObject['id'], RoomId>> = {
  'shower-cabinet': 'bathroom-two',
  'laptop-work-room-model': 'work-room',
  'laptop-big-room-model': 'big-room',
  'quest-empty-frame-above-sofa': 'work-room',
  'quest-iphone-work-room': 'bathroom-two',
  'quest-connect-four-big-room': 'bathroom-one',
  'quest-red-book-sofa-right-arm': 'bedroom',
  'quest-exercise-book-work-room': 'work-room',
};

export function getRoomForObject(object: InteractiveObject): RoomId {
  const configuredRoom = objectRooms[object.id];
  if (configuredRoom) return configuredRoom;

  const searchableName = [object.id, ...object.names].join(' ').toLowerCase();
  const room = roomNameTokens.find(([token]) => searchableName.includes(token))?.[1];

  if (room) return room;
  if (bigRoomObjectIds.has(object.id)) return 'big-room';

  return 'big-room';
}

export function canInteractWithRoom(roomId: RoomId, openedRooms: ReadonlySet<RoomId>): boolean {
  return roomId === 'big-room' || openedRooms.has(roomId);
}

export function getOpenedRoomsForDoors(openedDoorIds: ReadonlySet<string>): Set<RoomId> {
  const openedRooms = new Set<RoomId>([
    'big-room',
    ...doors.flatMap((door) => (door.roomId && openedDoorIds.has(door.id) ? [door.roomId] : [])),
  ]);

  if (!openedRooms.has('bedroom')) openedRooms.delete('bathroom-two');

  return openedRooms;
}

export function resetDoorsToClosedPose(scene: THREE.Object3D): void {
  for (const door of doors) {
    const pivot = scene.getObjectByName(door.id);
    if (!pivot) continue;

    pivot.position.add(new THREE.Vector3(...door.pivotOffset));
    pivot.rotation.set(0, door.closedAngle, 0);
  }
}

export function updateRoomContentVisibility(
  scene: THREE.Object3D,
  openedRooms: ReadonlySet<RoomId>,
): void {
  for (const [roomId, groupName] of Object.entries(roomContentGroups) as [RoomId, string][]) {
    const group = scene.getObjectByName(groupName);
    if (group) group.visible = canInteractWithRoom(roomId, openedRooms);
  }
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
