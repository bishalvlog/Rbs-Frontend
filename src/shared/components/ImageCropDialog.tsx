import { AlertTriangle, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/cn';
import {
  centredView,
  clampView,
  coverScale,
  cropPlan,
  MAX_ZOOM,
  minZoom,
  renderCrop,
  zoomAt,
  type CropView,
  type Size,
} from '@/shared/lib/imageCrop';

export interface ImageCropDialogProps {
  /** The picked picture; the dialog is open while this is set. */
  file: File | null;
  title: string;
  /** Output size in pixels; its ratio is the crop frame's ratio. */
  output: Size;
  /** Logos may be zoomed out so the whole picture fits, leaving transparent space; banners must fill the frame. */
  allowEmpty?: boolean;
  maxBytes: number;
  /** Base file name for the cropped picture. */
  name: string;
  onCancel: () => void;
  /** Receives the cropped, resized picture; the dialog shows a busy state until it settles. */
  onConfirm: (file: File) => Promise<void>;
}

const KEY_STEP = 10;
const ZOOM_STEP = 0.1;

/**
 * Crops a picture to a fixed shape before it is uploaded (the outlet logo and banner): drag or use the arrow keys to
 * move it, the slider, mouse wheel, pinch or +/- to zoom. The result is resized to `output` and encoded small enough
 * for the server's limit, so what the user frames is exactly what every screen shows.
 */
export function ImageCropDialog(props: ImageCropDialogProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const { file, title, output, onCancel } = props;
  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent
        title={title}
        description={t(
          'Drag to position the picture and zoom to choose what is shown. Only the area inside the frame is saved.',
        )}
        size={output.width > output.height ? 'xl' : 'md'}
      >
        {/* a fresh editor per picture, so nothing from the previous one carries over */}
        {file && (
          <CropEditor
            key={`${file.name}:${file.size}:${file.lastModified}`}
            {...props}
            file={file}
            busy={busy}
            setBusy={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CropEditor({
  file,
  output,
  allowEmpty = false,
  maxBytes,
  name,
  onCancel,
  onConfirm,
  busy,
  setBusy,
}: ImageCropDialogProps & { file: File; busy: boolean; setBusy: (busy: boolean) => void }) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [frame, setFrame] = useState<Size | null>(null);
  const [view, setView] = useState<CropView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  // load the picked file
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setFailed(true);
    img.src = url;
    return () => {
      // a cancelled load (unmount, or React's double mount in development) must not report its revoked URL as failed
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const imgSize: Size | null = image ? { width: image.naturalWidth, height: image.naturalHeight } : null;

  // measure the frame; on resize keep the same framing (positions scale with the frame)
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el || !image) return;
    const measure = () => {
      const next = { width: el.clientWidth, height: el.clientHeight };
      if (!next.width || !next.height) return;
      setFrame((prev) => {
        setView((v) => {
          const size = { width: image.naturalWidth, height: image.naturalHeight };
          if (!v || !prev) return centredView(size, next);
          const k = next.width / prev.width;
          return clampView({ zoom: v.zoom, x: v.x * k, y: v.y * k }, size, next, allowEmpty);
        });
        return next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [image, allowEmpty]);

  const update = useCallback(
    (fn: (v: CropView, img: Size, frame: Size) => CropView) => {
      if (!imgSize || !frame) return;
      setView((v) => (v ? fn(v, imgSize, frame) : v));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [imgSize?.width, imgSize?.height, frame],
  );

  const zoomTo = useCallback(
    (z: number, at?: { x: number; y: number }) =>
      update((v, img, f) => zoomAt(v, z, at ?? { x: f.width / 2, y: f.height / 2 }, img, f, allowEmpty)),
    [update, allowEmpty],
  );

  // mouse wheel zooms around the pointer; a non-passive listener so the dialog does not scroll instead
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const at = { x: e.clientX - r.left, y: e.clientY - r.top };
      update((v, img, f) => zoomAt(v, v.zoom * Math.exp(-e.deltaY * 0.0015), at, img, f, allowEmpty));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [update, allowEmpty]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && view) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), zoom: view.zoom };
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const r = e.currentTarget.getBoundingClientRect();
      const mid = { x: (a!.x + b!.x) / 2 - r.left, y: (a!.y + b!.y) / 2 - r.top };
      zoomTo((pinch.current.zoom * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / pinch.current.distance, mid);
    } else if (pointers.current.size === 1) {
      update((v, img, f) =>
        clampView({ ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }, img, f, allowEmpty),
      );
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    }[e.key];
    if (move) {
      e.preventDefault();
      update((v, img, f) => clampView({ ...v, x: v.x + move[0]!, y: v.y + move[1]! }, img, f, allowEmpty));
    } else if ((e.key === '+' || e.key === '=') && view) {
      e.preventDefault();
      zoomTo(view.zoom + ZOOM_STEP);
    } else if (e.key === '-' && view) {
      e.preventDefault();
      zoomTo(view.zoom - ZOOM_STEP);
    }
  };

  const reset = () => update((_v, img, f) => centredView(img, f));

  const lowZoom = imgSize && frame ? minZoom(imgSize, frame, allowEmpty) : 1;
  // the crop has to stretch the picture's pixels a lot to fill the output: the result will look soft
  const plan = imgSize && frame && view ? cropPlan(view, imgSize, frame, output) : null;
  const blurry = !!plan && plan.source.sw > 0 && plan.dest.dw / plan.source.sw > 1.6;

  const confirm = async () => {
    if (!image || !view || !frame) return;
    setBusy(true);
    setError(null);
    try {
      const cropped = await renderCrop(image as HTMLImageElement & Size, view, frame, output, {
        maxBytes,
        keepTransparency: allowEmpty,
        name,
      });
      await onConfirm(cropped);
    } catch (e) {
      if (e instanceof RangeError) setError(t('The cropped picture is still too large. Try a simpler picture.'));
      // upload errors are reported by the caller
    } finally {
      setBusy(false);
    }
  };

  const scale = imgSize && frame && view ? coverScale(imgSize, frame) * view.zoom : 0;

  return (
    <>
      <div className="space-y-4">
        <div
          ref={frameRef}
          role="application"
          tabIndex={0}
          aria-label={t('Crop area. Drag or use the arrow keys to move the picture; + and − zoom.')}
          className={cn(
            'relative mx-auto w-full touch-none overflow-hidden rounded-[6px] select-none',
            'ring-border cursor-grab ring-1 active:cursor-grabbing',
            allowEmpty ? 'checkerboard max-w-80' : 'bg-canvas',
          )}
          style={{ aspectRatio: `${output.width} / ${output.height}` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          {image && view && imgSize && (
            <img
              src={image.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left"
              style={{
                width: imgSize.width,
                height: imgSize.height,
                transform: `translate(${view.x}px, ${view.y}px) scale(${scale})`,
              }}
            />
          )}
          {!image && !failed && (
            <div className="text-muted absolute inset-0 grid place-items-center text-sm">{t('Loading')}</div>
          )}
          {failed && (
            <div className="text-danger absolute inset-0 grid place-items-center p-4 text-center text-sm">
              {t('This picture could not be opened. Choose a PNG, JPEG or WebP file.')}
            </div>
          )}
          {/* rule-of-thirds guides */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="border border-white/40" />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('Zoom out')}
            disabled={!view}
            onClick={() => view && zoomTo(view.zoom - ZOOM_STEP)}
          >
            <ZoomOut />
          </Button>
          <input
            type="range"
            min={lowZoom}
            max={MAX_ZOOM}
            step={0.01}
            value={view?.zoom ?? 1}
            disabled={!view}
            aria-label={t('Zoom')}
            className="accent-primary h-11 min-w-0 flex-1"
            onChange={(e) => zoomTo(Number(e.target.value))}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('Zoom in')}
            disabled={!view}
            onClick={() => view && zoomTo(view.zoom + ZOOM_STEP)}
          >
            <ZoomIn />
          </Button>
          <Button type="button" variant="secondary" disabled={!view} onClick={reset}>
            <RotateCcw />
            {t('Reset')}
          </Button>
        </div>

        <p className="text-muted text-xs">
          {t('Saved as {{width}} × {{height}} pixels.', { width: output.width, height: output.height })}
          {allowEmpty && ` ${t('Zoom out to fit the whole logo; the empty space stays transparent.')}`}
        </p>
        {blurry && (
          <p className="flex items-center gap-2 text-sm text-amber-800" role="status">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            {t('This picture is small for this size and may look blurry.')}
          </p>
        )}
        {error && (
          <p className="text-danger text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button type="button" loading={busy} disabled={!view} onClick={() => void confirm()}>
          {t('Crop and upload')}
        </Button>
      </DialogFooter>
    </>
  );
}
