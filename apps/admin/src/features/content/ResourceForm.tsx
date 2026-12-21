import { YEAR_MAX, YEAR_MIN, yearSchema } from '@fjkm/contracts';
import { Button, Checkbox, ConfirmDialog, Field, ListEditor, MultiSelect, Select, Sheet, SheetActions, useToast } from '@fjkm/ui';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';
import type { Dto, FieldSpec, FormValues, Option, ResourceConfig } from './config';
import { HistoryPanel } from './HistoryPanel';

type Verse = { text: string; ref: string };
/** Une section libre de la page d'un sampana ; `kv` : paires rubrique et valeur. */
type Block = { h: string; p: string; kv: { key: string; value: string }[]; ul: string[]; after: string };
type ApiBlock = { h: string; p?: string; kv?: [string, string][]; ul?: string[]; after?: string };
const MAX_BLOCKS = 30;

const DEFAULT_MAX_ITEMS = 30;
/** Années proposées par les listes « année » : les bornes acceptées par l'API, une seule fois. */
const YEAR_OPTIONS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, index) => String(YEAR_MIN + index)).map((year) => ({ value: year, label: year }));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const initialOf = (field: FieldSpec, dto: Dto | undefined): unknown => {
  const value = dto?.[field.key];
  switch (field.kind) {
    case 'people':
    case 'list':
      return Array.isArray(value) ? [...(value as string[])] : [];
    case 'verses':
      return Array.isArray(value) ? (value as { text: string; ref?: string }[]).map((verse) => ({ text: verse.text, ref: verse.ref ?? '' })) : [];
    case 'blocks':
      return Array.isArray(value)
        ? (value as ApiBlock[]).map((block) => ({ h: block.h, p: block.p ?? '', kv: (block.kv ?? []).map(([key, text]) => ({ key, value: text })), ul: [...(block.ul ?? [])], after: block.after ?? '' }))
        : [];
    case 'checkbox':
      return Boolean(value);
    default:
      return value == null ? '' : String(value);
  }
};

const toSend = (field: FieldSpec, value: unknown, creating: boolean): { skip: true } | { skip: false; value: unknown } => {
  switch (field.kind) {
    case 'verses':
      return { skip: false, value: (value as Verse[]).filter((verse) => verse.text.trim()).map((verse) => ({ text: verse.text.trim(), ...(verse.ref.trim() && { ref: verse.ref.trim() }) })) };
    case 'blocks': {
      // Un bloc sans titre est ignoré ; une rubrique ou une puce vide aussi, pour que l'API ne reçoive que du texte.
      const blocks = (value as Block[])
          .filter((block) => block.h.trim())
        .map((block) => {
          const kv = block.kv.filter((pair) => pair.key.trim() && pair.value.trim()).map((pair) => [pair.key.trim(), pair.value.trim()]);
          const ul = block.ul.map((item) => item.trim()).filter(Boolean);
          return { h: block.h.trim(), ...(block.p.trim() && { p: block.p.trim() }), ...(kv.length > 0 && { kv }), ...(ul.length > 0 && { ul }), ...(block.after.trim() && { after: block.after.trim() }) };
        });
      // Sans bloc, l'API prend une liste vide par défaut : inutile de l'envoyer à la création.
      return creating && blocks.length === 0 ? { skip: true } : { skip: false, value: blocks };
    }
    case 'number':
    case 'year': {
      const text = String(value).trim();
      if (!text) return creating ? { skip: true } : { skip: false, value: null };
      return { skip: false, value: Number(text) };
    }
    case 'text':
    case 'textarea':
    case 'select': {
      const text = String(value).trim();
      if (!text) return creating ? { skip: true } : { skip: false, value: null };
      return { skip: false, value: text };
    }
    default:
      return { skip: false, value };
  }
};

function VersesEditor({ label, value, onChange }: { label: string; value: Verse[]; onChange: (value: Verse[]) => void }) {
  const t = useTranslations('admin.content');
  const set = (index: number, patch: Partial<Verse>) => onChange(value.map((verse, at) => (at === index ? { ...verse, ...patch } : verse)));
  return (
    <fieldset className={styles.group}>
      <legend>{label}</legend>
      {value.map((verse, index) => (
        <div key={index} className={styles.form}>
          <Field label={t('verseText', { n: index + 1 })} multiline maxLength={600} value={verse.text} onChange={(text) => set(index, { text })} />
          <Field label={t('verseRef', { n: index + 1 })} maxLength={40} value={verse.ref} onChange={(ref) => set(index, { ref })} />
          <Button variant="ghost" size="sm" onClick={() => onChange(value.filter((_, at) => at !== index))}>
            {t('removeLine')} {t('verseText', { n: index + 1 })}
          </Button>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...value, { text: '', ref: '' }])}>
        {t('addVerse')}
      </Button>
    </fieldset>
  );
}

