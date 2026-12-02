'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ru } from './config/locale';
import { quests, type InteractiveObject, type Quest } from './game/quests';
import { awardQuest } from './game/progression';
import { loadSave, saveGame, type Save } from './game/storage';
import { DialogueScene, GameComplete } from './ui/DialogueScene';
import { EndGameDialog } from './ui/EndGameDialog';
import { GameHud, type InteractionChoice } from './ui/GameHud';
import { QuestDialog } from './ui/QuestDialog';
import { SettingsDialog } from './ui/SettingsDialog';
import { LiveQuestDialog, type LiveQuest } from './ui/LiveQuestDialog';

const Apartment = dynamic(() => import('./scene/Apartment').then((module) => module.Apartment), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

type Point = { x: number; y: number };
type GamePhase = 'loading' | 'opening' | 'playing' | 'ending' | 'complete';

type AppProps = {
  onEndGame?: () => Promise<void>;
  embedded?: boolean;
  restartSignal?: number;
  skipOpeningSignal?: number;
  storageKey?: string;
  liveSessionId?: string;
};

const emptySave: Save = { completed: [], brewed: false, endingSeen: false };

function findQuestForObject(objectId: string): Quest | undefined {
  return quests.find((quest) => quest.objectId === objectId);
}

export default function App({
  onEndGame,
  embedded = false,
  restartSignal = 0,
  skipOpeningSignal = 0,
  storageKey,
  liveSessionId,
}: AppProps) {
  const [save, setSave] = useState<Save>(emptySave);
  const [hoveredObject, setHoveredObject] = useState<InteractiveObject | null>(null);
  const [selectedObject, setSelectedObject] = useState<InteractiveObject | null>(null);
  const [menuPoint, setMenuPoint] = useState<Point>({ x: 0, y: 0 });
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isEndGameConfirmationOpen, setEndGameConfirmationOpen] = useState(false);
  const [isEndingGame, setEndingGame] = useState(false);
  const [endGameError, setEndGameError] = useState('');
  const [gamePhase, setGamePhase] = useState<GamePhase>('loading');
  const [wallsCutaway, setWallsCutaway] = useState(true);
  const [isSceneReady, setSceneReady] = useState(false);
  const [isMapRevealed, setMapRevealed] = useState(false);
  const [focusOttoman, setFocusOttoman] = useState<() => void>(() => () => {});
  const [isSaveLoaded, setSaveLoaded] = useState(false);
  const [liveQuests, setLiveQuests] = useState<LiveQuest[]>([]);
  const [liveBeanCount, setLiveBeanCount] = useState(0);
  const [liveBeanTotal, setLiveBeanTotal] = useState(0);
  const [activeLiveQuestId, setActiveLiveQuestId] = useState<string | null>(null);
  const noticeTimeout = useRef<number | null>(null);

  useEffect(() => {
    const loadedSave = loadSave(storageKey);
    setSave(loadedSave);
    setGamePhase(loadedSave.brewed ? (loadedSave.endingSeen ? 'complete' : 'ending') : 'opening');
    setMapRevealed(loadedSave.brewed);
    setSaveLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!embedded || restartSignal === 0) return;

    setSave(emptySave);
    saveGame(emptySave, storageKey);
    setAnswerDrafts({});
    setActiveQuest(null);
    setSettingsOpen(false);
    setEndGameConfirmationOpen(false);
    setSelectedObject(null);
    setNotice('');
    setMapRevealed(false);
    setGamePhase('opening');
  }, [embedded, restartSignal, storageKey]);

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

  const completedQuests = useMemo(() => new Set(save.completed), [save.completed]);
  const beanCount = completedQuests.size;
  const beanTotal = quests.reduce((total, quest) => total + quest.reward, 0);
  const displayedBeanCount = liveSessionId ? liveBeanCount : beanCount;
  const displayedBeanTotal = liveSessionId ? liveBeanTotal : beanTotal;
  const activeLiveQuest = liveQuests.find((quest) => quest.id === activeLiveQuestId) ?? null;

  const refreshLiveGame = useCallback(async () => {
    if (!liveSessionId) return;
    const response = await fetch(`/api/game/${liveSessionId}`, { cache: 'no-store' });
    if (!response.ok) return undefined;
    const snapshot = (await response.json()) as {
      quests: LiveQuest[];
      beanCount: number;
      beanTotal: number;
    };
    setLiveQuests(snapshot.quests);
    setLiveBeanCount(snapshot.beanCount);
    setLiveBeanTotal(snapshot.beanTotal);
    return snapshot;
  }, [liveSessionId]);

  useEffect(() => {
    if (!liveSessionId) return;
    void refreshLiveGame();
    const timer = window.setInterval(() => void refreshLiveGame(), 2500);
    return () => window.clearInterval(timer);
  }, [liveSessionId, refreshLiveGame]);

  useEffect(() => {
    if (!liveSessionId || (gamePhase !== 'opening' && gamePhase !== 'playing')) return;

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

  const pickObject = useCallback(
    (object: InteractiveObject, point: Point) => {
      const gameElement = embedded ? document.querySelector('.game--embedded') : null;
      const bounds = gameElement?.getBoundingClientRect();
      setHoveredObject(null);
      setMenuPoint(bounds ? { x: point.x - bounds.left, y: point.y - bounds.top } : point);
      setSelectedObject(object);
    },
    [embedded],
  );

  const dismissMenu = useCallback(() => setSelectedObject(null), []);
  const registerOttomanFocus = useCallback((focus: () => void) => {
    setFocusOttoman(() => focus);
  }, []);
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  const revealMap = useCallback(() => setMapRevealed(true), []);

  const completeQuest = useCallback(() => {
    if (!activeQuest || !isSaveLoaded) return;

    if (completedQuests.has(activeQuest.id)) {
      setActiveQuest(null);
      return;
    }

    const nextSave = awardQuest(save, activeQuest.id);

    setSave(nextSave);
    saveGame(nextSave, storageKey);
    setAnswerDrafts((current) => ({ ...current, [activeQuest.id]: '' }));
    setActiveQuest(null);
    showNotice(ru.game.beanCollected, 2600);
  }, [activeQuest, completedQuests, isSaveLoaded, save, showNotice, storageKey]);

  const inspectObject = useCallback(
    (object: InteractiveObject) => {
      setSelectedObject(null);
      showNotice(object.message || ru.game.inspectFallback(object.label), 2600);
    },
    [showNotice],
  );

  const brewCoffee = useCallback(() => {
    const nextSave = { ...save, brewed: true, endingSeen: false };
    setSave(nextSave);
    saveGame(nextSave, storageKey);
    setGamePhase('ending');
  }, [save, storageKey]);

  const handleObjectAction = useCallback(
    (object: InteractiveObject) => {
      setSelectedObject(null);

      const liveQuest = liveQuests.find((quest) => quest.objectId === object.id);
      if (liveSessionId && liveQuest) {
        setActiveLiveQuestId(liveQuest.id);
        return;
      }

      if (object.action === 'quest') {
        const quest = findQuestForObject(object.id);
        if (quest) setActiveQuest(quest);
        return;
      }

      if (object.action === 'coffee') {
        if (beanCount < beanTotal) {
          const remainingBeans = beanTotal - beanCount;
          showNotice(ru.game.coffeeNeeds(remainingBeans));
          return;
        }

        brewCoffee();
        return;
      }

      showNotice(object.message || ru.game.inspectFallback(object.label));
    },
    [beanCount, beanTotal, brewCoffee, liveQuests, liveSessionId, showNotice],
  );

  const resetProgress = useCallback(() => {
    if (!window.confirm(ru.game.resetConfirm)) return;

    setSave(emptySave);
    saveGame(emptySave, storageKey);
    setAnswerDrafts({});
    setActiveQuest(null);
    setSettingsOpen(false);
    setMapRevealed(false);
    setGamePhase('opening');
    showNotice(ru.game.resetDone, 2500);
  }, [showNotice, storageKey]);

  const completeDialogue = useCallback(() => {
    if (gamePhase === 'opening') {
      setGamePhase('playing');
      return;
    }

    if (gamePhase === 'ending') {
      const nextSave = { ...save, endingSeen: true };
      setSave(nextSave);
      saveGame(nextSave, storageKey);
      setGamePhase('complete');
    }
  }, [gamePhase, save, storageKey]);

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
    if (!selectedObject) return [];

    const liveQuest = liveQuests.find((quest) => quest.objectId === selectedObject.id);
    if (liveSessionId && liveQuest) {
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

    if (selectedObject.action === 'quest') {
      const quest = findQuestForObject(selectedObject.id);
      const isCompleted = quest ? completedQuests.has(quest.id) : false;

      return [
        {
          label: isCompleted ? ru.game.continueQuest : ru.game.startQuest,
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

    const actionLabel =
      selectedObject.action === 'coffee'
        ? beanCount >= beanTotal
          ? ru.game.brewCoffee
          : ru.game.coffeeProgress
        : ru.game.inspect;

    return [
      {
        label: actionLabel,
        tone: 'mint',
        offset: { x: -51, y: -68 },
        onChoose: () => handleObjectAction(selectedObject),
      },
    ];
  }, [
    beanCount,
    beanTotal,
    completedQuests,
    handleObjectAction,
    inspectObject,
    liveQuests,
    liveSessionId,
    selectedObject,
  ]);

  return (
    <main
      className={`game${embedded ? ' game--embedded' : ''} ${gamePhase === 'playing' ? 'game-playing' : ''} ${gamePhase === 'opening' && !isMapRevealed ? 'game-opening-hidden-map' : ''}`}
      data-game-phase={gamePhase}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Apartment
        onPick={pickObject}
        onHover={setHoveredObject}
        onDismiss={dismissMenu}
        onFocusOttoman={registerOttomanFocus}
        onSceneReady={markSceneReady}
        wallsCutaway={wallsCutaway}
      />

      {gamePhase === 'playing' && (
        <GameHud
          beanCount={displayedBeanCount}
          beanTotal={displayedBeanTotal}
          hoveredObject={hoveredObject}
          selectedObject={selectedObject}
          menuPoint={menuPoint}
          menuChoices={menuChoices}
          notice={notice}
          onOpenSettings={() => setSettingsOpen(true)}
          embedded={embedded}
        />
      )}

      {gamePhase === 'playing' && activeQuest && (
        <QuestDialog
          quest={activeQuest}
          isCompleted={completedQuests.has(activeQuest.id)}
          draft={answerDrafts[activeQuest.id] || ''}
          onClose={() => setActiveQuest(null)}
          onComplete={completeQuest}
          onDraftChange={(value) =>
            setAnswerDrafts((current) => ({ ...current, [activeQuest.id]: value }))
          }
        />
      )}

      {gamePhase === 'playing' && liveSessionId && activeLiveQuest && (
        <LiveQuestDialog
          sessionId={liveSessionId}
          quest={activeLiveQuest}
          onClose={() => setActiveLiveQuestId(null)}
          onRefresh={refreshLiveGame}
        />
      )}

      {gamePhase === 'playing' && isSettingsOpen && (
        <SettingsDialog
          wallsCutaway={wallsCutaway}
          onWallsCutawayChange={setWallsCutaway}
          onClose={() => setSettingsOpen(false)}
          onResetProgress={resetProgress}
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
          key={gamePhase}
          lines={ru.dialogue[gamePhase]}
          mode={gamePhase}
          isSceneReady={isSceneReady}
          onMapReveal={revealMap}
          onFocusGift={focusOttoman}
          onComplete={completeDialogue}
        />
      )}
      {gamePhase === 'complete' && <GameComplete />}
      {gamePhase === 'loading' && (
        <div className="dialogue-loading" aria-live="polite">
          {ru.app.loadingApartment}
        </div>
      )}
    </main>
  );
}
