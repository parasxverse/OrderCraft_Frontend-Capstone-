// // src/app/services/inventory-api.service.ts
// import { Injectable } from '@angular/core';
// import { HttpClient, HttpParams } from '@angular/common/http';
// import { Observable, Subject, map, throwError } from 'rxjs';

// import {
//   PurchaseOrderVM,
//   LowStockVM,
//   ProductionSchedule,
//   ProductSummaryVM,
//   OrderCheckVM,
//   ProductListVM
// } from '../models/inventory/inventory.model';

// const API_BASE = 'http://localhost:8099/api';

// /* ------------ Shared paging type ------------ */
// export interface Page<T> {
//   content: T[];
//   number: number;
//   size: number;
//   totalElements: number;
//   totalPages: number;
//   first: boolean;
//   last: boolean;
// }

// /* ------------ Reports types ------------ */
// export type ReportFormat = 'csv' | 'pdf' | 'xlsx';
// export interface MovementReportOpts {
//   from?: string;
//   to?: string;
//   productId?: number;
//   type?: string;
//   performedBy?: number;
// }

// /* ------------ Shipments (local cache) ------------ */
// export interface ShipmentVM {
//   poId: number;
//   status: string;     // e.g. "SHIPPED"
//   shippedAt: string;  // ISO
//   items: { name: string; qty: number }[];
// }

// /* ------------ Bulk category assignment ------------ */
// export interface BulkAssignRequest {
//   productIds: number[];
//   /** allow either single or many */
//   categoryId?: number;
//   categoryIds?: number[];
// }

// @Injectable({ providedIn: 'root' })
// export class InventoryApiService {
//   constructor(private http: HttpClient) {}

//   /* =================== ORDERS =================== */

//   /** Paid CUSTOMER orders are filtered in the component; backend returns list for dashboard. */
//   getDashboardOrders(): Observable<PurchaseOrderVM[]> {
//     return this.http.get<PurchaseOrderVM[]>(`${API_BASE}/inventory-dashboard/orders`);
//   }

//   /** Allocation/ship modal detail */
//   getOrderDetail(orderId: number): Observable<OrderCheckVM> {
//     return this.http.get<OrderCheckVM>(`${API_BASE}/inventory-dashboard/orders/${orderId}/detail`);
//   }

//   /** Reserve inventory for an order */
//   allocateOrder(orderId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/allocate`, {});
//   }

//   /** Ship an allocated order */
//   shipOrder(orderId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/ship`, {});
//   }

//   /* =================== PRODUCTS =================== */

//   /**
//    * Right-pane list with server paging.
//    * Backend controller: GET /api/products/search?page&size&q&categoryId&lowOnly
//    */
//   productsPaged(opts: {
//     page?: number;
//     size?: number;
//     categoryId?: number | null;
//     lowOnly?: boolean;
//     q?: string;
//   }): Observable<Page<ProductListVM>> {
//     let params = new HttpParams()
//       .set('page', String(opts.page ?? 0))
//       .set('size', String(opts.size ?? 20));
//     if (opts.categoryId != null) params = params.set('categoryId', String(opts.categoryId));
//     if (opts.lowOnly)            params = params.set('lowOnly', 'true'); // NOTE: lowOnly (not lowStockOnly)
//     if (opts.q)                  params = params.set('q', opts.q);

//     return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
//       map((pg: any) => {
//         const content: ProductListVM[] = (pg?.content || []).map((r: any) => {
//           const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
//           const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
//           const available = Number.isFinite(r.available) ? Number(r.available) : Math.max(0, onHand - reserved);
//           return <ProductListVM>{
//             id: r.id ?? r.productId ?? r.productsId,
//             name: r.name ?? r.productsName ?? '(Product)',
//             onHand,
//             reserved,
//             available,
//             reorderPoint: r.reorderPoint ?? r.productsReorderPoint ?? null,
//             categoryName: r.categoryName ?? null
//           };
//         });
//         return { ...(pg ?? {}), content } as Page<ProductListVM>;
//       })
//     );
//   }

//   /** Low-stock widget (simple list). Uses the same /products/search with lowOnly=true. */
//   getLowStock(): Observable<LowStockVM[]> {
//     const params = new HttpParams()
//       .set('lowOnly', 'true')   // NOTE: lowOnly
//       .set('page', '0')
//       .set('size', '500');

//     return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
//       map(pg => (pg?.content || []).map((r: any) => {
//         const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
//         const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
//         const available = Math.max(0, onHand - reserved);
//         const threshold = r.reorderPoint ?? r.productsReorderPoint ?? null;
//         return <LowStockVM>{
//           productId: r.id ?? r.productId ?? r.productsId,
//           name: r.name ?? r.productsName ?? '(Product)',
//           onHand, reserved, available, threshold
//         };
//       }).filter(x => x.threshold != null && x.available <= x.threshold))
//     );
//   }

//   /** Summary drawer (InventoryDashboardController projection) */
//   getProductSummary(productId: number): Observable<ProductSummaryVM> {
//     return this.http.get<ProductSummaryVM>(`${API_BASE}/inventory-dashboard/products/${productId}/summary`);
//   }

//   /** Update reorderPoint (InventoryDashboardController expects RequestParam "value") */
//   updateThreshold(productId: number, value: number): Observable<any> {
//     const params = new HttpParams().set('value', String(value));
//     return this.http.put(`${API_BASE}/inventory-dashboard/products/${productId}/threshold`, {}, { params });
//   }

//   /** Create product (if your Product CRUD controller exposes POST /api/products) */
//   createProduct(body: {
//     name: string;
//     description?: string | null;
//     unitPrice?: number | null;
//     quantity?: number | null;
//     image?: string | null;
//     categoryId?: number | null;
//     categoryName?: string | null;
//   }): Observable<any> {
//     return this.http.post(`${API_BASE}/products`, body);
//   }

//   /* =================== CATEGORIES =================== */

//   getCategories(): Observable<{ id: number; name: string }[]> {
//     return this.http.get<{ id: number; name: string }[]>(`${API_BASE}/categories`);
//   }

