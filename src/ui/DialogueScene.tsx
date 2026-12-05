'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import levSpriteSheet from '../../public/dialogue/lev-sims.json';
import olyaSpriteSheet from '../../public/dialogue/olya-sims.json';
import type { DialogueEntry, DialogueSpeech } from '../config/dialogue-types';
import { ru } from '../config/locale';
import type { ObjectDialogue } from '../game/quests';

type DialogueMode = 'opening' | 'ending';
type Character = keyof typeof ru.dialogue.characters;
type CharacterState = {
  olya: Extract<DialogueSpeech, { speaker: 'olya' }>['state'];
  villain: Extract<DialogueSpeech, { speaker: 'villain' }>['state'];
};
type SpriteSheet = typeof olyaSpriteSheet;

const spriteSheets: Record<Character, SpriteSheet> = {
  olya: olyaSpriteSheet,
  villain: levSpriteSheet,
};

type DialogueSceneProps = {
  mode: DialogueMode;
  lines: readonly DialogueEntry[];
  isSceneReady: boolean;
  onMapReveal: () => void;
  onFocusGift: () => void;
  onComplete: () => void;
};

function getSpriteStyle(
  character: Character,
  state: CharacterState[typeof character],
): CSSProperties {
  const sheet = spriteSheets[character];
  const frame = sheet.frames.find(({ name }) => name === state) ?? sheet.frames[0];
  const maxOffsetX = sheet.fullSize.w - sheet.charSize.w;
  const maxOffsetY = sheet.fullSize.h - sheet.charSize.h;

  return {
    backgroundPosition: `${maxOffsetX ? (frame.offsetX / maxOffsetX) * 100 : 0}% ${maxOffsetY ? (frame.offsetY / maxOffsetY) * 100 : 0}%`,
    backgroundSize: `${(sheet.fullSize.w / sheet.charSize.w) * 100}% ${(sheet.fullSize.h / sheet.charSize.h) * 100}%`,
  };
}

function isSpeech(entry: DialogueEntry): entry is DialogueSpeech {
  return 'speaker' in entry;
}

export function DialogueScene({
  mode,
  lines,
  isSceneReady,
  onMapReveal,
  onFocusGift,
  onComplete,
}: DialogueSceneProps) {
  const [entryIndex, setEntryIndex] = useState(0);
  const entry = lines[entryIndex];
  const speech = isSpeech(entry) ? entry : null;
  const speakers = new Set(lines.filter(isSpeech).map(({ speaker }) => speaker));
  const hasMoreSpeech = lines.slice(entryIndex + 1).some(isSpeech);
  const actionLabel = hasMoreSpeech
    ? ru.dialogue.continue
    : mode === 'opening'
      ? ru.dialogue.begin
      : ru.dialogue.finish;

  useEffect(() => {
    if (!entry || isSpeech(entry) || !isSceneReady) return;

    if (entry.type === 'mapReveal') {
      onMapReveal();
      const timeout = window.setTimeout(
        () => setEntryIndex((current) => current + 1),
        entry.delaySeconds * 1000,
      );
      return () => window.clearTimeout(timeout);
    }

    onFocusGift();
    const timeout = window.setTimeout(onComplete, 1400);
    return () => window.clearTimeout(timeout);
  }, [entry, isSceneReady, onComplete, onFocusGift, onMapReveal]);

  if (!entry) return null;

  if ('type' in entry) {
    return (
      <div
        className={`dialogue-scene dialogue-scene-${entry.type}`}
        data-dialogue-event={entry.type}
        data-dialogue-scene-ready={isSceneReady}
      />
    );
  }

  if (!speech) return null;

  const advance = () => {
    if (entryIndex === lines.length - 1) {
      onComplete();
      return;
    }

    setEntryIndex((current) => current + 1);
  };

  return (
    <div className={`dialogue-scene dialogue-scene-${mode}`} data-dialogue-scene={mode}>
      <DialoguePresentation
        actionLabel={actionLabel}
        buttonTestId="dialogue-next"
        lineKey={`${mode}-${entryIndex}`}
        lineTestId="dialogue-line"
        onAdvance={advance}
        speakers={speakers}
        speech={speech}
      />
    </div>
  );
}

export function GameComplete() {
  return (
    <div className="dialogue-scene dialogue-scene-complete" data-dialogue-scene="complete">
      <section className="dialogue-complete-card">
        <div className="dialogue-complete-portraits">
          <CharacterPortrait character="olya" state="surprise" active />
          <CharacterPortrait character="villain" state="laugh" active={false} />
        </div>
        <p className="dialogue-speaker">{ru.app.title}</p>
        <h1>{ru.dialogue.completeTitle}</h1>
        <p className="dialogue-complete-copy">{ru.dialogue.completeDescription}</p>
      </section>
    </div>
  );
}