/** Sections libres de la page d'un sampana : titre, paragraphe, informations (rubrique et valeur), puces et suite. */
function BlocksEditor({ label, value, onChange }: { label: string; value: Block[]; onChange: (value: Block[]) => void }) {
  const t = useTranslations('admin.content');
  const set = (index: number, patch: Partial<Block>) => onChange(value.map((block, at) => (at === index ? { ...block, ...patch } : block)));
  return (
    <fieldset className={styles.group}>
      <legend>{label}</legend>
      {value.map((block, index) => {
        const n = index + 1;
        const setPair = (at: number, patch: Partial<Block['kv'][number]>) => set(index, { kv: block.kv.map((pair, position) => (position === at ? { ...pair, ...patch } : pair)) });
        return (
          <div key={index} className={styles.form}>
            <Field label={t('blockTitle', { n })} maxLength={160} value={block.h} onChange={(h) => set(index, { h })} />
            <Field label={t('blockParagraph', { n })} multiline maxLength={2000} value={block.p} onChange={(p) => set(index, { p })} />
            <fieldset className={styles.group}>
              <legend>{t('blockPairs', { n })}</legend>
              {block.kv.map((pair, at) => (
                <div key={at} className={styles.form}>
                  <Field label={t('pairKey', { n: at + 1 })} maxLength={120} value={pair.key} onChange={(key) => setPair(at, { key })} />
                  <Field label={t('pairValue', { n: at + 1 })} maxLength={300} value={pair.value} onChange={(text) => setPair(at, { value: text })} />
                  <Button variant="ghost" size="sm" onClick={() => set(index, { kv: block.kv.filter((_, position) => position !== at) })}>
                    {t('removePair')} {at + 1}
                  </Button>
                </div>
              ))}
              <Button variant="secondary" size="sm" disabled={block.kv.length >= DEFAULT_MAX_ITEMS} onClick={() => set(index, { kv: [...block.kv, { key: '', value: '' }] })}>
                {t('addPair')}
              </Button>
            </fieldset>
            <ListEditor
              label={t('blockBullets', { n })}
              value={block.ul}
              onChange={(ul) => set(index, { ul })}
              max={DEFAULT_MAX_ITEMS}
              addLabel={t('addLine')}
              removeLabel={t('removeLine')}
              itemLabel={(line) => t('line', { n: line })}
              maxLength={300}
            />
            <Field label={t('blockAfter', { n })} multiline maxLength={2000} value={block.after} onChange={(after) => set(index, { after })} />
            <Button variant="ghost" size="sm" onClick={() => onChange(value.filter((_, at) => at !== index))}>
              {t('removeBlock')} {n}
            </Button>
          </div>
        );
      })}
      <Button variant="secondary" size="sm" disabled={value.length >= MAX_BLOCKS} onClick={() => onChange([...value, { h: '', p: '', kv: [], ul: [], after: '' }])}>
        {t('addBlock')}
      </Button>
    </fieldset>
  );
}

