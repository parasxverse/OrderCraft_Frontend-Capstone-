import { HttpInterceptorFn } from '@angular/common/http';

const API_BASE = 'http://localhost:8099/api/';

function readToken(): string | null {
  try {
    const isBrowser = typeof window !== 'undefined';
    if (!isBrowser) return null;
    // read once from storage
    let t =
      window.localStorage?.getItem('token') ??
      window.localStorage?.getItem('access_token') ??
      window.sessionStorage?.getItem('token') ??
      null;
    if (!t) return null;
    // normalize: strip leading "Bearer " if present
    if (t.startsWith('Bearer ')) t = t.slice(7).trim();
    return t.trim();
  } catch {
    return null;
  }
}

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  // Only touch your backend calls
  if (!req.url.startsWith(API_BASE)) {
    return next(req);
  }

  // Public endpoints without auth header
  const isPublic =
    req.url.includes('/auth/login') ||
    req.url.includes('/auth/forgot-password') ||
    req.url.includes('/auth/reset-password') ||
    req.url.includes('/admin/users/register');

  if (isPublic) {
    return next(req);
  }

  const token = readToken();
  if (token) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req);
};
