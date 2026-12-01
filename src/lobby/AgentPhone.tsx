import { Users } from 'lucide-react';
import { ru } from '@/src/config/locale';

type AgentPhoneProps = {
  displayName: string;
  helperSlug: string;
  helperEmoji: string;
  phase: 'lobby' | 'started';
  guestCount: number;
  assignmentCount: number | null;
};

export function AgentPhone({
  displayName,
  helperSlug,
  helperEmoji,
  phase,
  guestCount,
  assignmentCount,
}: AgentPhoneProps) {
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
      <div className="agent-status-note">
        {phase === 'started' ? ru.lobby.startedNote : ru.lobby.waitingNote}
      </div>
      {phase === 'started' && assignmentCount !== null && (
        <div className="agent-assigned-quests" data-assignment-count={assignmentCount}>
          {ru.lobby.assignedQuests(assignmentCount)}
        </div>
      )}
      <div className="agent-roster-summary">
        <Users size={18} />
        <span>{ru.lobby.joinCount(guestCount, 9)}</span>
      </div>
    </section>
  );
}
