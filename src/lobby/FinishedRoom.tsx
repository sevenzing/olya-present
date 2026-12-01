import { Check } from 'lucide-react';
import { ru } from '@/src/config/locale';

type FinishedRoomProps = {
  isHost: boolean;
  isBusy?: boolean;
  error?: string;
  onCreateRoom?: () => void;
  onSignOut?: () => void;
};

export function FinishedRoom({
  isHost,
  isBusy = false,
  error = '',
  onCreateRoom,
  onSignOut,
}: FinishedRoomProps) {
  return (
    <main className="lobby-screen">
      <section className="lobby-card lobby-message-card">
        <div className="lobby-brand-icon">
          <Check size={26} />
        </div>
        <p className="eyebrow">{ru.lobby.brand}</p>
        <h1>{ru.lobby.finishedTitle}</h1>
        <p className="lobby-copy">
          {isHost ? ru.lobby.finishedHostDescription : ru.lobby.finishedDescription}
        </p>
        {error && (
          <p className="lobby-error" role="alert">
            {error}
          </p>
        )}
        {isHost && onCreateRoom && (
          <button
            className="lobby-primary-button finished-room-action"
            disabled={isBusy}
            onClick={onCreateRoom}
          >
            {isBusy ? ru.lobby.creatingNewRoom : ru.lobby.createNewRoom}
          </button>
        )}
        {isHost && onSignOut && (
          <button className="lobby-text-button" onClick={onSignOut}>
            {ru.lobby.signOut}
          </button>
        )}
      </section>
    </main>
  );
}
