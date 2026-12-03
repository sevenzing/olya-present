export type DialogueEntry =
  | {
      speaker: 'olya';
      state: 'idle' | 'laugh' | 'think' | 'surprise' | 'talk' | 'excited';
      text: string;
    }
  | {
      speaker: 'villain';
      state: 'idle' | 'scary' | 'laugh' | 'think' | 'talk' | 'surprise' | 'drink';
      text: string;
    }
  | { type: 'mapReveal'; delaySeconds: number }
  | { type: 'giftReveal' };

export type DialogueSpeech =
  Extract<DialogueEntry, { speaker: 'olya' }> | Extract<DialogueEntry, { speaker: 'villain' }>;

export type OlyaMonologueLine = Pick<
  Extract<DialogueSpeech, { speaker: 'olya' }>,
  'state' | 'text'
>;
