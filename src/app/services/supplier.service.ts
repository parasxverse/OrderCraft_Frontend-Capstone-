import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Address {
  id?: number;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

export interface Supplier {
  id?: number;
  name: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  address?: Address;
}

@Injectable({
  providedIn: 'root'
})
export class SupplierService {
  private baseUrl = 'http://localhost:8099/api/suppliers'; // ✅ backend URL

  constructor(private http: HttpClient) {}

  // ✅ Create
  createSupplier(supplier: Supplier): Observable<Supplier> {
    return this.http.post<Supplier>(`${this.baseUrl}/create`, supplier);
  }

  // ✅ Update
  updateSupplier(id: number, supplier: Supplier): Observable<Supplier> {
    return this.http.put<Supplier>(`${this.baseUrl}/${id}`, supplier);
  }

  // ✅ Delete
  deleteSupplier(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`, { responseType: 'text' });
  }

  // ✅ Get suppliers (with optional search)
  // getSuppliers(search?: string): Observable<Supplier[]> {
  //   let params = new HttpParams();
  //   if (search && search.trim()) {
  //     params = params.set('search', search.trim());
  //   }
  //   return this.http.get<Supplier[]>(this.baseUrl, { params });
  // }

  // Get suppliers (without "all")
getSuppliers(search?: string): Observable<Supplier[]> {
  let params = new HttpParams();
  if (search && search.trim()) {
    params = params.set('search', search.trim());
  }
  return this.http.get<Supplier[]>(this.baseUrl, { params });  // Ensure no "/all" is added
}


  // ✅ Get by ID
  getSupplierById(id: number): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.baseUrl}/${id}`);
  }
}
