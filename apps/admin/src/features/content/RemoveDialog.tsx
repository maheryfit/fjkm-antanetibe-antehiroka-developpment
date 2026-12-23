import { ConfirmDialog } from '@fjkm/ui';
import { useTranslations } from 'use-intl';

interface Props {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation de suppression commune aux panneaux (groupes, catégories) ; « Annuler » vient des libellés communs des formulaires. */
export function RemoveDialog({ title, text, confirmLabel, onConfirm, onCancel }: Props) {
  const form = useTranslations('admin.form');
  return <ConfirmDialog title={title} text={text} confirmLabel={confirmLabel} cancelLabel={form('cancel')} onConfirm={onConfirm} onCancel={onCancel} />;
}
