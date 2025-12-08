import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PurchaseOrder } from '../models/purchase-order/purchase-order.model';

export interface OrderFulfillmentSummary {
  total: number;
  pending: number;
  fulfilled: number;
  overdue: number;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private api = 'http://localhost:8099/api';

  constructor(private http: HttpClient) {}

  // ──────────────────────── ORDER CRUD ───────────────────────────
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

  // ──────────────────────── EXPORT PDF ───────────────────────────
  downloadPdf(params?: { search?: string; from?: string; to?: string }): Observable<Blob> {
    let httpParams = new HttpParams();

    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.from)   httpParams = httpParams.set('from', params.from);
    if (params?.to)     httpParams = httpParams.set('to', params.to);

    return this.http.get(`${this.api}/reports/orders/pdf`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  // ──────────────────────── EXPORT EXCEL ───────────────────────────
  downloadExcel(params?: { search?: string; from?: string; to?: string }): Observable<Blob> {
    let httpParams = new HttpParams();

    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.from)   httpParams = httpParams.set('from', params.from);
    if (params?.to)     httpParams = httpParams.set('to', params.to);

    return this.http.get(`${this.api}/reports/orders/excel`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  // ──────────────────────── KPI DATA ───────────────────────────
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

  // ──────────────────────── NEW: FULFILLMENT SUMMARY ───────────────────────────

  /**
   * GET: /api/reports/orders/fulfillment?from=&to=&search=
   */
  getOrderFulfillmentSummary(params?: { from?: string; to?: string; search?: string }) {
    let httpParams = new HttpParams();

    if (params?.from)   httpParams = httpParams.set('from', params.from);
    if (params?.to)     httpParams = httpParams.set('to', params.to);
    if (params?.search) httpParams = httpParams.set('search', params.search);

    return this.http.get<OrderFulfillmentSummary>(
      `${this.api}/reports/orders/fulfillment`,
      { params: httpParams }
    );
  }

  /**
   * GET: /api/reports/orders/fulfillment/excel
   */
  downloadOrderFulfillmentExcel(params?: { from?: string; to?: string; search?: string }): Observable<Blob> {
    let httpParams = new HttpParams();

    if (params?.from)   httpParams = httpParams.set('from', params.from);
    if (params?.to)     httpParams = httpParams.set('to', params.to);
    if (params?.search) httpParams = httpParams.set('search', params.search);

    return this.http.get(
      `${this.api}/reports/orders/fulfillment/excel`,
      {
        params: httpParams,
        responseType: 'blob',
      }
    );
  }
}
