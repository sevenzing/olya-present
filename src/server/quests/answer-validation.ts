export type AnswerValidator = (answer: string) => boolean;

export function integerRange(minimum: number, maximum: number): AnswerValidator {
  return (answer) => {
    const normalizedAnswer = answer.trim();
    if (!/^-?\d+$/.test(normalizedAnswer)) return false;

    const value = Number(normalizedAnswer);
    return Number.isSafeInteger(value) && value >= minimum && value <= maximum;
  };
}

export function exactVariants(...acceptedAnswers: string[]): AnswerValidator {
  const accepted = new Set(acceptedAnswers);
  return (answer) => accepted.has(answer.trim());
}

export function normalizeAksCode(answer: string): string {
  const normalizedAnswer = answer.trim().toLowerCase();
  return /^\d{4}$/.test(normalizedAnswer) ? `aks-${normalizedAnswer}` : normalizedAnswer;
}

export function aksCodeAnswer(expectedCode: string): AnswerValidator {
  const normalizedExpectedCode = normalizeAksCode(expectedCode);
  return (answer) => normalizeAksCode(answer) === normalizedExpectedCode;
}

export function normalizeSerbianPhoneNumber(answer: string): string | null {
  const trimmedAnswer = answer.trim();
  if (!trimmedAnswer || !/^\+?[\d\s().-]+$/.test(trimmedAnswer)) return null;
  if (trimmedAnswer.includes('+') && !trimmedAnswer.startsWith('+')) return null;

  const digits = trimmedAnswer.replace(/\D/g, '');

  if (digits.startsWith('381') && digits.length === 12) return digits;
  if (digits.startsWith('0')) {
    return digits.length === 10 ? `381${digits.slice(1)}` : null;
  }
  if (digits.length === 9) return `381${digits}`;

  return null;
}

export function serbianPhoneAnswer(expectedPhone: string): AnswerValidator {
  const normalizedExpectedPhone = normalizeSerbianPhoneNumber(expectedPhone);
  if (!normalizedExpectedPhone) throw new Error('Expected Serbian phone number is invalid.');

  return (answer) => normalizeSerbianPhoneNumber(answer) === normalizedExpectedPhone;
}
