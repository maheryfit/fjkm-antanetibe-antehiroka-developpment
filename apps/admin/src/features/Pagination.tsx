import { Button, Select } from '@fjkm/ui';
import { useTranslations } from 'use-intl';
import { PAGE_SIZES } from '../config/pagination';
import styles from './manage.module.css';

interface Props {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (pageSize: number) => void;
}

/** Pied commun des listes : total filtré, page et nombre de lignes. */
export function Pagination({ page, totalPages, total, pageSize, onPage, onPageSize }: Props) {
  const t = useTranslations('admin.pagination');
  return (
    <nav className={styles.pagination} aria-label={t('label')}>
      <span>{t('total', { count: total })}</span>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t('previous')}
      </Button>
      <span aria-current="page">{t('page', { page, total: Math.max(totalPages, 1) })}</span>
      <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        {t('next')}
      </Button>
      <Select label={t('size')} value={String(pageSize)} onChange={(value) => onPageSize(Number(value))} options={PAGE_SIZES.map((value) => ({ value: String(value), label: String(value) }))} />
    </nav>
  );
}
