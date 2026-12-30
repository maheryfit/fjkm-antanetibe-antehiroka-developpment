import {
  TRANSLATABLE_FIELDS,
  canDo,
  type ActionId,
  type ModuleId,
  type TranslationDetail,
  type TranslationEntityType,
  type TranslationEntry,
  type TranslationProviderStatus,
  type TranslationSuggestion,
  type TranslationWarning,
} from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, Skeleton, useToast } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv } from '../../config/env';
import { StateBadges } from './StateBadges';
import styles from './translations.module.css';

type Draft = Record<string, string | string[]>;

/** Modules qui portent les droits de chaque type de fiche (une frise relève de l'un ou l'autre selon laquelle elle est). */
const MODULES: Record<TranslationEntityType, readonly ModuleId[]> = {
  person: ['olona'],
  person_group: ['olona'],
  timeline: ['fiainana', 'fiangonana'],
  timeline_category: ['fiainana', 'fiangonana'],
  timeline_entry: ['fiainana', 'fiangonana'],
  department: ['sampana'],
  jubilee: ['jobily'],
  place: ['toerana'],
};

const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
const filled = (value: unknown): boolean => (typeof value === 'string' ? value.trim() !== '' : isList(value) && value.some((item) => item.trim() !== ''));

/** Champs que l'écran sait saisir : textes et listes de paragraphes ; les blocs structurés restent hors de cet écran. */
function editableFields(type: TranslationEntityType, source: Record<string, unknown>): string[] {
  const registry: readonly string[] = TRANSLATABLE_FIELDS[type];
  return registry.filter((field) => (typeof source[field] === 'string' || isList(source[field])) && filled(source[field]));
}

function draftOf(fields: string[], source: Record<string, unknown>, entry: TranslationEntry | undefined): Draft {
  return Object.fromEntries(
    fields.map((field) => {
      const original = source[field];
      const saved = entry?.fields[field];
      if (isList(original)) return [field, original.map((_, index) => (isList(saved) ? (saved[index] ?? '') : ''))];
      return [field, typeof saved === 'string' ? saved : ''];
    }),
  );
}

/** Texte à envoyer : les champs vides ne partent pas (l'approbation les verra comme manquants). */
function payload(draft: Draft): Record<string, string | string[]> {
  return Object.fromEntries(Object.entries(draft).filter(([, value]) => filled(value)));
}

interface Props {
  entityType: TranslationEntityType;
  entityId: string;
  title: string;
  locale: string;
  onClose: () => void;
}

