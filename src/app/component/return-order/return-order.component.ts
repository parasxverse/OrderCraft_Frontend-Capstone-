import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { HttpClientModule } from '@angular/common/http';

@Component({
  selector: 'app-return-order',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  templateUrl: './return-order.component.html',
  styleUrls: ['./return-order.component.css']
})
export class ReturnOrderComponent {
  purchaseOrderId: number | null = null;
  orderItems: any[] = [];
  selectedItems: any[] = [];

  // 🆕 Order Summary Fields
  customerName: string = '';
  orderDate: string = '';
  totalItems: number = 0;

  returnReason: string = '';
  errorMessage: string = '';
  successMessage: string = '';

  constructor(private http: HttpClient) {}

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getAuthHeaders() {
    const token = this.getToken();
    return {
      headers: {
        Authorization: `Bearer ${token}`
      }
    };
  }

  onPurchaseOrderIdBlur(): void {
    if (!this.purchaseOrderId) return;

    this.http.get<any>(
      `http://localhost:8099/api/purchase-orders/${this.purchaseOrderId}`,
      this.getAuthHeaders()
    ).subscribe({
      next: (data: any) => {
        if (data.orderType !== 'CUSTOMER') {
          this.errorMessage = 'Only CUSTOMER orders are eligible for returns.';
          this.orderItems = [];
          this.customerName = '';
          this.orderDate = '';
          this.totalItems = 0;
          return;
        }

        this.orderItems = (data.items || []).map((item: any) => ({
          ...item,
          isSelected: false,
          returnQuantity: item.quantity,
          conditionNote: ''
        }));

        // 🧾 Summary
        this.customerName = data.customerName || '';
        this.orderDate = data.orderDate || '';
        this.totalItems = this.orderItems.length;

        this.selectedItems = [];
        this.errorMessage = '';
      },
      error: () => {
        this.orderItems = [];
        this.errorMessage = 'Failed to fetch order items. Please check the Order ID.';
        this.customerName = '';
        this.orderDate = '';
        this.totalItems = 0;
      }
    });
  }

  toggleItemSelection(item: any): void {
    item.isSelected = !item.isSelected;
    this.selectedItems = this.orderItems.filter(i => i.isSelected);
  }

  submitForm(): void {
    const token = this.getToken();
    const userId = this.extractUserIdFromToken(token);

    if (!this.purchaseOrderId || !this.returnReason || !userId || !this.selectedItems.length) {
      this.errorMessage = 'Please fill all required fields and select at least one product.';
      this.successMessage = '';
      return;
    }

    const invalidItems = this.selectedItems.filter(item =>
      !item.conditionNote || item.returnQuantity <= 0 || item.returnQuantity > item.quantity
    );

    if (invalidItems.length) {
      this.errorMessage = 'Please ensure valid return quantity and condition note for each selected item.';
      return;
    }

    const payload = {
      purchaseOrderId: this.purchaseOrderId,
      returnedByUserId: userId,
      returnReason: this.returnReason,
      status: 'Pending',
      returnDate: new Date().toISOString(),
      items: this.selectedItems.map(item => ({
        purchaseOrderItemId: item.purchaseOrderItemId,
        productId: item.productId,
        quantity: item.returnQuantity,
        conditionNote: item.conditionNote
      }))
    };

    this.http.post<any>(
      'http://localhost:8099/api/return-orders',
      payload,
      this.getAuthHeaders()
    ).subscribe({
      next: (res: any) => {
        this.successMessage = res.message || 'Return order submitted successfully.';
        this.errorMessage = '';
        this.resetForm();
      },
      error: () => {
        this.successMessage = '';
        this.errorMessage = 'Failed to submit return order.';
      }
    });
  }

  extractUserIdFromToken(token: string | null): number | null {
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return +payload.userId || null;
    } catch {
      return null;
    }
  }

  resetForm(): void {
    this.purchaseOrderId = null;
    this.orderItems = [];
    this.selectedItems = [];
    this.returnReason = '';
    this.customerName = '';
    this.orderDate = '';
    this.totalItems = 0;
  }
}
