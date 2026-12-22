import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImageCropDialog } from '@/shared/components/ImageCropDialog';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Avatar } from '@/shared/components/ui/display';
import { IMAGE_TYPES, MAX_ORIGINAL_BYTES } from '@/shared/lib/outletImages';

/** The server's limit for a profile picture; the cropper encodes below it. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/**
 * Profile picture with Upload / Remove: the chosen picture is cropped to a 512 px square before it goes to the server,
 * which keeps it in the blob container. Used on My profile and in the admin's Edit user dialog.
 */
export function ProfilePhotoPicker({
  name,
  photoUrl,
  onUpload,
  onRemove,
}: {
  name: string;
  photoUrl?: string | null;
  onUpload: (file: File) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [removing, setRemoving] = useState(false);

  const choose = (file: File | undefined) => {
    if (input.current) input.current.value = ''; // the same file can be picked again
    if (!file) return;
    if (!IMAGE_TYPES.split(',').includes(file.type)) return notify.warning(t('Upload a PNG, JPEG or WebP picture.'));
    if (file.size > MAX_ORIGINAL_BYTES) return notify.warning(t('This picture is too large to open.'));
    setPicked(file);
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await onRemove();
      notify.success(t('Picture removed'));
    } catch (e) {
      showProblem(e);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar name={name} src={photoUrl} className="size-20 text-2xl" />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => input.current?.click()}>
          <Camera />
          {photoUrl ? t('Change picture') : t('Upload picture')}
        </Button>
        {photoUrl && (
          <Button variant="danger-outline" loading={removing} onClick={() => void remove()}>
            <Trash2 />
            {t('Remove')}
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        className="hidden"
        aria-label={t('Upload picture')}
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <ImageCropDialog
        file={picked}
        title={t('Profile picture')}
        output={{ width: 512, height: 512 }}
        maxBytes={MAX_PHOTO_BYTES}
        name="profile"
        onCancel={() => setPicked(null)}
        onConfirm={async (file) => {
          try {
            await onUpload(file);
            setPicked(null);
            notify.success(t('Picture saved'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}
