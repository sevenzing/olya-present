import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { objects } from '../game/quests';
import {
  canInteractWithRoom,
  doors,
  getRoomForObject,
  getDoorMenuState,
  getOpenedRoomsForDoors,
  isDoorFrameName,
  readRoomFogRegions,
  resetDoorsToClosedPose,
  updateRoomContentVisibility,
  type RoomId,
} from './roomAccess';

describe('room access', () => {
  it('reveals bathroom two only when both doors are open', () => {
    const bathroom = 'door-hinge-interior-04';
    const bedroom = 'door-hinge-interior-05';

    for (const openDoors of [[], [bedroom], [bathroom]]) {
      expect(getOpenedRoomsForDoors(new Set(openDoors)).has('bathroom-two')).toBe(false);
    }

    expect(getOpenedRoomsForDoors(new Set([bedroom, bathroom])).has('bathroom-two')).toBe(true);
  });

  it('keeps the big room available and blocks rooms until discovered', () => {
    const openedRooms = new Set<RoomId>(['big-room']);

    expect(canInteractWithRoom('big-room', openedRooms)).toBe(true);
    expect(canInteractWithRoom('work-room', openedRooms)).toBe(false);
    expect(canInteractWithRoom('bedroom', openedRooms)).toBe(false);

    openedRooms.add('work-room');
    expect(canInteractWithRoom('work-room', openedRooms)).toBe(true);
  });

  it('locks a room again when its door closes', () => {
    const bedroomDoor = doors.find((door) => door.roomId === 'bedroom')!;
    const openedDoorIds = new Set([bedroomDoor.id]);

    expect(canInteractWithRoom('bedroom', getOpenedRoomsForDoors(openedDoorIds))).toBe(true);

    openedDoorIds.delete(bedroomDoor.id);
    const openedRooms = getOpenedRoomsForDoors(openedDoorIds);
    expect(canInteractWithRoom('bedroom', openedRooms)).toBe(false);
    expect(canInteractWithRoom('big-room', openedRooms)).toBe(true);
  });

  it('hides each room-content group until that room is opened', () => {
    const scene = new THREE.Group();
    const workRoom = new THREE.Group();
    const bedroom = new THREE.Group();
    workRoom.name = 'RoomContent_WorkRoom';
    bedroom.name = 'RoomContent_Bedroom';
    scene.add(workRoom, bedroom);

    updateRoomContentVisibility(scene, new Set(['big-room']));
    expect(workRoom.visible).toBe(false);
    expect(bedroom.visible).toBe(false);

    updateRoomContentVisibility(scene, new Set(['big-room', 'work-room']));
    expect(workRoom.visible).toBe(true);
    expect(bedroom.visible).toBe(false);
  });

  it('maps known interactive objects to their apartment rooms', () => {
    expect(getRoomForObject(objects.find((object) => object.id === 'guitar-big-room')!)).toBe(
      'big-room',
    );
    expect(
      getRoomForObject(objects.find((object) => object.id === 'laptop-work-room-model')!),
    ).toBe('work-room');
    expect(
      getRoomForObject(objects.find((object) => object.id === 'quest-empty-frame-above-sofa')!),
    ).toBe('work-room');
    expect(
      getRoomForObject(objects.find((object) => object.id === 'quest-iphone-work-room')!),
    ).toBe('bathroom-two');
    expect(
      getRoomForObject(objects.find((object) => object.id === 'quest-connect-four-big-room')!),
    ).toBe('bathroom-one');
    expect(
      getRoomForObject(objects.find((object) => object.id === 'quest-red-book-sofa-right-arm')!),
    ).toBe('bedroom');
    expect(getRoomForObject(objects.find((object) => object.id === 'fridge')!)).toBe('big-room');
    expect(getRoomForObject(objects.find((object) => object.id === 'ottoman-work-room')!)).toBe(
      'work-room',
    );
    expect(getRoomForObject(objects.find((object) => object.id === 'tv')!)).toBe('big-room');
    expect(getRoomForObject(objects.find((object) => object.id === 'lamp-big-room')!)).toBe(
      'big-room',
    );
    expect(getRoomForObject(objects.find((object) => object.id === 'radiator-work-room')!)).toBe(
      'work-room',
    );
  });

  it('matches each laptop only by its unique current GLB object name', () => {
    const workRoomLaptop = objects.find((object) => object.id === 'laptop-work-room-model')!;
    const bigRoomLaptop = objects.find((object) => object.id === 'laptop-big-room-model')!;

    expect(workRoomLaptop.names).toEqual(['olya-laptop']);
    expect(bigRoomLaptop.names).toEqual(['lev-laptop']);
    expect(workRoomLaptop.names).not.toContain('laptop');
    expect(bigRoomLaptop.names).not.toContain('laptop');
    expect(getRoomForObject(workRoomLaptop)).toBe('work-room');
    expect(getRoomForObject(bigRoomLaptop)).toBe('big-room');
  });

  it('defines separate interior doors and a permanently disabled entrance', () => {
    const interiorDoors = doors.filter((door) => !door.isExterior);
    const entrance = doors.find((door) => door.isExterior);

    expect(interiorDoors).toHaveLength(5);
    expect(interiorDoors.every((door) => door.roomId)).toBe(true);
    expect(interiorDoors.every((door) => door.closedAngle === Math.PI / 2)).toBe(true);
    expect(interiorDoors.every((door) => door.openAngle === 0)).toBe(true);
    expect(entrance?.roomId).toBeNull();
    expect(entrance?.openAngle).toBe(entrance?.closedAngle);
    expect(getDoorMenuState(interiorDoors[0], false)).toEqual({ canOpen: true, canClose: false });
    expect(getDoorMenuState(interiorDoors[0], true)).toEqual({ canOpen: false, canClose: true });
    expect(getDoorMenuState(entrance!, false)).toEqual({ canOpen: false, canClose: false });
  });

  it('resets imported door rotations to their configured closed poses', () => {
    const scene = new THREE.Group();

    for (const door of doors) {
      const pivot = new THREE.Group();
      pivot.name = door.id;
      pivot.rotation.set(0.4, -0.7, 0.2);
      scene.add(pivot);
    }

    resetDoorsToClosedPose(scene);

    for (const door of doors) {
      const pivot = scene.getObjectByName(door.id)!;
      expect(pivot.rotation.x).toBe(0);
      expect(pivot.rotation.y).toBe(door.closedAngle);
      expect(pivot.rotation.z).toBe(0);
    }
  });

  it('gives bathroom-one a runtime pivot correction derived from its GLB opening', () => {
    const bathroomOneDoor = doors.find((door) => door.roomId === 'bathroom-one');

    expect(bathroomOneDoor?.id).toBe('door-hinge-interior-03');
    expect(bathroomOneDoor?.pivotOffset).toEqual([0.7169141769, 0, 0]);
    expect(bathroomOneDoor?.closedAngle).toBe(Math.PI / 2);
  });

  it('reads ordered room contours and floor height from exported Blender markers', () => {
    const scene = new THREE.Group();
    const room = new THREE.Group();
    room.name = 'FogBounds_work-room';
    room.position.set(2, 0, 3);
    scene.add(room);

    for (const [name, position] of [
      ['FogBounds_work-room_03', [5, -7.1175, 8]],
      ['FogBounds_work-room_01', [1, -7.1175, 4]],
      ['FogBounds_work-room_02', [5, -7.1175, 4]],
    ] as const) {
      const marker = new THREE.Object3D();
      marker.name = name;
      marker.position.set(position[0], position[1], position[2]);
      room.add(marker);
    }

    expect(readRoomFogRegions(scene)).toEqual([
      {
        roomId: 'work-room',
        points: [
          { x: 3, floorY: -7.1175, z: 7 },
          { x: 7, floorY: -7.1175, z: 7 },
          { x: 7, floorY: -7.1175, z: 11 },
        ],
      },
    ]);
  });

  it('ignores fog marker groups without a closed contour', () => {
    const scene = new THREE.Group();
    const room = new THREE.Group();
    room.name = 'FogBounds_bedroom';
    const marker = new THREE.Object3D();
    marker.name = 'FogBounds_bedroom_01';
    room.add(marker);
    scene.add(room);

    expect(readRoomFogRegions(scene)).toEqual([]);
  });

  it('classifies door frames separately from door leaves', () => {
    expect(isDoorFrameName('l_frame_615f51b1')).toBe(true);
    expect(isDoorFrameName('door-hinge-interior-01')).toBe(false);
    expect(isDoorFrameName('entrance-door-leaf')).toBe(false);
  });
});