//   createCategory(name: string): Observable<any> {
//     return this.http.post(`${API_BASE}/categories`, { name });
//   }

//   /**
//    * Bulk-assign one or more categories to many products.
//    * Accepts either `categoryId` (single) or `categoryIds` (array).
//    * Backend returns JSON: { message, products, categories }.
//    */
//   assignCategories(req: BulkAssignRequest): Observable<{ message: string; products: number; categories: number }> {
//     const body = {
//       productIds: req.productIds ?? [],
//       categoryIds: (req.categoryIds?.length ? req.categoryIds : (req.categoryId != null ? [req.categoryId] : []))
//     };

//     if (!body.productIds.length || !body.categoryIds.length) {
//       return throwError(() => new Error('productIds and at least one categoryId are required'));
//     }

//     return this.http.post<{ message: string; products: number; categories: number }>(
//       `${API_BASE}/categories/assign`,
//       body
//     );
//   }

//   /**
//    * (Optional) Set a product's **primary** category column (PRODUCTS.PRODUCTSCATEGORYID).
//    * Only use this if your backend exposes PUT /api/products/{id}/category?categoryId=..
//    */
//   setPrimaryCategory(productId: number, categoryId: number): Observable<any> {
//     const params = new HttpParams().set('categoryId', String(categoryId));
//     return this.http.put(`${API_BASE}/products/${productId}/category`, {}, { params });
//   }

//   /* ============== REPLENISHMENT / PRODUCTION ============== */

//   /** Auto-schedule a batch for a low item (uses RequestParam minBatch) */
//   autoSchedule(productId: number, minBatch: number): Observable<any> {
//     const params = new HttpParams().set('minBatch', String(Math.max(1, minBatch)));
//     return this.http.post(`${API_BASE}/inventory-dashboard/low-stock/${productId}/auto-schedule`, {}, { params });
//   }

//   /** Open schedules list (ProductQueryController) */
//   listProductionSchedules(): Observable<ProductionSchedule[]> {
//     return this.http.get<ProductionSchedule[]>(`${API_BASE}/products/open-schedules`);
//   }

//   /** Manually open a schedule (InventoryDashboardController) */
//   openScheduleEntity(payload: {
//     product: { id: number };
//     quantity: number;
//     startDate?: string | null;
//     endDate?: string | null;
//     remarks?: string | null;
//   }): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/production/open`, payload);
//   }

//   /** Complete production (InventoryDashboardController) */
//   completeProduction(psId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/production/${psId}/complete`, {});
//   }

//   /* =================== REPORTS =================== */

//   downloadMovements(format: ReportFormat, opts: MovementReportOpts = {}): Observable<Blob> {
//     let params = new HttpParams();
//     if (opts.from)        params = params.set('from', opts.from);
//     if (opts.to)          params = params.set('to', opts.to);
//     if (opts.productId)   params = params.set('productId', String(opts.productId));
//     if (opts.type)        params = params.set('type', opts.type);
//     if (opts.performedBy) params = params.set('performedBy', String(opts.performedBy));
//     return this.http.get(`${API_BASE}/reports/movements/${format}`, { params, responseType: 'blob' });
//   }

//   /* ============== SHIPMENTS CACHE (LOCAL) ============== */

//   private readonly SHIP_KEY = 'inv_shipments';
//   readonly shipmentsUpdated$ = new Subject<void>();

//   getCachedShipments(): ShipmentVM[] {
//     try {
//       const raw = localStorage.getItem(this.SHIP_KEY);
//       const rows: ShipmentVM[] = raw ? JSON.parse(raw) : [];
//       return this.coalesce(rows);
//     } catch { return []; }
//   }

//   setCachedShipments(rows: ShipmentVM[]): void {
//     const normalized = this.coalesce(rows);
//     try { localStorage.setItem(this.SHIP_KEY, JSON.stringify(normalized)); } catch {}
//     try { window.dispatchEvent(new CustomEvent('inv-shipments-updated')); } catch {}
//     this.shipmentsUpdated$.next();
//   }

//   prependShipments(newOnes: ShipmentVM[]): ShipmentVM[] {
//     const next = this.coalesce([...newOnes, ...this.getCachedShipments()]);
//     this.setCachedShipments(next);
//     return next;
//   }

//   clearShipmentsCache(): void {
//     try { localStorage.removeItem(this.SHIP_KEY); } catch {}
//     this.shipmentsUpdated$.next();
//   }

//   /* ============== LIGHTWEIGHT RELOAD BUS ============== */

//   private ordersReloadSubject   = new Subject<void>();
//   private productReloadSubject  = new Subject<number>();
//   private lowStockReloadSubject = new Subject<void>();

//   ordersReload$   = this.ordersReloadSubject.asObservable();
//   productReload$  = this.productReloadSubject.asObservable();
//   lowStockReload$ = this.lowStockReloadSubject.asObservable();

//   reloadOrders() { this.ordersReloadSubject.next(); }
//   reloadProduct(productId: number) { this.productReloadSubject.next(productId); }
//   reloadLowStockWidget() { this.lowStockReloadSubject.next(); }

//   /* ============== Shipment coalesce helpers ============== */

//   private static readonly BUCKET_MS = 90_000; // 90s

//   private totalQty(s: ShipmentVM): number {
//     const items = Array.isArray(s.items) ? s.items : [];
//     return items.reduce((n, it) => n + (Number(it?.qty) || 0), 0);
//   }

//   private bucketTimeMillis(iso: string): number {
//     const t = Date.parse(iso ?? '');
//     if (isNaN(t)) return 0;
//     return Math.floor(t / InventoryApiService.BUCKET_MS) * InventoryApiService.BUCKET_MS;
//   }

//   private coarseKey(s: ShipmentVM): string {
//     return `${s.poId}|${s.status}|${this.bucketTimeMillis(s.shippedAt)}`;
//   }

