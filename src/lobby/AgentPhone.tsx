import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { ru } from '@/src/config/locale';

type AgentPhoneProps = {
  displayName: string;
  helperSlug: string;
  helperEmoji: string;
  phase: 'lobby' | 'started';
  guestCount: number;
  sessionId?: string;
  testParticipantId?: string;
};

export function AgentPhone({
  displayName,
  helperSlug,
  helperEmoji,
  phase,
  guestCount,
  sessionId,
  testParticipantId,
}: AgentPhoneProps) {
  const [code, setCode] = useState('');
  const [instruction, setInstruction] = useState('');
  const [openedQuestId, setOpenedQuestId] = useState('');
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([]);
  const [beanProgress, setBeanProgress] = useState({ count: 0, total: 0 });
  const [feedback, setFeedback] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [isSearching, setSearching] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockedUntil) return;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) setLockedUntil(0);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  useEffect(() => {
    if (phase !== 'started' || !sessionId) return;
    const refresh = async () => {
      const participantQuery = testParticipantId
        ? `?participantId=${encodeURIComponent(testParticipantId)}`
        : '';
      const response = await fetch(`/api/game/${sessionId}/helper${participantQuery}`, {
        cache: 'no-store',
      });
      if (!response.ok) return;
      const state = (await response.json()) as {
        completedQuestIds: string[];
        beanCount: number;
        beanTotal: number;
      };
      setCompletedQuestIds(state.completedQuestIds);
      setBeanProgress({ count: state.beanCount, total: state.beanTotal });
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [phase, sessionId, testParticipantId]);

  const search = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionId || !code.trim() || secondsLeft > 0) return;
    setSearching(true);
    setFeedback('');
    setInstruction('');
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
        instruction?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error || ru.gameplay.actionError);
      if (result.status === 'opened') {
        setInstruction(result.instruction || '');
        setOpenedQuestId(result.questId || '');
        setFeedback(ru.gameplay.taskReady);
      } else if (result.status === 'unknown') {
        setFeedback(ru.gameplay.unknownCode);
      } else if (result.status === 'locked') {
        const nextLock = Date.now() + (result.seconds ?? 60) * 1000;
        setLockedUntil(nextLock);
        setFeedback('');
      }
    } catch (searchError) {
      setFeedback(searchError instanceof Error ? searchError.message : ru.gameplay.actionError);
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="lobby-card agent-card">
      <div className="lobby-brand-icon">
        <span>☕</span>
      </div>
      <p className="eyebrow">{ru.lobby.youAreHelper}</p>
      <h1>{ru.lobby.greeting(displayName)}</h1>
      <p className="lobby-copy">{ru.lobby.rememberEmoji}</p>
      <div className="agent-code-card">
        <span className="agent-identity-emoji" role="img" aria-label={helperSlug}>
          {helperEmoji}
        </span>
      </div>
      {phase === 'started' && sessionId ? (
        <div className="helper-search">
          <h2>{ru.gameplay.findQuest}</h2>
          <div className="helper-bean-progress" aria-live="polite">
            ☕ {ru.gameplay.progress(beanProgress.count, beanProgress.total)}
          </div>
          <form onSubmit={search}>
            <label>
              {ru.gameplay.codePrompt}
              <input
                autoComplete="off"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={ru.gameplay.codePlaceholder}
                disabled={secondsLeft > 0 || isSearching}
              />
            </label>
            <button className="lobby-primary-button" disabled={secondsLeft > 0 || isSearching}>
              {isSearching ? ru.lobby.connecting : ru.gameplay.openTask}
            </button>
          </form>
          {secondsLeft > 0 && <p role="status">{ru.gameplay.lockedSearch(secondsLeft)}</p>}
          {feedback && <p role="status">{feedback}</p>}
          {instruction && <div className="helper-instruction">{instruction}</div>}
          {openedQuestId && completedQuestIds.includes(openedQuestId) && (
            <p role="status">{ru.gameplay.questCompleted}</p>
          )}
        </div>
      ) : (
        <div className="agent-status-note">{ru.lobby.waitingNote}</div>
      )}
      <div className="agent-roster-summary">
        <Users size={18} />
        <span>{ru.lobby.joinCount(guestCount, 9)}</span>
      </div>
    </section>
  );
}
