import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

interface TrackResponse {
  orderId: number;
  orderStatus: string;
  paymentStatus: string;
  expectedDeliveryDate: string;
  orderDate: string;
}

@Component({
  selector: 'app-track-order',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './track-order.component.html',
  styleUrls: ['./track-order.component.css']
})
export class TrackOrderComponent implements OnInit {
  token!: string;
  loading = true;
  error: string | null = null;

  data: TrackResponse | null = null;
  downloading = false;

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token')!;
    if (!this.token) {
      this.error = 'Missing tracking token.';
      this.loading = false;
      return;
    }

    this.http.get<TrackResponse>(`http://localhost:8099/api/public/orders/track/${this.token}`)
      .subscribe({
        next: (res) => { this.data = res; this.loading = false; },
        error: (err) => {
          this.loading = false;
          if (err.status === 404) this.error = 'Invalid tracking link.';
          else if (err.status === 410) this.error = 'This tracking link has expired.';
          else this.error = 'Failed to load order status.';
        }
      });
  }

  downloadInvoice() {
    if (!this.token) return;
    this.downloading = true;
    this.http.get(`http://localhost:8099/api/public/orders/invoice/${this.token}`, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `invoice_${this.data?.orderId}.pdf`;
          a.click();
          window.URL.revokeObjectURL(url);
          this.downloading = false;
        },
        error: () => { this.downloading = false; alert('Failed to download invoice.'); }
      });
  }

  // simple visual step calc
  currentStep(): number {
    // map status to steps: CREATED -> 1, PROCESSING -> 2, SHIPPED -> 3, DELIVERED -> 4, CANCELLED -> 0
    const s = (this.data?.orderStatus || '').toUpperCase();
    if (s === 'DELIVERED') return 4;
    if (s === 'SHIPPED' || s === 'DISPATCHED') return 3;
    if (s === 'PROCESSING' || s === 'IN_PROGRESS' || s === 'APPROVED') return 2;
    if (s === 'CREATED') return 1;
    if (s === 'CANCELLED') return 0;
    return 1; // default
  }
}