//   private prefer(a: ShipmentVM, b: ShipmentVM): ShipmentVM {
//     const aHas = (a.items?.length ?? 0) > 0;
//     const bHas = (b.items?.length ?? 0) > 0;
//     if (aHas !== bHas) return aHas ? a : b;
//     const aQty = this.totalQty(a); const bQty = this.totalQty(b);
//     if (aQty !== bQty) return aQty > bQty ? a : b;
//     const ta = Date.parse(a.shippedAt ?? '') || 0;
//     const tb = Date.parse(b.shippedAt ?? '') || 0;
//     if (ta !== tb) return ta > tb ? a : b;
//     return a;
//   }

//   private coalesce(rows: ShipmentVM[]): ShipmentVM[] {
//     const byKey = new Map<string, ShipmentVM>();
//     for (const r of rows) {
//       if (!r) continue;
//       const t = Date.parse(r.shippedAt ?? '');
//       if (!isNaN(t)) r.shippedAt = new Date(t).toISOString();
//       const key = this.coarseKey(r);
//       if (!byKey.has(key)) byKey.set(key, r);
//       else byKey.set(key, this.prefer(byKey.get(key)!, r));
//     }
//     return Array.from(byKey.values())
//       .filter(s => this.totalQty(s) > 0)
//       .sort((a, b) => (Date.parse(b.shippedAt) || 0) - (Date.parse(a.shippedAt) || 0))
//       .slice(0, 300);
//   }
// }


// src/app/services/inventory-api.service.ts
// src/app/services/inventory-api.service.ts
// import { Injectable } from '@angular/core';
// import { HttpClient, HttpParams } from '@angular/common/http';
// import { Observable, Subject, map, throwError } from 'rxjs';

// import {
//   PurchaseOrderVM,
//   LowStockVM,
//   ProductionSchedule,
//   ProductSummaryVM,
//   OrderCheckVM,
//   ProductListVM
// } from '../models/inventory/inventory.model';

// const API_BASE = 'http://localhost:8099/api';

// /* ------------ Shared paging type ------------ */
// export interface Page<T> {
//   content: T[];
//   number: number;
//   size: number;
//   totalElements: number;
//   totalPages: number;
//   first: boolean;
//   last: boolean;
// }

// /* ------------ Reports types ------------ */
// export type ReportFormat = 'csv' | 'pdf' | 'xlsx';
// export interface MovementReportOpts {
//   from?: string;
//   to?: string;
//   productId?: number;
//   type?: string;
//   performedBy?: number;
// }

// /* ------------ Shipments (local cache) ------------ */
// export interface ShipmentVM {
//   poId: number;
//   status: string;     // e.g. "SHIPPED"
//   shippedAt: string;  // ISO
//   items: { name: string; qty: number }[];
// }

// /* ------------ Bulk category assignment ------------ */
// export interface BulkAssignRequest {
//   productIds: number[];
//   /** allow either single or many */
//   categoryId?: number;
//   categoryIds?: number[];
//   /** when true and a single category is provided, ask server to set PRODUCTS.PRODUCTSCATEGORYID */
//   setPrimary?: boolean;
// }

// /* ------------ Return Orders (DTOs) ------------ */
// export interface ReturnOrderItemDTO {
//   productId: number;
//   purchaseOrderItemId: number;
//   quantity: number;
//   conditionNote?: string | null;
// }
// export interface ReturnOrderRequest {
//   purchaseOrderId: number;
//   returnedByUserId: number;
//   returnDate?: string | null;      // ISO
//   returnReason?: string | null;
//   status?: string | null;          // e.g. REQUESTED/RECEIVED
//   items: ReturnOrderItemDTO[];
// }
// export interface ApiResponseDTO {
//   message: string;
//   data?: any;
// }
// // ...keep your existing imports/types...

// // ...keep your existing imports/types...

// export interface ReturnOrderVM {
//   roId: number;
//   roReturnDate?: string | null;
//   roReturnReason?: string | null;
//   roStatus?: string | null;
//   purchaseOrder?: { id?: number; poId?: number } | any;
//   returnedBy?: { id?: number; name?: string; email?: string } | any;
//   items?: Array<{
//     roiId?: number;                 // server may send roiId
//     id?: number;                    // or just id – keep as fallback ✅
//     product?: { id?: number; name?: string } | any;
//     productId?: number;
//     productName?: string;
//     returnQuantity?: number;
//     quantity?: number;
//     conditionNote?: string | null;
//   }>;
// }



// /* ------------ Return processing payloads ------------ */
// export interface ReturnProcessItem {
//   roiId: number;
//   acceptQty?: number;
//   scrapQty?: number;
//   note?: string | null;
// }
// export interface ReturnProcessRequest {
//   processedByUserId?: number | null;
//   status?: string; // e.g. RECEIVED
//   items: ReturnProcessItem[];
// }

// @Injectable({ providedIn: 'root' })
// export class InventoryApiService {
//   constructor(private http: HttpClient) {}

//   /* =================== ORDERS =================== */

//   getDashboardOrders(): Observable<PurchaseOrderVM[]> {
//     return this.http.get<PurchaseOrderVM[]>(`${API_BASE}/inventory-dashboard/orders`);
//   }

//   getOrderDetail(orderId: number): Observable<OrderCheckVM> {
//     return this.http.get<OrderCheckVM>(`${API_BASE}/inventory-dashboard/orders/${orderId}/detail`);
//   }

//   allocateOrder(orderId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/allocate`, {});
//   }

//   shipOrder(orderId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/ship`, {});
//   }

//   /* =================== PRODUCTS =================== */

//   productsPaged(opts: {
//     page?: number;
//     size?: number;
//     categoryId?: number | null;
//     lowOnly?: boolean;
//     q?: string;
//   }): Observable<Page<ProductListVM>> {
//     let params = new HttpParams()
//       .set('page', String(opts.page ?? 0))
//       .set('size', String(opts.size ?? 20));
//     if (opts.categoryId != null) params = params.set('categoryId', String(opts.categoryId));
//     if (opts.lowOnly)            params = params.set('lowOnly', 'true');
//     if (opts.q)                  params = params.set('q', opts.q);

