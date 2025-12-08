import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { debounceTime, Subject } from 'rxjs';

@Component({
  selector: 'app-order-update',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-update.component.html',
  styleUrls: ['./order-update.component.css']
})
export class UpdateOrderComponent implements OnInit {

  searchValue: string = '';
  orders: any[] = [];
  selectedOrder: any = null;
  isEditMode = false;

  productNames: string[] = [];
  rawMaterialNames: string[] = [];

  currentPage = 1;
  pageSize = 10;
  totalPages = 1;
  showPagination = false;

  private searchSubject = new Subject<string>();

  constructor(private http: HttpClient) {
    this.searchSubject.pipe(debounceTime(400)).subscribe(query => {
      this.currentPage = 1;
      query.trim()
        ? this.searchOrder(query, 0)
        : this.loadOrders(0);
    });
  }

  ngOnInit() {
    this.loadOrders(0);
    this.loadDropdownData();
  }

  getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  // ---------------- LOAD DROPDOWNS ----------------
  loadDropdownData() {
    this.http.get<string[]>(`http://localhost:8099/api/purchase-orders/products/names`,
      { headers: this.getAuthHeaders() }
    ).subscribe(data => this.productNames = data);

    this.http.get<string[]>(`http://localhost:8099/api/purchase-orders/raw-materials/names`,
      { headers: this.getAuthHeaders() }
    ).subscribe(data => this.rawMaterialNames = data);
  }

  // ---------------- LOAD ORDERS ----------------
  loadOrders(page: number = 0) {
    this.http.get<any>(`http://localhost:8099/api/purchase-orders/search?page=${page}&size=${this.pageSize}`,
      { headers: this.getAuthHeaders() }
    ).subscribe({
      next: (res) => {

        // FIX: remove rows where id is missing
        this.orders = (res.orders || []).filter((o: any) => o.id != null);

        this.totalPages = res.totalPages || 1;
        this.currentPage = page + 1;
        this.showPagination = this.orders.length > 0 && this.totalPages > 1;
      },
      error: () => alert('❌ Failed to load orders')
    });
  }

  // ---------------- SEARCH ORDERS ----------------
  searchOrder(query: string, page: number = 0) {
    this.http.get<any>(
      `http://localhost:8099/api/purchase-orders/search?q=${encodeURIComponent(query)}&page=${page}&size=${this.pageSize}`,
      { headers: this.getAuthHeaders() }
    ).subscribe({
      next: (res) => {

        // FIX: remove rows where id is missing
        this.orders = (res.orders || []).filter((o: any) => o.id != null);

        this.totalPages = res.totalPages || 1;
        this.currentPage = page + 1;
        this.showPagination = this.orders.length > 0 && this.totalPages > 1;
      },
      error: () => alert('❌ Search failed')
    });
  }

  onSearchChange(value: string) {
    this.searchSubject.next(value);
  }

  // ---------------- SELECT ORDER ----------------
  selectOrder(order: any) {

    console.log("Selected row:", order);

    const id = order.id;

    if (!id) {
      alert("❌ ERROR: Order has no ID. Backend returned invalid row.");
      return;
    }

    this.http.get<any>(`http://localhost:8099/api/purchase-orders/${id}`, {
      headers: this.getAuthHeaders()
    }).subscribe({
      next: (fullOrder) => {
        this.selectedOrder = fullOrder;
        this.isEditMode = false;

        if (fullOrder.orderType === 'SUPPLIER') {
          this.fetchRawMaterialsBySupplier();
        }

        if (this.selectedOrder?.items) {
          this.selectedOrder.items.forEach((item: any, index: number) => {
            if (this.selectedOrder.orderType === 'CUSTOMER' && item.productName) {
              this.onProductChange(index);
            }
            if (this.selectedOrder.orderType === 'SUPPLIER' && item.rawMaterialName) {
              this.onRawMaterialChange(index);
            }
          });
        }
      },
      error: () => alert('❌ Failed to load order details')
    });
  }

