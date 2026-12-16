/** Outlet logo and banner links (served by the API without sign-in, so they work in a plain img tag). */
export type OutletImageKind = 'logo' | 'banner';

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
export const MAX_IMAGE_BYTES: Record<OutletImageKind, number> = { logo: 1024 * 1024, banner: 3 * 1024 * 1024 };