/** Source et traduction côte à côte (BO-92) avec les actions du workflow : enregistrer, suggérer, approuver, supprimer. */
export function TranslationEditor({ entityType, entityId, title, locale, onClose }: Props) {
  const t = useTranslations('admin.translations');
  const form = useTranslations('admin.form');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const [draft, setDraft] = useState<Draft>({});
  const [warnings, setWarnings] = useState<TranslationWarning[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);

  const detail = useQuery({
    queryKey: ['translation', entityType, entityId],
    queryFn: ({ signal }) => api.get<TranslationDetail>(`/translations/${entityType}/${entityId}`, { signal }),
  });
  const provider = useQuery({
    queryKey: ['translations', 'provider'],
    queryFn: ({ signal }) => api.get<TranslationProviderStatus>('/translations/provider', { signal }),
  });
  const source = detail.data?.data.source;
  const entry = detail.data?.data.translations.find((candidate) => candidate.locale === locale);
  const fields = useMemo(() => (source ? editableFields(entityType, source) : []), [entityType, source]);
  const initial = useMemo(() => (source ? draftOf(fields, source, entry) : {}), [fields, source, entry]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  // 0 : aucune limite de longueur (ni plafond de saisie, ni compteur).
  const tolerance = provider.data?.data.lengthTolerance ?? 0;
  const may = (action: ActionId) => MODULES[entityType].some((module) => canDo(me?.permissions, module, action));

  // Le formulaire repart de la traduction enregistrée à chaque lecture (ouverture, langue, après chaque action).
  useEffect(() => {
    setDraft(initial);
    setWarnings([]);
    setSkipped([]);
  }, [initial]);

  const unfinished = source ? (TRANSLATABLE_FIELDS[entityType] as readonly string[]).filter((field) => filled(source[field]) && !fields.includes(field)) : [];
  const path = `/translations/${entityType}/${entityId}/${locale}`;
  const status = entry?.reviewStatus ?? 'missing';

  async function run(work: () => Promise<string | undefined>) {
    setBusy(true);
    try {
      const done = await work();
      if (done) toast({ text: done });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      setBusy(false);
      void queries.invalidateQueries({ queryKey: ['translation', entityType, entityId] });
      void queries.invalidateQueries({ queryKey: ['translations'] });
    }
  }

  const version = entry?.version ?? undefined;
  const save = () =>
    run(async () => {
      await api.put(path, { fields: payload(draft) }, { ifMatch: version });
      return t('saved');
    });
  const approve = () =>
    run(async () => {
      await api.post(`${path}/approve`);
      return t('approved');
    });
  const unapprove = () =>
    run(async () => {
      await api.post(`${path}/unapprove`);
      return t('unapproved');
    });
  const remove = () =>
    run(async () => {
      setRemoving(false);
      await api.del(path);
      return t('removed');
    });
  /** Sans travail humain à protéger, la proposition est enregistrée (état « Machine ») ; sinon elle remplit seulement le formulaire. */
  const suggest = () =>
    run(async () => {
      const replaceable = status === 'missing' || (entry?.origin === 'machine' && status !== 'approved');
      const keep = replaceable && !dirty;
      const { data } = await api.post<TranslationSuggestion>(`${path}/suggest`, keep ? { save: true } : {}, { ifMatch: keep ? version : undefined });
      setWarnings(data.warnings);
      setSkipped(data.skipped);
      if (keep) return t('suggestedSaved');
      setDraft((current) => ({
        ...current,
        ...Object.fromEntries(Object.entries(data.fields).filter(([field]) => fields.includes(field)).map(([field, value]) => [field, value as string | string[]])),
      }));
      return t('suggestedFilled');
    });

  if (detail.isPending) return <Skeleton variant="cards" label={common('loading')} />;
  if (detail.error || !source) return <p role="alert">{errorText(detail.error)}</p>;

  const label = (field: string) => t(`field.${field}`);
  const set = (field: string, value: string, index?: number) =>
    setDraft((current) => {
      const existing = current[field];
      if (index === undefined || !Array.isArray(existing)) return { ...current, [field]: value };
      return { ...current, [field]: existing.map((item, at) => (at === index ? value : item)) };
    });
  const limit = (original: string) => (tolerance > 0 ? Math.max(1, Math.ceil(original.length * tolerance)) : undefined);

  return (
    <section className={styles.editor} aria-label={title}>
      <div className={styles.head}>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t('back')}
        </Button>
        <h2>{title}</h2>
        <StateBadges status={status} outdated={entry?.isOutdated ?? false} />
      </div>
      {status === 'machine' && <p className={styles.notice}>{t('machineNotice')}</p>}
      {entry?.isOutdated && <p className={styles.notice}>{t('outdatedNotice')}</p>}
      {provider.data && !provider.data.data.enabled && <p className={styles.notice}>{t('providerOff')}</p>}
      {warnings.length > 0 && (
        <ul className={styles.warnings} role="status">
          {warnings.map((warning, index) => (
            <li key={`${warning.code}-${warning.field}-${index}`}>{t(`warning.${warning.code}`, { field: label(warning.field), term: warning.term ?? '' })}</li>
          ))}
        </ul>
      )}
      {skipped.length > 0 && <p className={styles.notice}>{t('skipped', { fields: skipped.map(label).join(', ') })}</p>}

      {fields.map((field) => {
        const original = source[field];
        const originals = isList(original) ? original : [original as string];
        return originals.map((text, index) => {
          const value = draft[field];
          const current = (Array.isArray(value) ? value[index] : value) ?? '';
          const max = limit(text);
          const name = `${label(field)}${isList(original) ? ` ${index + 1}` : ''}`;
          return (
            <div key={`${field}-${index}`} className={styles.pair}>
              <div className={styles.source}>
                <span className={styles.sourceLabel}>{`${name} · ${t('source')}`}</span>
                <p className={styles.sourceText} lang={adminEnv().defaultLocale}>
                  {text}
                </p>
              </div>
              <Field
                label={`${name} · ${t('target', { locale })}`}
                value={current}
                onChange={(next) => set(field, next, isList(original) ? index : undefined)}
                multiline
                {...(max !== undefined && { maxLength: max, help: t('counter', { count: current.length, max }) })}
              />
            </div>
          );
        });
      })}
      {unfinished.length > 0 && <p className={styles.notice}>{`${unfinished.map(label).join(', ')} : ${t('notEditable')}`}</p>}
      {dirty && <p className={styles.notice}>{t('unsaved')}</p>}

      <div className={styles.actions}>
        {may('translate') && (
          <Button onClick={() => void save()} disabled={busy || !dirty}>
            {t('save')}
          </Button>
        )}
        {may('translate') && adminEnv().translation.suggestEnabled && (
          <Button variant="secondary" onClick={() => void suggest()} disabled={busy || provider.data?.data.enabled === false}>
            {t('suggest')}
          </Button>
        )}
        {may('publish') && status !== 'approved' && (
          <Button variant="secondary" onClick={() => void approve()} disabled={busy || dirty || status === 'missing'}>
            {t('approve')}
          </Button>
        )}
        {may('publish') && status === 'approved' && (
          <Button variant="secondary" onClick={() => void unapprove()} disabled={busy}>
            {t('unapprove')}
          </Button>
        )}
        {may('translate') && status !== 'missing' && (
          <Button variant="danger" onClick={() => setRemoving(true)} disabled={busy}>
            {t('remove')}
          </Button>
        )}
      </div>
      {removing && <ConfirmDialog title={t('remove')} text={t('removeText')} confirmLabel={t('remove')} cancelLabel={form('cancel')} onConfirm={() => void remove()} onCancel={() => setRemoving(false)} />}
    </section>
  );
}