//     return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
//       map((pg: any) => {
//         const content: ProductListVM[] = (pg?.content || []).map((r: any) => {
//           const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
//           const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
//           const available = Number.isFinite(r.available) ? Number(r.available) : Math.max(0, onHand - reserved);
//           return <ProductListVM>{
//             id: r.id ?? r.productId ?? r.productsId,
//             name: r.name ?? r.productsName ?? '(Product)',
//             onHand,
//             reserved,
//             available,
//             reorderPoint: r.reorderPoint ?? r.productsReorderPoint ?? null,
//             categoryName: r.categoryName ?? null
//           };
//         });
//         return { ...(pg ?? {}), content } as Page<ProductListVM>;
//       })
//     );
//   }

//   getLowStock(): Observable<LowStockVM[]> {
//     const params = new HttpParams()
//       .set('lowOnly', 'true')
//       .set('page', '0')
//       .set('size', '500');

//     return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
//       map(pg => (pg?.content || []).map((r: any) => {
//         const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
//         const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
//         const available = Math.max(0, onHand - reserved);
//         const threshold = r.reorderPoint ?? r.productsReorderPoint ?? null;
//         return <LowStockVM>{
//           productId: r.id ?? r.productId ?? r.productsId,
//           name: r.name ?? r.productsName ?? '(Product)',
//           onHand, reserved, available, threshold
//         };
//       }).filter(x => x.threshold != null && x.available <= x.threshold))
//     );
//   }

//   getProductSummary(productId: number): Observable<ProductSummaryVM> {
//     return this.http.get<ProductSummaryVM>(`${API_BASE}/inventory-dashboard/products/${productId}/summary`);
//   }

//   updateThreshold(productId: number, value: number): Observable<any> {
//     const params = new HttpParams().set('value', String(value));
//     return this.http.put(`${API_BASE}/inventory-dashboard/products/${productId}/threshold`, {}, { params });
//   }

//   createProduct(body: {
//     name: string;
//     description?: string | null;
//     unitPrice?: number | null;
//     quantity?: number | null;
//     image?: string | null;
//     categoryId?: number | null;
//     categoryName?: string | null;
//   }): Observable<any> {
//     return this.http.post(`${API_BASE}/products`, body);
//   }

//   /* =================== CATEGORIES =================== */

//   getCategories(): Observable<{ id: number; name: string }[]> {
//     return this.http.get<{ id: number; name: string }[]>(`${API_BASE}/categories`);
//   }

//   createCategory(name: string): Observable<any> {
//     return this.http.post(`${API_BASE}/categories`, { name });
//   }

//   assignCategories(
//     req: BulkAssignRequest
//   ): Observable<{ message: string; products: number; categories: number; primaryUpdated?: number }> {
//     const body: any = {
//       productIds: req.productIds ?? [],
//       categoryIds: (req.categoryIds?.length ? req.categoryIds : (req.categoryId != null ? [req.categoryId] : []))
//     };
//     if (req.setPrimary != null) body.setPrimary = !!req.setPrimary;

//     if (!body.productIds.length || !body.categoryIds.length) {
//       return throwError(() => new Error('productIds and at least one categoryId are required'));
//     }

//     return this.http.post<{ message: string; products: number; categories: number; primaryUpdated?: number }>(
//       `${API_BASE}/categories/assign`,
//       body
//     );
//   }

//   setPrimaryCategory(productId: number, categoryId: number): Observable<any> {
//     const params = new HttpParams().set('categoryId', String(categoryId));
//     return this.http.put(`${API_BASE}/products/${productId}/category`, {}, { params });
//   }

//   /* ============== REPLENISHMENT / PRODUCTION ============== */

//   autoSchedule(productId: number, minBatch: number): Observable<any> {
//     const params = new HttpParams().set('minBatch', String(Math.max(1, minBatch)));
//     return this.http.post(`${API_BASE}/inventory-dashboard/low-stock/${productId}/auto-schedule`, {}, { params });
//   }

//   listProductionSchedules(): Observable<ProductionSchedule[]> {
//     return this.http.get<ProductionSchedule[]>(`${API_BASE}/products/open-schedules`);
//   }

//   openScheduleEntity(payload: {
//     product: { id: number };
//     quantity: number;
//     startDate?: string | null;
//     endDate?: string | null;
//     remarks?: string | null;
//   }): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/production/open`, payload);
//   }

//   completeProduction(psId: number): Observable<any> {
//     return this.http.post(`${API_BASE}/inventory-dashboard/production/${psId}/complete`, {});
//   }

//   /* =================== REPORTS =================== */

//   downloadMovements(format: ReportFormat, opts: MovementReportOpts = {}): Observable<Blob> {
//     let params = new HttpParams();
//     if (opts.from)        params = params.set('from', opts.from);
//     if (opts.to)          params = params.set('to', opts.to);
//     if (opts.productId)   params = params.set('productId', String(opts.productId));
//     if (opts.type)        params = params.set('type', opts.type);
//     if (opts.performedBy) params = params.set('performedBy', String(opts.performedBy));
//     return this.http.get(`${API_BASE}/reports/movements/${format}`, { params, responseType: 'blob' });
//   }

//   /* =================== RETURN ORDERS =================== */

//   createReturnOrder(req: ReturnOrderRequest): Observable<ApiResponseDTO> {
//     return this.http.post<ApiResponseDTO>(`${API_BASE}/return-orders`, req);
//   }

//   listReturnOrders(): Observable<ReturnOrderVM[]> {
//     return this.http.get<ReturnOrderVM[]>(`${API_BASE}/return-orders`);
//   }

//   getReturnOrder(id: number): Observable<ReturnOrderVM> {
//     return this.http.get<ReturnOrderVM>(`${API_BASE}/return-orders/${id}`);
//   }

//   /** ✅ Process a return (accept ↦ stock, scrap ↦ no stock) */
//   // processReturnOrder(id: number, body: ReturnProcessRequest): Observable<ApiResponseDTO> {
//   //   return this.http.post<ApiResponseDTO>(`${API_BASE}/return-orders/${id}/process`, body);
//   // }

//   /* =================== RETURN ORDERS =================== */

// // ...existing create/list/get...

