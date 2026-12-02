import type { Quest } from './quests';
import { ru } from '../config/locale';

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
        <div className="complete-note">✓ {ru.quest.completeNote}</div>
        <button className="primary" onClick={onComplete}>
          {ru.quest.thanks}
        </button>
      </>
    );
  if (quest.kind === 'custom')
    return (
      <>{quest.custom?.(onComplete) ?? quest.content ?? <p>{ru.quest.customPlaceholder}</p>}</>
    );
  if (quest.kind === 'text')
    return (
      <>
        <p>{quest.prompt || quest.description}</p>
        <button className="primary" onClick={onComplete}>
          {ru.quest.done} <span>✦</span>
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
          {ru.quest.checkAnswer} <span>✦</span>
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
        {isPhone ? ru.quest.phoneLabel : quest.prompt || ru.quest.answerLabel}
      </label>
      <input
        id="quest-answer"
        data-testid="quest-answer-input"
        value={draft}
        onChange={(e) => onDraftChange(e.target.value)}
        placeholder={isPhone ? ru.quest.phonePlaceholder : ru.quest.answerPlaceholder}
        inputMode={isPhone ? 'tel' : 'text'}
        autoFocus
      />
      <div className="quest-tip">
        {isPhone
          ? ru.quest.phoneHint
          : quest.kind === 'answer'
            ? ru.quest.answerHint
            : ru.quest.secretHint}
      </div>
      <button
        className="primary"
        data-testid="quest-answer-submit"
        disabled={!valid}
        onClick={onComplete}
      >
        {isPhone ? ru.quest.remembered : ru.quest.checkAnswer} <span>✦</span>
      </button>
      <div className="reward-line">
        <b>
          {quest.reward === 1 ? ru.quest.reward(quest.reward) : ru.quest.rewardPlural(quest.reward)}
        </b>
      </div>
    </>
  );
}
