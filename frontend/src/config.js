// In production the frontend calls the same-origin /api path, which Vercel
// rewrites to the Render backend (vercel.json). Keeping the API first-party
// avoids Chrome Incognito/Mobile blocking third-party cookies even when the
// session cookie is SameSite=None; Secure. Local development keeps talking to
// the local backend directly.
const fallbackApiUrl = import.meta.env.DEV ? 'http://localhost:5000/api' : '/api';
const rawApiUrl = (import.meta.env.VITE_API_URL || fallbackApiUrl).trim() || fallbackApiUrl;
const normalizedApiUrl = rawApiUrl.replace(/\/+$/, '');

// Backend routes are mounted under /api (e.g. /api/auth/login). Accept either
// a full API base (.../api) or a backend origin (...) to avoid production 404s
// when VITE_API_URL is missing the /api suffix.
export const API_BASE_URL = /\/api$/.test(normalizedApiUrl)
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;
