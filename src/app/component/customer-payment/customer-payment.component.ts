import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';

interface PurchaseOrderItem {
  cost: number;
  productName?: string;
  rawMaterialName?: string;
  quantity: number;
  unitPrice?: number;
}

interface PurchaseOrder {
  id: number;
  customerName?: string;
  paymentStatus: string;
  items: PurchaseOrderItem[];
}

@Component({
  selector: 'app-customer-payment',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './customer-payment.component.html',
  styleUrls: ['./customer-payment.component.css']
})
export class CustomerPaymentComponent implements OnInit {
  orderId!: number;
  order: PurchaseOrder | null = null;

  isLoading = true;
  paymentFailed = false;

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Be tolerant of either :orderId or :id in the route
    const idFromOrderId = this.route.snapshot.paramMap.get('orderId');
    const idFromId = this.route.snapshot.paramMap.get('id');
    this.orderId = Number(idFromOrderId ?? idFromId);

    if (this.orderId) {
      this.loadOrder();
    } else {
      this.isLoading = false;
      this.paymentFailed = true;
      console.error('Missing route param: orderId');
    }
  }

  private loadOrder() {
    this.isLoading = true;
    this.paymentFailed = false;

    this.http
      .get<PurchaseOrder>(`http://localhost:8099/api/purchase-orders/${this.orderId}`)
      .subscribe({
        next: (data) => {
          this.order = data;
          this.isLoading = false;
        },
        error: (err) => {
          console.error('loadOrder failed', err);
          this.paymentFailed = true;
          this.isLoading = false;
        }
      });
  }

  getTotalAmount(): number {
    return this.order?.items?.reduce((sum, i) => sum + (i.cost || 0), 0) || 0;
  }

  /** Redirect to Payment Gateway */
  payNow() {
    this.router.navigate(['/payment-gateway'], {
      queryParams: { orderId: this.orderId, amount: this.getTotalAmount() }
    });
  }

  downloadInvoice() {
    this.http
      .get(`http://localhost:8099/api/invoice/download/${this.orderId}`, {
        responseType: 'blob'
      })
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `invoice_${this.orderId}.pdf`;
          a.click();
          window.URL.revokeObjectURL(url);
        },
        error: (err) => {
          console.error('Invoice download failed', err);
          alert('Could not download invoice.');
        }
      });
  }
}
