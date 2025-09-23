
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PurchaseOrder } from '../models/purchase-order/purchase-order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private api = 'http://localhost:8099/api';

  constructor(private http: HttpClient) {}

  // ── existing methods ───────────────────────────────────────────────────────────
  createOrder(order: PurchaseOrder): Observable<any> {
    return this.http.post(`${this.api}/orders/create`, order);
  }

  updateOrder(orderId: number, order: Partial<PurchaseOrder>): Observable<any> {
    return this.http.put(`${this.api}/orders/update/${orderId}`, order);
  }

  cancelOrder(orderId: number): Observable<any> {
    return this.http.delete(`${this.api}/orders/cancel/${orderId}`);
  }

  getOrders(): Observable<PurchaseOrder[]> {
    return this.http.get<PurchaseOrder[]>(`${this.api}/orders`);
  }

  downloadPdf(): Observable<Blob> {
    return this.http.get(`${this.api}/reports/orders/pdf`, { responseType: 'blob' });
  }

  downloadExcel(): Observable<Blob> {
    return this.http.get(`${this.api}/reports/orders/excel`, { responseType: 'blob' });
  }

  // ── NEW: used by the KPI cards on the Procurement dashboard ────────────────────
  /** Matches your backend controller: GET /api/purchase-orders/all */
  getAllPurchaseOrders(): Observable<PurchaseOrder[]> {
    return this.http.get<PurchaseOrder[]>(`${this.api}/purchase-orders/all`);
  }
getTotalRevenue(params?: { start?: string; end?: string }) {
  let httpParams = new HttpParams();
  if (params?.start) httpParams = httpParams.set('start', params.start);
  if (params?.end)   httpParams = httpParams.set('end', params.end);
  return this.http.get<{ totalRevenue: number; currency: string }>(
    `${this.api}/reports/movements/revenue`,
    { params: httpParams }
  );
}

}
