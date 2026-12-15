import type { TimelineDto, TimelineKey } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, useToast } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

type Category = TimelineDto['categories'][number];

/** Titre de la frise, nom de ses catégories et liste des catégories : ce qui encadre les événements de la page. */
export function TimelinePanel({ timeline, canEdit }: { timeline: TimelineKey; canEdit: boolean }) {
  const t = useTranslations('admin.timeline');
  const form = useTranslations('admin.form');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api } = useAuth();
  // Brouillons de saisie : absents tant que la personne n'a rien tapé, la valeur enregistrée s'affiche alors.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [added, setAdded] = useState('');
  const [removing, setRemoving] = useState<Category>();

  const data = useQuery({
    queryKey: ['timeline', timeline],
    queryFn: ({ signal }) => api.get<TimelineDto[]>('/timelines', { signal }),
  });
  const current = data.data?.data.find((candidate) => candidate.key === timeline);

  async function run(work: () => Promise<void>, done: string) {
    try {
      await work();
      toast({ text: done });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      void queries.invalidateQueries({ queryKey: ['timeline', timeline] });
      // Le formulaire des événements propose ces catégories : sa liste doit suivre.
      void queries.invalidateQueries({ queryKey: ['options', `categories-${timeline}`] });
    }
  }

  const draft = (key: string, saved: string) => drafts[key] ?? saved;
  const edit = (key: string) => (value: string) => setDrafts((all) => ({ ...all, [key]: value }));
  const clear = (key: string) => setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([name]) => name !== key)));
  /** Modifiable : un champ ; en lecture seule : le texte, sans champ désactivé. */
  const text = (key: string, label: string, saved: string, max: number) =>
    canEdit ? (
      <Field label={label} maxLength={max} value={draft(key, saved)} onChange={edit(key)} />
    ) : (
      <p>
        <strong>{label}</strong> {saved}
      </p>
    );

  if (!current) return data.error ? <p role="alert">{errorText(data.error)}</p> : null;
  const categories = current.categories;
  /** Échange la place de deux catégories voisines ; les positions sont celles de l'ordre affiché. */
  const move = (category: Category, step: -1 | 1) => {
    const at = categories.findIndex((candidate) => candidate.id === category.id);
    const other = categories[at + step];
    if (!other) return;
    void run(async () => {
      await api.patch(`/timelines/${timeline}/categories/${category.id}`, { sortOrder: at + step });
      await api.patch(`/timelines/${timeline}/categories/${other.id}`, { sortOrder: at });
    }, t('moved'));
  };

  return (
    <details className={styles.group}>
      <summary>{t('title', { name: current.title })}</summary>
      <div className={styles.form}>
        {text('title', t('timelineTitle'), current.title, 160)}
        {text('categoryLabel', t('categoryLabel'), current.categoryLabel, 40)}
        {canEdit && (drafts.title !== undefined || drafts.categoryLabel !== undefined) && (
          <Button
            onClick={() =>
              void run(async () => {
                await api.patch(`/timelines/${timeline}`, { ...(drafts.title !== undefined && { title: drafts.title }), ...(drafts.categoryLabel !== undefined && { categoryLabel: drafts.categoryLabel }) });
                clear('title');
                clear('categoryLabel');
              }, t('saved'))
            }
          >
            {t('saveTitle')}
          </Button>
        )}

        <fieldset className={styles.group}>
          <legend>{current.categoryLabel}</legend>
          {categories.length === 0 && <p className={styles.hint}>{t('none')}</p>}
          {categories.map((category, index) => (
            <div key={category.id} className={styles.actions}>
              {text(category.id, t('categoryName', { n: index + 1 }), category.label, 80)}
              {canEdit && (
                <>
                  {drafts[category.id] !== undefined && (
                    <Button
                      size="sm"
                      onClick={() =>
                        void run(async () => {
                          await api.patch(`/timelines/${timeline}/categories/${category.id}`, { label: drafts[category.id] });
                          clear(category.id);
                        }, t('saved'))
                      }
                    >
                      {t('save')} {index + 1}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => move(category, -1)}>
                    {t('moveUp')} {index + 1}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={index === categories.length - 1} onClick={() => move(category, 1)}>
                    {t('moveDown')} {index + 1}
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setRemoving(category)}>
                    {t('remove')} {index + 1}
                  </Button>
                </>
              )}
            </div>
          ))}
          {canEdit && (
            <div className={styles.actions}>
              <Field label={t('newCategory')} maxLength={80} value={added} onChange={setAdded} />
              <Button
                variant="secondary"
                disabled={!added.trim()}
                onClick={() =>
                  void run(async () => {
                    await api.post(`/timelines/${timeline}/categories`, { label: added.trim() });
                    setAdded('');
                  }, t('created'))
                }
              >
                {t('add')}
              </Button>
            </div>
          )}
        </fieldset>
      </div>
      {removing && (
        <ConfirmDialog
          title={t('removeTitle', { name: removing.label })}
          text={t('removeText')}
          confirmLabel={t('remove')}
          cancelLabel={form('cancel')}
          onConfirm={() => {
            const target = removing;
            setRemoving(undefined);
            void run(async () => {
              await api.del(`/timelines/${timeline}/categories/${target.id}`);
            }, t('removed'));
          }}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </details>
  );
}