// // processReturnOrder(roId: number, body: {
// //   status: 'RECEIVED' | 'APPROVED';
// //   processedByUserId: number | null;
// //   items: Array<{ productId: number | null; acceptQty: number; scrapQty: number; note?: string }>;
// // }): Observable<{ message?: string }> {
// //   return this.http.post<{ message?: string }>(`${API_BASE}/return-orders/${roId}/process`, body);
// // }
// /** ✅ Process a return using ROI ids (this is what updates stock) */
// processReturnOrder(id: number, body: ReturnProcessRequest): Observable<ApiResponseDTO> {
//   return this.http.post<ApiResponseDTO>(`${API_BASE}/return-orders/${id}/process`, body);
// }



//   /* ============== SHIPMENTS CACHE (LOCAL) ============== */

//   private readonly SHIP_KEY = 'inv_shipments';
//   readonly shipmentsUpdated$ = new Subject<void>();

//   getCachedShipments(): ShipmentVM[] {
//     try {
//       const raw = localStorage.getItem(this.SHIP_KEY);
//       const rows: ShipmentVM[] = raw ? JSON.parse(raw) : [];
//       return this.coalesce(rows);
//     } catch { return []; }
//   }

//   setCachedShipments(rows: ShipmentVM[]): void {
//     const normalized = this.coalesce(rows);
//     try { localStorage.setItem(this.SHIP_KEY, JSON.stringify(normalized)); } catch {}
//     try { window.dispatchEvent(new CustomEvent('inv-shipments-updated')); } catch {}
//     this.shipmentsUpdated$.next();
//   }

//   prependShipments(newOnes: ShipmentVM[]): ShipmentVM[] {
//     const next = this.coalesce([...newOnes, ...this.getCachedShipments()]);
//     this.setCachedShipments(next);
//     return next;
//   }

//   clearShipmentsCache(): void {
//     try { localStorage.removeItem(this.SHIP_KEY); } catch {}
//     this.shipmentsUpdated$.next();
//   }

//   /* ============== LIGHTWEIGHT RELOAD BUS ============== */

//   private ordersReloadSubject   = new Subject<void>();
//   private productReloadSubject  = new Subject<number>();
//   private lowStockReloadSubject = new Subject<void>();

//   ordersReload$   = this.ordersReloadSubject.asObservable();
//   productReload$  = this.productReloadSubject.asObservable();
//   lowStockReload$ = this.lowStockReloadSubject.asObservable();

//   reloadOrders() { this.ordersReloadSubject.next(); }
//   reloadProduct(productId: number) { this.productReloadSubject.next(productId); }
//   reloadLowStockWidget() { this.lowStockReloadSubject.next(); }

//   /* ============== Shipment coalesce helpers ============== */

//   private static readonly BUCKET_MS = 90_000; // 90s

//   private totalQty(s: ShipmentVM): number {
//     const items = Array.isArray(s.items) ? s.items : [];
//     return items.reduce((n, it) => n + (Number(it?.qty) || 0), 0);
//   }

//   private bucketTimeMillis(iso: string): number {
//     const t = Date.parse(iso ?? '');
//     if (isNaN(t)) return 0;
//     return Math.floor(t / InventoryApiService.BUCKET_MS) * InventoryApiService.BUCKET_MS;
//   }

//   private coarseKey(s: ShipmentVM): string {
//     return `${s.poId}|${s.status}|${this.bucketTimeMillis(s.shippedAt)}`;
//   }

//   private prefer(a: ShipmentVM, b: ShipmentVM): ShipmentVM {
//     const aHas = (a.items?.length ?? 0) > 0;
//     const bHas = (b.items?.length ?? 0) > 0;
//     if (aHas !== bHas) return aHas ? a : b;
//     const aQty = this.totalQty(a); const bQty = this.totalQty(b);
//     if (aQty !== bQty) return aQty > bQty ? a : b;
//     const ta = Date.parse(a.shippedAt ?? '') || 0;
//     const tb = Date.parse(b.shippedAt ?? '') || 0;
//     if (ta !== tb) return ta > tb ? a : b;
//     return a;
//   }

//   private coalesce(rows: ShipmentVM[]): ShipmentVM[] {
//     const byKey = new Map<string, ShipmentVM>();
//     for (const r of rows) {
//       if (!r) continue;
//       const t = Date.parse(r.shippedAt ?? '');
//       if (!isNaN(t)) r.shippedAt = new Date(t).toISOString();
//       const key = this.coarseKey(r);
//       if (!byKey.has(key)) byKey.set(key, r);
//       else byKey.set(key, this.prefer(byKey.get(key)!, r));
//     }
//     return Array.from(byKey.values())
//       .filter(s => this.totalQty(s) > 0)
//       .sort((a, b) => (Date.parse(b.shippedAt) || 0) - (Date.parse(a.shippedAt) || 0))
//       .slice(0, 300);
//   }

//   // InventoryApiService (or wherever your HTTP helpers live)
// getTotalRevenue(params?: { start?: string; end?: string }) {
//   const url = `${API_BASE}/reports/movements/revenue`; // path from MovementReportController
//   const query: any = {};
//   if (params?.start) query.start = params.start;
//   if (params?.end)   query.end   = params.end;
//   return this.http.get<{ totalRevenue: number; currency: string }>(url, { params: query });
// }

// }

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  Observable,
  Subject,
  BehaviorSubject,
  map,
  switchMap,
  tap,
  throwError,
} from 'rxjs';

import {
  PurchaseOrderVM,
  LowStockVM,
  ProductionSchedule,
  ProductSummaryVM,
  OrderCheckVM,
  ProductListVM,
} from '../models/inventory/inventory.model';

const API_BASE = 'http://localhost:8099/api';

/* ---------------------------------- Paging --------------------------------- */
export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/* --------------------------------- Reports --------------------------------- */
export type ReportFormat = 'csv' | 'pdf' | 'xlsx';
export interface MovementReportOpts {
  from?: string;       // ISO date-time
  to?: string;         // ISO date-time
  productId?: number;
  type?: string;
  performedBy?: number;
}

