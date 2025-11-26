// import { Component, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule, NgForm } from '@angular/forms';
// import { HttpClient } from '@angular/common/http';
// import { RouterModule } from '@angular/router';

// interface OrderItem {
//   productName: string;
//   quantity: number;
//   cost: number;
//   unitPrice?: number;
// }

// interface RawMaterialItem {
//   rawMaterialName: string;
//   quantity: number;
//   cost: number;
//   unitPrice?: number;
// }

// interface OrderResponse {
//   poId: number;
//   status: string;
//   orderDate: string;
//   expectedDeliveryDate: string;
//   orderType?: string;
//   customerName?: string;
//   customerEmail?: string;
//   customerMobile?: string;
//   customerAddress?: string;
//   supplierId?: number;
//   paymentStatus?: string;
//   items: any[];
//   totalCost?: number;
// }

// @Component({
//   selector: 'app-order-create',
//   standalone: true,
//   imports: [CommonModule, FormsModule, RouterModule],
//   templateUrl: './order-create.component.html',
//   styleUrls: ['./order-create.component.css']
// })
// export class OrderCreateComponent implements OnInit {
//   orderType: 'CUSTOMER' | 'SUPPLIER' = 'CUSTOMER';

//   customerName = '';
//   customerEmail = '';
//   customerMobile = '';
//   customerAddress = '';

//   supplierId: number | null = null;
//   supplierName = '';

//   expectedDeliveryDate = '';
//   status = 'CREATED';

//   items: OrderItem[] = [{ productName: '', quantity: 1, cost: 0 }];
//   rawMaterials: RawMaterialItem[] = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
//   productNames: string[] = [];
//   rawMaterialNames: string[] = [];

//   orderResponse: OrderResponse | null = null;

//   // Email regex: strict validation
//   emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

//   constructor(private http: HttpClient) {}

//   ngOnInit() {
//     this.http.get<string[]>('http://localhost:8099/api/purchase-orders/products/names')
//       .subscribe({ next: (names) => (this.productNames = names) });

//     this.http.get<string[]>('http://localhost:8099/api/purchase-orders/raw-materials/names')
//       .subscribe({ next: (names) => (this.rawMaterialNames = names) });
//   }

//   fetchSupplierName(): void {
//   if (!this.supplierId) {
//     this.supplierName = '';
//     this.rawMaterialNames = [];
//     this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
//     return;
//   }

//   // Fetch supplier name
//   this.http.get(`http://localhost:8099/api/suppliers/${this.supplierId}/name`, { responseType: 'text' })
//     .subscribe({
//       next: (name: string) => this.supplierName = name,
//       error: () => this.supplierName = '',
//     });

//   // Fetch raw materials by supplier
//   this.http.get<string[]>(`http://localhost:8099/api/raw-materials/names/by-supplier/${this.supplierId}`)
//     .subscribe({
//       next: (names) => {
//         this.rawMaterialNames = names;
//         this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }]; // reset UI
//       },
//       error: () => {
//         this.rawMaterialNames = [];
//         this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
//       }
//     });
// }


//   // fetchSupplierName(): void {
//   //   if (!this.supplierId) { this.supplierName = ''; return; }
//   //   this.http.get(`http://localhost:8099/api/suppliers/${this.supplierId}/name`, { responseType: 'text' })
//   //     .subscribe({
//   //       next: (name: string) => this.supplierName = name,
//   //       error: () => this.supplierName = '',
//   //     });
//   // }

//   // fetchCustomerByEmail(): void {
//   //   const email = this.customerEmail?.trim();
//   //   if (!email || !this.emailPattern.test(email)) return;

//   //   this.http.get<any>(`http://localhost:8099/api/customers/by-email/${email}`).subscribe({
//   //     next: (customer) => {
//   //       this.customerName = customer.name;
//   //       this.customerMobile = customer.mobile;
//   //       this.customerAddress = customer.address;
//   //     },
//   //     error: () => {
//   //       this.customerName = '';
//   //       this.customerMobile = '';
//   //       this.customerAddress = '';
//   //     }
//   //   });
//   // }


//   fetchCustomerByEmail(): void {
//   const email = this.customerEmail?.trim();
//   if (!email || !this.emailPattern.test(email)) return;

//   this.http.get<any>(`http://localhost:8099/api/customers/by-email/${email}`).subscribe({
//     next: (customer) => {
//       this.customerName = customer.name;
//       this.customerMobile = customer.mobile;
//       this.customerAddress = customer.address;
//     },
//     error: () => {
//       // ❌ DO NOT reset user-entered fields
//       // ✅ Optionally, show message or set a flag (as shown earlier)
//     }
//   });
// }


//   addItem() { this.items.push({ productName: '', quantity: 1, cost: 0 }); }
//   removeItem(index: number) { this.items.splice(index, 1); }

