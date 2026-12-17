const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();
const normalizedApiUrl = rawApiUrl.replace(/\/+$/, '');

// Backend routes are mounted under /api (e.g. /api/auth/login). Accept either
// a full API base (.../api) or a backend origin (...) to avoid production 404s
// when VITE_API_URL is missing the /api suffix.
export const API_BASE_URL = /\/api$/.test(normalizedApiUrl)
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;