export function ObjectDialogueScene({
  dialogue,
  onClose,
  className = '',
}: {
  dialogue: ObjectDialogue;
  onClose: () => void;
  className?: string;
}) {
  const lines: readonly DialogueSpeech[] =
    typeof dialogue === 'string' ? [{ speaker: 'olya', state: 'talk', text: dialogue }] : dialogue;
  const [lineIndex, setLineIndex] = useState(0);
  const currentLine = lines[lineIndex];
  const speakers = new Set(lines.map(({ speaker }) => speaker));
  const isLastLine = lineIndex === lines.length - 1;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      aria-labelledby="inspect-dialogue-speaker"
      aria-modal="true"
      className={`dialogue-scene dialogue-scene-inspect ${className}`.trim()}
      data-testid="object-dialogue"
      role="dialog"
    >
      <DialoguePresentation
        actionLabel={isLastLine ? ru.dialogue.closeDialogue : ru.dialogue.continue}
        buttonTestId={isLastLine ? 'object-dialogue-close' : 'object-dialogue-next'}
        labelledBy="inspect-dialogue-speaker"
        lineKey={`inspect-${lineIndex}`}
        lineTestId="object-dialogue-line"
        onAdvance={() => {
          if (isLastLine) {
            onClose();
            return;
          }

          setLineIndex((current) => current + 1);
        }}
        speakers={speakers}
        speech={currentLine}
      />
    </div>
  );
}

function DialoguePresentation({
  speech,
  lineKey,
  actionLabel,
  onAdvance,
  buttonTestId,
  lineTestId,
  labelledBy,
  speakers,
}: {
  speech: DialogueSpeech;
  lineKey: string;
  actionLabel: string;
  onAdvance: () => void;
  buttonTestId: string;
  lineTestId: string;
  labelledBy?: string;
  speakers: ReadonlySet<DialogueSpeech['speaker']>;
}) {
  const characters = Array.from(speech.text);
  const [visibleCharacterCount, setVisibleCharacterCount] = useState(0);

  useEffect(() => {
    for (const character of Object.values(ru.dialogue.characters)) {
      const portrait = new window.Image();
      portrait.src = character.portrait;
    }
  }, []);

  useEffect(() => {
    setVisibleCharacterCount(0);
    let visibleCount = 0;
    const timeout = window.setInterval(() => {
      visibleCount = Math.min(visibleCount + 2, characters.length);
      setVisibleCharacterCount(visibleCount);
      if (visibleCount === characters.length) window.clearInterval(timeout);
    }, 20);

    return () => window.clearInterval(timeout);
  }, [lineKey, characters.length]);

  return (
    <div className="dialogue-layout">
      {speech.speaker === 'olya' && (
        <CharacterPortrait
          character="olya"
          state={speech.speaker === 'olya' ? speech.state : 'idle'}
          active={speech.speaker === 'olya'}
        />
      )}
      <section aria-live="polite" aria-labelledby={labelledBy} className="dialogue-panel">
        <p className="dialogue-speaker" id={labelledBy}>
          {ru.dialogue.characters[speech.speaker].name}
        </p>
        <p
          aria-label={speech.text}
          className="dialogue-line"
          data-testid={lineTestId}
          key={lineKey}
        >
          {characters.slice(0, visibleCharacterCount).map((character, index) => (
            <span aria-hidden="true" key={`${index}-${character}`}>
              {character}
            </span>
          ))}
        </p>
        <button className="dialogue-next" data-testid={buttonTestId} onClick={onAdvance}>
          {actionLabel}
          <span aria-hidden="true">→</span>
        </button>
      </section>
      {speech.speaker === 'villain' && (
        <CharacterPortrait
          character="villain"
          state={speech.speaker === 'villain' ? speech.state : 'idle'}
          active={speech.speaker === 'villain'}
        />
      )}
    </div>
  );
}

type CharacterPortraitProps = {
  [CharacterName in Character]: {
    character: CharacterName;
    state: CharacterState[CharacterName];
    active: boolean;
  };
}[Character];

function CharacterPortrait(props: CharacterPortraitProps) {
  const { character, active } = props;
  const portrait = ru.dialogue.characters[character];
  const style = {
    backgroundImage: `url("${portrait.portrait}")`,
    ...getSpriteStyle(character, props.state),
  } satisfies CSSProperties;

  return (
    <div
      aria-label={portrait.name}
      className={`dialogue-character dialogue-character-${character} ${active ? 'is-speaking' : ''}`}
      data-character-state={props.state}
      role="img"
      style={style}
    />
  );
}
