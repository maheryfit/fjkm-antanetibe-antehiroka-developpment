import { useId, type Ref } from 'react';
import styles from './Field.module.css';

export interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  error?: string;
  maxLength?: number;
  multiline?: boolean;
  type?: 'text' | 'email' | 'password' | 'date' | 'number';
  /** Bornes d'un champ `number` (flèches haut/bas, validation du navigateur). */
  min?: number;
  max?: number;
  step?: number;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric';
  inputRef?: Ref<HTMLInputElement>;
}

/** Part de maxLength à partir de laquelle le compteur apparaît (DESIGN.md §3.2). */
const COUNTER_FROM = 0.8;

export function Field({ label, value, onChange, help, error, maxLength, multiline = false, type = 'text', min, max, step, autoComplete, inputMode, inputRef }: FieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const counterId = `${id}-counter`;
  const showCounter = maxLength !== undefined && value.length >= maxLength * COUNTER_FROM;
  const describedBy = [help && helpId, error && errorId, showCounter && counterId].filter(Boolean).join(' ');
  const control = {
    id,
    value,
    maxLength,
    className: styles.control,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {multiline ? <textarea rows={4} {...control} /> : <input
          ref={inputRef}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          {...(type === 'number' && { min, max, step, onWheel: (event: { currentTarget: HTMLInputElement }) => event.currentTarget.blur() })}
          {...control}
        />}
      {help && (
        <span id={helpId} className={styles.help}>
          {help}
        </span>
      )}
      {error && (
        <span id={errorId} className={styles.error}>
          <span aria-hidden="true">⚠ </span>
          {error}
        </span>
      )}
      <span id={counterId} className={styles.counter} aria-live="polite">
        {showCounter ? `${value.length}/${maxLength}` : ''}
      </span>
    </div>
  );
}
