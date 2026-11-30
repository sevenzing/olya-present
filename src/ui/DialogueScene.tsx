'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ru } from '../config/locale';

type DialogueLine = {
  speaker: keyof typeof ru.dialogue.characters;
  text: string;
};
type DialogueMode = 'opening' | 'ending';

type DialogueSceneProps = {
  mode: DialogueMode;
  lines: readonly DialogueLine[];
  onComplete: () => void;
};

export function DialogueScene({ mode, lines, onComplete }: DialogueSceneProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const line = lines[lineIndex];
  const isLastLine = lineIndex === lines.length - 1;
  const speaker = ru.dialogue.characters[line.speaker];
  const isOpening = mode === 'opening';

  const advance = () => {
    if (isLastLine) {
      onComplete();
      return;
    }

    setLineIndex((current) => current + 1);
  };

  return (
    <div className={`dialogue-scene dialogue-scene-${mode}`} data-dialogue-scene={mode}>
      <div className="dialogue-layout">
        <CharacterPortrait character="olya" active={line.speaker === 'olya'} />
        <section aria-live="polite" className="dialogue-panel">
          <p className="dialogue-speaker">{speaker.name}</p>
          <p className="dialogue-line" key={`${mode}-${lineIndex}`}>
            {line.text}
          </p>
          <button className="dialogue-next" onClick={advance}>
            {isLastLine
              ? isOpening
                ? ru.dialogue.begin
                : ru.dialogue.finish
              : ru.dialogue.continue}
            <span aria-hidden="true">→</span>
          </button>
          <div
            className="dialogue-progress"
            aria-label={`Реплика ${lineIndex + 1} из ${lines.length}`}
          >
            {lines.map((_, index) => (
              <span className={index === lineIndex ? 'is-current' : ''} key={index} />
            ))}
          </div>
        </section>
        <CharacterPortrait character="villain" active={line.speaker === 'villain'} />
      </div>
    </div>
  );
}

export function GameComplete() {
  return (
    <div className="dialogue-scene dialogue-scene-complete" data-dialogue-scene="complete">
      <section className="dialogue-complete-card">
        <div className="dialogue-complete-portraits">
          <CharacterPortrait character="olya" active />
          <CharacterPortrait character="villain" active={false} />
        </div>
        <p className="dialogue-speaker">{ru.app.title}</p>
        <h1>{ru.dialogue.completeTitle}</h1>
        <p className="dialogue-complete-copy">{ru.dialogue.completeDescription}</p>
      </section>
    </div>
  );
}

type CharacterPortraitProps = {
  character: keyof typeof ru.dialogue.characters;
  active: boolean;
};

function CharacterPortrait({ character, active }: CharacterPortraitProps) {
  const portrait = ru.dialogue.characters[character];

  return (
    <div
      className={`dialogue-character dialogue-character-${character} ${active ? 'is-speaking' : ''}`}
    >
      <Image alt={portrait.name} height={360} src={portrait.portrait} width={280} priority />
    </div>
  );
}
