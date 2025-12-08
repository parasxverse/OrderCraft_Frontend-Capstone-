import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// ---------------------------------------------
// INTERFACES
// ---------------------------------------------
export interface Address {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

export interface Contact {
  id?: number;
  name?: string;
  role?: string;
  email?: string;
  phone?: string;
  preferences?: string;
  lastContacted?: string;
}

export interface Performance {
  id?: number;
  onTimeDeliveryPercent?: number;
  defectRate?: number;
  averageLeadTime?: number;
  rating?: number;
  periodStart?: string;
  periodEnd?: string;
}

export interface Payment {
  id?: number;
  orderId?: number;
  invoiceId?: number;
  amount?: number;
  paymentDate?: string;
  paymentMode?: string;
  status?: string;
}

export interface Contract {
  id?: number;
  fileUrl?: string;
  effectiveDate?: string;
  expiryDate?: string;
  version?: number;
  uploadedBy?: string;
  accessRole?: string;
}

export interface Supplier {
  id?: number;
  name?: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  active?: boolean;
  address?: Address;
  contacts?: Contact[];
  performances?: Performance[];
  payments?: Payment[];
  contracts?: Contract[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalPages: number;
  totalElements: number;
}

@Injectable({
  providedIn: 'root'
})
export class SupplierService {
  private apiUrl = 'http://localhost:8099/api/suppliers';
  private fileBaseUrl = 'http://localhost:8099'; // important fix

  constructor(private http: HttpClient) {}

  // ---------------------------------------------------------
  // Supplier CRUD
  // ---------------------------------------------------------
  createSupplier(supplier: Supplier): Observable<Supplier> {
    return this.http.post<Supplier>(`${this.apiUrl}`, supplier);
  }

  updateSupplier(id: number, supplier: Supplier): Observable<Supplier> {
    return this.http.put<Supplier>(`${this.apiUrl}/${id}`, supplier);
  }

  getSuppliers(search: string = '', page: number = 0, size: number = 10): Observable<PageResponse<Supplier>> {
    let params = new HttpParams().set('page', page).set('size', size);

    if (search.trim()) params = params.set('search', search);

    return this.http.get<PageResponse<Supplier>>(this.apiUrl, { params });
  }

  getSupplierById(id: number): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.apiUrl}/${id}`);
  }

  deleteSupplier(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, { responseType: 'text' });
  }

  // ---------------------------------------------------------
  // Contacts
  // ---------------------------------------------------------
  getContacts(supplierId: number): Observable<Contact[]> {
    return this.http.get<Contact[]>(`${this.apiUrl}/${supplierId}/contacts`);
  }

  addContact(supplierId: number, contact: Contact): Observable<Contact> {
    return this.http.post<Contact>(`${this.apiUrl}/${supplierId}/contacts`, contact);
  }

  // ---------------------------------------------------------
  // Performance
  // ---------------------------------------------------------
  getPerformanceHistory(supplierId: number): Observable<Performance[]> {
    return this.http.get<Performance[]>(`${this.apiUrl}/${supplierId}/performance`);
  }

  addPerformance(supplierId: number, perf: Performance): Observable<Performance> {
    return this.http.post<Performance>(`${this.apiUrl}/${supplierId}/performance`, perf);
  }

  // PERFORMANCE REPORT
  getPerformanceReport(supplierId: number, from: string, to: string): Observable<Performance[]> {
    let params = new HttpParams().set('supplierId', supplierId).set('from', from).set('to', to);

    return this.http.get<Performance[]>('http://localhost:8099/api/reports/supplier-performance', { params });
  }

  downloadPerformanceReportExcel(supplierId: number, from: string, to: string): Observable<Blob> {
    let params = new HttpParams().set('supplierId', supplierId).set('from', from).set('to', to);

    return this.http.get('http://localhost:8099/api/reports/supplier-performance/export/excel', {
      params,
      responseType: 'blob'
    });
  }

  // ---------------------------------------------------------
  // Payments CRUD (NEW)
  // ---------------------------------------------------------
  getPayments(supplierId: number): Observable<Payment[]> {
    return this.http.get<Payment[]>(`${this.apiUrl}/${supplierId}/payments`);
  }

  addPayment(supplierId: number, payment: Payment): Observable<Payment> {
    return this.http.post<Payment>(`${this.apiUrl}/${supplierId}/payments`, payment);
  }

  // ⭐ REQUIRED BY YOUR HTML — update a payment
  updatePayment(supplierId: number, payment: Payment): Observable<Payment> {
    return this.http.put<Payment>(`${this.apiUrl}/${supplierId}/payments/${payment.id}`, payment);
  }

  // ⭐ REQUIRED BY YOUR HTML — delete a payment
  deletePayment(supplierId: number, paymentId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${supplierId}/payments/${paymentId}`, {
      responseType: 'text'
    });
  }

  // ---------------------------------------------------------
  // Contracts
  // ---------------------------------------------------------
  getContracts(supplierId: number): Observable<Contract[]> {
    return this.http.get<Contract[]>(`${this.apiUrl}/${supplierId}/contracts`).pipe(
      map((list: Contract[]) =>
        list.map((c) => ({
          ...c,
          fileUrl: this.fileBaseUrl + c.fileUrl // ensure correct absolute URL
        }))
      )
    );
  }

  uploadContract(
    supplierId: number,
    file: File,
    effective: string,
    expiry: string,
    uploadedBy = 'SYSTEM',
    accessRole = 'PROCUREMENT_OFFICER'
  ): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('effectiveDate', effective);
    fd.append('expiryDate', expiry);
    fd.append('uploadedBy', uploadedBy);
    fd.append('accessRole', accessRole);

    // prevents double slashes
    fd.append('subFolder', `suppliers/${supplierId}/contracts`);

    return this.http.post(`${this.apiUrl}/${supplierId}/contracts`, fd);
  }

  updateContract(supplierId: number, contract: Contract): Observable<Contract> {
    return this.http.put<Contract>(
      `${this.apiUrl}/${supplierId}/contracts/${contract.id}`,
      contract
    );
  }

  deleteContract(supplierId: number, contractId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${supplierId}/contracts/${contractId}`, {
      responseType: 'text'
    });
  }

downloadSingleSupplierPdf(supplierId: number, from: string, to: string): Observable<Blob> {
  let params = new HttpParams()
    .set('supplierId', supplierId)
    .set('from', from)
    .set('to', to);

  return this.http.get('http://localhost:8099/api/reports/supplier-performance/export/pdf', {
    params,
    responseType: 'blob'
  });
}



}
