import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';

type PurchaseOrder = {
  id?: number;          // make optional
  poId?: number;        // backend alias
  orderId?: number;     // another alias
  orderType: string;
  status: string;
  paymentStatus: string;
  customerName?: string | null;
  supplierId?: number | null;
};

type DeliveryTracking = {
  id: number;
  trackingNumber?: string | null;
  shippedDate?: string | null;
  deliveredDate?: string | null;
  status: string;
};

@Component({
  selector: 'app-po-track',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './po-track.component.html',
  styleUrls: ['./po-track.component.css']
})
export class PoTrackComponent {
  query = '';
  loading = false;
  orders: PurchaseOrder[] = [];

  selected?: PurchaseOrder;
  timelineLoading = false;
  timeline: DeliveryTracking[] = [];

  private base = 'http://localhost:8099';

  constructor(private http: HttpClient) {}

  /** Resolve the PO id regardless of which property name the backend used */
  getId(po?: PurchaseOrder): number | undefined {
    if (!po) return undefined;
    return po.id ?? po.poId ?? po.orderId ?? undefined;
  }

  search() {
    this.loading = true;
    const params = new HttpParams().set('query', this.query || '');
    this.http.get<PurchaseOrder[]>(`${this.base}/api/internal/orders/search`, { params })
      .subscribe({
        next: r => this.orders = r || [],
        error: _ => this.orders = [],
        complete: () => this.loading = false
      });
  }

  select(po: PurchaseOrder) {
    this.selected = po;
    this.timeline = [];
    this.timelineLoading = true;

    const poId = this.getId(po);
    if (!poId) {
      console.warn('No PO id on row; skipping timeline call. Row=', po);
      this.timelineLoading = false;
      return;
    }

    this.http.get<DeliveryTracking[]>(`${this.base}/api/delivery-tracking/po/${poId}`)
      .subscribe({
        next: r => this.timeline = r || [],
        error: err => {
          console.error('Timeline error', err);
          this.timeline = [];
        },
        complete: () => this.timelineLoading = false
      });
  }
}
