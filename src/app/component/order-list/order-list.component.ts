import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';

@Component({
  selector: 'app-view-all-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-list.component.html',
  styleUrls: ['./order-list.component.css']
})
export class OrderListComponent implements OnInit {
  orders: any[] = [];
  filteredOrders: any[] = [];
  selectedOrders: number[] = [];
  selectAllChecked: boolean = false;   // ✅ Track Select All state

  searchValue: string = '';
  startDate: string = '';
  endDate: string = '';
  loading: boolean = false;

  currentPage: number = 1;
  pageSize: number = 10;
  totalPages: number = 1;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadAllOrders();
  }

  getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  /** ✅ Load all orders */
  loadAllOrders(): void {
    this.loading = true;
    this.http.get<any[]>('http://localhost:8099/api/purchase-orders/all', {
      headers: this.getAuthHeaders()
    }).subscribe({
      next: (data) => {
        this.orders = data;
        this.applySearch();
        this.loading = false;
      },
      error: () => {
        alert('❌ Failed to load orders');
        this.loading = false;
      }
    });
  }

  /** ✅ Search filter */
  applySearch(): void {
    let filtered = this.orders;
    if (this.searchValue.trim()) {
      const search = this.searchValue.toLowerCase();
      filtered = filtered.filter(order =>
        order.customerName?.toLowerCase().includes(search) ||
        order.supplierName?.toLowerCase().includes(search) ||
        order.id.toString().includes(search)
      );
    }

    this.filteredOrders = filtered;
    this.totalPages = Math.ceil(filtered.length / this.pageSize);
    this.currentPage = 1;
    this.checkSelectAllStatus();
  }

  /** ✅ Date filter */
  applyFilter(): void {
    if (!this.startDate || !this.endDate) {
      alert('⚠ Select both start and end date');
      return;
    }

    const start = new Date(this.startDate);
    const end = new Date(this.endDate);

    this.filteredOrders = this.orders.filter(order => {
      const orderDate = new Date(order.orderDate);
      return orderDate >= start && orderDate <= end;
    });

    this.totalPages = Math.ceil(this.filteredOrders.length / this.pageSize);
    this.currentPage = 1;
    this.checkSelectAllStatus();
  }

  clearFilter(): void {
    this.startDate = '';
    this.endDate = '';
    this.applySearch();
  }

  /** ✅ Pagination */

   get paginationRange(): (number | string)[] {
  // Show all pages if total is small
  if (this.totalPages <= 5) {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  const delta = 1; // pages around current
  const range: number[] = [];
  const rangeWithDots: (number | string)[] = [];
  let last: number | undefined;

  for (let i = 1; i <= this.totalPages; i++) {
    if (i === 1 || i === this.totalPages || (i >= this.currentPage - delta && i <= this.currentPage + delta)) {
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


  // changePage(page: number): void {
  //   if (page >= 1 && page <= this.totalPages) {
  //     this.currentPage = page;
  //   }
  // }

  changePage(page: number | string): void {
  if (typeof page !== 'number') return; // ignore "..."
  if (page >= 1 && page <= this.totalPages) {
    this.currentPage = page;
  }
}


  get paginatedOrders(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredOrders.slice(start, start + this.pageSize);
  }

  /** ✅ Checkbox selection */
  toggleSelection(orderId: number, event: any): void {
    if (event.target.checked) {
      this.selectedOrders.push(orderId);
    } else {
      this.selectedOrders = this.selectedOrders.filter(id => id !== orderId);
    }
    this.checkSelectAllStatus();
  }

  isSelected(orderId: number): boolean {
    return this.selectedOrders.includes(orderId);
  }

  /** ✅ Select/Deselect All */
  toggleSelectAll(event: any): void {
    this.selectAllChecked = event.target.checked;
    if (this.selectAllChecked) {
      this.selectedOrders = this.filteredOrders.map(o => o.id);
    } else {
      this.selectedOrders = [];
    }
  }

  checkSelectAllStatus(): void {
    this.selectAllChecked = this.filteredOrders.length > 0 &&
                            this.filteredOrders.every(o => this.selectedOrders.includes(o.id));
  }

  /** ✅ Download all orders */
  downloadAll(type: 'pdf' | 'excel'): void {
    const url = `http://localhost:8099/api/reports/orders/${type}`;
    this.downloadFile(url, `orders.${type === 'pdf' ? 'pdf' : 'xlsx'}`);
  }

  /** ✅ Download selected orders */
  downloadSelected(type: 'pdf' | 'excel'): void {
    if (this.selectedOrders.length === 0) {
      alert('⚠ Please select at least one order');
      return;
    }

    const url = `http://localhost:8099/api/reports/orders/${type}/selected`;
    this.http.post(url, this.selectedOrders, {
      headers: this.getAuthHeaders(),
      responseType: 'blob'
    }).subscribe(blob => {
      this.triggerDownload(blob, `selected_orders.${type === 'pdf' ? 'pdf' : 'xlsx'}`);
    });
  }

  /** ✅ Download single order */
  downloadSingle(orderId: number, type: 'pdf' | 'excel'): void {
    const url = `http://localhost:8099/api/reports/orders/${orderId}/${type}`;
    this.downloadFile(url, `order_${orderId}.${type === 'pdf' ? 'pdf' : 'xlsx'}`);
  }

  /** ✅ File download helper */
  private downloadFile(url: string, filename: string): void {
    this.http.get(url, {
      headers: this.getAuthHeaders(),
      responseType: 'blob'
    }).subscribe(blob => this.triggerDownload(blob, filename));
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }
}
