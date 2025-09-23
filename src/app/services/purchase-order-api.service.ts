import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PurchaseOrderVM } from '../models/inventory/inventory.model';

const API_BASE = 'http://localhost:8099/api';

@Injectable({ providedIn: 'root' })
export class PurchaseOrderApiService {
  constructor(private http: HttpClient) {}

  confirmPayment(orderId: number): Observable<PurchaseOrderVM> {
    return this.http.post<PurchaseOrderVM>(`${API_BASE}/purchase-orders/${orderId}/confirm-payment`, {});
  }
}