/** Matches MovementReportController /revenue response */
export interface RevenueVM {
  totalRevenue: number;  // net = gross - refunds
  grossRevenue: number;
  refunds: number;
  currency: string;      // "INR"
}



export interface InventoryLevelRow {
  productId: number | string;
  name: string;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint: number | string | null;
  low: boolean | string | null;
}

export interface InventoryTurnoverRow {
  productId: number | string;
  name: string;
  in: number;
  out: number;
  adj: number;
  ret: number;
  net: number;
}

export interface InventoryTrendPoint {
  month: string;
  quantity: number;
}







/* ------------------------------ Shipments cache ----------------------------- */
export interface ShipmentVM {
  poId: number;
  status: string;     // e.g. "SHIPPED"
  shippedAt: string;  // ISO
  items: { name: string; qty: number }[];
}

/* ---------------------- Bulk category assignment DTOs ---------------------- */
export interface BulkAssignRequest {
  productIds: number[];
  categoryId?: number;
  categoryIds?: number[];
  setPrimary?: boolean;
}

/* ------------------------------- Return Orders ----------------------------- */
export interface ReturnOrderItemDTO {
  productId: number;
  purchaseOrderItemId: number;
  quantity: number;
  conditionNote?: string | null;
}

export interface ReturnOrderRequest {
  purchaseOrderId: number;
  returnedByUserId: number;
  returnDate?: string | null;      // ISO
  returnReason?: string | null;
  status?: string | null;          // e.g. REQUESTED/RECEIVED
  items: ReturnOrderItemDTO[];
}

export interface ApiResponseDTO {
  message: string;
  data?: any;
}

export interface ReturnOrderVM {
  roId: number;
  roReturnDate?: string | null;
  roReturnReason?: string | null;
  roStatus?: string | null;
  purchaseOrder?: { id?: number; poId?: number } | any;
  returnedBy?: { id?: number; name?: string; email?: string } | any;
  items?: Array<{
    roiId?: number;                 // server may send roiId
    id?: number;                    // or just id – keep as fallback
    product?: { id?: number; name?: string } | any;
    productId?: number;
    productName?: string;
    returnQuantity?: number;
    quantity?: number;
    conditionNote?: string | null;
  }>;
}

/* --------------- Return processing (Inventory Manager flow) ---------------- */
export interface ReturnProcessItem {
  roiId: number;
  acceptQty?: number;
  scrapQty?: number;
  note?: string | null;
}
export interface ReturnProcessRequest {
  processedByUserId?: number | null;
  status?: string; // e.g. RECEIVED
  items: ReturnProcessItem[];
}

@Injectable({ providedIn: 'root' })
export class InventoryApiService {
  constructor(private http: HttpClient) {}

  /* =============================== ORDERS =============================== */

  getDashboardOrders(): Observable<PurchaseOrderVM[]> {
    return this.http.get<PurchaseOrderVM[]>(`${API_BASE}/inventory-dashboard/orders`);
  }

  getOrderDetail(orderId: number): Observable<OrderCheckVM> {
    return this.http.get<OrderCheckVM>(`${API_BASE}/inventory-dashboard/orders/${orderId}/detail`);
  }

