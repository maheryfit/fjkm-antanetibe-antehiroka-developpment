import type { MediaOwnerType, PhotoDto } from '@fjkm/contracts';
import { Button, ConfirmDialog, Field, useToast } from '@fjkm/ui';
import { useId, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../api/client';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import styles from '../manage.module.css';

function PhotoRow({ photo, index, count, canEdit, onMove, onRemove, onChanged }: { photo: PhotoDto; index: number; count: number; canEdit: boolean; onMove: (index: number, by: -1 | 1) => void; onRemove: (photo: PhotoDto) => void; onChanged: () => void }) {
  const t = useTranslations('admin.content.photos');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  const [alt, setAlt] = useState(photo.alt ?? '');
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [failure, setFailure] = useState<unknown>();

  async function save() {
    setFailure(undefined);
    try {
      await api.patch(`/media/${photo.id}`, { alt, caption });
      toast({ text: t('saved') });
      onChanged();
    } catch (error) {
      setFailure(error);
    }
  }

  return (
    <li className={styles.photo} aria-label={t('position', { n: index + 1 })}>
      <img src={photo.variants[0]?.url ?? photo.url} alt={photo.alt ?? ''} width={photo.variants[0]?.width ?? photo.width} className={styles.thumbnail} />
      {canEdit && (
        <div className={styles.form}>
          {failure !== undefined && (
            <p className={styles.alert} role="alert">
              {errorText(failure)}
            </p>
          )}
          <Field label={t('alt')} maxLength={200} value={alt} onChange={setAlt} />
          <Field label={t('caption')} maxLength={300} value={caption} onChange={setCaption} />
          <div className={styles.actions}>
            <Button size="sm" onClick={() => void save()}>
              {t('save')}
            </Button>
            <Button size="sm" variant="secondary" disabled={index === 0} onClick={() => onMove(index, -1)}>
              {t('moveUp')}
            </Button>
            <Button size="sm" variant="secondary" disabled={index === count - 1} onClick={() => onMove(index, 1)}>
              {t('moveDown')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onRemove(photo)}>
              {t('remove')}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Photos d'une fiche : envoi, textes, ordre (boutons, pas seulement le glisser) et suppression confirmée. */
export function PhotoManager({ ownerType, ownerId, photos, canEdit, onChanged }: { ownerType: MediaOwnerType; ownerId: string; photos: PhotoDto[]; canEdit: boolean; onChanged: () => void }) {
  const t = useTranslations('admin.content.photos');
  const fields = useTranslations('common.fieldErrors');
  const form = useTranslations('admin.form');
  const errorText = useErrorText();
  const toast = useToast();
  const { api } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [failure, setFailure] = useState<string>();
  const [removing, setRemoving] = useState<PhotoDto>();
  const [busy, setBusy] = useState(false);

  const attempt = async (work: () => Promise<unknown>) => {
    setFailure(undefined);
    setBusy(true);
    try {
      await work();
      onChanged();
    } catch (error) {
      const refused = error instanceof ApiError ? error.errors?.find((item) => item.field === 'file') : undefined;
      setFailure(refused ? fields(refused.code) : errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    form.set('ownerType', ownerType);
    form.set('ownerId', ownerId);
    form.set('file', file);
    void attempt(async () => {
      await api.upload('/media', form);
      toast({ text: t('uploaded') });
    }).finally(() => {
      if (input.current) input.current.value = '';
    });
  };

  const move = (index: number, by: -1 | 1) => {
    const ids = photos.map((photo) => photo.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + by, 0, moved ?? '');
    void attempt(() => api.put('/media/order', { ownerType, ownerId, mediaIds: ids }));
  };

  const remove = (photo: PhotoDto) => {
    setRemoving(undefined);
    void attempt(async () => {
      await api.del(`/media/${photo.id}`);
      toast({ text: t('removed') });
    });
  };

  return (
    <section className={styles.form} aria-label={t('title')}>
      <h3>{t('title')}</h3>
      {failure && (
        <p className={styles.alert} role="alert">
          {failure}
        </p>
      )}
      {canEdit && (
        <div>
          <label htmlFor={inputId}>{t('choose')}</label>
          <input ref={input} id={inputId} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
        </div>
      )}
      {photos.length === 0 ? (
        <p className={styles.hint}>{t('empty')}</p>
      ) : (
        <ul className={styles.photos}>
          {photos.map((photo, index) => (
            <PhotoRow key={photo.id} photo={photo} index={index} count={photos.length} canEdit={canEdit} onMove={move} onRemove={setRemoving} onChanged={onChanged} />
          ))}
        </ul>
      )}
      {removing && <ConfirmDialog title={t('removeTitle')} text={t('removeText')} confirmLabel={t('remove')} cancelLabel={form('cancel')} onConfirm={() => remove(removing)} onCancel={() => setRemoving(undefined)} />}
    </section>
  );
}

