export function getSiteUrl() {
  const configured = import.meta.env.VITE_SITE_URL;
  if (configured) {
    return configured.replace(/\/$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }

  return 'http://localhost:5173';
}

export function absoluteUrl(path = '/') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getSiteUrl()}${normalizedPath}`;
}

/**
 * Prefer the original Cloudinary asset URL (no on-the-fly transforms).
 * Display sizing should be done with CSS (object-cover / fixed frames).
 * That avoids burning Cloudinary transformation credits on every view.
 */
export function stripCloudinaryTransforms(url) {
  if (!url || typeof url !== 'string') return url;
  // https://res.cloudinary.com/<cloud>/image/upload/<transforms>/v123/folder/file.jpg
  return url.replace(
    /(\/image\/upload\/)((?:(?!\/v\d+\/)[^/]+\/)+)(v\d+\/)/,
    '$1$3'
  );
}

export function resolveMediaUrl(src) {
  if (!src) return null;
  if (src.startsWith('http')) return stripCloudinaryTransforms(src);

  const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api$/, '');
  return `${apiBase}${src.startsWith('/') ? src : `/${src}`}`;
}
