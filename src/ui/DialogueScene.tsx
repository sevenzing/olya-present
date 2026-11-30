'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { DialogueEntry, DialogueSpeech } from '../config/dialogue-types';
import { ru } from '../config/locale';

type DialogueMode = 'opening' | 'ending';
type Character = keyof typeof ru.dialogue.characters;
type CharacterStates = {
  olya: 'idle' | 'laugh' | 'think' | 'surprise';
  villain: 'idle' | 'scary' | 'laugh' | 'think';
};

type DialogueSceneProps = {
  mode: DialogueMode;
  lines: readonly DialogueEntry[];
  isSceneReady: boolean;
  onMapReveal: () => void;
  onFocusGift: () => void;
  onComplete: () => void;
};

const spritePositions: {
  olya: Record<CharacterStates['olya'], string>;
  villain: Record<CharacterStates['villain'], string>;
} = {
  olya: {
    idle: '0% 0%',
    laugh: '100% 0%',
    think: '0% 100%',
    surprise: '100% 100%',
  },
  villain: {
    idle: '0% 0%',
    scary: '100% 0%',
    laugh: '0% 100%',
    think: '100% 100%',
  },
};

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
  const [visibleCharacterCount, setVisibleCharacterCount] = useState(0);
  const entry = lines[entryIndex];
  const speech = isSpeech(entry) ? entry : null;
  const speaker = speech ? ru.dialogue.characters[speech.speaker] : null;
  const speechCharacters = speech ? Array.from(speech.text) : [];
  const hasMoreSpeech = lines.slice(entryIndex + 1).some(isSpeech);
  const actionLabel = hasMoreSpeech
    ? ru.dialogue.continue
    : mode === 'opening'
      ? ru.dialogue.begin
      : ru.dialogue.finish;

  useEffect(() => {
    for (const character of Object.values(ru.dialogue.characters)) {
      const portrait = new window.Image();
      portrait.src = character.portrait;
    }
  }, []);

  useEffect(() => {
    setVisibleCharacterCount(0);
    if (!speech) return;

    let visibleCount = 0;
    const timeout = window.setInterval(() => {
      visibleCount = Math.min(visibleCount + 2, speechCharacters.length);
      setVisibleCharacterCount(visibleCount);
      if (visibleCount === speechCharacters.length) window.clearInterval(timeout);
    }, 20);

    return () => window.clearInterval(timeout);
  }, [entryIndex, speech?.text, speechCharacters.length]);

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
      <div className="dialogue-layout">
        <CharacterPortrait
          character="olya"
          state={speech.speaker === 'olya' ? speech.state : 'idle'}
          active={speech.speaker === 'olya'}
        />
        <section aria-live="polite" className="dialogue-panel">
          <p className="dialogue-speaker">{speaker?.name}</p>
          <p aria-label={speech.text} className="dialogue-line" key={`${mode}-${entryIndex}`}>
            {speechCharacters.slice(0, visibleCharacterCount).map((character, index) => (
              <span aria-hidden="true" key={`${index}-${character}`}>
                {character}
              </span>
            ))}
          </p>
          <button className="dialogue-next" onClick={advance}>
            {actionLabel}
            <span aria-hidden="true">→</span>
          </button>
        </section>
        <CharacterPortrait
          character="villain"
          state={speech.speaker === 'villain' ? speech.state : 'idle'}
          active={speech.speaker === 'villain'}
        />
      </div>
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

type CharacterPortraitProps = {
  [CharacterName in Character]: {
    character: CharacterName;
    state: CharacterStates[CharacterName];
    active: boolean;
  };
}[Character];

function CharacterPortrait(props: CharacterPortraitProps) {
  const { character, active } = props;
  const portrait = ru.dialogue.characters[character];
  const style = {
    backgroundImage: `url("${portrait.portrait}")`,
    backgroundPosition:
      character === 'olya'
        ? spritePositions.olya[props.state]
        : spritePositions.villain[props.state],
  } satisfies CSSProperties;

  return (
    <div
      aria-label={portrait.name}
      className={`dialogue-character dialogue-character-${character} ${active ? 'is-speaking' : ''}`}
      role="img"
      style={style}
    />
  );
}
