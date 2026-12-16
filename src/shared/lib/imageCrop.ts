/**
 * Crop maths for the picture cropper: a fixed-aspect frame over an image the user pans and zooms.
 * All positions are in frame pixels; `x`/`y` is where the image's top-left corner sits inside the frame.
 */

export interface Size {
  width: number;
  height: number;
}

export interface CropView {
  /** 1 = the image just covers the frame; below 1 (logos only) the whole image fits with empty space around it. */
  zoom: number;
  x: number;
  y: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const MAX_ZOOM = 5;

/** Scale at which the image exactly covers the frame (no empty space). */
export const coverScale = (img: Size, frame: Size) => Math.max(frame.width / img.width, frame.height / img.height);

/** The smallest zoom allowed: the whole image fits (contain) when empty space is allowed, else it must cover the frame. */
export const minZoom = (img: Size, frame: Size, allowEmpty: boolean) =>
  allowEmpty ? Math.min(frame.width / img.width, frame.height / img.height) / coverScale(img, frame) : 1;

const clampAxis = (pos: number, shown: number, frame: number) =>
  shown >= frame ? Math.min(0, Math.max(frame - shown, pos)) : Math.min(frame - shown, Math.max(0, pos));

/**
 * Keeps the view legal: zoom within its limits, and the image covering the frame along every axis it is larger
 * than the frame (no gaps), or staying fully inside the frame along an axis where it is smaller.
 */
export function clampView(view: CropView, img: Size, frame: Size, allowEmpty: boolean): CropView {
  const zoom = Math.min(MAX_ZOOM, Math.max(minZoom(img, frame, allowEmpty), view.zoom));
  const scale = coverScale(img, frame) * zoom;
  return {
    zoom,
    x: clampAxis(view.x, img.width * scale, frame.width),
    y: clampAxis(view.y, img.height * scale, frame.height),
  };
}

/** The starting view: the image covers the frame, centred. */
export function centredView(img: Size, frame: Size, zoom = 1): CropView {
  const scale = coverScale(img, frame) * zoom;
  return { zoom, x: (frame.width - img.width * scale) / 2, y: (frame.height - img.height * scale) / 2 };
}

/** Zooms around a point of the frame (the frame centre for the slider, the pointer for the wheel). */
export function zoomAt(
  view: CropView,
  nextZoom: number,
  at: { x: number; y: number },
  img: Size,
  frame: Size,
  allowEmpty: boolean,
) {
  const from = coverScale(img, frame) * view.zoom;
  const z = clampView({ ...view, zoom: nextZoom }, img, frame, allowEmpty).zoom;
  const to = coverScale(img, frame) * z;
  const k = to / from;
  return clampView({ zoom: z, x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k }, img, frame, allowEmpty);
}

/**
 * Where the frame falls on the output canvas, in output pixels: the image part (source rectangle in image pixels)
 * and where to draw it. When the image is smaller than the frame (logos), the rest of the output stays transparent.
 */
export function cropPlan(view: CropView, img: Size, frame: Size, out: Size) {
  const scale = coverScale(img, frame) * view.zoom;
  // visible part of the image inside the frame, in frame pixels
  const left = Math.max(0, view.x);
  const top = Math.max(0, view.y);
  const right = Math.min(frame.width, view.x + img.width * scale);
  const bottom = Math.min(frame.height, view.y + img.height * scale);
  const k = out.width / frame.width;
  const source: CropRect = {
    sx: (left - view.x) / scale,
    sy: (top - view.y) / scale,
    sw: (right - left) / scale,
    sh: (bottom - top) / scale,
  };
  const dest = { dx: left * k, dy: top * k, dw: (right - left) * k, dh: (bottom - top) * (out.height / frame.height) };
  return { source, dest };
}

/** Draws the crop into a canvas and encodes it, lowering quality until it fits `maxBytes`. */
export async function renderCrop(
  image: CanvasImageSource & Size,
  view: CropView,
  frame: Size,
  out: Size,
  opts: { maxBytes: number; keepTransparency: boolean; name: string },
): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');
  if (!opts.keepTransparency) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const { source, dest } = cropPlan(view, image, frame, out);
  ctx.drawImage(image, source.sx, source.sy, source.sw, source.sh, dest.dx, dest.dy, dest.dw, dest.dh);

  const encode = (type: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  // WebP keeps transparency and is small; browsers that cannot encode it hand back PNG instead.
  for (const quality of [0.92, 0.85, 0.75, 0.6]) {
    const blob = await encode('image/webp', quality);
    if (blob?.type === 'image/webp' && blob.size <= opts.maxBytes)
      return new File([blob], `${opts.name}.webp`, { type: blob.type });
    if (blob && blob.type !== 'image/webp') break;
  }
  if (opts.keepTransparency) {
    const png = await encode('image/png');
    if (png && png.size <= opts.maxBytes) return new File([png], `${opts.name}.png`, { type: 'image/png' });
  }
  // JPEG has no transparency: put white behind the picture, or transparent areas would turn black.
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  for (const quality of [0.9, 0.8, 0.7, 0.55]) {
    const jpeg = await encode('image/jpeg', quality);
    if (jpeg && jpeg.size <= opts.maxBytes) return new File([jpeg], `${opts.name}.jpg`, { type: 'image/jpeg' });
  }
  throw new RangeError('The cropped picture is still too large.');
}
