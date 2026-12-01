'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { quests, type InteractiveObject, type Quest } from './game/quests';
import { awardQuest } from './game/progression';
import { loadSave, saveGame, type Save } from './game/storage';
import { EndingDialog } from './ui/EndingDialog';
import { GameHud, type InteractionChoice } from './ui/GameHud';
import { QuestDialog } from './ui/QuestDialog';
import { SettingsDialog } from './ui/SettingsDialog';
import { EndGameDialog } from './ui/EndGameDialog';
import { ru } from './config/locale';

const Apartment = dynamic(() => import('./scene/Apartment').then((module) => module.Apartment), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

type Point = { x: number; y: number };

const emptySave: Save = { completed: [], brewed: false };

function findQuestForObject(objectId: string): Quest | undefined {
  return quests.find((quest) => quest.objectId === objectId);
}

type AppProps = {
  onEndGame?: () => Promise<void>;
  embedded?: boolean;
  restartSignal?: number;
  storageKey?: string;
};

export default function App({
  onEndGame,
  embedded = false,
  restartSignal = 0,
  storageKey,
}: AppProps) {
  const [save, setSave] = useState<Save>(emptySave);
  const [hoveredObject, setHoveredObject] = useState<InteractiveObject | null>(null);
  const [selectedObject, setSelectedObject] = useState<InteractiveObject | null>(null);
  const [menuPoint, setMenuPoint] = useState<Point>({ x: 0, y: 0 });
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isEndingOpen, setEndingOpen] = useState(false);
  const [isEndGameConfirmationOpen, setEndGameConfirmationOpen] = useState(false);
  const [isEndingGame, setEndingGame] = useState(false);
  const [endGameError, setEndGameError] = useState('');
  const [wallsCutaway, setWallsCutaway] = useState(true);
  const [isSaveLoaded, setSaveLoaded] = useState(false);
  const noticeTimeout = useRef<number | null>(null);

  useEffect(() => {
    setSave(loadSave(storageKey));
    setSaveLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!embedded || restartSignal === 0) return;
    setSave(emptySave);
    saveGame(emptySave, storageKey);
    setAnswerDrafts({});
    setActiveQuest(null);
    setSettingsOpen(false);
    setEndingOpen(false);
    setEndGameConfirmationOpen(false);
    setSelectedObject(null);
    setNotice('');
  }, [embedded, restartSignal, storageKey]);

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
    const gameElement = document.querySelector('.game--embedded');
    const bounds = gameElement?.getBoundingClientRect();
    setHoveredObject(null);
    setMenuPoint(bounds ? { x: point.x - bounds.left, y: point.y - bounds.top } : point);
    setSelectedObject(object);
  }, []);

  const dismissMenu = useCallback(() => setSelectedObject(null), []);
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

        setEndingOpen(true);
        return;
      }

      showNotice(object.message || ru.game.inspectFallback(object.label));
    },
    [beanCount, beanTotal, showNotice],
  );

  const resetProgress = useCallback(() => {
    if (!window.confirm(ru.game.resetConfirm)) return;

    setSave(emptySave);
    saveGame(emptySave, storageKey);
    setAnswerDrafts({});
    setSettingsOpen(false);
    setEndingOpen(false);
    showNotice(ru.game.resetDone, 2500);
  }, [showNotice, storageKey]);

  const brewCoffee = useCallback(() => {
    const nextSave = { ...save, brewed: true };
    setSave(nextSave);
    saveGame(nextSave, storageKey);
    setEndingOpen(false);
    showNotice(ru.game.brewed, 4000);
  }, [save, showNotice, storageKey]);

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
      className={`game${embedded ? ' game--embedded' : ''}`}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Apartment
        onPick={pickObject}
        onHover={setHoveredObject}
        onDismiss={dismissMenu}
        wallsCutaway={wallsCutaway}
      />

      <GameHud
        beanCount={beanCount}
        beanTotal={beanTotal}
        hoveredObject={hoveredObject}
        selectedObject={selectedObject}
        menuPoint={menuPoint}
        menuChoices={menuChoices}
        notice={notice}
        onOpenSettings={() => setSettingsOpen(true)}
        embedded={embedded}
      />

      {activeQuest && (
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

      {isSettingsOpen && (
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

      {isEndingOpen && (
        <EndingDialog save={save} onClose={() => setEndingOpen(false)} onBrew={brewCoffee} />
      )}
    </main>
  );
}
