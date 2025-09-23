
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AdminUserService {
  private adminApi = 'http://localhost:8099/api/admin/users';

  // 🔹 public (accessible to any logged-in user)
  private userApi  = 'http://localhost:8099/api/users';

  constructor(private http: HttpClient) {}

  // ---------- ADMIN endpoints (unchanged) ----------
  registerUser(data: any): Observable<any> {
    return this.http.post(`${this.adminApi}/register`, data);
  }

  getAllUsers(): Observable<any[]> {
    return this.http.get<any[]>(this.adminApi);
  }

  lockUser(userId: number, lock: boolean): Observable<any> {
    return this.http.put(`${this.adminApi}/${userId}/lock?lock=${lock}`, {});
  }

  deleteUser(userId: number): Observable<any> {
    return this.http.delete(`${this.adminApi}/${userId}`);
  }

  updateUser(userId: number, payload: any): Observable<any> {
    return this.http.put(`${this.adminApi}/${userId}`, payload);
  }

  // ---------- PUBLIC helpers (NEW) ----------
  /** Current logged-in user's profile (email, role, profileImg, …) */
  getMyProfile(): Observable<any> {
    return this.http.get<any>(`${this.userApi}/me`);
  }

  /** Optional: fetch by email if you expose it publicly */
  getByEmail(email: string): Observable<any> {
    return this.http.get<any>(`${this.userApi}/by-email`, { params: { email } });
  }

  /** Public image endpoint (no /admin/ in the path) */
  // AdminUserService
getPublicImageUrl(filename: string) {
  return `http://localhost:8099/api/admin/users/image?filename=${encodeURIComponent(filename)}`;
}

}
