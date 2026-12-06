'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ru } from './config/locale';
import type { InteractiveObject } from './game/quests';
import { DialogueScene, ObjectDialogueScene } from './ui/DialogueScene';
import { EndGameDialog } from './ui/EndGameDialog';
import { GameHud, type InteractionChoice } from './ui/GameHud';
import { SettingsDialog } from './ui/SettingsDialog';
import { MazeQuestModal } from './ui/MazeQuestModal';
import { SimpleAnswerQuestModal } from './ui/SimpleAnswerQuestModal';
import { ToasterQuestModal } from './ui/ToasterQuestModal';
import type { LiveQuest } from './ui/quest-types';
import { MAZE_QUEST_ID } from './game/quest-assignment';
import { COFFEE_BEAN_THRESHOLD } from './game/progression';
import type { DialogueSpeech } from './config/dialogue-types';
import { BeanRewardFlight, type BeanFlight } from './ui/BeanRewardFlight';
import { playGameSound } from './ui/gameAudio';
import { GameMusicPlayer } from './ui/GameMusicPlayer';
import {
  findDoor,
  getDoorMenuState,
  getOpenedRoomsForDoors,
  type RoomId,
} from './scene/roomAccess';

const Apartment = dynamic(() => import('./scene/Apartment').then((module) => module.Apartment), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

type Point = { x: number; y: number };
type DoorSelection = { id: string; label: string };
type GamePhase = 'loading' | 'opening' | 'playing' | 'ending';
type TVCommand = {
  id: number;
  command: { type: string; lines?: DialogueSpeech[] };
};

type AppProps = {
  onEndGame?: () => Promise<void>;
  embedded?: boolean;
  restartSignal?: number;
  skipOpeningSignal?: number;
  liveSessionId: string;
};

export default function App({
  onEndGame,
  embedded = false,
  restartSignal = 0,
  skipOpeningSignal = 0,
  liveSessionId,
}: AppProps) {
  const [serverEnding, setServerEnding] = useState<{
    coffeeBrewed: boolean;
    endingSeen: boolean;
  } | null>(null);
  const [hoveredObject, setHoveredObject] = useState<InteractiveObject | null>(null);
  const [selectedObject, setSelectedObject] = useState<InteractiveObject | null>(null);
  const [selectedDoor, setSelectedDoor] = useState<DoorSelection | null>(null);
  const [openedDoorIds, setOpenedDoorIds] = useState<Set<string>>(() => new Set());
  const [openedRooms, setOpenedRooms] = useState<Set<RoomId>>(() => new Set(['big-room']));
  const [menuPoint, setMenuPoint] = useState<Point>({ x: 0, y: 0 });
  const [notice, setNotice] = useState('');
  const [activeObjectDialogue, setActiveObjectDialogue] = useState<
    InteractiveObject['dialogue'] | null
  >(null);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isEndGameConfirmationOpen, setEndGameConfirmationOpen] = useState(false);
  const [isEndingGame, setEndingGame] = useState(false);
  const [endGameError, setEndGameError] = useState('');
  const [gamePhase, setGamePhase] = useState<GamePhase>('loading');
  const [wallsCutaway, setWallsCutaway] = useState(false);
  const [isSceneReady, setSceneReady] = useState(false);
  const [isMapRevealed, setMapRevealed] = useState(false);
  const [focusOttoman, setFocusOttoman] = useState<() => void>(() => () => {});
  const [liveQuests, setLiveQuests] = useState<LiveQuest[]>([]);
  const [liveBeanCount, setLiveBeanCount] = useState(0);
  const [liveBeanTotal, setLiveBeanTotal] = useState(0);
  const [serverMilestones, setServerMilestones] = useState({
    beanThresholdDialogueSeen: false,
    allQuestsDialogueSeen: false,
  });
  const [activeMilestone, setActiveMilestone] = useState<'threshold' | 'maximum' | null>(null);
  const [tvCommands, setTVCommands] = useState<TVCommand[]>([]);
  const [activeTVDialogue, setActiveTVDialogue] = useState<{
    id: number;
    lines: DialogueSpeech[];
  } | null>(null);
  const [beanFlight, setBeanFlight] = useState<BeanFlight | null>(null);
  const beanFlightResolver = useRef<(() => void) | null>(null);
  const [activeLiveQuestId, setActiveLiveQuestId] = useState<string | null>(null);
  const noticeTimeout = useRef<number | null>(null);
  const sessionStateLoaded = useRef(false);
  const endingSeenRequest = useRef(false);
  const giftFocusRestored = useRef(false);
  const refreshGeneration = useRef(0);
  const seenTVCommandIds = useRef(new Set<number>());
  const questCompletionTracker = useRef<{
    sessionId: string;
    loaded: boolean;
    completed: Set<string>;
  }>({
    sessionId: liveSessionId,
    loaded: false,
    completed: new Set(),
  });
  const activeSceneCommandId = useRef<number | null>(null);
  const [dialogueReplaySignal, setDialogueReplaySignal] = useState(0);

  useEffect(() => {
    if (!embedded || restartSignal === 0) return;

    setServerEnding({ coffeeBrewed: false, endingSeen: false });
    setServerMilestones({ beanThresholdDialogueSeen: false, allQuestsDialogueSeen: false });
    setActiveMilestone(null);
    setLiveBeanCount(0);
    setLiveBeanTotal(0);
    refreshGeneration.current += 1;
    setTVCommands([]);
    setActiveTVDialogue(null);
    seenTVCommandIds.current.clear();
    activeSceneCommandId.current = null;
    sessionStateLoaded.current = true;
    endingSeenRequest.current = false;
    giftFocusRestored.current = false;
    setSettingsOpen(false);
    setEndGameConfirmationOpen(false);
    setSelectedObject(null);
    setActiveObjectDialogue(null);
    setSelectedDoor(null);
    setOpenedDoorIds(new Set());
    setOpenedRooms(new Set(['big-room']));
    setNotice('');
    setMapRevealed(false);
    setGamePhase('opening');
  }, [embedded, restartSignal]);

  useEffect(() => {
    if (!embedded || skipOpeningSignal === 0 || gamePhase === 'loading') return;

    setMapRevealed(true);
    if (gamePhase === 'opening') setGamePhase('playing');
  }, [embedded, gamePhase, skipOpeningSignal]);

  useEffect(
    () => () => {
      if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current);
    },
    [],
  );

  const displayedBeanCount = beanFlight?.baseCount ?? liveBeanCount;
  const displayedBeanTotal = liveBeanTotal;
  const activeLiveQuest = liveQuests.find((quest) => quest.id === activeLiveQuestId) ?? null;

  const refreshLiveGame = useCallback(async () => {
    const generation = refreshGeneration.current;
    const response = await fetch(`/api/game/${liveSessionId}`, { cache: 'no-store' });
    if (!response.ok) return undefined;
    const snapshot = (await response.json()) as {
      quests: LiveQuest[];
      beanCount: number;
      beanTotal: number;
      ending: { coffeeBrewed: boolean; endingSeen: boolean };
      milestones: { beanThresholdDialogueSeen: boolean; allQuestsDialogueSeen: boolean };
      commands: TVCommand[];
    };
    if (generation !== refreshGeneration.current) return undefined;
    const tracker = questCompletionTracker.current;
    const completedIds = new Set(
      snapshot.quests.filter((quest) => quest.completed).map((quest) => quest.id),
    );
    if (tracker.sessionId !== liveSessionId) {
      questCompletionTracker.current = {
        sessionId: liveSessionId,
        loaded: true,
        completed: completedIds,
      };
    } else if (tracker.loaded) {
      const newlyCompleted = snapshot.quests.filter(
        (quest) => quest.completed && !tracker.completed.has(quest.id),
      );
      newlyCompleted.forEach(() => playGameSound('quest-completed'));
      tracker.completed = completedIds;
    } else {
      tracker.loaded = true;
      tracker.completed = completedIds;
    }
    setLiveQuests(snapshot.quests);
    setLiveBeanCount(snapshot.beanCount);
    setLiveBeanTotal(snapshot.beanTotal);
    setServerEnding(snapshot.ending);
    setServerMilestones(snapshot.milestones);
    const newCommands = snapshot.commands.filter(({ id }) => {
      if (seenTVCommandIds.current.has(id)) return false;
      seenTVCommandIds.current.add(id);
      return true;
    });
    if (newCommands.length) setTVCommands((current) => [...current, ...newCommands]);
    return snapshot;
  }, [liveSessionId]);

  const acknowledgeTVCommand = useCallback(
    (commandId: number) => {
      setTVCommands((current) => current.filter(({ id }) => id !== commandId));
      const sendAck = async () => {
        try {
          const response = await fetch(`/api/game/${liveSessionId}/commands/${commandId}`, {
            method: 'POST',
          });
          if (!response.ok) throw new Error('Could not acknowledge the TV command.');
        } catch {
          window.setTimeout(() => void sendAck(), 2000);
        }
      };
      void sendAck();
    },
    [liveSessionId],
  );

  useEffect(() => {
    if (!serverEnding) return;

    if (!sessionStateLoaded.current) {
      sessionStateLoaded.current = true;
      setMapRevealed(serverEnding.coffeeBrewed);
      setGamePhase(
        serverEnding.coffeeBrewed ? (serverEnding.endingSeen ? 'playing' : 'ending') : 'opening',
      );
      return;
    }

    if (!serverEnding.coffeeBrewed) {
      endingSeenRequest.current = false;
      setGamePhase((current) => (current === 'ending' ? 'playing' : current));
      return;
    }

    if (serverEnding.coffeeBrewed) {
      setMapRevealed(true);
      setGamePhase((current) => {
        if (current === 'playing' && !serverEnding.endingSeen && !endingSeenRequest.current)
          return 'ending';
        if (current === 'ending' && serverEnding.endingSeen) return 'playing';
        return current;
      });
    }
  }, [serverEnding]);

  useEffect(() => {
    if (
      gamePhase === 'loading' ||
      activeTVDialogue ||
      activeSceneCommandId.current !== null ||
      tvCommands.length === 0
    ) {
      return;
    }

    const [nextCommand] = tvCommands;
    if (nextCommand.command.type === 'dialogue' && nextCommand.command.lines?.length) {
      setActiveTVDialogue({ id: nextCommand.id, lines: nextCommand.command.lines });
      return;
    }

    if (nextCommand.command.type === 'replayOpening') {
      activeSceneCommandId.current = nextCommand.id;
      setMapRevealed(false);
      setDialogueReplaySignal((signal) => signal + 1);
      setGamePhase('opening');
      return;
    }

    if (nextCommand.command.type === 'replayEnding' && serverEnding?.coffeeBrewed) {
      activeSceneCommandId.current = nextCommand.id;
      endingSeenRequest.current = false;
      setDialogueReplaySignal((signal) => signal + 1);
      setGamePhase('ending');
      return;
    }

    acknowledgeTVCommand(nextCommand.id);
  }, [acknowledgeTVCommand, activeTVDialogue, gamePhase, serverEnding?.coffeeBrewed, tvCommands]);

  useEffect(() => {
    void refreshLiveGame();
    const timer = window.setInterval(() => void refreshLiveGame(), 2500);
    return () => window.clearInterval(timer);
  }, [liveSessionId, refreshLiveGame]);

  useEffect(() => {
    if (gamePhase !== 'opening' && gamePhase !== 'playing') return;

    const introComplete = gamePhase === 'playing';
    let stopped = false;
    let timer = 0;
    const publishIntroState = async () => {
      if (stopped) return;
      try {
        const response = await fetch('/api/lobby/intro-state', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: liveSessionId, introComplete }),
        });
        if (!response.ok) return;
        stopped = true;
        window.clearInterval(timer);
      } catch {
        // Keep retrying so helper phones receive the intro state change.
      }
    };

    void publishIntroState();
    timer = window.setInterval(() => void publishIntroState(), 2000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [gamePhase, liveSessionId]);

  const showNotice = useCallback((message: string, duration = 3000) => {
    setNotice(message);
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current);
    noticeTimeout.current = window.setTimeout(() => setNotice(''), duration);
  }, []);

  const animateBeanReward = useCallback(
    (amount: number, source: DOMRect) => {
      const target = document
        .querySelector('[data-testid="coffee-bean-counter-target"]')
        ?.getBoundingClientRect();
      if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        beanFlightResolver.current = resolve;
        setBeanFlight({
          id: crypto.randomUUID(),
          amount,
          baseCount: liveBeanCount,
          from: { x: source.left + source.width / 2, y: source.top + source.height / 2 },
          to: { x: target.left + target.width / 2, y: target.top + target.height / 2 },
        });
      });
    },
    [liveBeanCount],
  );

  const finishBeanFlight = useCallback(() => {
    setBeanFlight(null);
    beanFlightResolver.current?.();
    beanFlightResolver.current = null;
  }, []);

  const pickObject = useCallback(
    (object: InteractiveObject, point: Point) => {
      const gameElement = embedded ? document.querySelector('.game--embedded') : null;
      const bounds = gameElement?.getBoundingClientRect();
      setHoveredObject(null);
      setSelectedDoor(null);
      setMenuPoint(bounds ? { x: point.x - bounds.left, y: point.y - bounds.top } : point);
      setSelectedObject(object);
    },
    [embedded],
  );

  const pickDoor = useCallback(
    (doorId: string, point: Point) => {
      const door = findDoor(doorId);
      if (!door) return;

      const gameElement = embedded ? document.querySelector('.game--embedded') : null;
      const bounds = gameElement?.getBoundingClientRect();
      setHoveredObject(null);
      setSelectedObject(null);
      setMenuPoint(bounds ? { x: point.x - bounds.left, y: point.y - bounds.top } : point);
      setSelectedDoor({ id: door.id, label: door.label });
    },
    [embedded],
  );
  const changeDoorState = useCallback(
    (doorId: string, shouldOpen: boolean) => {
      const door = findDoor(doorId);
      if (!door || door.isExterior || !door.roomId) return;

      const nextOpenedDoorIds = new Set(openedDoorIds);
      if (shouldOpen) nextOpenedDoorIds.add(doorId);
      else nextOpenedDoorIds.delete(doorId);

      setOpenedDoorIds(nextOpenedDoorIds);
      setOpenedRooms(getOpenedRoomsForDoors(nextOpenedDoorIds));
      setSelectedDoor(null);
    },
    [openedDoorIds],
  );
  const dismissMenu = useCallback(() => {
    setSelectedObject(null);
    setSelectedDoor(null);
  }, []);
  const registerOttomanFocus = useCallback((focus: () => void) => {
    setFocusOttoman(() => focus);
  }, []);
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  const revealMap = useCallback(() => setMapRevealed(true), []);
  const focusGift = useCallback(() => {
    playGameSound('gift-reveal');
    focusOttoman();
  }, [focusOttoman]);

  useEffect(() => {
    if (!isSceneReady || !serverEnding?.endingSeen || giftFocusRestored.current) return;
    giftFocusRestored.current = true;
    focusOttoman();
  }, [focusOttoman, isSceneReady, serverEnding?.endingSeen]);

  const inspectObject = useCallback((object: InteractiveObject) => {
    if (!object.dialogue) return;

    setSelectedObject(null);
    setActiveObjectDialogue(object.dialogue);
  }, []);

  const brewCoffee = useCallback(async () => {
    try {
      const response = await fetch(`/api/game/${liveSessionId}/ending`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'brew' }),
      });
      const result = (await response.json()) as {
        ending?: { coffeeBrewed: boolean; endingSeen: boolean };
        error?: string;
      };
      if (!response.ok || !result.ending) {
        showNotice(result.error ?? ru.game.coffeeError);
        if (response.status === 409) await refreshLiveGame();
        return;
      }

      setServerEnding(result.ending);
    } catch {
      showNotice(ru.game.coffeeError);
    }
  }, [liveSessionId, refreshLiveGame, showNotice]);

  const handleObjectAction = useCallback(
    (object: InteractiveObject) => {
      setSelectedObject(null);

      const liveQuest = liveQuests.find((quest) => quest.objectId === object.id);
      if (liveQuest) {
        setActiveLiveQuestId(liveQuest.id);
        return;
      }

      if (object.action === 'coffee') {
        if (serverEnding?.coffeeBrewed) {
          showNotice(ru.game.coffeeBrewed);
          return;
        }
        if (liveBeanCount < COFFEE_BEAN_THRESHOLD) {
          const remainingBeans = COFFEE_BEAN_THRESHOLD - liveBeanCount;
          showNotice(ru.game.coffeeNeeds(remainingBeans));
          return;
        }

        void brewCoffee();
        return;
      }
    },
    [brewCoffee, liveBeanCount, liveQuests, serverEnding?.coffeeBrewed, showNotice],
  );

  const completeDialogue = useCallback(() => {
    const sceneCommandId = activeSceneCommandId.current;
    if (sceneCommandId !== null) {
      activeSceneCommandId.current = null;
      acknowledgeTVCommand(sceneCommandId);
    }

    if (gamePhase === 'opening') {
      setGamePhase('playing');
      return;
    }

    if (gamePhase === 'ending' && !endingSeenRequest.current) {
      endingSeenRequest.current = true;
      setGamePhase('playing');
      const persistEndingSeen = async () => {
        try {
          const response = await fetch(`/api/game/${liveSessionId}/ending`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'seen' }),
          });
          const result = (await response.json()) as {
            ending?: { coffeeBrewed: boolean; endingSeen: boolean };
          };
          if (!response.ok || !result.ending) throw new Error('Could not save the ending state.');
          setServerEnding(result.ending);
        } catch {
          window.setTimeout(() => void persistEndingSeen(), 2000);
        }
      };

      void persistEndingSeen();
    }
  }, [acknowledgeTVCommand, gamePhase, liveSessionId]);

  const closeMilestone = useCallback(async () => {
    if (!activeMilestone) return;
    try {
      const response = await fetch(`/api/game/${liveSessionId}/ending`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'milestone', milestone: activeMilestone }),
      });
      const result = (await response.json()) as {
        milestones?: typeof serverMilestones;
      };
      if (!response.ok || !result.milestones) throw new Error();
      setServerMilestones(result.milestones);
      setActiveMilestone(null);
    } catch {
      showNotice(ru.gameplay.actionError);
    }
  }, [activeMilestone, liveSessionId, serverMilestones, showNotice]);

  useEffect(() => {
    if (
      gamePhase !== 'playing' ||
      liveBeanTotal <= 0 ||
      activeLiveQuestId ||
      activeObjectDialogue ||
      activeTVDialogue ||
      activeMilestone ||
      beanFlight
    ) {
      return;
    }
    if (liveBeanCount >= COFFEE_BEAN_THRESHOLD && !serverMilestones.beanThresholdDialogueSeen) {
      setActiveMilestone('threshold');
    } else if (liveBeanCount >= liveBeanTotal && !serverMilestones.allQuestsDialogueSeen) {
      setActiveMilestone('maximum');
    }
  }, [
    activeLiveQuestId,
    activeMilestone,
    activeObjectDialogue,
    activeTVDialogue,
    beanFlight,
    gamePhase,
    liveBeanCount,
    liveBeanTotal,
    serverMilestones,
  ]);

  const confirmEndGame = useCallback(async () => {
    if (!onEndGame) return;
    setEndingGame(true);
    setEndGameError('');

    try {
      await onEndGame();
    } catch {
      setEndGameError(ru.lobby.endGameError);
      setEndingGame(false);
    }
  }, [onEndGame]);

  const menuChoices = useMemo<InteractionChoice[]>(() => {
    if (selectedDoor) {
      const door = findDoor(selectedDoor.id);
      const isOpen = openedDoorIds.has(selectedDoor.id);
      const menuState = door ? getDoorMenuState(door, isOpen) : { canOpen: false, canClose: false };

      return [
        {
          label: ru.game.openDoor,
          tone: 'mint',
          disabled: !menuState.canOpen,
          offset: { x: -48, y: -68 },
          onChoose: () => changeDoorState(selectedDoor.id, true),
        },
        {
          label: ru.game.closeDoor,
          tone: 'sky',
          disabled: !menuState.canClose,
          offset: { x: -145, y: 8 },
          onChoose: () => changeDoorState(selectedDoor.id, false),
        },
      ];
    }

    if (!selectedObject) return [];

    const liveQuest = liveQuests.find((quest) => quest.objectId === selectedObject.id);
    if (liveQuest) {
      return [
        {
          label: liveQuest.completed ? ru.game.continueQuest : ru.game.startQuest,
          tone: 'mint',
          offset: { x: -48, y: -68 },
          onChoose: () => handleObjectAction(selectedObject),
        },
        {
          label: ru.game.inspect,
          tone: 'sky',
          offset: { x: -145, y: 8 },
          onChoose: () => inspectObject(selectedObject),
        },
      ];
    }

    const actionLabel = serverEnding?.coffeeBrewed
      ? ru.game.coffeeBrewed
      : liveBeanCount >= COFFEE_BEAN_THRESHOLD
        ? ru.game.brewCoffee
        : ru.game.coffeeProgress;

    if (selectedObject.action === 'coffee') {
      return [
        {
          label: actionLabel,
          tone: 'mint',
          disabled: Boolean(serverEnding?.coffeeBrewed),
          offset: { x: -51, y: -68 },
          onChoose: () => handleObjectAction(selectedObject),
        },
        {
          label: ru.game.inspect,
          tone: 'sky',
          offset: { x: -145, y: 8 },
          onChoose: () => inspectObject(selectedObject),
        },
      ];
    }

    return [
      {
        label: ru.game.inspect,
        tone: 'mint',
        offset: { x: -51, y: -68 },
        onChoose: () => inspectObject(selectedObject),
      },
    ];
  }, [
    changeDoorState,
    liveBeanCount,
    liveBeanTotal,
    handleObjectAction,
    inspectObject,
    liveQuests,
    openedDoorIds,
    selectedDoor,
    selectedObject,
    serverEnding?.coffeeBrewed,
  ]);

  const QuestModalComponent =
    activeLiveQuest?.id === MAZE_QUEST_ID
      ? MazeQuestModal
      : activeLiveQuest?.id === 'toaster-time-machine'
        ? ToasterQuestModal
        : SimpleAnswerQuestModal;

  return (
    <main
      className={`game${embedded ? ' game--embedded' : ''} ${gamePhase === 'playing' ? 'game-playing' : ''} ${gamePhase === 'opening' && !isMapRevealed ? 'game-opening-hidden-map' : ''}`}
      data-game-phase={gamePhase}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Apartment
        onPick={pickObject}
        onDoorPick={pickDoor}
        onHover={setHoveredObject}
        onDismiss={dismissMenu}
        onFocusOttoman={registerOttomanFocus}
        onSceneReady={markSceneReady}
        wallsCutaway={wallsCutaway}
        openedDoorIds={openedDoorIds}
        openedRooms={openedRooms}
      />

      <GameMusicPlayer
        className={`game-music-player-overlay${gamePhase === 'playing' ? ' game-music-player-playing' : ''}`}
        dialogueActive={
          gamePhase === 'opening' ||
          gamePhase === 'ending' ||
          activeObjectDialogue !== null ||
          activeTVDialogue !== null ||
          activeMilestone !== null
        }
        mode="game"
      />

      {gamePhase === 'playing' && (
        <GameHud
          beanCount={displayedBeanCount}
          beanTotal={displayedBeanTotal}
          beanGoal={Math.min(COFFEE_BEAN_THRESHOLD, displayedBeanTotal)}
          hoveredObject={hoveredObject}
          selectedObject={selectedObject}
          selectedDoor={selectedDoor}
          menuPoint={menuPoint}
          menuChoices={menuChoices}
          notice={notice}
          onOpenSettings={() => setSettingsOpen(true)}
          embedded={embedded}
          hideHints={gamePhase !== 'playing' || activeObjectDialogue !== null}
        />
      )}

      {gamePhase === 'playing' && activeLiveQuest && (
        <QuestModalComponent
          key={activeLiveQuest.id}
          sessionId={liveSessionId}
          quest={activeLiveQuest}
          onClose={() => setActiveLiveQuestId(null)}
          onRefresh={refreshLiveGame}
          onReward={animateBeanReward}
        />
      )}

      <BeanRewardFlight flight={beanFlight} onComplete={finishBeanFlight} />

      {gamePhase === 'playing' && activeObjectDialogue && (
        <ObjectDialogueScene
          dialogue={activeObjectDialogue}
          onClose={() => setActiveObjectDialogue(null)}
        />
      )}

      {gamePhase === 'playing' && isSettingsOpen && (
        <SettingsDialog
          wallsCutaway={wallsCutaway}
          onWallsCutawayChange={setWallsCutaway}
          onClose={() => setSettingsOpen(false)}
          onEndGame={
            onEndGame
              ? () => {
                  setSettingsOpen(false);
                  setEndGameError('');
                  setEndGameConfirmationOpen(true);
                }
              : undefined
          }
        />
      )}

      {activeTVDialogue && (
        <ObjectDialogueScene
          dialogue={activeTVDialogue.lines}
          className="dialogue-scene-admin"
          onClose={() => {
            acknowledgeTVCommand(activeTVDialogue.id);
            setActiveTVDialogue(null);
          }}
        />
      )}

      {activeMilestone && (
        <ObjectDialogueScene
          dialogue={
            ru.dialogue[activeMilestone === 'threshold' ? 'beanThreshold' : 'allQuestsComplete']
          }
          className="dialogue-scene-milestone"
          onClose={() => void closeMilestone()}
        />
      )}

      {isEndGameConfirmationOpen && (
        <EndGameDialog
          isBusy={isEndingGame}
          error={endGameError}
          onConfirm={() => void confirmEndGame()}
          onClose={() => setEndGameConfirmationOpen(false)}
        />
      )}

      {(gamePhase === 'opening' || gamePhase === 'ending') && (
        <DialogueScene
          key={`${gamePhase}-${dialogueReplaySignal}`}
          lines={ru.dialogue[gamePhase]}
          mode={gamePhase}
          isSceneReady={isSceneReady}
          onMapReveal={revealMap}
          onFocusGift={focusGift}
          onComplete={completeDialogue}
        />
      )}
      {gamePhase === 'loading' && (
        <div className="dialogue-loading" aria-live="polite">
          {ru.app.loadingApartment}
        </div>
      )}
    </main>
  );
}
