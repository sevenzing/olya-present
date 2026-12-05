import { OTPInput, REGEXP_ONLY_DIGITS } from 'input-otp';

type FourDigitCodeInputProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  testIdPrefix: string;
  label: string;
};

export function FourDigitCodeInput({
  value,
  onChange,
  disabled = false,
  testIdPrefix,
  label,
}: FourDigitCodeInputProps) {
  return (
    <OTPInput
      data-testid={testIdPrefix}
      aria-label={label}
      autoComplete="one-time-code"
      inputMode="numeric"
      pattern={REGEXP_ONLY_DIGITS}
      maxLength={4}
      value={value}
      onChange={onChange}
      disabled={disabled}
      containerClassName="four-digit-code"
      render={({ slots }) => (
        <span className="four-digit-code-cells">
          {slots.map((slot, index) => (
            <span
              key={`${testIdPrefix}-${index}`}
              data-testid={`${testIdPrefix}-${index + 1}`}
              className={slot.isActive ? 'four-digit-code-cell is-active' : 'four-digit-code-cell'}
            >
              {slot.char}
              {slot.hasFakeCaret && <i className="four-digit-code-caret" />}
            </span>
          ))}
        </span>
      )}
    />
  );
}
