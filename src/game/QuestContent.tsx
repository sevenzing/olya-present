import type { Quest } from './quests';

export function QuestContent({
  quest,
  completed,
  onComplete,
  draft,
  onDraftChange,
}: {
  quest: Quest;
  completed: boolean;
  onComplete: () => void;
  draft: string;
  onDraftChange: (value: string) => void;
}) {
  if (completed)
    return (
      <>
        <div className="complete-note">
          ✓ This quest is complete. Its coffee bean is safely collected.
        </div>
        <button className="primary" onClick={onComplete}>
          Lovely, thanks!
        </button>
      </>
    );
  if (quest.kind === 'custom')
    return (
      <>
        {quest.custom?.(onComplete) ?? quest.content ?? (
          <p>Custom quest content can be added here.</p>
        )}
      </>
    );
  if (quest.kind === 'text')
    return (
      <>
        <p>{quest.prompt || quest.description}</p>
        <button className="primary" onClick={onComplete}>
          Done <span>✦</span>
        </button>
      </>
    );
  if (quest.kind === 'choice')
    return (
      <>
        <p>{quest.prompt || quest.description}</p>
        <div className="choice-list">
          {(quest.choices || []).map((value) => (
            <button
              key={value}
              className={`choice-option ${draft === value ? 'selected' : ''}`}
              onClick={() => onDraftChange(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <button
          className="primary"
          disabled={!draft || !quest.acceptedAnswers?.includes(draft)}
          onClick={onComplete}
        >
          Check answer <span>✦</span>
        </button>
      </>
    );
  const isPhone = quest.kind === 'phone';
  const valid = isPhone
    ? /^(?:\+381|00381|0)[\s()/.-]*\d[\d\s()/.-]{6,14}$/.test(draft.trim())
    : !!draft.trim() &&
      (!quest.acceptedAnswers?.length ||
        quest.acceptedAnswers.some(
          (v) => v.trim().toLocaleLowerCase() === draft.trim().toLocaleLowerCase(),
        ));
  return (
    <>
      <label htmlFor="quest-answer">
        {isPhone ? "Olya's Serbian phone number" : quest.prompt || 'Your answer'}
      </label>
      <input
        id="quest-answer"
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        placeholder={isPhone ? '+381 6… or 06…' : 'Type your answer'}
        inputMode={isPhone ? 'tel' : 'text'}
        autoFocus
      />
      <div className="quest-tip">
        {isPhone
          ? 'Format hint: Serbian numbers begin with +381 or 0.'
          : quest.kind === 'answer'
            ? 'Enter the answer to continue.'
            : 'Type the secret phrase or code.'}
      </div>
      <button className="primary" disabled={!valid} onClick={onComplete}>
        {isPhone ? 'I remembered it' : 'Check answer'} <span>✦</span>
      </button>
      <div className="reward-line">
        Complete this quest to earn{' '}
        <b>
          ☕ {quest.reward} coffee bean{quest.reward === 1 ? '' : 's'}
        </b>
      </div>
    </>
  );
}