  allocateOrder(orderId: number): Observable<any> {
    return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/allocate`, {});
  }

  shipOrder(orderId: number): Observable<any> {
    return this.http.post(`${API_BASE}/inventory-dashboard/orders/${orderId}/ship`, {});
  }

  /* ============================== PRODUCTS ============================== */

  productsPaged(opts: {
    page?: number;
    size?: number;
    categoryId?: number | null;
    lowOnly?: boolean;
    q?: string;
  }): Observable<Page<ProductListVM>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.categoryId != null) params = params.set('categoryId', String(opts.categoryId));
    if (opts.lowOnly)            params = params.set('lowOnly', 'true');
    if (opts.q)                  params = params.set('q', opts.q);

    return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
      map((pg: any) => {
        const content: ProductListVM[] = (pg?.content || []).map((r: any) => {
          const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
          const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
          const available = Number.isFinite(r.available) ? Number(r.available) : Math.max(0, onHand - reserved);
          return <ProductListVM>{
            id: r.id ?? r.productId ?? r.productsId,
            name: r.name ?? r.productsName ?? '(Product)',
            onHand,
            reserved,
            available,
            reorderPoint: r.reorderPoint ?? r.productsReorderPoint ?? null,
            categoryName: r.categoryName ?? null,
          };
        });
        return { ...(pg ?? {}), content } as Page<ProductListVM>;
      })
    );
  }

  getLowStock(): Observable<LowStockVM[]> {
    const params = new HttpParams()
      .set('lowOnly', 'true')
      .set('page', '0')
      .set('size', '500');

    return this.http.get<Page<any>>(`${API_BASE}/products/search`, { params }).pipe(
      map(pg =>
        (pg?.content || [])
          .map((r: any) => {
            const onHand    = Number(r.quantity ?? r.onHand ?? r.productsQuantity ?? 0);
            const reserved  = Number(r.reserved ?? r.productsReserved ?? 0);
            const available = Math.max(0, onHand - reserved);
            const threshold = r.reorderPoint ?? r.productsReorderPoint ?? null;
            return <LowStockVM>{
              productId: r.id ?? r.productId ?? r.productsId,
              name: r.name ?? r.productsName ?? '(Product)',
              onHand, reserved, available, threshold,
            };
          })
          .filter(x => x.threshold != null && x.available <= x.threshold)
      )
    );
  }

  getProductSummary(productId: number): Observable<ProductSummaryVM> {
    return this.http.get<ProductSummaryVM>(`${API_BASE}/inventory-dashboard/products/${productId}/summary`);
  }

  updateThreshold(productId: number, value: number): Observable<any> {
    const params = new HttpParams().set('value', String(value));
    return this.http.put(`${API_BASE}/inventory-dashboard/products/${productId}/threshold`, {}, { params });
  }

  createProduct(body: {
    name: string;
    description?: string | null;
    unitPrice?: number | null;
    quantity?: number | null;
    image?: string | null;
    categoryId?: number | null;
    categoryName?: string | null;
  }): Observable<any> {
    return this.http.post(`${API_BASE}/products`, body);
  }

  /* ============================== CATEGORIES ============================= */

  getCategories(): Observable<{ id: number; name: string }[]> {
    return this.http.get<{ id: number; name: string }[]>(`${API_BASE}/categories`);
  }

  createCategory(name: string): Observable<any> {
    return this.http.post(`${API_BASE}/categories`, { name });
  }

  assignCategories(
    req: BulkAssignRequest
  ): Observable<{ message: string; products: number; categories: number; primaryUpdated?: number }> {
    const body: any = {
      productIds: req.productIds ?? [],
      categoryIds:
        req.categoryIds?.length
          ? req.categoryIds
          : (req.categoryId != null ? [req.categoryId] : []),
    };
    if (req.setPrimary != null) body.setPrimary = !!req.setPrimary;

    if (!body.productIds.length || !body.categoryIds.length) {
      return throwError(() => new Error('productIds and at least one categoryId are required'));
    }

    return this.http.post<{ message: string; products: number; categories: number; primaryUpdated?: number }>(
      `${API_BASE}/categories/assign`,
      body
    );
  }

  setPrimaryCategory(productId: number, categoryId: number): Observable<any> {
    const params = new HttpParams().set('categoryId', String(categoryId));
    return this.http.put(`${API_BASE}/products/${productId}/category`, {}, { params });
  }

  /* =================== REPLENISHMENT / PRODUCTION =================== */

  autoSchedule(productId: number, minBatch: number): Observable<any> {
    const params = new HttpParams().set('minBatch', String(Math.max(1, minBatch)));
    return this.http.post(`${API_BASE}/inventory-dashboard/low-stock/${productId}/auto-schedule`, {}, { params });
  }

  listProductionSchedules(): Observable<ProductionSchedule[]> {
    return this.http.get<ProductionSchedule[]>(`${API_BASE}/products/open-schedules`);
  }

  openScheduleEntity(payload: {
    product: { id: number };
    quantity: number;
    startDate?: string | null;
    endDate?: string | null;
    remarks?: string | null;
  }): Observable<any> {
    return this.http.post(`${API_BASE}/inventory-dashboard/production/open`, payload);
  }

  completeProduction(psId: number): Observable<any> {
    return this.http.post(`${API_BASE}/inventory-dashboard/production/${psId}/complete`, {});
  }

  /* =============================== REPORTS =============================== */

    /* =============================== REPORTS =============================== */

  downloadMovements(format: ReportFormat, opts: MovementReportOpts = {}): Observable<Blob> {
    let params = new HttpParams();
    if (opts.from)        params = params.set('from', opts.from);
    if (opts.to)          params = params.set('to', opts.to);
    if (opts.productId)   params = params.set('productId', String(opts.productId));
    if (opts.type)        params = params.set('type', opts.type);
    if (opts.performedBy) params = params.set('performedBy', String(opts.performedBy));
    return this.http.get(`${API_BASE}/reports/movements/${format}`, { params, responseType: 'blob' });
  }

  /** ✅ JSON inventory levels: GET /api/reports/movements/levels */
  getInventoryLevels(opts: {
    q?: string;
    productId?: number;
    categoryId?: number;
    lowOnly?: boolean;
    limit?: number;
  } = {}): Observable<InventoryLevelRow[]> {
    let params = new HttpParams();
    if (opts.q)          params = params.set('q', opts.q);
    if (opts.productId)  params = params.set('productId', String(opts.productId));
    if (opts.categoryId) params = params.set('categoryId', String(opts.categoryId));
    if (opts.lowOnly)    params = params.set('lowOnly', 'true');
    if (opts.limit != null) params = params.set('limit', String(opts.limit));

    return this.http.get<InventoryLevelRow[]>(
      `${API_BASE}/reports/movements/levels`,
      { params }
    );
  }

  /** ✅ JSON inventory turnover: GET /api/reports/movements/turnover */
  getInventoryTurnover(opts: {
    from?: string;
    to?: string;
    productId?: number;
    categoryId?: number;
  } = {}): Observable<InventoryTurnoverRow[]> {
    let params = new HttpParams();
    if (opts.from)       params = params.set('from', opts.from);
    if (opts.to)         params = params.set('to', opts.to);
    if (opts.productId)  params = params.set('productId', String(opts.productId));
    if (opts.categoryId) params = params.set('categoryId', String(opts.categoryId));

    return this.http.get<InventoryTurnoverRow[]>(
      `${API_BASE}/reports/movements/turnover`,
      { params }
    );
  }

  /** ✅ Trend: GET /api/reports/trends/inventory-usage?from=&to= */
  getInventoryUsageTrend(from: string, to: string): Observable<InventoryTrendPoint[]> {
    let params = new HttpParams()
      .set('from', from)   // yyyy-MM-dd
      .set('to', to);      // yyyy-MM-dd

    return this.http.get<InventoryTrendPoint[]>(
      `${API_BASE}/reports/trends/inventory-usage`,
      { params }
    );
  }


  /* ============================ RETURN ORDERS ============================ */

  createReturnOrder(req: ReturnOrderRequest): Observable<ApiResponseDTO> {
    return this.http.post<ApiResponseDTO>(`${API_BASE}/return-orders`, req);
  }

  listReturnOrders(): Observable<ReturnOrderVM[]> {
    return this.http.get<ReturnOrderVM[]>(`${API_BASE}/return-orders`);
  }

  getReturnOrder(id: number): Observable<ReturnOrderVM> {
    return this.http.get<ReturnOrderVM>(`${API_BASE}/return-orders/${id}`);
  }

  /** Process a return using ROI ids (updates inventory on ACCEPT) */
  processReturnOrder(id: number, body: ReturnProcessRequest): Observable<ApiResponseDTO> {
    return this.http.post<ApiResponseDTO>(`${API_BASE}/return-orders/${id}/process`, body);
  }

  /**
   * Helper: process a return and refresh revenue stream so the dashboard updates.
   * Pass optional {start,end} (YYYY-MM-DD) to match your dashboard window.
   */
  processReturnOrderAndRefreshRevenue(
    id: number,
    body: ReturnProcessRequest,
    range?: { start?: string; end?: string }
  ): Observable<ApiResponseDTO> {
    return this.processReturnOrder(id, body).pipe(
      switchMap(res =>
        this.getTotalRevenue(range).pipe(
          tap(rv => this._revenue$.next(rv)),
          map(() => res)
        )
      )
    );
  }

  /* ============================ SHIPMENTS CACHE =========================== */

  private readonly SHIP_KEY = 'inv_shipments';
  readonly shipmentsUpdated$ = new Subject<void>();

  getCachedShipments(): ShipmentVM[] {
    try {
      const raw = localStorage.getItem(this.SHIP_KEY);
      const rows: ShipmentVM[] = raw ? JSON.parse(raw) : [];
      return this.coalesce(rows);
    } catch { return []; }
  }

  setCachedShipments(rows: ShipmentVM[]): void {
    const normalized = this.coalesce(rows);
    try { localStorage.setItem(this.SHIP_KEY, JSON.stringify(normalized)); } catch {}
    try { window.dispatchEvent(new CustomEvent('inv-shipments-updated')); } catch {}
    this.shipmentsUpdated$.next();
  }

  prependShipments(newOnes: ShipmentVM[]): ShipmentVM[] {
    const next = this.coalesce([...newOnes, ...this.getCachedShipments()]);
    this.setCachedShipments(next);
    return next;
  }

  clearShipmentsCache(): void {
    try { localStorage.removeItem(this.SHIP_KEY); } catch {}
    this.shipmentsUpdated$.next();
  }

  /* ============================ LIGHT RELOAD BUS =========================== */

  private ordersReloadSubject   = new Subject<void>();
  private productReloadSubject  = new Subject<number>();
  private lowStockReloadSubject = new Subject<void>();

  ordersReload$   = this.ordersReloadSubject.asObservable();
  productReload$  = this.productReloadSubject.asObservable();
  lowStockReload$ = this.lowStockReloadSubject.asObservable();

  reloadOrders() { this.ordersReloadSubject.next(); }
  reloadProduct(productId: number) { this.productReloadSubject.next(productId); }
  reloadLowStockWidget() { this.lowStockReloadSubject.next(); }

  /* =========================== Revenue (stream) =========================== */

  private _revenue$ = new BehaviorSubject<RevenueVM | null>(null);
  /** Subscribe in the dashboard for live updates after returns are processed */
  revenue$ = this._revenue$.asObservable();

  /**
   * GET /api/reports/movements/revenue
   * Accepts optional YYYY-MM-DD {start,end}. Returns net/gross/refunds.
   */
  getTotalRevenue(params: { start?: string; end?: string } = {}) {
    let httpParams = new HttpParams();
    if (params.start) httpParams = httpParams.set('start', params.start);
    if (params.end)   httpParams = httpParams.set('end', params.end);

    return this.http.get<RevenueVM>(
      `${API_BASE}/reports/movements/revenue`,
      { params: httpParams }
    );
  }

  /* ===================== Shipment coalesce helpers ===================== */

  private static readonly BUCKET_MS = 90_000; // 90s

  private totalQty(s: ShipmentVM): number {
    const items = Array.isArray(s.items) ? s.items : [];
    return items.reduce((n, it) => n + (Number(it?.qty) || 0), 0);
  }

  private bucketTimeMillis(iso: string): number {
    const t = Date.parse(iso ?? '');
    if (isNaN(t)) return 0;
    return Math.floor(t / InventoryApiService.BUCKET_MS) * InventoryApiService.BUCKET_MS;
  }

  private coarseKey(s: ShipmentVM): string {
    return `${s.poId}|${s.status}|${this.bucketTimeMillis(s.shippedAt)}`;
  }

  private prefer(a: ShipmentVM, b: ShipmentVM): ShipmentVM {
    const aHas = (a.items?.length ?? 0) > 0;
    const bHas = (b.items?.length ?? 0) > 0;
    if (aHas !== bHas) return aHas ? a : b;
    const aQty = this.totalQty(a); const bQty = this.totalQty(b);
    if (aQty !== bQty) return aQty > bQty ? a : b;
    const ta = Date.parse(a.shippedAt ?? '') || 0;
    const tb = Date.parse(b.shippedAt ?? '') || 0;
    if (ta !== tb) return ta > tb ? a : b;
    return a;
  }

  private coalesce(rows: ShipmentVM[]): ShipmentVM[] {
    const byKey = new Map<string, ShipmentVM>();
    for (const r of rows) {
      if (!r) continue;
      const t = Date.parse(r.shippedAt ?? '');
      if (!isNaN(t)) r.shippedAt = new Date(t).toISOString();
      const key = this.coarseKey(r);
      if (!byKey.has(key)) byKey.set(key, r);
      else byKey.set(key, this.prefer(byKey.get(key)!, r));
    }
    return Array.from(byKey.values())
      .filter(s => this.totalQty(s) > 0)
      .sort((a, b) => (Date.parse(b.shippedAt) || 0) - (Date.parse(a.shippedAt) || 0))
      .slice(0, 300);
  }

getSuppliers() {
  return this.http.get<any[]>('http://localhost:8099/api/suppliers');
}
createRawMaterial(data: any) {
  return this.http.post('http://localhost:8099/api/raw-materials', data);
}


// inventory-api.service.ts
requestProduction(productId: number, quantity: number, reason = 'LOW_STOCK', neededBy?: string) {
  return this.http.post(`${API_BASE}/production/requests`, {
    productId, quantity, reason, neededBy: neededBy ?? null
  });
}
listProductionRequests(status?: string) {
  const p = status ? `?status=${encodeURIComponent(status)}` : '';
  return this.http.get<any[]>(`${API_BASE}/production/requests${p}`);
}

createProductionRequest(payload: {
  productId: number;
  productName?: string;
  quantity: number;
  reason: string;
  neededBy?: string | null;
}) {
  return this.http.post(
    `${API_BASE}/production/requests`,
    payload
  );
}


}
