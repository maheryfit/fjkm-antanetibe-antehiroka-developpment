import { canDo, type LanguageDto, type LanguagePatch } from '@fjkm/contracts';
import { Button, ConfirmDialog, ResponsiveTable, Select, useToast, type Column } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

/** Langues du contenu (BO-100) : ouvrir une langue à la traduction ou au public, choisir sa langue de repli. */
export function LanguagesPage() {
  const t = useTranslations('admin.languages');
  const form = useTranslations('admin.form');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const [confirming, setConfirming] = useState<LanguageDto>();
  const may = canDo(me?.permissions, 'fiteny', 'edit');

  const list = useQuery({
    queryKey: ['languages'],
    queryFn: ({ signal }) => api.get<LanguageDto[]>('/languages', { signal }),
  });
  const languages = list.data?.data ?? [];

  async function change(language: LanguageDto, patch: LanguagePatch) {
    try {
      await api.patch(`/languages/${language.code}`, patch);
      toast({ text: t('saved') });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      void queries.invalidateQueries({ queryKey: ['languages'] });
      // Les files de traduction et la couverture dépendent des langues ouvertes.
      void queries.invalidateQueries({ queryKey: ['translations'] });
    }
  }

  const columns: Column<LanguageDto>[] = [
    { key: 'code', header: t('column.code'), cell: (row) => <code>{row.code}</code> },
    {
      key: 'name',
      header: t('column.name'),
      cell: (row) => (
        <>
          <strong>{row.nameNative}</strong> <span>({row.nameEn})</span>
        </>
      ),
    },
    {
      key: 'state',
      header: t('column.state'),
      cell: (row) => (
        <span className={styles.actions}>
          {row.isSource && <span className="badge badge--teal">{t('source')}</span>}
          <span className={row.publicEnabled ? 'badge badge--ok' : 'badge badge--flat'}>{row.publicEnabled ? t('public') : t('notPublic')}</span>
          {!row.isSource && <span className={row.translationEnabled ? 'badge badge--ok' : 'badge badge--flat'}>{row.translationEnabled ? t('translating') : t('notTranslating')}</span>}
        </span>
      ),
    },
    {
      key: 'fallback',
      header: t('column.fallback'),
      cell: (row) =>
        row.isSource ? (
          <span className={styles.hint}>{t('sourceNote')}</span>
        ) : (
          <Select
            label={`${t('column.fallback')} · ${row.code}`}
            value={row.fallbackCode ?? ''}
            disabled={!may}
            onChange={(value) => void change(row, { fallbackCode: value === '' ? null : value })}
            options={[{ value: '', label: t('noFallback') }, ...languages.filter((other) => other.code !== row.code).map((other) => ({ value: other.code, label: other.code }))]}
          />
        ),
    },
    {
      key: 'actions',
      header: t('column.actions'),
      cell: (row) =>
        may && !row.isSource ? (
          <span className={styles.actions}>
            <Button variant="secondary" size="sm" onClick={() => void change(row, { translationEnabled: !row.translationEnabled })}>
              {row.translationEnabled ? t('disableTranslation') : t('enableTranslation')}
            </Button>
            <Button variant={row.publicEnabled ? 'danger' : 'primary'} size="sm" disabled={!row.publicEnabled && !row.uiAvailable} onClick={() => setConfirming(row)}>
              {row.publicEnabled ? t('close') : t('open')}
            </Button>
            {!row.uiAvailable && !row.publicEnabled && <span className={styles.hint}>{t('uiMissing')}</span>}
          </span>
        ) : null,
    },
  ];

  return (
    <>
      {list.error && (
        <div className={styles.alert} role="alert">
          <span>{errorText(list.error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void list.refetch()}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {list.isPending && <p role="status">{common('loading')}</p>}
      {list.data && (languages.length === 0 ? <p className={styles.hint}>{t('empty')}</p> : <ResponsiveTable caption={t('column.name')} columns={columns} rows={languages} rowKey={(row) => row.code} />)}
      {confirming && (
        <ConfirmDialog
          title={t(confirming.publicEnabled ? 'closeTitle' : 'openTitle', { name: confirming.nameNative })}
          text={t(confirming.publicEnabled ? 'closeText' : 'openText')}
          confirmLabel={confirming.publicEnabled ? t('close') : t('open')}
          cancelLabel={form('cancel')}
          onConfirm={() => {
            const language = confirming;
            setConfirming(undefined);
            void change(language, { publicEnabled: !language.publicEnabled });
          }}
          onCancel={() => setConfirming(undefined)}
        />
      )}
    </>
  );
}