//   addRawMaterial() { this.rawMaterials.push({ rawMaterialName: '', quantity: 1, cost: 0 }); }
//   removeRawMaterial(index: number) { this.rawMaterials.splice(index, 1); }

//   fetchProductDetails(index: number): void {
//     const item = this.items[index];
//     if (!item.productName) return;
//     this.http.get<number>(`http://localhost:8099/api/purchase-orders/product/price/${item.productName}`)
//       .subscribe(unitPrice => {
//         item.unitPrice = unitPrice;
//         item.cost = unitPrice * item.quantity;
//       });
//   }

//   fetchRawMaterialDetails(index: number): void {
//     const item = this.rawMaterials[index];
//     if (!item.rawMaterialName) return;
//     this.http.get<number>(`http://localhost:8099/api/purchase-orders/raw-material/price/${item.rawMaterialName}`)
//       .subscribe(unitPrice => {
//         item.unitPrice = unitPrice;
//         item.cost = unitPrice * item.quantity;
//       });
//   }

//   calculateTotal(): number {
//     return this.orderType === 'CUSTOMER'
//       ? this.items.reduce((acc, item) => acc + (item.cost || 0), 0)
//       : this.rawMaterials.reduce((acc, item) => acc + (item.cost || 0), 0);
//   }

//   submitOrder(orderForm?: NgForm) {
//     if (orderForm && orderForm.invalid) {
//       alert('❌ Please fill all required fields correctly.');
//       return;
//     }

//     const payload: any = {
//       orderType: this.orderType,
//       expectedDeliveryDate: this.expectedDeliveryDate,
//       status: this.status,
//     };

//     if (this.orderType === 'CUSTOMER') {
//       payload.items = this.items
//         .filter(i => i.productName.trim() !== '')
//         .map(i => ({ ...i }));

//       Object.assign(payload, {
//         customerName: this.customerName,
//         customerEmail: this.customerEmail,
//         customerMobile: this.customerMobile,
//         customerAddress: this.customerAddress,
//       });
//     } else {
//       payload.items = this.rawMaterials
//         .filter(i => i.rawMaterialName.trim() !== '')
//         .map(i => ({ ...i }));

//       payload.supplierId = this.supplierId;
//     }

//     this.http.post<OrderResponse>('http://localhost:8099/api/purchase-orders/create', payload).subscribe({
//       next: (res) => {
//         res.totalCost = this.calculateTotal();
//         this.orderResponse = res;
//       },
//       error: () => alert('❌ Order submission failed.'),
//     });
//   }

//   downloadInvoice(orderId: number | undefined) {
//     if (!orderId) return;
//     this.http.get(`http://localhost:8099/api/purchase-orders/invoice/${orderId}`, { responseType: 'blob' })
//       .subscribe(blob => {
//         const url = window.URL.createObjectURL(blob);
//         const a = document.createElement('a');
//         a.href = url;
//         a.download = `invoice_${orderId}.pdf`;
//         a.click();
//         window.URL.revokeObjectURL(url);
//       });
//   }

//   resetForm() {
//     this.customerName = '';
//     this.customerEmail = '';
//     this.customerMobile = '';
//     this.customerAddress = '';
//     this.supplierId = null;
//     this.supplierName = '';
//     this.expectedDeliveryDate = '';
//     this.status = 'CREATED';
//     this.items = [{ productName: '', quantity: 1, cost: 0 }];
//     this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
//     this.orderResponse = null;
//   }
// }


import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';

interface OrderItem {
  productName: string;
  quantity: number;
  cost: number;
  unitPrice?: number;
}

interface RawMaterialItem {
  rawMaterialName: string;
  quantity: number;
  cost: number;
  unitPrice?: number;
}

interface OrderResponse {
  poId: number;
  status: string;
  orderDate: string;
  expectedDeliveryDate: string;
  orderType?: string;
  customerName?: string;
  customerEmail?: string;
  customerMobile?: string;
  customerAddress?: string;
  supplierId?: number;
  paymentStatus?: string;
  items: any[];
  totalCost?: number;
}

interface Supplier {
  supplierId: number;
  name: string;
}

@Component({
  selector: 'app-order-create',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './order-create.component.html',
  styleUrls: ['./order-create.component.css']
})
export class OrderCreateComponent implements OnInit {
  orderType: 'CUSTOMER' | 'SUPPLIER' = 'CUSTOMER';

  customerName = '';
  customerEmail = '';
  customerMobile = '';
  customerAddress = '';

  supplierId: number | null = null;
  supplierName = '';
  suppliers: Supplier[] = []; // ✅ dropdown list

  expectedDeliveryDate = '';
  status = 'CREATED';

  items: OrderItem[] = [{ productName: '', quantity: 1, cost: 0 }];
  rawMaterials: RawMaterialItem[] = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
  productNames: string[] = [];
  rawMaterialNames: string[] = [];

  orderResponse: OrderResponse | null = null;

  emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.http.get<string[]>('http://localhost:8099/api/purchase-orders/products/names')
      .subscribe({ next: (names) => (this.productNames = names) });

    this.http.get<string[]>('http://localhost:8099/api/purchase-orders/raw-materials/names')
      .subscribe({ next: (names) => (this.rawMaterialNames = names) });

    // ✅ fetch suppliers for dropdown
    this.http.get<any>('http://localhost:8099/api/suppliers')
  .subscribe({
    next: (response) => this.suppliers = response.content || [],
    error: () => this.suppliers = []
  });

  }

  fetchSupplierName(): void {
    if (!this.supplierId) {
      this.supplierName = '';
      this.rawMaterialNames = [];
      this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
      return;
    }

    // ✅ get supplier name locally from suppliers array
    const selected = this.suppliers.find(s => s.supplierId === this.supplierId);
    this.supplierName = selected ? selected.name : '';

    // ✅ fetch raw materials by supplier
    this.http.get<string[]>(`http://localhost:8099/api/raw-materials/names/by-supplier/${this.supplierId}`)
      .subscribe({
        next: (names) => {
          this.rawMaterialNames = names;
          this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
        },
        error: () => {
          this.rawMaterialNames = [];
          this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
        }
      });
  }

  fetchCustomerByEmail(): void {
    const email = this.customerEmail?.trim();
    if (!email || !this.emailPattern.test(email)) return;

    this.http.get<any>(`http://localhost:8099/api/customers/by-email/${email}`).subscribe({
      next: (customer) => {
        this.customerName = customer.name;
        this.customerMobile = customer.mobile;
        this.customerAddress = customer.address;
      },
      error: () => {}
    });
  }

  addItem() { this.items.push({ productName: '', quantity: 1, cost: 0 }); }
  removeItem(index: number) { this.items.splice(index, 1); }

  addRawMaterial() { this.rawMaterials.push({ rawMaterialName: '', quantity: 1, cost: 0 }); }
  removeRawMaterial(index: number) { this.rawMaterials.splice(index, 1); }

  fetchProductDetails(index: number): void {
    const item = this.items[index];
    if (!item.productName) return;
    this.http.get<number>(`http://localhost:8099/api/purchase-orders/product/price/${item.productName}`)
      .subscribe(unitPrice => {
        item.unitPrice = unitPrice;
        item.cost = unitPrice * item.quantity;
      });
  }

  fetchRawMaterialDetails(index: number): void {
    const item = this.rawMaterials[index];
    if (!item.rawMaterialName) return;
    this.http.get<number>(`http://localhost:8099/api/purchase-orders/raw-material/price/${item.rawMaterialName}`)
      .subscribe(unitPrice => {
        item.unitPrice = unitPrice;
        item.cost = unitPrice * item.quantity;
      });
  }

  calculateTotal(): number {
    return this.orderType === 'CUSTOMER'
      ? this.items.reduce((acc, item) => acc + (item.cost || 0), 0)
      : this.rawMaterials.reduce((acc, item) => acc + (item.cost || 0), 0);
  }

  submitOrder(orderForm?: NgForm) {
    if (orderForm && orderForm.invalid) {
      alert('❌ Please fill all required fields correctly.');
      return;
    }

    const payload: any = {
      orderType: this.orderType,
      expectedDeliveryDate: this.expectedDeliveryDate,
      status: this.status,
    };

    if (this.orderType === 'CUSTOMER') {
      payload.items = this.items
        .filter(i => i.productName.trim() !== '')
        .map(i => ({ ...i }));

      Object.assign(payload, {
        customerName: this.customerName,
        customerEmail: this.customerEmail,
        customerMobile: this.customerMobile,
        customerAddress: this.customerAddress,
      });
    } else {
      payload.items = this.rawMaterials
        .filter(i => i.rawMaterialName.trim() !== '')
        .map(i => ({ ...i }));

      payload.supplierId = this.supplierId;
    }

    this.http.post<OrderResponse>('http://localhost:8099/api/purchase-orders/create', payload).subscribe({
      next: (res) => {
        res.totalCost = this.calculateTotal();
        this.orderResponse = res;
      },
      error: () => alert('❌ Order submission failed.'),
    });
  }

  downloadInvoice(orderId: number | undefined) {
    if (!orderId) return;
    this.http.get(`http://localhost:8099/api/purchase-orders/invoice/${orderId}`, { responseType: 'blob' })
      .subscribe(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${orderId}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      });
  }

  resetForm() {
    this.customerName = '';
    this.customerEmail = '';
    this.customerMobile = '';
    this.customerAddress = '';
    this.supplierId = null;
    this.supplierName = '';
    this.expectedDeliveryDate = '';
    this.status = 'CREATED';
    this.items = [{ productName: '', quantity: 1, cost: 0 }];
    this.rawMaterials = [{ rawMaterialName: '', quantity: 1, cost: 0 }];
    this.orderResponse = null;
  }
}
