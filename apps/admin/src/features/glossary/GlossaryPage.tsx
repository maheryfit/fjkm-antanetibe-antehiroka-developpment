import { canDo, type GlossaryPatch, type GlossaryTermDto, type LanguageDto } from '@fjkm/contracts';
import { Button, Checkbox, ConfirmDialog, Field, ResponsiveTable, Select, Sheet, SheetActions, useToast, type Column } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

type Kind = '' | 'kept' | 'translated';
interface Draft {
  term: string;
  doNotTranslate: boolean;
  notes: string;
  translations: Record<string, string>;
}
const blank: Draft = { term: '', doNotTranslate: false, notes: '', translations: {} };

/** Glossaire (BO-99) : noms propres à ne pas traduire et équivalents imposés par langue. */
export function GlossaryPage() {
  const t = useTranslations('admin.glossary');
  const form = useTranslations('admin.form');
  const common = useTranslations('common');
  const fieldErrors = useTranslations('common.fieldErrors');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const may = canDo(me?.permissions, 'fiteny', 'edit');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('');
  const [editing, setEditing] = useState<GlossaryTermDto | 'new'>();
  const [draft, setDraft] = useState<Draft>(blank);
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<GlossaryTermDto>();

  const query = new URLSearchParams({ ...(q.trim() && { q: q.trim() }), ...(kind && { doNotTranslate: String(kind === 'kept') }) }).toString();
  const terms = useQuery({
    queryKey: ['glossary', query],
    queryFn: ({ signal }) => api.get<GlossaryTermDto[]>(`/glossary${query ? `?${query}` : ''}`, { signal }),
  });
  const languages = useQuery({ queryKey: ['languages'], queryFn: ({ signal }) => api.get<LanguageDto[]>('/languages', { signal }) });
  // Les équivalents se saisissent dans les langues où l'on traduit : jamais la langue source.
  const locales = (languages.data?.data ?? []).filter((language) => !language.isSource && language.translationEnabled).map((language) => language.code);

  const open = (term: GlossaryTermDto | 'new') => {
    setEditing(term);
    setDraft(term === 'new' ? blank : { term: term.term, doNotTranslate: term.doNotTranslate, notes: term.notes ?? '', translations: { ...term.translations } });
    setInvalid({});
    setFailure(undefined);
  };
  const refresh = () => void queries.invalidateQueries({ queryKey: ['glossary'] });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.term.trim()) return setInvalid({ term: fieldErrors('required') });
    setInvalid({});
    setFailure(undefined);
    setBusy(true);
    const equivalents = draft.doNotTranslate ? {} : Object.fromEntries(Object.entries(draft.translations).map(([locale, text]) => [locale, text.trim()]));
    try {
      if (editing === 'new') await api.post('/glossary', { term: draft.term.trim(), doNotTranslate: draft.doNotTranslate, translations: equivalents, ...(draft.notes.trim() && { notes: draft.notes.trim() }) });
      else if (editing) {
        const patch: GlossaryPatch = { term: draft.term.trim(), doNotTranslate: draft.doNotTranslate, notes: draft.notes.trim() || null, translations: equivalents };
        await api.patch(`/glossary/${editing.id}`, patch);
      }
      toast({ text: editing === 'new' ? t('created') : t('saved') });
      setEditing(undefined);
      refresh();
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.find((item) => item.field === 'term') : undefined;
      if (refused) setInvalid({ term: fieldErrors(refused.code) });
      else setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function remove(term: GlossaryTermDto) {
    try {
      await api.del(`/glossary/${term.id}`);
      toast({ text: t('deleted') });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      refresh();
    }
  }

  const columns: Column<GlossaryTermDto>[] = [
    { key: 'term', header: t('column.term'), cell: (row) => <strong>{row.term}</strong> },
    {
      key: 'kind',
      header: t('column.kind'),
      cell: (row) => <span className={row.doNotTranslate ? 'badge badge--teal' : 'badge badge--ok'}>{row.doNotTranslate ? t('badge.kept') : t('badge.translated')}</span>,
    },
    {
      key: 'equivalents',
      header: t('column.equivalents'),
      cell: (row) =>
        Object.entries(row.translations)
          .map(([locale, text]) => `${locale} : ${text}`)
          .join(' · '),
    },
    { key: 'notes', header: t('column.notes'), cell: (row) => row.notes ?? '' },
    {
      key: 'actions',
      header: t('column.actions'),
      cell: (row) =>
        may && (
          <span className={styles.actions}>
            <Button variant="secondary" size="sm" onClick={() => open(row)}>
              {t('edit')} {row.term}
            </Button>
            <Button variant="danger" size="sm" onClick={() => setRemoving(row)}>
              {t('delete')} {row.term}
            </Button>
          </span>
        ),
    },
  ];

  return (
    <>
      <div className={styles.toolbar} role="search">
        <Field label={t('search')} value={q} onChange={setQ} />
        <Select
          label={t('filter')}
          value={kind}
          onChange={(value) => setKind(value as Kind)}
          options={[
            { value: '', label: t('all') },
            { value: 'kept', label: t('kept') },
            { value: 'translated', label: t('translated') },
          ]}
        />
        {may && <Button onClick={() => open('new')}>{t('add')}</Button>}
      </div>
      {terms.error && (
        <div className={styles.alert} role="alert">
          <span>{errorText(terms.error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void terms.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {terms.isPending && <p role="status">{common('loading')}</p>}
      {terms.data && (terms.data.data.length === 0 ? <p className={styles.hint}>{t('empty')}</p> : <ResponsiveTable caption={t('column.term')} columns={columns} rows={terms.data.data} rowKey={(row) => row.id} />)}

      {editing && (
        <Sheet title={editing === 'new' ? t('createTitle') : t('editTitle')} closeLabel={form('close')} onClose={() => setEditing(undefined)}>
          {failure !== undefined && (
            <div className={styles.alert} role="alert">
              <span>{errorText(failure)}</span>
            </div>
          )}
          <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
            <Field label={t('term')} maxLength={120} value={draft.term} onChange={(term) => setDraft({ ...draft, term })} {...(invalid.term && { error: invalid.term })} />
            <Checkbox label={t('doNotTranslate')} checked={draft.doNotTranslate} onChange={(doNotTranslate) => setDraft({ ...draft, doNotTranslate })} />
            {draft.doNotTranslate ? (
              <p className={styles.hint}>{t('keptHint')}</p>
            ) : (
              locales.map((locale) => (
                <Field
                  key={locale}
                  label={t('equivalent', { locale })}
                  maxLength={120}
                  value={draft.translations[locale] ?? ''}
                  onChange={(text) => setDraft({ ...draft, translations: { ...draft.translations, [locale]: text } })}
                />
              ))
            )}
            <Field label={t('notes')} multiline maxLength={300} value={draft.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
            <SheetActions>
              <Button type="submit" loading={busy}>
                {t('save')}
              </Button>
            </SheetActions>
          </form>
        </Sheet>
      )}
      {removing && (
        <ConfirmDialog
          title={t('deleteTitle', { name: removing.term })}
          text={t('deleteText')}
          confirmLabel={t('delete')}
          cancelLabel={form('cancel')}
          onConfirm={() => {
            const term = removing;
            setRemoving(undefined);
            void remove(term);
          }}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}
