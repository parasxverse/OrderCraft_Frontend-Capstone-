import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { debounceTime, Subject } from 'rxjs';

@Component({
  selector: 'app-cancel-order',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-cancel.component.html',
  styleUrls: ['./order-cancel.component.css']
})
export class OrderCancelComponent implements OnInit {
  searchValue: string = '';
  orders: any[] = [];
  selectedOrder: any = null;
  currentPage: number = 1;
  pageSize: number = 10;
  totalPages: number = 1;
  showPagination: boolean = false;

  private searchSubject = new Subject<string>();

  constructor(private http: HttpClient) {
    this.searchSubject.pipe(debounceTime(400)).subscribe((query) => {
      this.currentPage = 1;
      if (query.trim()) {
        this.searchOrder(query, 0);
      } else {
        this.loadOrders(0);
      }
    });
  }

  ngOnInit() {
    this.loadOrders(0);
  }

  getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadOrders(page: number = 0) {
    this.http.get<any>(
      `http://localhost:8099/api/purchase-orders/search?page=${page}&size=${this.pageSize}`,
      { headers: this.getAuthHeaders() }
    ).subscribe(res => {
      this.orders = res.orders || [];
      this.totalPages = res.totalPages || 1;
      this.currentPage = page + 1;
      this.showPagination = this.orders.length > 0 && this.totalPages > 1;
    });
  }

  searchOrder(query: string, page: number = 0) {
    this.http.get<any>(
      `http://localhost:8099/api/purchase-orders/search?q=${encodeURIComponent(query)}&page=${page}&size=${this.pageSize}`,
      { headers: this.getAuthHeaders() }
    ).subscribe(res => {
      this.orders = res.orders || [];
      this.totalPages = res.totalPages || 1;
      this.currentPage = page + 1;
      this.showPagination = this.orders.length > 0 && this.totalPages > 1;
    });
  }

  onSearchChange(value: string) {
    this.searchSubject.next(value);
  }

  // changePage(page: number) {
  //   if (page >= 1 && page <= this.totalPages) {
  //     if (this.searchValue.trim()) {
  //       this.searchOrder(this.searchValue, page - 1);
  //     } else {
  //       this.loadOrders(page - 1);
  //     }
  //   }
  // }

  /** ✅ Select and view order */
  viewOrder(order: any) {
    this.selectedOrder = { ...order };
  }

  /** ✅ Cancel selected order */
  confirmCancel() {
    if (!this.selectedOrder) return;
    if (!confirm(`Are you sure you want to cancel Order #${this.selectedOrder.id}?`)) return;

    this.http.put(
      `http://localhost:8099/api/purchase-orders/cancel/${this.selectedOrder.id}`,
      {},
      {
        headers: this.getAuthHeaders(),
        responseType: 'text' as 'json'
      }
    ).subscribe({
      next: (res: any) => {
        alert(res);
        this.selectedOrder = null;
        if (this.searchValue.trim()) {
          this.searchOrder(this.searchValue, this.currentPage - 1);
        } else {
          this.loadOrders(this.currentPage - 1);
        }
      },
      error: () => alert('❌ Failed to cancel order')
    });
  }

  /** ✅ Calculate total cost */
  calculateTotal(): number {
    return this.selectedOrder?.items?.reduce((sum: number, item: any) => sum + (item.cost || 0), 0) || 0;
  }

get paginationRange(): (number | string)[] {
  // Show all pages if only a few
  if (this.totalPages <= 5) {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  const delta = 1; // pages around current
  const range: number[] = [];
  const rangeWithDots: (number | string)[] = [];
  let last: number | undefined;

  for (let i = 1; i <= this.totalPages; i++) {
    if (
      i === 1 ||
      i === this.totalPages ||
      (i >= this.currentPage - delta && i <= this.currentPage + delta)
    ) {
      range.push(i);
    }
  }

  for (let page of range) {
    if (last !== undefined) {
      if (page - last === 2) {
        rangeWithDots.push(last + 1);
      } else if (page - last > 2) {
        rangeWithDots.push('...');
      }
    }
    rangeWithDots.push(page);
    last = page;
  }

  return rangeWithDots;
}

changePage(page: number | string) {
  if (typeof page !== 'number') return; // ignore "..."
  if (page >= 1 && page <= this.totalPages) {
    if (this.searchValue.trim()) {
      this.searchOrder(this.searchValue, page - 1);
    } else {
      this.loadOrders(page - 1);
    }
  }
}



}
