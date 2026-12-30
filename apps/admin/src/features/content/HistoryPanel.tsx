import { canDo, type AuditDto } from '@fjkm/contracts';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@fjkm/ui';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { HISTORY_PAGE_SIZE, HISTORY_RANGE_ALL } from '../../config/history';
import styles from '../manage.module.css';
import { Pagination } from '../Pagination';
import { ChangeList } from './ChangeList';

interface Props {
  /** Nom de l'entité dans le journal d'audit (le chemin de la ressource, sans barre oblique). */
  entity: string;
  entityId: string;
  /** Change à chaque enregistrement de la fiche : l'historique est alors relu. */
  version: number;
}

/** Historique des modifications d'une fiche (BO-21) : qui a fait quoi et quand, lu dans le journal d'audit. Réservé à `logs:view`. */
export function HistoryPanel({ entity, entityId, version }: Props) {
  const t = useTranslations('admin.content.history');
  const format = useFormatter();
  const errorText = useErrorText();
  const { api, me } = useAuth();
  const [open, setOpen] = useState(false);
  const [paging, setPaging] = useState({ page: 1, pageSize: HISTORY_PAGE_SIZE });
  const allowed = canDo(me?.permissions, 'logs', 'view');

  const query = new URLSearchParams({ entity, entityId, range: HISTORY_RANGE_ALL, page: String(paging.page), pageSize: String(paging.pageSize) }).toString();
  const history = useQuery({
    queryKey: ['audit', entity, entityId, version, paging.page, paging.pageSize],
    queryFn: ({ signal }) => api.get<AuditDto[]>(`/audit?${query}`, { signal }),
    // Le journal n'est lu qu'à l'ouverture : une fiche qu'on ne consulte pas n'ajoute aucune requête.
    enabled: allowed && open,
  });
  if (!allowed) return null;

  const meta = history.data?.meta as { total: number; totalPages: number } | undefined;

  return (
    <details className={styles.hint} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t('title')}</summary>
      {history.isPending && open && <Skeleton label={t('loading')} />}
      {history.error && <p role="alert">{errorText(history.error)}</p>}
      {history.data &&
        (history.data.data.length === 0 ? (
          <p>{t('none')}</p>
        ) : (
          <>
            <ol>
              {history.data.data.map((entry) => (
                <li key={entry.id}>
                  <strong>
                    {t('entry', {
                      date: format.dateTime(new Date(entry.ts), { dateStyle: 'medium', timeStyle: 'short' }),
                      author: entry.userName ?? t('system'),
                      action: t.has(`action.${entry.action}`) ? t(`action.${entry.action}`) : entry.action,
                    })}
                  </strong>
                  <ChangeList changes={entry.changes} />
                </li>
              ))}
            </ol>
            <Pagination
              page={paging.page}
              totalPages={meta?.totalPages ?? 1}
              total={meta?.total ?? 0}
              pageSize={paging.pageSize}
              onPage={(page) => setPaging({ ...paging, page })}
              onPageSize={(pageSize) => setPaging({ page: 1, pageSize })}
            />
          </>
        ))}
    </details>
  );
}
