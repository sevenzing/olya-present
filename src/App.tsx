'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { quests, type InteractiveObject, type Quest } from './game/quests';
import { awardQuest } from './game/progression';
import { loadSave, saveGame, type Save } from './game/storage';
import { GameHud, type InteractionChoice } from './ui/GameHud';
import { QuestDialog } from './ui/QuestDialog';
import { SettingsDialog } from './ui/SettingsDialog';
import { DialogueScene, GameComplete } from './ui/DialogueScene';
import { ru } from './config/locale';

const Apartment = dynamic(() => import('./scene/Apartment').then((module) => module.Apartment), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

type Point = { x: number; y: number };

const emptySave: Save = { completed: [], brewed: false, endingSeen: false };
type GamePhase = 'loading' | 'opening' | 'playing' | 'ending' | 'complete';

function findQuestForObject(objectId: string): Quest | undefined {
  return quests.find((quest) => quest.objectId === objectId);
}

export default function App() {
  const [save, setSave] = useState<Save>(emptySave);
  const [hoveredObject, setHoveredObject] = useState<InteractiveObject | null>(null);
  const [selectedObject, setSelectedObject] = useState<InteractiveObject | null>(null);
  const [menuPoint, setMenuPoint] = useState<Point>({ x: 0, y: 0 });
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [gamePhase, setGamePhase] = useState<GamePhase>('loading');
  const [wallsCutaway, setWallsCutaway] = useState(true);
  const [isSceneReady, setSceneReady] = useState(false);
  const [isMapRevealed, setMapRevealed] = useState(false);
  const [resetCamera, setResetCamera] = useState<() => void>(() => () => {});
  const [focusOttoman, setFocusOttoman] = useState<() => void>(() => () => {});
  const [isSaveLoaded, setSaveLoaded] = useState(false);
  const noticeTimeout = useRef<number | null>(null);

  useEffect(() => {
    const loadedSave = loadSave();
    setSave(loadedSave);
    setGamePhase(loadedSave.brewed ? (loadedSave.endingSeen ? 'complete' : 'ending') : 'opening');
    setMapRevealed(loadedSave.brewed);
    setSaveLoaded(true);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current);
    },
    [],
  );

  const completedQuests = useMemo(() => new Set(save.completed), [save.completed]);
  const beanCount = completedQuests.size;
  const beanTotal = quests.reduce((total, quest) => total + quest.reward, 0);

  const showNotice = useCallback((message: string, duration = 3000) => {
    setNotice(message);
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current);
    noticeTimeout.current = window.setTimeout(() => setNotice(''), duration);
  }, []);

  const pickObject = useCallback((object: InteractiveObject, point: Point) => {
    setHoveredObject(null);
    setMenuPoint(point);
    setSelectedObject(object);
  }, []);

  const dismissMenu = useCallback(() => setSelectedObject(null), []);
  const registerCameraReset = useCallback((reset: () => void) => {
    setResetCamera(() => reset);
  }, []);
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
    saveGame(nextSave);
    setAnswerDrafts((current) => ({ ...current, [activeQuest.id]: '' }));
    setActiveQuest(null);
    showNotice(ru.game.beanCollected, 2600);
  }, [activeQuest, completedQuests, isSaveLoaded, save, showNotice]);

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
    saveGame(nextSave);
    setGamePhase('ending');
  }, [save]);

  const handleObjectAction = useCallback(
    (object: InteractiveObject) => {
      setSelectedObject(null);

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
    [beanCount, beanTotal, brewCoffee, showNotice],
  );

  const resetProgress = useCallback(() => {
    if (!window.confirm(ru.game.resetConfirm)) return;

    setSave(emptySave);
    saveGame(emptySave);
    setAnswerDrafts({});
    setSettingsOpen(false);
    setMapRevealed(false);
    setGamePhase('opening');
    showNotice(ru.game.resetDone, 2500);
  }, [showNotice]);

  const completeDialogue = useCallback(() => {
    if (gamePhase === 'opening') {
      setGamePhase('playing');
      return;
    }

    if (gamePhase === 'ending') {
      const nextSave = { ...save, endingSeen: true };
      setSave(nextSave);
      saveGame(nextSave);
      setGamePhase('complete');
    }
  }, [gamePhase, save]);

  const menuChoices = useMemo<InteractionChoice[]>(() => {
    if (!selectedObject) return [];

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
  }, [beanCount, beanTotal, completedQuests, handleObjectAction, inspectObject, selectedObject]);

  return (
    <main
      className={`game ${gamePhase === 'playing' ? 'game-playing' : ''} ${gamePhase === 'opening' && !isMapRevealed ? 'game-opening-hidden-map' : ''}`}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Apartment
        onPick={pickObject}
        onHover={setHoveredObject}
        onDismiss={dismissMenu}
        onReset={registerCameraReset}
        onFocusOttoman={registerOttomanFocus}
        onSceneReady={markSceneReady}
        wallsCutaway={wallsCutaway}
      />

      {gamePhase === 'playing' && (
        <GameHud
          beanCount={beanCount}
          beanTotal={beanTotal}
          hoveredObject={hoveredObject}
          selectedObject={selectedObject}
          menuPoint={menuPoint}
          menuChoices={menuChoices}
          notice={notice}
          onOpenSettings={() => setSettingsOpen(true)}
          onResetCamera={resetCamera}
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

      {gamePhase === 'playing' && isSettingsOpen && (
        <SettingsDialog
          wallsCutaway={wallsCutaway}
          onWallsCutawayChange={setWallsCutaway}
          onClose={() => setSettingsOpen(false)}
          onResetCamera={resetCamera}
          onResetProgress={resetProgress}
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
