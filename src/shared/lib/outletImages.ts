/** Outlet logo and banner links (served by the API without sign-in, so they work in a plain img tag). */
export type OutletImageKind = 'logo' | 'banner' | 'paymentQr';
/** The pictures that go through the cropper before upload (all of them). */
export type CroppedImageKind = OutletImageKind;

const apiOrigin = import.meta.env.VITE_API_URL ?? '';

/** Turns a link from the outlet settings (logoUrl, bannerUrl) into one the browser can load; null stays null. */
export const apiAssetUrl = (path: string | null | undefined) => (path ? `${apiOrigin}${path}` : null);

/**
 * An unversioned link to an outlet's picture, for screens that have no settings yet (the sign-in page).
 * The API answers 404 when the outlet has no such picture, so callers hide the img on error.
 */
export const outletImageUrl = (outletId: number, kind: OutletImageKind) =>
  `${apiOrigin}/api/v1/public/outlets/${outletId}/${kind}`;

export const IMAGE_TYPES = 'image/png,image/jpeg,image/webp';
export const MAX_IMAGE_BYTES: Record<OutletImageKind, number> = {
  logo: 1024 * 1024,
  banner: 3 * 1024 * 1024,
  paymentQr: 2 * 1024 * 1024,
};

/** Largest original the cropper opens: it is resized before upload, so camera photos are fine. */
export const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

/** The size every outlet picture is cropped and resized to: a square logo, a wide 8:3 banner and a square QR. */
export const IMAGE_OUTPUT: Record<CroppedImageKind, { width: number; height: number }> = {
  logo: { width: 512, height: 512 },
  banner: { width: 1600, height: 600 },
  // large enough that the code stays sharp and scannable on a big screen
  paymentQr: { width: 1024, height: 1024 },
};
