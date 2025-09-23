
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { LowStockAlert } from '../models/inventory/inventory.model';

const API_BASE = 'http://localhost:8099/api';

@Injectable({ providedIn: 'root' })
export class AlertsApiService {
  constructor(private http: HttpClient) {}

  /** Generic list (supports filters via query if your controller exposes them) */
  list(params?: { productId?: number; state?: string; acknowledged?: boolean }): Observable<LowStockAlert[]> {
    const query = new URLSearchParams();
    if (params?.productId != null) query.set('productId', String(params.productId));
    if (params?.state)             query.set('state', params.state);
    if (params?.acknowledged != null) query.set('acknowledged', String(params.acknowledged));
    const q = query.toString();
    return this.http.get<LowStockAlert[]>(`${API_BASE}/low-stock-alerts${q ? `?${q}` : ''}`);
  }

  /** Only active (NEW + not acknowledged) */
  listUnacked(): Observable<LowStockAlert[]> {
    return this.list({ state: 'NEW', acknowledged: false });
  }

  acknowledge(id: number) {
    return this.http.post(`${API_BASE}/low-stock-alerts/${id}/ack`, {});
  }

  /** Snooze for N hours or until ISO timestamp */
  snooze(id: number, hours?: number, untilISO?: string) {
    const body: any = {};
    if (hours && hours > 0) body.hours = hours;
    if (untilISO)          body.until = untilISO;
    if (!body.hours && !body.until) body.hours = 2;
    return this.http.post(`${API_BASE}/low-stock-alerts/${id}/snooze`, body);
  }

  /** Backstop recompute across all products */
  recompute() {
    return this.http.post(`${API_BASE}/low-stock-alerts/recompute`, {});
  }

  /** Force-check just one product (optional helper) */
  triggerForProduct(productId: number) {
    return this.http.post(`${API_BASE}/low-stock-alerts/trigger/${productId}`, {});
  }
}
