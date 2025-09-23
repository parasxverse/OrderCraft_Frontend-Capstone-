import { inject, Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private api = 'http://localhost:8099/api';

  // ---- session timeout (kept from your code) ----
  private inactivityTimer: any;
  private countdownTimer: any;
  private timeoutDuration = 120000; // 1 min
  private countdownDuration = 30;  // 30 sec warning
  public countdownValue = this.countdownDuration;
  public showCountdownModal = false;

  // token observable
  private token$ = new BehaviorSubject<string | null>(null);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      const t = localStorage.getItem('token');
      this.token$.next(t || null);
    }
  }

  /** Expose token changes (for websocket auto-(re)connect). */
  getToken$(): Observable<string | null> {
    return this.token$.asObservable();
  }

  /** Get bare JWT (no "Bearer " prefix). */
  getJwt(): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    const t = localStorage.getItem('token');
    if (!t) return null;
    return t.startsWith('Bearer ') ? t.slice(7).trim() : t.trim();
  }

  /** Internal: store/remove token + notify observers. */
  private setToken(token: string | null) {
    if (!isPlatformBrowser(this.platformId)) return;
    if (token && token.trim().length) {
      const bare = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
      localStorage.setItem('token', bare);
      this.token$.next(bare);
    } else {
      localStorage.removeItem('token');
      this.token$.next(null);
    }
  }

  // ---------------- HTTP auth endpoints ----------------

  /** Get a local CAPTCHA from backend (image as data URL + id). */
  getCaptcha() {
    return this.http.get<{ id: string; imageDataUrl: string; width: number; height: number; ttlSeconds: number }>(
      `${this.api}/auth/captcha`
    );
  }

  /**
   * Login (auto-store token if API returns { token }).
   * Sends **local CAPTCHA** headers.
   */
  login(data: any, captchaId: string, captchaAnswer: string) {
    return this.http.post(`${this.api}/auth/login`, data, {
      headers: {
        'X-Captcha-Id': captchaId || '',
        'X-Captcha-Answer': (captchaAnswer || '').trim()
      }
    }).pipe(
      tap((res: any) => {
        const t = res?.token;
        if (t) this.setToken(t);
      })
    );
  }

  // If you store token manually in a component, call this:
  public storeTokenFromOutside(token: string) {
    this.setToken(token);
  }

  register(data: any) {
    return this.http.post(`${this.api}/admin/users/register`, data);
  }

  forgotPassword(email: string) {
    return this.http.post(`${this.api}/auth/forgot-password`, { email }, { responseType: 'text', observe: 'response' });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post(`${this.api}/auth/reset-password`, {}, {
      params: { token, newPassword },
      responseType: 'text'
    });
  }

  // Logout
  logout(showAlert = false) {
    this.setToken(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('role');
    }
    this.stopTimers();
    if (showAlert) alert('Session expired due to inactivity.');
    this.router.navigate(['/login']);
  }

  // Check Auth
  isAuthenticated(): boolean {
    if (isPlatformBrowser(this.platformId)) {
      return !!localStorage.getItem('token');
    }
    return false;
  }

  // Helpers: robust base64url decode
  private decodeJwtPayload(t: string | null): any {
    if (!t) return null;
    try {
      const payload = t.split('.')[1];
      const norm = payload.replace(/-/g, '+').replace(/_/g, '/');
      const pad = '==='.slice(0, (4 - (norm.length % 4)) % 4);
      return JSON.parse(atob(norm + pad));
    } catch {
      return null;
    }
  }

  // Get role from token
  getRole(): string {
    const payload = this.decodeJwtPayload(this.getJwt());
    return payload?.role || '';
  }

  // Get decoded token
  getDecodedToken(): any {
    return this.decodeJwtPayload(this.getJwt());
  }

  // Change password
  updatePassword(newPassword: string) {
    const jwt = this.getJwt();
    return this.http.post(`${this.api}/auth/changepassword`,
      { newPassword },
      {
        headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
        responseType: 'text'
      }
    );
  }

  // ---------------- SESSION TIMEOUT HANDLING ----------------

  initSessionTimeout(componentRef: any) {
    if (isPlatformBrowser(this.platformId)) {
      this.resetInactivity(componentRef);
      ['click', 'mousemove', 'keydown'].forEach(evt =>
        window.addEventListener(evt, () => this.resetInactivity(componentRef))
      );
    }
  }

  resetInactivity(componentRef: any) {
    clearTimeout(this.inactivityTimer);
    clearInterval(this.countdownTimer);
    this.showCountdownModal = false;

    this.inactivityTimer = setTimeout(() => {
      this.startCountdown(componentRef);
    }, this.timeoutDuration);
  }

  private startCountdown(componentRef: any) {
    this.showCountdownModal = true;
    this.countdownValue = this.countdownDuration;

    this.countdownTimer = setInterval(() => {
      this.countdownValue--;
      if (this.countdownValue <= 0) {
        this.logout(true);
        clearInterval(this.countdownTimer);
      }
      if (componentRef?.cd?.detectChanges) componentRef.cd.detectChanges();
    }, 1000);
  }

  stayLoggedIn(componentRef: any) {
    this.resetInactivity(componentRef);
  }

  stopTimers() {
    clearTimeout(this.inactivityTimer);
    clearInterval(this.countdownTimer);
    this.showCountdownModal = false;
  }
}


