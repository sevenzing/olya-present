import { useCallback, useEffect, useId, useState } from 'react';
import { LogOut, Users } from 'lucide-react';
import { ru } from '@/src/config/locale';
import { MazeBoard, type MazeHelperMap } from '@/src/ui/MazeBoard';
import { FourDigitCodeInput } from '@/src/ui/FourDigitCodeInput';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';

type AgentPhoneProps = {
  displayName: string;
  helperSlug: string;
  helperEmoji: string;
  phase: 'lobby' | 'opening' | 'started';
  guestCount: number;
  sessionId?: string;
  testParticipantId?: string;
  onExit?: () => void;
};

export function AgentPhone({
  displayName,
  helperSlug,
  helperEmoji,
  phase,
  guestCount,
  sessionId,
  testParticipantId,
  onExit,
}: AgentPhoneProps) {
  const [code, setCode] = useState('');
  const [instruction, setInstruction] = useState<{
    title: string;
    text: string;
    maze?: MazeHelperMap;
    toasterMapping?: { letter: string; year: number }[];
    mazePosition?: { x: number; y: number };
  } | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [isSearching, setSearching] = useState(false);
  const [isCheckingLock, setCheckingLock] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [mazePosition, setMazePosition] = useState<{ x: number; y: number } | undefined>();
  const noticeTitleId = useId();

  const refreshSearchLock = useCallback(async () => {
    if (!sessionId) return;

    try {
      const participantQuery = testParticipantId
        ? `?participantId=${encodeURIComponent(testParticipantId)}`
        : '';
      const response = await fetch(`/api/game/${sessionId}/helper${participantQuery}`, {
        cache: 'no-store',
      });
      if (!response.ok) return;

      const state = (await response.json()) as { searchLockSeconds: number };
      const seconds = Math.max(0, state.searchLockSeconds);
      setSecondsLeft(seconds);
      setLockedUntil(seconds > 0 ? Date.now() + seconds * 1000 : 0);
    } catch {
      // Keep the search available if the status check itself fails; the server still guards submissions.
    }
  }, [sessionId, testParticipantId]);

  useEffect(() => {
    if (!lockedUntil) return;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) {
        setLockedUntil(0);
        setCheckingLock(true);
        void refreshSearchLock().finally(() => setCheckingLock(false));
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, refreshSearchLock]);

  useEffect(() => {
    if (phase !== 'started' || !sessionId) return;
    let isMounted = true;
    setCheckingLock(true);
    void refreshSearchLock().finally(() => {
      if (isMounted) setCheckingLock(false);
    });
    return () => {
      isMounted = false;
    };
  }, [phase, refreshSearchLock, sessionId]);

  useEffect(() => {
    if (!instruction?.maze || !sessionId) return;
    let active = true;
    const refreshPosition = async () => {
      try {
        const participantQuery = testParticipantId
          ? `?participantId=${encodeURIComponent(testParticipantId)}`
          : '';
        const response = await fetch(`/api/game/${sessionId}/helper${participantQuery}`, {
          cache: 'no-store',
        });
        if (!response.ok) return;
        const result = (await response.json()) as { mazePosition?: { x: number; y: number } };
        if (active) setMazePosition(result.mazePosition);
      } catch {
        // The next poll refreshes the shared maze position.
      }
    };
    void refreshPosition();
    const timer = window.setInterval(() => void refreshPosition(), 5000);
    const channel = testParticipantId
      ? null
      : getSupabaseBrowserClient()
          .channel(`session:${sessionId}:public`, { config: { private: true } })
          .on('broadcast', { event: 'maze_changed' }, () => void refreshPosition())
          .subscribe();
    return () => {
      active = false;
      window.clearInterval(timer);
      if (channel) void getSupabaseBrowserClient().removeChannel(channel);
    };
  }, [instruction?.maze, sessionId, testParticipantId]);

  const search = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionId || code.length !== 4 || secondsLeft > 0 || isCheckingLock) return;
    setSearching(true);
    setNotice(null);
    setInstruction(null);
    try {
      const response = await fetch(`/api/game/${sessionId}/helper`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, participantId: testParticipantId }),
      });
      const result = (await response.json()) as {
        status?: string;
        questId?: string;
        seconds?: number;
        title?: string;
        instruction?: string;
        maze?: MazeHelperMap;
        mazePosition?: { x: number; y: number };
        toasterMapping?: { letter: string; year: number }[];
        completed?: boolean;
        reason?: string;
        error?: string;
      };
      if (!response.ok) {
        setNotice({
          title: ru.gameplay.errorTitle,
          message: result.error || ru.gameplay.actionError,
        });
        return;
      }
      if (result.status === 'opened') {
        setInstruction({
          title: result.title || '',
          text: result.instruction || '',
          maze: result.maze,
          mazePosition: result.mazePosition,
          toasterMapping: result.toasterMapping,
        });
        if (result.completed) {
          setNotice({
            title: ru.gameplay.completedTitle,
            message: ru.gameplay.questCompleted,
          });
        }
      } else if (result.status === 'unknown') {
        setNotice({
          title: ru.gameplay.errorTitle,
          message: ru.gameplay.unknownCode,
        });
      } else if (result.status === 'locked') {
        const seconds = result.seconds ?? 60;
        const nextLock = Date.now() + seconds * 1000;
        setLockedUntil(nextLock);
        setSecondsLeft(seconds);
        if (result.reason === 'foreign-code') {
          setNotice({
            title: ru.gameplay.errorTitle,
            message: ru.gameplay.foreignHelperCode(seconds),
          });
        }
      }
    } catch (searchError) {
      setNotice({
        title: ru.gameplay.errorTitle,
        message: searchError instanceof Error ? searchError.message : ru.gameplay.actionError,
      });
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="lobby-card agent-card">
      {phase === 'lobby' && onExit && (
        <button
          type="button"
          className="agent-exit-button"
          onClick={onExit}
          aria-label={ru.lobby.signOut}
          title={ru.lobby.signOut}
        >
          <LogOut size={19} />
        </button>
      )}
      <div className="lobby-brand-icon">
        <span>☕</span>
      </div>
      <h1>{ru.lobby.greeting(displayName)}</h1>
      <p className="lobby-copy">{ru.lobby.rememberEmoji}</p>
      <div className="agent-code-card">
        <span className="agent-identity-emoji" role="img" aria-label={helperSlug}>
          {helperEmoji}
        </span>
      </div>
      {phase === 'started' && sessionId ? (
        <div className="helper-search">
          <h2 data-testid="helper-search-title">{ru.gameplay.findQuest}</h2>
          <form onSubmit={search}>
            <label>
              {ru.gameplay.codePrompt}
              <FourDigitCodeInput
                value={code}
                onChange={setCode}
                testIdPrefix="helper-code-input"
                label={ru.gameplay.codePrompt}
                disabled={secondsLeft > 0 || isSearching || isCheckingLock}
              />
            </label>
            <button
              data-testid="helper-code-submit"
              className="lobby-primary-button"
              disabled={code.length !== 4 || secondsLeft > 0 || isSearching || isCheckingLock}
            >
              {secondsLeft > 0
                ? ru.gameplay.searchBlocked(secondsLeft)
                : isSearching || isCheckingLock
                  ? ru.lobby.connecting
                  : ru.gameplay.openTask}
            </button>
          </form>
          {instruction && (
            <div className="helper-instruction" data-testid="helper-instruction">
              <strong data-testid="helper-instruction-title">
                {ru.gameplay.taskTitle(instruction.title)}
              </strong>
              <em data-testid="helper-instruction-body">{instruction.text}</em>
              {instruction.maze && (
                <MazeBoard
                  {...instruction.maze}
                  position={mazePosition ?? instruction.mazePosition}
                />
              )}
              {instruction.toasterMapping && (
                <div className="helper-toaster-mapping" data-testid="toaster-helper-mapping">
                  <strong>{ru.gameplay.toaster.helperMappingTitle}</strong>
                  <ul>
                    {instruction.toasterMapping.map(({ letter, year }) => (
                      <li key={letter}>{ru.gameplay.toaster.helperMapping(letter, year)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : phase === 'opening' ? (
        <div className="agent-opening-note">{ru.lobby.introInProgress}</div>
      ) : (
        <div className="agent-status-note">{ru.lobby.waitingNote}</div>
      )}
      <div className="agent-roster-summary">
        <Users size={18} />
        <span>{ru.lobby.joinCount(guestCount, 9)}</span>
      </div>
      {notice && (
        <div
          className="helper-modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && setNotice(null)}
        >
          <section
            className="helper-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={noticeTitleId}
          >
            <h2 id={noticeTitleId}>{notice.title}</h2>
            <p>{notice.message}</p>
            <button className="lobby-primary-button" onClick={() => setNotice(null)}>
              {ru.gameplay.closeNotice}
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
