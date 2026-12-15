import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Textarea } from '@/shared/components/ui/input';

const QUICK = ['Less spicy', 'Extra spicy', 'No onion', 'No garlic', 'Pack to go', 'Serve first'];

/** Special instructions for a line (printed on the KOT in large type). */
export function ItemNoteDialog({ name, value, onSave, onClose }: { name: string; value: string; onSave: (note: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [note, setNote] = useState(value);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" sheet title={t('Note for {{name}}', { name })}>
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <Button key={q} size="sm" variant="secondary" onClick={() => setNote((n) => (n ? `${n}, ${t(q)}` : t(q)))}>{t(q)}</Button>
          ))}
        </div>
        <Textarea aria-label={t('Note')} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} autoFocus />
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button onClick={() => { onSave(note.trim()); onClose(); }}>{t('Save note')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