// import { inject, Injectable, Inject, PLATFORM_ID } from '@angular/core';
// import { HttpClient } from '@angular/common/http';
// import { Router } from '@angular/router';
// import { isPlatformBrowser } from '@angular/common';
// import { BehaviorSubject, Observable, tap } from 'rxjs';

// @Injectable({ providedIn: 'root' })
// export class AuthService {
//   private http = inject(HttpClient);
//   private router = inject(Router);
//   private api = 'http://localhost:8099/api';

//   // ---- session timeout (kept from your code) ----
//   private inactivityTimer: any;
//   private countdownTimer: any;
//   private timeoutDuration = 120000; // 1 min
//   private countdownDuration = 30;  // 30 sec warning
//   public countdownValue = this.countdownDuration;
//   public showCountdownModal = false;

//   // token observable
//   private token$ = new BehaviorSubject<string | null>(null);

//   constructor(@Inject(PLATFORM_ID) private platformId: Object) {
//     if (isPlatformBrowser(this.platformId)) {
//       const t = localStorage.getItem('token');
//       this.token$.next(t || null);
//     }
//   }

//   /** Expose token changes (for websocket auto-(re)connect). */
//   getToken$(): Observable<string | null> {
//     return this.token$.asObservable();
//   }

//   /** Get bare JWT (no "Bearer " prefix). */
//   getJwt(): string | null {
//     if (!isPlatformBrowser(this.platformId)) return null;  // Check if in browser
//     const t = localStorage.getItem('token');
//     if (!t) return null;
//     return t.startsWith('Bearer ') ? t.slice(7).trim() : t.trim();
//   }

//   /** Internal: store/remove token + notify observers. */
//   private setToken(token: string | null) {
//     if (!isPlatformBrowser(this.platformId)) return;  // Ensure we are in browser before accessing localStorage
//     if (token && token.trim().length) {
//       const bare = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
//       localStorage.setItem('token', bare);
//       this.token$.next(bare);
//     } else {
//       localStorage.removeItem('token');
//       this.token$.next(null);
//     }
//   }

//   // ---------------- HTTP auth endpoints ----------------

//   /** Get a local CAPTCHA from backend (image as data URL + id). */
//   getCaptcha() {
//     return this.http.get<{ id: string; imageDataUrl: string; width: number; height: number; ttlSeconds: number }>(
//       `${this.api}/auth/captcha`
//     );
//   }

