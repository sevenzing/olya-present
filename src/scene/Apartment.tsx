import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Bounds, Environment, OrbitControls, Outlines, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { objects, type InteractiveObject } from '../game/quests';
import { OBJECT_HIGHLIGHT_MODE } from './highlight-config';
import {
  canInteractWithRoom,
  doors,
  findDoor,
  getRoomForObject,
  isDoorFrameName,
  readRoomFogRegions,
  resetDoorsToClosedPose,
  updateRoomContentVisibility,
  type RoomId,
} from './roomAccess';

const apartmentModelUrl = process.env.NEXT_PUBLIC_APARTMENT_MODEL_URL ?? '/apartment.glb';

type HitArea = {
  object: InteractiveObject;
  position: THREE.Vector3;
  size: THREE.Vector3;
  outlineSize: THREE.Vector3;
  meshes: THREE.Mesh[];
};

function isVisibleInScene(object: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

function getDoorPivot(object: THREE.Object3D) {
  let node: THREE.Object3D | null = object;
  while (node) {
    const door = findDoor(node.name);
    if (door) return { door, pivot: node };
    node = node.parent;
  }
  return null;
}

function BoundsHighlight({ area }: { area: HitArea }) {
  const outline = useMemo(() => {
    const proxyGeometry = new THREE.BoxGeometry(1, 1, 1);
    const geometry = new THREE.EdgesGeometry(proxyGeometry);
    proxyGeometry.dispose();
    const material = new THREE.LineBasicMaterial({
      color: '#c88954',
      transparent: true,
      opacity: 0.78,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    return { geometry, material };
  }, []);
  useEffect(
    () => () => {
      outline.geometry.dispose();
      outline.material.dispose();
    },
    [outline],
  );
  return (
    <lineSegments
      position={area.position}
      scale={area.outlineSize}
      geometry={outline.geometry}
      material={outline.material}
      renderOrder={2}
    />
  );
}

function OutlineMesh({ source }: { source: THREE.Mesh }) {
  const mesh = useMemo(() => {
    source.updateWorldMatrix(true, false);
    const highlightedMesh = source.clone(false);
    highlightedMesh.material = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthTest: true,
      depthWrite: false,
    });
    highlightedMesh.matrix.copy(source.matrixWorld);
    highlightedMesh.matrixAutoUpdate = false;
    return highlightedMesh;
  }, [source]);

  useEffect(
    () => () => {
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material.dispose();
    },
    [mesh],
  );

  return (
    <primitive object={mesh}>
      <Outlines
        color="white"
        opacity={0.95}
        thickness={3}
        angle={0}
        toneMapped={false}
        renderOrder={3}
      />
    </primitive>
  );
}

function ObjectSilhouette({ area }: { area: HitArea }) {
  return (
    <group>
      {area.meshes.map((mesh) => (
        <OutlineMesh key={mesh.uuid} source={mesh} />
      ))}
    </group>
  );
}

function ApartmentModel({
  onPick,
  onHover,
  onDismiss,
  wallsCutaway,
  openedDoorIds,
  openedRooms,
  onDoorPick,
  onReady,
}: {
  onPick: (o: InteractiveObject, point: { x: number; y: number }) => void;
  onHover: (o: InteractiveObject | null) => void;
  onDismiss: () => void;
  wallsCutaway: boolean;
  openedDoorIds: ReadonlySet<string>;
  openedRooms: ReadonlySet<RoomId>;
  onDoorPick: (doorId: string, point: { x: number; y: number }) => void;
  onReady: (bounds: THREE.Box3) => void;
}) {
  const { scene } = useGLTF(apartmentModelUrl);
  const clone = useMemo(() => {
    const model = scene.clone(true);
    for (const [name, visible] of [
      ['Walls_Full', false],
      ['Walls_Short', true],
      ['Doors_FullOnly', true],
      ['Windows_FullOnly', false],
      ['Ceiling_FullOnly', false],
    ] as const) {
      const group = model.getObjectByName(name);
      if (group) group.visible = visible;
    }
    resetDoorsToClosedPose(model);
    updateRoomContentVisibility(model, new Set(['big-room']));
    return model;
  }, [scene]);
  const { gl } = useThree();
  const doorPivots = useMemo(() => {
    return doors.flatMap((door) => {
      const pivot = clone.getObjectByName(door.id);
      return pivot ? [{ definition: door, pivot }] : [];
    });
  }, [clone]);
  const fogRegions = useMemo(() => readRoomFogRegions(clone), [clone]);
  const fogMeshes = useMemo(
    () =>
      fogRegions.map((region) => {
        const shape = new THREE.Shape();
        region.points.forEach((point, index) => {
          if (index === 0) shape.moveTo(point.x, -point.z);
          else shape.lineTo(point.x, -point.z);
        });
        shape.closePath();

        return { region, geometry: new THREE.ShapeGeometry(shape) };
      }),
    [fogRegions],
  );
  const fogMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#eee8df',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  useEffect(
    () => () => {
      fogMeshes.forEach(({ geometry }) => geometry.dispose());
      fogMaterial.dispose();
    },
    [fogMaterial, fogMeshes],
  );
  const availableDoorRooms = useMemo(
    (): Set<RoomId> =>
      new Set<RoomId>(
        doorPivots.flatMap(({ definition }) => (definition.roomId ? [definition.roomId] : [])),
      ),
    [doorPivots],
  );
  useLayoutEffect(() => {
    updateRoomContentVisibility(clone, openedRooms);
  }, [clone, openedRooms]);
  useFrame((_, delta) => {
    for (const { definition, pivot } of doorPivots) {
      const isOpen = openedDoorIds.has(definition.id);
      const goal = isOpen ? definition.openAngle : definition.closedAngle;
      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, goal, 8, delta);
    }
  });
  const map = useMemo(() => {
    const targets = new Map<THREE.Object3D, InteractiveObject>();
    clone.traverse((node) => {
      const n = node.name.toLowerCase();
      const hit = objects
        .flatMap((o) => o.names.map((name) => ({ o, name })))
        .filter(({ name }) => n.includes(name))
        .sort((a, b) => b.name.length - a.name.length)[0]?.o;
      if (hit) targets.set(node, hit);
    });
    return targets;
  }, [clone]);
  const interactables = useMemo(() => {
    clone.updateMatrixWorld(true);
    const grouped = new Map<
      string,
      { object: InteractiveObject; box: THREE.Box3; meshes: Set<THREE.Mesh> }
    >();
    for (const [node, object] of map) {
      let entry = grouped.get(object.id);
      if (!entry) {
        entry = { object, box: new THREE.Box3(), meshes: new Set() };
        grouped.set(object.id, entry);
      }
      entry.box.expandByObject(node);
      node.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) entry.meshes.add(child as THREE.Mesh);
      });
    }
    return [...grouped.values()].flatMap(({ object, box, meshes }) => {
      if (box.isEmpty()) return [];
      const outlineSize = box.getSize(new THREE.Vector3());
      const size = outlineSize.clone();
      const padding = object.hitPadding ?? 0.04;
      size.addScalar(padding * 2);
      return [
        {
          object,
          position: box.getCenter(new THREE.Vector3()),
          size,
          outlineSize,
          meshes: [...meshes],
        },
      ];
    });
  }, [clone, map]);
  const availableInteractables = useMemo(
    () =>
      interactables.filter(
        (area) =>
          !availableDoorRooms.has(getRoomForObject(area.object)) ||
          canInteractWithRoom(getRoomForObject(area.object), openedRooms),
      ),
    [availableDoorRooms, interactables, openedRooms],
  );
  const [hovered, setHovered] = useState<HitArea | null>(null);
  const hoveredId = useRef<string | null>(null);
  const publishHover = useCallback(
    (area: HitArea | null) => {
      const id = area?.object.id ?? null;
      if (hoveredId.current === id) return;
      hoveredId.current = id;
      setHovered(area);
      onHover(area?.object ?? null);
      gl.domElement.style.cursor = area ? 'pointer' : 'grab';
    },
    [gl, onHover],
  );
  const hoverDoor = (event: ThreeEvent<PointerEvent>) => {
    const frontHit = event.intersections.find((hit) => isVisibleInScene(hit.object));
    const target = frontHit && getDoorPivot(frontHit.object);
    if (!target) {
      if (hoveredId.current && findDoor(hoveredId.current)) publishHover(null);
      return;
    }
    event.stopPropagation();
    const { door, pivot } = target;
    if (hoveredId.current === door.id) return;

    const bounds = new THREE.Box3().setFromObject(pivot);
    const meshes: THREE.Mesh[] = [];
    pivot.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });
    const size = bounds.getSize(new THREE.Vector3());
    publishHover({
      object: { id: door.id, label: door.label, names: [door.id], action: 'inspect' },
      position: bounds.getCenter(new THREE.Vector3()),
      size,
      outlineSize: size,
      meshes,
    });
  };

  useEffect(() => {
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
  }, [clone]);
  useEffect(() => {
    const handleLeave = () => publishHover(null);
    gl.domElement.addEventListener('pointerleave', handleLeave);
    return () => gl.domElement.removeEventListener('pointerleave', handleLeave);
  }, [gl, publishHover]);
  useEffect(() => {
    clone.updateMatrixWorld(true);
    // Frame the complete imported apartment, including furniture and walls.
    const framingObject = clone;
    onReady(new THREE.Box3().setFromObject(framingObject));
  }, [clone, onReady]);
  useEffect(() => {
    const modeGroups: [string, boolean][] = [
      ['Walls_Full', !wallsCutaway],
      ['Walls_Short', wallsCutaway],
      ['Windows_FullOnly', !wallsCutaway],
      ['Ceiling_FullOnly', !wallsCutaway],
    ];
    for (const [name, visible] of modeGroups) {
      const group = clone.getObjectByName(name);
      if (group) group.visible = visible;
    }
    const doorGroup = clone.getObjectByName('Doors_FullOnly');
    if (doorGroup) {
      doorGroup.visible = true;
      doorGroup.traverse((node) => {
        if (isDoorFrameName(node.name)) node.visible = !wallsCutaway;
      });
    }
  }, [clone, wallsCutaway]);
  useEffect(() => {
    if (
      hovered &&
      !findDoor(hovered.object.id) &&
      !availableInteractables.some((area) => area.object.id === hovered.object.id)
    ) {
      publishHover(null);
    }
  }, [availableInteractables, hovered, publishHover]);
  return (
    <group
      onPointerMissed={() => {
        publishHover(null);
        onDismiss();
      }}
    >
      <primitive
        object={clone}
        onPointerMove={hoverDoor}
        onPointerOut={(event: ThreeEvent<PointerEvent>) => {
          const hoveredDoor = hoveredId.current && findDoor(hoveredId.current);
          if (!hoveredDoor) return;
          const frontHit = event.intersections.find((hit) => isVisibleInScene(hit.object));
          if (!frontHit || getDoorPivot(frontHit.object)?.door.id !== hoveredDoor.id) {
            publishHover(null);
          }
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          const door = getDoorPivot(e.object)?.door;
          if (door) {
            e.stopPropagation();
            publishHover(null);
            onDoorPick(door.id, { x: e.clientX, y: e.clientY });
          } else onDismiss();
        }}
      />
      {fogMeshes.map(({ region, geometry }) =>
        !availableDoorRooms.has(region.roomId) ||
        canInteractWithRoom(region.roomId, openedRooms) ? null : (
          <mesh
            key={region.roomId}
            position={[0, region.points[0].floorY + 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(event) => event.stopPropagation()}
            onPointerOver={(event) => event.stopPropagation()}
            onPointerMove={(event) => {
              event.stopPropagation();
              if (hoveredId.current && findDoor(hoveredId.current)) publishHover(null);
            }}
            onPointerOut={(event) => event.stopPropagation()}
            geometry={geometry}
            material={fogMaterial}
          ></mesh>
        ),
      )}
      {availableInteractables.map((area) => (
        <mesh
          key={area.object.id}
          position={area.position}
          onPointerMove={(e) => {
            e.stopPropagation();
            publishHover(area);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            if (hoveredId.current === area.object.id) publishHover(null);
          }}
          onClick={(e) => {
            e.stopPropagation();
            publishHover(null);
            onPick(area.object, { x: e.clientX, y: e.clientY });
          }}
        >
          <boxGeometry args={[area.size.x, area.size.y, area.size.z]} />
          <meshBasicMaterial
            transparent
            opacity={0}
            colorWrite={false}
            depthWrite={false}
            depthTest={false}
          />
        </mesh>
      ))}
      {hovered &&
        (OBJECT_HIGHLIGHT_MODE === 'outline' ? (
          <ObjectSilhouette area={hovered} />
        ) : (
          <BoundsHighlight area={hovered} />
        ))}
    </group>
  );
}
function CameraRig({
  onFocusOttoman,
  scene,
  sceneBounds,
}: {
  onFocusOttoman: (focus: () => void) => void;
  scene: THREE.Object3D;
  sceneBounds: THREE.Box3 | null;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const { camera } = useThree();
  const start = useRef<{ position: THREE.Vector3; target: THREE.Vector3; zoom: number } | null>(
    null,
  );
  const transition = useRef<{
    elapsed: number;
    duration: number;
    fromPosition: THREE.Vector3;
    toPosition: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromZoom: number;
    toZoom: number;
  } | null>(null);

  const focusOttoman = useCallback(() => {
    const names = ['ottoman-work-room', 'ottoman', 'pouf-work-room', 'pouf'];
    let targetObject: THREE.Object3D | null = null;
    let bestMatch = Infinity;

    scene.traverse((node) => {
      const name = node.name.toLowerCase();
      const match = names.findIndex((candidate) => name.includes(candidate));
      if (match >= 0 && match < bestMatch) {
        targetObject = node;
        bestMatch = match;
      }
    });

    if (!targetObject || !controls.current) return;

    const bounds = new THREE.Box3().setFromObject(targetObject);
    if (bounds.isEmpty()) return;

    const ortho = camera as THREE.OrthographicCamera;
    const currentTarget = controls.current.target.clone();
    const nextTarget = bounds.getCenter(new THREE.Vector3());
    const targetOffset = nextTarget.clone().sub(currentTarget);
    const minZoom = controls.current.minZoom ?? 0;
    const maxZoom = controls.current.maxZoom ?? Infinity;

    transition.current = {
      elapsed: 0,
      duration: 1.25,
      fromPosition: camera.position.clone(),
      toPosition: camera.position.clone().add(targetOffset),
      fromTarget: currentTarget,
      toTarget: nextTarget,
      fromZoom: ortho.zoom,
      toZoom: THREE.MathUtils.clamp((start.current?.zoom ?? ortho.zoom) * 3.4, minZoom, maxZoom),
    };
  }, [camera, scene]);

  useEffect(() => onFocusOttoman(focusOttoman), [focusOttoman, onFocusOttoman]);
  useEffect(() => {
    if (!sceneBounds) return;
    const ortho = camera as THREE.OrthographicCamera;
    const center = sceneBounds.getCenter(new THREE.Vector3());
    const sceneSize = sceneBounds.getSize(new THREE.Vector3());
    const target = controls.current?.target.clone() ?? new THREE.Vector3();
    const direction = camera.position.clone().sub(target).normalize();

    // Put the camera outside a sphere that contains the whole apartment. The
    // orthographic zoom is then fitted from the projected bounds corners.
    camera.position.copy(center).addScaledVector(direction, Math.max(sceneSize.length() * 1.8, 10));
    camera.lookAt(center);
    if (controls.current) controls.current.target.copy(center);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();

    let maxX = 0,
      maxY = 0;
    for (const x of [sceneBounds.min.x, sceneBounds.max.x])
      for (const y of [sceneBounds.min.y, sceneBounds.max.y])
        for (const z of [sceneBounds.min.z, sceneBounds.max.z]) {
          const corner = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          maxX = Math.max(maxX, Math.abs(corner.x));
          maxY = Math.max(maxY, Math.abs(corner.y));
        }
    const fitZoom =
      Math.min((ortho.right - ortho.left) / (2 * maxX), (ortho.top - ortho.bottom) / (2 * maxY)) /
      1.45;
    ortho.zoom = Math.max(fitZoom, 0.001);
    ortho.updateProjectionMatrix();
    controls.current?.update();
    const fittedTarget = controls.current?.target.clone() ?? center;
    const zoom = ortho.zoom;
    start.current = { position: camera.position.clone(), target: fittedTarget, zoom };
    if (controls.current) {
      // Keep ordinary wheel ticks gentle, while leaving enough headroom for
      // close inspection and preventing a huge zoom-out.
      controls.current.minZoom = zoom * 0.78;
      controls.current.maxZoom = zoom * 5;
      controls.current.update();
    }
  }, [camera, sceneBounds]);
  useFrame((_, delta) => {
    if (!controls.current || !sceneBounds) return;
    const ortho = camera as THREE.OrthographicCamera;

    if (transition.current) {
      const movement = transition.current;
      movement.elapsed = Math.min(movement.elapsed + delta, movement.duration);
      const progress = movement.elapsed / movement.duration;
      const easedProgress = 1 - (1 - progress) ** 3;
      camera.position.lerpVectors(movement.fromPosition, movement.toPosition, easedProgress);
      controls.current.target.lerpVectors(movement.fromTarget, movement.toTarget, easedProgress);
      ortho.zoom = THREE.MathUtils.lerp(movement.fromZoom, movement.toZoom, easedProgress);
      ortho.updateProjectionMatrix();
      if (progress === 1) transition.current = null;
    }

    const target = controls.current.target;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    let minRight = Infinity,
      maxRight = -Infinity,
      minUp = Infinity,
      maxUp = -Infinity;
    for (const x of [sceneBounds.min.x, sceneBounds.max.x])
      for (const y of [sceneBounds.min.y, sceneBounds.max.y])
        for (const z of [sceneBounds.min.z, sceneBounds.max.z]) {
          const corner = new THREE.Vector3(x, y, z);
          const projectedRight = corner.dot(right),
            projectedUp = corner.dot(up);
          minRight = Math.min(minRight, projectedRight);
          maxRight = Math.max(maxRight, projectedRight);
          minUp = Math.min(minUp, projectedUp);
          maxUp = Math.max(maxUp, projectedUp);
        }
    const halfWidth = (ortho.right - ortho.left) / (2 * ortho.zoom);
    const halfHeight = (ortho.top - ortho.bottom) / (2 * ortho.zoom);
    const insetRight = Math.min(halfWidth * 0.28, (maxRight - minRight) * 0.5);
    const insetUp = Math.min(halfHeight * 0.28, (maxUp - minUp) * 0.5);
    const targetRight = target.dot(right),
      targetUp = target.dot(up);
    const boundedRight = THREE.MathUtils.clamp(
      targetRight,
      minRight + insetRight,
      maxRight - insetRight,
    );
    const boundedUp = THREE.MathUtils.clamp(targetUp, minUp + insetUp, maxUp - insetUp);
    target
      .addScaledVector(right, boundedRight - targetRight)
      .addScaledVector(up, boundedUp - targetUp);
  });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.1}
      enableRotate
      rotateSpeed={0.55}
      enablePan
      panSpeed={0.65}
      enableZoom
      zoomSpeed={0.35}
      minPolarAngle={0.38}
      maxPolarAngle={1.43}
      screenSpacePanning
      target={[0, 0, 0]}
    />
  );
}
export function Apartment({
  onPick,
  onHover,
  onDismiss,
  onFocusOttoman,
  onSceneReady,
  wallsCutaway = false,
  openedDoorIds,
  openedRooms,
  onDoorPick,
}: {
  onPick: (o: InteractiveObject, point: { x: number; y: number }) => void;
  onHover: (o: InteractiveObject | null) => void;
  onDismiss: () => void;
  onFocusOttoman: (focus: () => void) => void;
  onSceneReady: () => void;
  wallsCutaway?: boolean;
  openedDoorIds: ReadonlySet<string>;
  openedRooms: ReadonlySet<RoomId>;
  onDoorPick: (doorId: string, point: { x: number; y: number }) => void;
}) {
  const { scene } = useGLTF(apartmentModelUrl);
  const [sceneBounds, setSceneBounds] = useState<THREE.Box3 | null>(null);
  const markSceneReady = useCallback(
    (bounds: THREE.Box3) => {
      setSceneBounds(bounds);
      onSceneReady();
    },
    [onSceneReady],
  );
  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [9, 11, 13], zoom: 1.5, near: 0.1, far: 1000 }}
      onPointerMissed={onDismiss}
      onContextMenu={(e) => e.preventDefault()}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.36 }}
    >
      <color attach="background" args={['#eee8df']} />
      <ambientLight intensity={0.48} />
      <directionalLight
        position={[4, 10, 6]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <Environment preset="apartment" />
      <Bounds margin={1.45}>
        <ApartmentModel
          onPick={onPick}
          onHover={onHover}
          onDismiss={onDismiss}
          wallsCutaway={wallsCutaway}
          openedDoorIds={openedDoorIds}
          openedRooms={openedRooms}
          onDoorPick={onDoorPick}
          onReady={markSceneReady}
        />
      </Bounds>
      <CameraRig onFocusOttoman={onFocusOttoman} scene={scene} sceneBounds={sceneBounds} />
    </Canvas>
  );
}
useGLTF.preload(apartmentModelUrl);
