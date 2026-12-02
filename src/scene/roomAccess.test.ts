import { describe, expect, it } from 'vitest';
import { objects } from '../game/quests';
import {
  canInteractWithRoom,
  doors,
  getRoomForObject,
  getDoorMenuState,
  isDoorFrameName,
  roomFogBounds,
  type RoomId,
} from './roomAccess';

describe('room access', () => {
  it('keeps the big room available and blocks rooms until discovered', () => {
    const openedRooms = new Set<RoomId>(['big-room']);

    expect(canInteractWithRoom('big-room', openedRooms)).toBe(true);
    expect(canInteractWithRoom('work-room', openedRooms)).toBe(false);
    expect(canInteractWithRoom('bedroom', openedRooms)).toBe(false);

    openedRooms.add('work-room');
    expect(canInteractWithRoom('work-room', openedRooms)).toBe(true);
  });

  it('maps known interactive objects to their apartment rooms', () => {
    expect(getRoomForObject(objects.find((object) => object.id === 'guitar')!)).toBe('big-room');
    expect(getRoomForObject(objects.find((object) => object.id === 'laptop-work-room')!)).toBe(
      'work-room',
    );
    expect(getRoomForObject(objects.find((object) => object.id === 'fridge')!)).toBe('big-room');
  });

  it('defines separate interior doors and a permanently disabled entrance', () => {
    const interiorDoors = doors.filter((door) => !door.isExterior);
    const entrance = doors.find((door) => door.isExterior);

    expect(interiorDoors).toHaveLength(5);
    expect(interiorDoors.every((door) => door.roomId)).toBe(true);
    expect(entrance?.roomId).toBeNull();
    expect(entrance?.openAngle).toBe(entrance?.closedAngle);
    expect(getDoorMenuState(interiorDoors[0], false)).toEqual({ canOpen: true, canClose: false });
    expect(getDoorMenuState(interiorDoors[0], true)).toEqual({ canOpen: false, canClose: true });
    expect(getDoorMenuState(entrance!, false)).toEqual({ canOpen: false, canClose: false });
  });

  it('gives bathroom-one a runtime pivot correction derived from its GLB opening', () => {
    const bathroomOneDoor = doors.find((door) => door.roomId === 'bathroom-one');

    expect(bathroomOneDoor?.id).toBe('door-hinge-interior-03');
    expect(bathroomOneDoor?.pivotOffset).toEqual([0.7169141769, 0, 0]);
    expect(bathroomOneDoor?.closedAngle).toBe(Math.PI / 2);
  });

  it('has one fog region for every room that starts hidden', () => {
    expect(roomFogBounds.map((bounds) => bounds.roomId).sort()).toEqual([
      'bathroom-one',
      'bathroom-two',
      'bedroom',
      'laundry-room',
      'work-room',
    ]);
    expect(roomFogBounds.every((bounds) => bounds.maxX > bounds.minX)).toBe(true);
    expect(roomFogBounds.every((bounds) => bounds.maxZ > bounds.minZ)).toBe(true);
  });

  it('classifies door frames separately from door leaves', () => {
    expect(isDoorFrameName('l_frame_615f51b1')).toBe(true);
    expect(isDoorFrameName('door-hinge-interior-01')).toBe(false);
    expect(isDoorFrameName('entrance-door-leaf')).toBe(false);
  });
});
