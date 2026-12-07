import { Button } from '../button/Button';
import { Field } from '../field/Field';
import styles from './ListEditor.module.css';

export interface ListEditorProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  max: number;
  addLabel: string;
  /** Début du nom du bouton de retrait ; le nom de la ligne le complète. */
  removeLabel: string;
  itemLabel: (position: number) => string;
  maxLength?: number;
}

/** Liste de paragraphes : lignes ajoutables et supprimables, une zone de texte par ligne. */
export function ListEditor({ label, value, onChange, max, addLabel, removeLabel, itemLabel, maxLength }: ListEditorProps) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{label}</legend>
      {value.map((item, index) => (
        <div key={index} className={styles.row}>
          <Field label={itemLabel(index + 1)} multiline value={item} {...(maxLength !== undefined && { maxLength })} onChange={(next) => onChange(value.map((current, at) => (at === index ? next : current)))} />
          <Button variant="ghost" size="sm" aria-label={`${removeLabel} ${itemLabel(index + 1)}`} onClick={() => onChange(value.filter((_, at) => at !== index))}>
            {removeLabel}
          </Button>
        </div>
      ))}
      <Button variant="secondary" size="sm" disabled={value.length >= max} onClick={() => onChange([...value, ''])}>
        {addLabel}
      </Button>
    </fieldset>
  );
}