//   /**
//    * Login (auto-store token if API returns { token }).
//    * Sends **local CAPTCHA** headers.
//    */
//   login(data: any, captchaId: string, captchaAnswer: string) {
//     return this.http.post(`${this.api}/auth/login`, data, {
//       headers: {
//         'X-Captcha-Id': captchaId || '',
//         'X-Captcha-Answer': (captchaAnswer || '').trim()
//       }
//     }).pipe(
//       tap((res: any) => {
//         const t = res?.token;
//         if (t) this.setToken(t);  // Store the token in localStorage
//       })
//     );
//   }

//   // If you store token manually in a component, call this:
//   public storeTokenFromOutside(token: string) {
//     this.setToken(token);
//   }

//   register(data: any) {
//     return this.http.post(`${this.api}/admin/users/register`, data);
//   }

//   forgotPassword(email: string) {
//     return this.http.post(`${this.api}/auth/forgot-password`, { email }, { responseType: 'text', observe: 'response' });
//   }

//   resetPassword(token: string, newPassword: string) {
//     return this.http.post(`${this.api}/auth/reset-password`, {}, {
//       params: { token, newPassword },
//       responseType: 'text'
//     });
//   }

//   // Logout
//   logout(showAlert = false) {
//     this.setToken(null);  // Remove token from localStorage
//     if (isPlatformBrowser(this.platformId)) {
//       localStorage.removeItem('role');
//     }
//     this.stopTimers();
//     if (showAlert) alert('Session expired due to inactivity.');
//     this.router.navigate(['/login']);
//   }

//   // Check Auth
//   isAuthenticated(): boolean {
//     if (isPlatformBrowser(this.platformId)) {
//       return !!localStorage.getItem('token');
//     }
//     return false;
//   }

//   // Helpers: robust base64url decode
//   private decodeJwtPayload(t: string | null): any {
//     if (!t) return null;
//     try {
//       const payload = t.split('.')[1];
//       const norm = payload.replace(/-/g, '+').replace(/_/g, '/');
//       const pad = '==='.slice(0, (4 - (norm.length % 4)) % 4);
//       return JSON.parse(atob(norm + pad));
//     } catch {
//       return null;
//     }
//   }

//   // Get role from token
//   getRole(): string {
//     const payload = this.decodeJwtPayload(this.getJwt());
//     return payload?.role || '';
//   }

//   // Get decoded token
//   getDecodedToken(): any {
//     return this.decodeJwtPayload(this.getJwt());
//   }

//   // Change password
//   updatePassword(newPassword: string) {
//     const jwt = this.getJwt();
//     return this.http.post(`${this.api}/auth/changepassword`,
//       { newPassword },
//       {
//         headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
//         responseType: 'text'
//       }
//     );
//   }

//   // ---------------- SESSION TIMEOUT HANDLING ----------------

//   initSessionTimeout(componentRef: any) {
//     if (isPlatformBrowser(this.platformId)) {
//       this.resetInactivity(componentRef);
//       ['click', 'mousemove', 'keydown'].forEach(evt =>
//         window.addEventListener(evt, () => this.resetInactivity(componentRef))
//       );
//     }
//   }

//   resetInactivity(componentRef: any) {
//     clearTimeout(this.inactivityTimer);
//     clearInterval(this.countdownTimer);
//     this.showCountdownModal = false;

//     this.inactivityTimer = setTimeout(() => {
//       this.startCountdown(componentRef);
//     }, this.timeoutDuration);
//   }

//   private startCountdown(componentRef: any) {
//     this.showCountdownModal = true;
//     this.countdownValue = this.countdownDuration;

//     this.countdownTimer = setInterval(() => {
//       this.countdownValue--;
//       if (this.countdownValue <= 0) {
//         this.logout(true);
//         clearInterval(this.countdownTimer);
//       }
//       if (componentRef?.cd?.detectChanges) componentRef.cd.detectChanges();
//     }, 1000);
//   }

//   stayLoggedIn(componentRef: any) {
//     this.resetInactivity(componentRef);
//   }

//   stopTimers() {
//     clearTimeout(this.inactivityTimer);
//     clearInterval(this.countdownTimer);
//     this.showCountdownModal = false;
//   }
// }