export function ResourceForm({
  config,
  dto,
  options,
  canEdit,
  onClose,
  onChanged,
}: {
  config: ResourceConfig;
  dto?: Dto | undefined;
  options: Record<string, Option[]>;
  canEdit: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations('admin.content');
  const form = useTranslations('admin.form');
  const fields = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  const [base, setBase] = useState(dto);
  const initial = (): FormValues => Object.fromEntries(config.fields.map((field) => [field.key, initialOf(field, base)]));
  const [values, setValues] = useState<FormValues>(initial);
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const original = Object.fromEntries(config.fields.map((field) => [field.key, initialOf(field, base)]));
  const changed = config.fields.filter((field) => !same(values[field.key], original[field.key]));
  const set = (key: string) => (value: unknown) => setValues((current) => ({ ...current, [key]: value }));
  const errorOf = (key: string) => (invalid[key] ? { error: invalid[key] } : {});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const creating = !base;
    const missing: Record<string, string> = {};
    for (const field of config.fields) {
      const value = values[field.key];
      if (field.required && typeof value === 'string' && !value.trim()) missing[field.key] = fields('required');
      if (field.kind === 'number' && typeof value === 'string' && value.trim() && Number.isNaN(Number(value))) missing[field.key] = fields('invalid');
      // Une année s'écrit avec quatre chiffres, dans la plage que l'API accepte.
      if (field.kind === 'year' && typeof value === 'string' && value.trim() && !(/^\d{4}$/.test(value.trim()) && yearSchema.safeParse(Number(value)).success)) missing[field.key] = fields('invalid');
    }
    setInvalid(missing);
    if (Object.keys(missing).length > 0) return;
    const body: Record<string, unknown> = {};
    for (const field of config.fields) {
      if (!creating && !changed.includes(field)) continue;
      const sent = toSend(field, values[field.key], creating);
      if (!sent.skip) body[field.key] = sent.value;
    }
    if (!creating && Object.keys(body).length === 0) return onClose();
    setBusy(true);
    setFailure(undefined);
    try {
      if (base) await api.patch(`${config.path}/${base.id}`, body, { ifMatch: base.version });
      else await api.post(config.path, body);
      toast({ text: creating ? t('created') : t('saved') });
      onChanged();
      onClose();
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.filter((item) => config.fields.some((field) => field.key === item.field.split('.')[0])) : undefined;
      if (refused?.length) setInvalid(Object.fromEntries(refused.map((item) => [item.field.split('.')[0] ?? item.field, fields(item.code)])));
      else setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function reload() {
    if (!base) return;
    try {
      const { data } = await api.get<Dto>(`${config.path}/${base.id}`);
      setBase(data);
      setValues(Object.fromEntries(config.fields.map((field) => [field.key, initialOf(field, data)])));
      setFailure(undefined);
      setInvalid({});
      onChanged();
    } catch (error) {
      setFailure(error);
    }
  }

  const conflict = failure instanceof ApiError && failure.code === 'CONFLICT_VERSION';
  const label = (field: FieldSpec) => t(`field.${field.key}`);

  const control = (field: FieldSpec) => {
    const value = values[field.key];
    switch (field.kind) {
      case 'textarea':
        return <Field key={field.key} label={label(field)} multiline value={String(value)} {...(field.max && { maxLength: field.max })} onChange={set(field.key)} {...errorOf(field.key)} />;
      case 'number':
        return <Field key={field.key} label={label(field)} inputMode={field.decimal ? 'text' : 'numeric'} value={String(value)} onChange={set(field.key)} {...errorOf(field.key)} />;
      case 'select':
        return (
          <Select
            key={field.key}
            label={label(field)}
            value={String(value)}
            onChange={set(field.key)}
            options={[
              { value: '', label: t('noneChosen') },
              ...(field.choices?.map((choice) => ({ value: choice, label: t(`choice.${field.key}.${choice}`) })) ?? []),
              ...(field.options ? (options[field.options.key] ?? []) : []),
            ]}
            {...errorOf(field.key)}
          />
        );
      case 'people':
        return <MultiSelect key={field.key} label={label(field)} searchLabel={t('searchPeople')} options={field.options ? (options[field.options.key] ?? []) : []} value={value as string[]} onChange={set(field.key)} />;
      case 'list':
        return (
          <ListEditor
            key={field.key}
            label={label(field)}
            value={value as string[]}
            onChange={set(field.key)}
            max={field.maxItems ?? DEFAULT_MAX_ITEMS}
            addLabel={t('addLine')}
            removeLabel={t('removeLine')}
            itemLabel={(n) => t('line', { n })}
            maxLength={field.max ?? 1000}
          />
        );
      case 'year':
        // Liste des années acceptées : une année invalide ou incomplète ne peut plus être saisie ; « Aucun » laisse le champ vide.
        return (
          <Select
            key={field.key}
            label={label(field)}
            value={String(value)}
            onChange={set(field.key)}
            options={[{ value: '', label: t('noneChosen') }, ...YEAR_OPTIONS]}
            {...errorOf(field.key)}
          />
        );
      case 'blocks':
        return <BlocksEditor key={field.key} label={label(field)} value={value as Block[]} onChange={set(field.key)} />;
      case 'verses':
        return <VersesEditor key={field.key} label={label(field)} value={value as Verse[]} onChange={set(field.key)} />;
      case 'checkbox':
        return <Checkbox key={field.key} label={label(field)} checked={Boolean(value)} onChange={set(field.key)} />;
      default:
        return <Field key={field.key} label={label(field)} value={String(value)} {...(field.max && { maxLength: field.max })} onChange={set(field.key)} {...errorOf(field.key)} />;
    }
  };

  return (
    <>
      <Sheet title={base ? t('editTitle') : t('createTitle')} closeLabel={form('close')} onClose={() => (changed.length > 0 ? setDiscarding(true) : onClose())}>
        {failure !== undefined && (
          <div className={styles.alert} role="alert">
            <span>{errorText(failure)}</span>
            {conflict && (
              <Button variant="secondary" size="sm" onClick={() => void reload()}>
                {form('reload')}
              </Button>
            )}
          </div>
        )}
        <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
          {config.preview?.(values, (key, value) => set(key)(value))}
          {config.fields.map(control)}
          <SheetActions>
            <Button type="submit" loading={busy}>
              {form('save')}
            </Button>
          </SheetActions>
        </form>
        {base && config.extras?.(base, canEdit, () => void reload())}
        {base && <HistoryPanel entity={config.path.slice(1)} entityId={base.id} version={base.version} />}
      </Sheet>
      {discarding && (
        <ConfirmDialog title={form('discardTitle')} text={form('discardText')} confirmLabel={form('discard')} cancelLabel={form('cancel')} onConfirm={onClose} onCancel={() => setDiscarding(false)} />
      )}
    </>
  );
}
