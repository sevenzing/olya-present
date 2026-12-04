'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ru } from '@/src/config/locale';
import { ToasterPuzzle, type ToasterPhoto } from '@/src/ui/ToasterPuzzle';
import type { ToasterConnections } from '@/src/ui/toasterPuzzleModel';

type ToasterSnapshot = {
  photos: ToasterPhoto[];
  terminals: string[];
  connections: ToasterConnections;
  completed: boolean;
  lockSeconds: number;
};

type ToasterQuestPanelProps = {
  sessionId: string;
  reward: number;
  completed: boolean;
  lockSeconds: number;
  onRefresh: () => Promise<unknown>;
  onReward: (amount: number, source: DOMRect) => Promise<void>;
};

async function requestPuzzle(sessionId: string, action?: 'save' | 'check', connections?: object) {
  const response = await fetch(`/api/game/${sessionId}/toaster`, {
    method: action ? 'POST' : 'GET',
    cache: 'no-store',
    headers: action ? { 'content-type': 'application/json' } : undefined,
    body: action ? JSON.stringify({ action, connections }) : undefined,
  });
  const result = (await response.json()) as Record<string, unknown> & { error?: string };
  if (!response.ok) throw new Error(result.error || ru.gameplay.actionError);
  return result;
}

export function ToasterQuestPanel({
  sessionId,
  reward,
  completed,
  lockSeconds: initialLockSeconds,
  onRefresh,
  onReward,
}: ToasterQuestPanelProps) {
  const [snapshot, setSnapshot] = useState<ToasterSnapshot | null>(null);
  const [connections, setConnections] = useState<ToasterConnections>({});
  const [message, setMessage] = useState('');
  const [lockUntil, setLockUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(initialLockSeconds);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);
  const [isChecking, setChecking] = useState(false);
  const connectionsRef = useRef<ToasterConnections>({});
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  const updateConnections = useCallback(
    (next: ToasterConnections) => {
      setConnections(next);
      connectionsRef.current = next;
      setMessage('');
      setSaving(true);
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          const result = await requestPuzzle(sessionId, 'save', next);
          if (result.status !== 'saved') throw new Error(ru.gameplay.actionError);
        })
        .catch((error: unknown) => {
          setMessage(error instanceof Error ? error.message : ru.gameplay.actionError);
        })
        .finally(() => setSaving(false));
    },
    [sessionId],
  );

  const refreshPuzzle = useCallback(async () => {
    const result = (await requestPuzzle(sessionId)) as unknown as ToasterSnapshot;
    setSnapshot(result);
    setConnections(result.connections);
    connectionsRef.current = result.connections;
    setSecondsLeft(result.lockSeconds);
    setLockUntil(result.lockSeconds > 0 ? Date.now() + result.lockSeconds * 1000 : 0);
  }, [sessionId]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    void refreshPuzzle()
      .catch((error: unknown) => {
        if (mounted) setMessage(error instanceof Error ? error.message : ru.gameplay.actionError);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [refreshPuzzle]);

  useEffect(() => {
    if (initialLockSeconds <= 0) return;
    setSecondsLeft(initialLockSeconds);
    setLockUntil(Date.now() + initialLockSeconds * 1000);
  }, [initialLockSeconds]);

  useEffect(() => {
    if (!lockUntil) return;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) {
        setLockUntil(0);
        void refreshPuzzle().catch(() => setMessage(ru.gameplay.actionError));
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [lockUntil, refreshPuzzle]);

  const checkConnections = async () => {
    if (!snapshot || completed || secondsLeft > 0 || isChecking || isSaving) return;
    setChecking(true);
    setMessage('');
    try {
      await saveQueue.current;
      const result = await requestPuzzle(sessionId, 'check', connectionsRef.current);
      if (result.status === 'incorrect') {
        const nextConnections = result.connections as ToasterConnections;
        setConnections(nextConnections);
        connectionsRef.current = nextConnections;
        setMessage(ru.gameplay.toaster.wrongConnections);
        const seconds = Number(result.seconds) || 0;
        setSecondsLeft(seconds);
        setLockUntil(seconds > 0 ? Date.now() + seconds * 1000 : 0);
      } else if (result.status === 'locked') {
        const seconds = Number(result.seconds) || 0;
        setSecondsLeft(seconds);
        setLockUntil(seconds > 0 ? Date.now() + seconds * 1000 : 0);
      } else if (result.status === 'completed') {
        if (result.connections && typeof result.connections === 'object') {
          const nextConnections = result.connections as ToasterConnections;
          setConnections(nextConnections);
          connectionsRef.current = nextConnections;
        }
        const button = document.querySelector('[data-testid="toaster-check"]');
        const source = button?.getBoundingClientRect();
        if (result.newlyCompleted && source) await onReward(reward, source);
        await onRefresh();
        await refreshPuzzle();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : ru.gameplay.actionError);
    } finally {
      setChecking(false);
    }
  };

  if (isLoading) return <p role="status">{ru.gameplay.toaster.loading}</p>;
  if (!snapshot) return <p role="alert">{message || ru.gameplay.actionError}</p>;

  return (
    <ToasterPuzzle
      photos={snapshot.photos}
      terminals={snapshot.terminals}
      connections={connections}
      canPreview={!isLoading && !isSaving && !isChecking && !completed && secondsLeft === 0}
      checking={isSaving || isChecking}
      completed={completed || snapshot.completed}
      lockSeconds={secondsLeft}
      message={message}
      labels={ru.gameplay.toaster}
      onConnectionsChange={updateConnections}
      onCheck={() => void checkConnections()}
    />
  );
}