  // ---------------- SUPPLIER RAW MATERIALS ----------------
  fetchRawMaterialsBySupplier(): void {
    const supplierId = this.selectedOrder?.supplierId;
    if (!supplierId) return;

    this.http.get<string[]>(`http://localhost:8099/api/raw-materials/names/by-supplier/${supplierId}`,
      { headers: this.getAuthHeaders() }
    ).subscribe({
      next: (materials) => this.rawMaterialNames = materials,
      error: () => this.rawMaterialNames = []
    });
  }

  resetSelectedOrder() {
    this.selectedOrder = null;
    this.isEditMode = false;
  }

  toggleEdit() {
    this.isEditMode = !this.isEditMode;
  }

  // ---------------- ITEM CALCULATIONS ----------------
  onQuantityChange(i: number) {
    const item = this.selectedOrder.items[i];
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    item.cost = qty * price;
  }

  onProductChange(i: number) {
    const item = this.selectedOrder.items[i];
    if (!item.productName) return;

    this.http.get<number>(`http://localhost:8099/api/purchase-orders/product/price/${item.productName}`,
      { headers: this.getAuthHeaders() }
    ).subscribe(price => {
      item.unitPrice = price || 0;
      this.onQuantityChange(i);
    });
  }

  onRawMaterialChange(i: number) {
    const item = this.selectedOrder.items[i];
    if (!item.rawMaterialName) return;

    this.http.get<number>(`http://localhost:8099/api/purchase-orders/raw-material/price/${item.rawMaterialName}`,
      { headers: this.getAuthHeaders() }
    ).subscribe(price => {
      item.unitPrice = price || 0;
      this.onQuantityChange(i);
    });
  }

  addItem() {
    if (!this.selectedOrder.items) this.selectedOrder.items = [];
    this.selectedOrder.items.push({
      productName: '',
      rawMaterialName: '',
      quantity: 1,
      unitPrice: 0,
      cost: 0
    });
  }

  removeItem(index: number) {
    this.selectedOrder.items.splice(index, 1);
  }

  calculateTotal(): number {
    return this.selectedOrder?.items?.reduce((sum: number, item: any) =>
      sum + (item.cost || 0), 0
    ) || 0;
  }

  // ---------------- UPDATE ORDER ----------------
  updateOrder() {
    if (!this.selectedOrder?.id) return;

    const dto = {
      id: this.selectedOrder.id,
      orderType: this.selectedOrder.orderType,
      customerName: this.selectedOrder.customerName,
      customerEmail: this.selectedOrder.customerEmail,
      customerMobile: this.selectedOrder.customerMobile,
      customerAddress: this.selectedOrder.customerAddress,
      supplierId: this.selectedOrder.supplierId || null,
      expectedDeliveryDate: this.formatDate(this.selectedOrder.expectedDeliveryDate),
      status: this.selectedOrder.status,
      items: this.selectedOrder.items.map((item: any) => ({
        productName: item.productName || null,
        rawMaterialName: item.rawMaterialName || null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        cost: item.cost
      }))
    };

    this.http.put(
      `http://localhost:8099/api/purchase-orders/${this.selectedOrder.id}`,
      dto,
      { headers: this.getAuthHeaders() }
    ).subscribe({
      next: () => {
        alert('✅ Order updated successfully');
        this.isEditMode = false;
        this.resetSelectedOrder();
        this.loadOrders(this.currentPage - 1);
      },
      error: () => alert('❌ Failed to update order'),
    });
  }

  formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  // ---------------- INVOICE ----------------
  downloadInvoice(poId: number) {
    this.http.get(
      `http://localhost:8099/api/purchase-orders/invoice/${poId}`,
      { headers: this.getAuthHeaders(), responseType: 'blob' }
    ).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice_${poId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    });
  }

  // ---------------- PAGINATION ----------------
  get paginationRange(): (number | string)[] {
    if (this.totalPages <= 5) {
      return Array.from({ length: this.totalPages }, (_, i) => i + 1);
    }

    const delta = 1;
    const range: number[] = [];
    const rangeWithDots: (number | string)[] = [];
    let last: number | undefined;

    for (let i = 1; i <= this.totalPages; i++) {
      if (
        i === 1 || i === this.totalPages ||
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
    if (typeof page !== 'number') return;

    if (page >= 1 && page <= this.totalPages) {
      this.searchValue.trim()
        ? this.searchOrder(this.searchValue, page - 1)
        : this.loadOrders(page - 1);
    }
  }
}
