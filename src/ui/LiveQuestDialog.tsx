'use client';

import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ru } from '../config/locale';
import { ToasterQuestPanel } from './ToasterQuestPanel';

export type LiveQuest = {
  id: string;
  objectId: string;
  title: string;
  answerType: string;
  reward: number;
  showCode: string;
  completed: boolean;
  answerLockSeconds: number;
  helpers: { helper_slug: string; helper_emoji: string }[];
};

type LiveGameSnapshot = {
  quests: LiveQuest[];
  beanCount: number;
  beanTotal: number;
};

type LiveQuestDialogProps = {
  sessionId: string;
  quest: LiveQuest;
  onClose: () => void;
  onRefresh: () => Promise<LiveGameSnapshot | undefined>;
  onReward: (amount: number, source: DOMRect) => Promise<void>;
};

export function LiveQuestDialog({
  sessionId,
  quest,
  onClose,
  onRefresh,
  onReward,
}: LiveQuestDialogProps) {
  const [answer, setAnswer] = useState('');
  const [message, setMessage] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isSubmitting, setSubmitting] = useState(false);
  const [isCheckingLock, setCheckingLock] = useState(true);

  const refreshLockStatus = useCallback(async () => {
    setCheckingLock(true);
    try {
      const snapshot = await onRefresh();
      const currentQuest = snapshot?.quests.find((item) => item.id === quest.id);
      const seconds = currentQuest?.completed ? 0 : (currentQuest?.answerLockSeconds ?? 0);
      setSecondsLeft(seconds);
      setLockedUntil(seconds > 0 ? Date.now() + seconds * 1000 : 0);
    } catch {
      setMessage(ru.gameplay.actionError);
    } finally {
      setCheckingLock(false);
    }
  }, [onRefresh, quest.id]);

  useEffect(() => {
    void refreshLockStatus();
  }, [refreshLockStatus, sessionId]);

  useEffect(() => {
    if (!lockedUntil) return;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) {
        setLockedUntil(0);
        setMessage('');
        void refreshLockStatus();
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, refreshLockStatus]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!answer.trim() || secondsLeft > 0 || isSubmitting || isCheckingLock || quest.completed)
      return;
    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch(`/api/game/${sessionId}/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questId: quest.id, answer }),
      });
      const result = (await response.json()) as {
        status?: string;
        newlyCompleted?: boolean;
        seconds?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error || ru.gameplay.actionError);
      if (result.status === 'completed') {
        setMessage(ru.gameplay.answerAccepted(quest.reward));
        if (result.newlyCompleted) {
          const source = document.querySelector('.live-quest-answer')?.getBoundingClientRect();
          if (source) await onReward(quest.reward, source);
        }
        await onRefresh();
      } else if (result.status === 'locked') {
        const seconds = result.seconds ?? 0;
        setLockedUntil(Date.now() + seconds * 1000);
        setMessage(ru.gameplay.answerLocked(seconds));
      } else {
        const seconds = result.seconds ?? 0;
        setMessage(
          seconds > 0 ? ru.gameplay.incorrectAnswer(seconds) : ru.gameplay.incorrectAnswerRetry,
        );
        if (seconds > 0) setLockedUntil(Date.now() + seconds * 1000);
      }
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : ru.gameplay.actionError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className={`quest-card live-quest-card ${quest.id === 'toaster-time-machine' ? 'live-quest-card--toaster' : ''}`}
        aria-label={quest.title}
      >
        <button className="close" onClick={onClose} aria-label={ru.quest.close}>
          <X />
        </button>
        <div className="quest-eyebrow">{ru.quest.defaultEyebrow}</div>
        <div className="quest-art">
          {quest.id === 'toaster-time-machine'
            ? '🍞'
            : quest.id === 'chicken-betrayal'
              ? '🐔'
              : '💻'}
        </div>
        <h1>{quest.title}</h1>
        <p>{ru.gameplay.questInstructions}</p>
        <div className="live-quest-helpers">
          <span>{ru.gameplay.taskFor}</span>
          <div>
            {quest.helpers.map((helper) => (
              <span key={helper.helper_slug} role="img" aria-label={helper.helper_slug}>
                {helper.helper_emoji}
              </span>
            ))}
          </div>
        </div>
        <div className="live-quest-code">
          <span>{ru.gameplay.taskCode}</span>
          <strong>{quest.showCode}</strong>
        </div>
        {quest.id === 'toaster-time-machine' ? (
          <>
            <p className="live-quest-reward">{ru.quest.reward(quest.reward)}</p>
            <ToasterQuestPanel
              sessionId={sessionId}
              reward={quest.reward}
              completed={quest.completed}
              lockSeconds={secondsLeft}
              onRefresh={onRefresh}
              onReward={onReward}
            />
          </>
        ) : (
          <form className="live-quest-answer" onSubmit={submit}>
            <p className="live-quest-reward">{ru.quest.reward(quest.reward)}</p>
            <p className="live-quest-answer-type">{quest.answerType}</p>
            <label>
              {ru.gameplay.answerPrompt}
              <input
                data-testid="live-quest-answer-input"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder={ru.gameplay.answerPlaceholder}
                disabled={quest.completed || secondsLeft > 0 || isSubmitting || isCheckingLock}
                inputMode="numeric"
              />
            </label>
            <button
              data-testid="live-quest-answer-submit"
              className="lobby-primary-button"
              disabled={quest.completed || secondsLeft > 0 || isSubmitting || isCheckingLock}
            >
              {secondsLeft > 0
                ? ru.gameplay.searchBlocked(secondsLeft)
                : isSubmitting || isCheckingLock
                  ? ru.gameplay.checkingAnswer
                  : ru.gameplay.submitAnswer}
            </button>
          </form>
        )}
        {quest.completed && <p role="status">{ru.gameplay.questCompleted}</p>}
        {message && <p role="status">{message}</p>}
      </section>
    </div>
  );
}
