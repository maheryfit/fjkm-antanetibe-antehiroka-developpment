import type { PersonGroupDto } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, useToast } from '@fjkm/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

/** Groupes de personnes (mpitantara, komity…) : renommer, réordonner, ajouter, supprimer. */
export function GroupsPanel({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations('admin.groups');
  const form = useTranslations('admin.form');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api } = useAuth();
  // Brouillons de saisie : absents tant que la personne n'a rien tapé, le titre enregistré s'affiche alors.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [added, setAdded] = useState('');
  const [removing, setRemoving] = useState<PersonGroupDto>();

  const data = useQuery({
    queryKey: ['groups'],
    queryFn: ({ signal }) => api.get<PersonGroupDto[]>('/groups', { signal }),
  });
  const groups = data.data?.data ?? [];

  async function run(work: () => Promise<void>, done: string) {
    try {
      await work();
      toast({ text: done });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      void queries.invalidateQueries({ queryKey: ['groups'] });
      // Le formulaire des personnes propose ces groupes : sa liste doit suivre.
      void queries.invalidateQueries({ queryKey: ['options', 'groups'] });
    }
  }

  const clear = (id: string) => setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
  /** Échange la place de deux groupes voisins ; les positions sont celles de l'ordre affiché. */
  const move = (group: PersonGroupDto, step: -1 | 1) => {
    const at = groups.findIndex((candidate) => candidate.id === group.id);
    const other = groups[at + step];
    if (!other) return;
    void run(async () => {
      await api.patch(`/groups/${group.id}`, { sortOrder: at + step });
      await api.patch(`/groups/${other.id}`, { sortOrder: at });
    }, t('moved'));
  };

  if (!data.data) return data.error ? <p role="alert">{errorText(data.error)}</p> : null;

  return (
    <details className={styles.group}>
      <summary>{t('title')}</summary>
      <div className={styles.form}>
        {groups.length === 0 && <p className={styles.hint}>{t('none')}</p>}
        {groups.map((group, index) => (
          <div key={group.id} className={styles.actions}>
            {canEdit ? (
              <Field label={t('name', { n: index + 1 })} maxLength={160} value={drafts[group.id] ?? group.title} onChange={(value) => setDrafts((all) => ({ ...all, [group.id]: value }))} />
            ) : (
              <p>
                <strong>{t('name', { n: index + 1 })}</strong> {group.title}
              </p>
            )}
            {canEdit && (
              <>
                {drafts[group.id] !== undefined && (
                  <Button
                    size="sm"
                    onClick={() =>
                      void run(async () => {
                        await api.patch(`/groups/${group.id}`, { title: drafts[group.id] });
                        clear(group.id);
                      }, t('saved'))
                    }
                  >
                    {t('save')} {index + 1}
                  </Button>
                )}
                <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => move(group, -1)}>
                  {t('moveUp')} {index + 1}
                </Button>
                <Button variant="ghost" size="sm" disabled={index === groups.length - 1} onClick={() => move(group, 1)}>
                  {t('moveDown')} {index + 1}
                </Button>
                <Button variant="danger" size="sm" onClick={() => setRemoving(group)}>
                  {t('remove')} {index + 1}
                </Button>
              </>
            )}
          </div>
        ))}
        {canEdit && (
          <div className={styles.actions}>
            <Field label={t('newGroup')} maxLength={160} value={added} onChange={setAdded} />
            <Button
              variant="secondary"
              disabled={!added.trim()}
              onClick={() =>
                void run(async () => {
                  await api.post('/groups', { title: added.trim() });
                  setAdded('');
                }, t('created'))
              }
            >
              {t('add')}
            </Button>
          </div>
        )}
      </div>
      {removing && (
        <ConfirmDialog
          title={t('removeTitle', { name: removing.title })}
          text={t('removeText')}
          confirmLabel={t('remove')}
          cancelLabel={form('cancel')}
          onConfirm={() => {
            const target = removing;
            setRemoving(undefined);
            void run(async () => {
              await api.del(`/groups/${target.id}`);
            }, t('removed'));
          }}
          onCancel={() => setRemoving(undefined)}
        />
      )}
    </details>
  );
}
