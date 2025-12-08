// import { Component, OnDestroy, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { Router, RouterModule } from '@angular/router';
// import { FormsModule } from '@angular/forms';
// import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
// import { forkJoin, Subscription } from 'rxjs';

// import { AuthService } from '../../services/authservice.service';
// import { InventoryApiService, ShipmentVM } from '../../services/inventory-api.service';
// import { InventorySocketService, InventoryEvent } from '../../services/inventory-socket.service';
// import { AdminUserService } from '../../services/adminuserservice.service';

// import { InventoryLiveUpdatesService } from '../../services/inventory-live-updates.service';
// import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';

// import {
//   PurchaseOrderVM,
//   LowStockVM,
//   ProductionSchedule,
//   ProductSummaryVM,
//   OrderCheckVM,
//   ProductListVM
// } from '../../models/inventory/inventory.model';

// type ProductLite = { id: number; name: string };
// type CategoryLite = { id: number; name: string };

// /** Matches the backend response of /low-stock/{productId}/auto-schedule */
// type AutoScheduleResponse = {
//   message?: string;
//   scheduledId?: number;
//   quantity?: number;
//   context?: any;
// };

// /** Local Page generic */
// type Page<T> = {
//   content: T[];
//   number: number;
//   size: number;
//   totalElements: number;
//   totalPages: number;
//   first: boolean;
//   last: boolean;
// };

// @Component({
//   selector: 'app-inventory-dashboard',
//   standalone: true,
//   imports: [CommonModule, RouterModule, FormsModule, ProfileDialogComponent],
//   templateUrl: './inventory-dashboard.component.html',
//   styleUrls: ['./inventory-dashboard.component.css']
// })
// export class InventoryDashboardComponent implements OnInit, OnDestroy {
//   // ---------- auth/identity ----------
//   email = '';
//   role  = '';

//   // ---------- generic UI state ----------
//   loading = false;
//   msg: string | null = null;
//   err: string | null = null;

//   // ---------- dashboard data ----------
//   orders: PurchaseOrderVM[] = [];
//   lowStock: LowStockVM[] = [];
//   schedules: ProductionSchedule[] = [];

//   // ---------- products list panel (paged) ----------
//   productsLoading = false;
//   productPage: Page<ProductListVM> | null = null; // <-- used in template pager
//   products: ProductLite[] = [];                   // mapped from productPage.content
//   productSearch = '';                             // client-side filter over current page
//   prodCategoryId: number | null | undefined = undefined;
//   prodLowOnly = false;
//   readonly productPageSize = 20;

//   productDetail: (ProductSummaryVM & { id: number; name: string }) | null = null;

//   // ---------- shipments ----------
//   shipments: ShipmentVM[] = [];
//   showShipmentsSection = false;

//   // ---------- open scheduling ----------
//   minBatch = 5;
//   openSchedVisible = false;
//   open = {
//     productId: 0,
//     quantity: 1,
//     startDate: new Date().toISOString().slice(0,10),
//     endDate: null as string | null,
//     remarks: ''
//   };
//   prodSummary: ProductSummaryVM | null = null;
//   prodLookupLoading = false;

//   // ---------- ship modal ----------
//   shipModalVisible = false;
//   shipLoading = false;
//   orderDetail: OrderCheckVM | null = null;
//   orderForAction: PurchaseOrderVM | null = null;

//   // ---------- Add Product (inline modal) ----------
//   addProdVisible = false;
//   addProdSubmitting = false;
//   newProd = {
//     name: '',
//     description: '',
//     unitPrice: 0,
//     quantity: 0,
//     image: '',
//     categoryId: null as number | null,
//   };

//   // ---------- Categories & inline-create ----------
//   catLoading = false;
//   categories: CategoryLite[] = [];
//   newCatMode = false;
//   newCatName = '';
//   newCatSaving = false;
//   catErr: string | null = null;

//   // ---------- Bulk category assignment state ----------
//   selectedProductIds = new Set<number>();
//   /** category chosen in the bulk toolbar (single category assignment) */
//   bulkCategoryId: number | null = null;
//   /** confirm modal visibility */
//   confirmBulkAssignVisible = false;
//   /** disables Confirm/Cancel while request in-flight */
//   bulkBusy = false;

//   // (kept only if you need multi-category in future; not used by template)
//   selectedCatIds: number[] = [];

//   // ---------- Profile dialog ----------
//   profileVisible = false;
//   profileUser: any | null = null;
//   profileImage: string | null = null;   // filename from backend
//   profileImgUrl?: SafeUrl;              // sanitized absolute URL

//   // ---------- sockets ----------
//   private wsSub?: Subscription;

//   constructor(
//     private auth: AuthService,
//     private router: Router,
//     private api: InventoryApiService,
//     private invWs: InventorySocketService,
//     private usersApi: AdminUserService,
//     private sanitizer: DomSanitizer,
//     public liveUpdates: InventoryLiveUpdatesService,
//   ) {}

//   // ---------------- lifecycle ----------------
//   ngOnInit(): void {
//     const token = this.auth.getDecodedToken();
//     if (!token || token.role !== 'INVENTORY_MANAGER') {
//       this.router.navigate(['/unauthorized']);
//       return;
//     }
//     this.email = token.sub;
//        this.role  = token.role;
//     this.prefetchAvatar();
//     this.shipments = this.api.getCachedShipments();
//     this.refreshAll();

//     // ensure categories are available for the bulk-assign selector
//     this.loadCategories();

//     this.wsSub = this.invWs.stream().subscribe((ev) => {
//       if (!ev) return;
//       this.handleWsEvent(ev);
//     });
//   }

//   private prefetchAvatar(): void {
//     this.usersApi.getMyProfile().subscribe({
//       next: me => {
//         this.profileUser  = me;
//         this.profileImage = me?.profileImg ?? null;
//         this.updateProfileImgUrl(this.profileImage);
//       },
//       error: () => {
//         this.profileImage = null;
//         this.profileImgUrl = undefined;
//       }
//     });
//   }

//   ngOnDestroy(): void {
//     this.wsSub?.unsubscribe();
//   }

//   logout() { this.auth.logout(); }

//   // ---------------- shipments cache helpers ----------------
//   private saveShipmentsToShared(rows: ShipmentVM[]) {
//     this.shipments = rows;
//     this.api.setCachedShipments(rows);
//   }
//   private prependShipmentsShared(newOnes: ShipmentVM[]) {
//     this.shipments = this.api.prependShipments(newOnes);
//   }

//   // ---------------- item helpers ----------------
//   itemNameFromRow(row: any): string {
//     return (
//       row?.product?.name ?? row?.rawMaterial?.name ?? row?.productName ??
//       row?.rawMaterialName ?? row?.name ?? row?.itemName ?? row?.sku ?? 'Item'
//     );
//   }
//   itemQtyFromRow(row: any): number {
//     const q = row?.quantity ?? row?.qty ?? row?.required ?? row?.requestQty ?? 0;
//     return Number.isFinite(q) ? q : 0;
//   }

//   // ---------------- main refresh ----------------
//   refreshAll(): void {
//     this.msg = this.err = null;
//     this.loading = true;

//     forkJoin({
//       orders: this.api.getDashboardOrders(),
//       low: this.api.getLowStock(),
//       schedules: this.api.listProductionSchedules()
//     }).subscribe({
//       next: ({ orders, low, schedules }) => {
//         const incoming: PurchaseOrderVM[] = (orders || []).filter(o =>
//           (o?.orderType || '').toUpperCase() === 'CUSTOMER' &&
//           (o?.paymentStatus || '').toUpperCase() === 'PAID'
//         );

//         const shippedOrders = incoming.filter(o => (o.status || '').toUpperCase() === 'SHIPPED');
//         if (shippedOrders.length) {
//           const existing = new Set((this.shipments || []).map(s => s.poId));
//           const toAppend: ShipmentVM[] = shippedOrders
//             .filter(o => !existing.has(o.poId!))
//             .map(o => ({
//               poId: o.poId!,
//               status: 'SHIPPED',
//               shippedAt: (o as any).shippedAt || (o as any).updatedAt || new Date().toISOString(),
//               items: (o.items || []).map(it => ({
//                 name: this.itemNameFromRow(it),
//                 qty: this.itemQtyFromRow(it)
//               }))
//             }));
//           if (toAppend.length) this.prependShipmentsShared(toAppend);
//         }

//         const notShipped = incoming.filter(o => (o.status || '').toUpperCase() !== 'SHIPPED');
//         this.orders    = notShipped.sort((a,b) => (a.poId ?? 0) - (b.poId ?? 0));
//         this.lowStock  = (low || []).sort((a,b) => (a.name || '').localeCompare(b.name || ''));
//         this.schedules = (schedules || []).sort((a,b) => a.id - b.id);

//         // 🔁 Load first page of products for the right pane
//         this.loadAllProducts(true);
//       },
//       error: (e: any) => {
//         console.error('Inventory load error:', e);
//         this.err = typeof e?.error === 'string' ? e.error : 'Failed to load dashboard';
//       },
//       complete: () => (this.loading = false)
//     });
//   }

//   // ---------------- products list (paged) ----------------
//   private mapToLite(rows: ProductListVM[]): ProductLite[] {
//     return (rows || []).map(r => ({
//       id: (r as any).id ?? (r as any).productId ?? (r as any).productsId,
//       name: (r as any).name ?? (r as any).productsName ?? '(Product)'
//     })).filter(x => !!x.id);
//   }

//   private fetchProductsPage(pageIndex: number): void {
//     this.productsLoading = true;
//     const q = (this.productSearch || '').trim();
//     this.api.productsPaged({
//       page: pageIndex,
//       size: this.productPageSize,
//       categoryId: this.prodCategoryId ?? undefined,
//       lowOnly: this.prodLowOnly,
//       q: q || undefined
//     }).subscribe({
//       next: (pg: Page<ProductListVM>) => {
//         this.productPage = pg;
//         this.products = this.mapToLite(pg.content || []);
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.err = e?.error?.message || 'Failed to load products';
//       },
//       complete: () => (this.productsLoading = false)
//     });
//   }

//   /** resetPage=true loads page 0; otherwise keeps current page index */
//   private loadAllProducts(resetPage = false): void {
//     const page = resetPage ? 0 : (this.productPage?.number ?? 0);
//     this.fetchProductsPage(page);
//   }

//   /** Template uses this for «First, ‹Prev, page #, Next›, Last» */
//   goPage(index: number): void {
//     if (!this.productPage) { this.fetchProductsPage(0); return; }
//     const total = Math.max(1, this.productPage.totalPages);
//     const clamped = Math.max(0, Math.min(total - 1, index));
//     if (clamped !== this.productPage.number) {
//       this.fetchProductsPage(clamped);
//     }
//   }

//   get filteredProducts(): ProductLite[] {
//     const base = this.products || [];
//     const q = (this.productSearch || '').trim().toLowerCase();
//     if (!q) return base;
//     return base.filter(p =>
//       (p.name || '').toLowerCase().includes(q) || String(p.id).includes(q)
//     );
//   }

//   selectProduct(p: ProductLite) {
//     this.msg = this.err = null;
//     this.productDetail = null;
//     if (!p?.id) return;

//     this.api.getProductSummary(p.id).subscribe({
//       next: (d) => { this.productDetail = { ...d, id: d.id, name: d.name || '(Product)' }; },
//       error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to load product detail'; }
//     });
//   }
//   clearProductDetail() { this.productDetail = null; }

//   // ---------- Bulk category assignment helpers ----------
//   /** is product id in the selected set */
//   isProdSelected(id: number) { return this.selectedProductIds.has(id); }

//   toggleProdSelection(id: number, checked: boolean) {
//     if (!id) return;
//     checked ? this.selectedProductIds.add(id) : this.selectedProductIds.delete(id);
//   }

//   /** Select/Deselect all *visible* products on the current page (after filter) */
//   toggleSelectAllOnPage(checked: boolean) {
//     this.filteredProducts.forEach(p => this.toggleProdSelection(p.id, checked));
//   }

//   /** Count how many selected products are currently visible on the page */
//   selectedOnPageCount(): number {
//     const idsOnPage = new Set(this.filteredProducts.map(p => p.id));
//     let n = 0;
//     this.selectedProductIds.forEach(id => { if (idsOnPage.has(id)) n++; });
//     return n;
//   }

//   /** Safe category name for display in the confirm modal */
//   getCategoryName(id: number | null): string {
//     if (!id) return '—';
//     const c = (this.categories || []).find(x => x.id === id);
//     return c?.name ?? `Category #${id}`;
//   }

//   /** Show confirm modal (guarded by selection + chosen category) */
//   openBulkAssignConfirm() {
//     if (!this.bulkCategoryId) { this.err = 'Choose a category first.'; return; }
//     if (this.selectedOnPageCount() === 0) { this.err = 'Select at least one product.'; return; }
//     this.err = null;
//     this.msg = null;
//     this.confirmBulkAssignVisible = true;
//   }

//   /** Hide confirm modal */
//   cancelBulkAssignConfirm() {
//     this.confirmBulkAssignVisible = false;
//   }

//   /** Finalize bulk assignment for selected products on the current page */
//   confirmBulkAssign() {
//     if (!this.bulkCategoryId) return;
//     const productIds = this.filteredProducts
//       .filter(p => this.selectedProductIds.has(p.id))
//       .map(p => p.id);

//     if (productIds.length === 0) { this.err = 'Nothing selected on this page.'; return; }

//     this.err = null;
//     this.msg = null;
//     this.bulkBusy = true;

//     this.api.assignCategories({ productIds, categoryIds: [this.bulkCategoryId] }).subscribe({
//       next: (res: any) => {
//         this.msg = typeof res === 'string' ? res : 'Categories assigned.';
//         // clear only ids from this page so selections on other pages are preserved
//         productIds.forEach(id => this.selectedProductIds.delete(id));
//         this.bulkBusy = false;
//         this.confirmBulkAssignVisible = false;
//         this.loadAllProducts(false);
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.err = e?.error?.message || e?.error || 'Failed to assign categories';
//         this.bulkBusy = false;
//       }
//     });
//   }

//   /** (optional legacy single-call without confirm) */
//   bulkAssignCategories() {
//     this.msg = this.err = null;

//     const productIds = Array.from(this.selectedProductIds);
//     const categoryIds = (this.selectedCatIds || []).filter(x => x != null);

//     if (productIds.length === 0) { this.err = 'Pick at least one product.'; return; }
//     if (categoryIds.length === 0) { this.err = 'Pick at least one category.'; return; }

//     this.api.assignCategories({ productIds, categoryIds }).subscribe({
//       next: (text: any) => {
//         this.msg = typeof text === 'string' ? text : 'Categories assigned.';
//         this.selectedProductIds.clear();    // clear checks
//         this.loadAllProducts(false);        // refresh current page
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.err = e?.error?.message || e?.error || 'Failed to assign categories';
//       }
//     });
//   }

//   // ---------------- UI helpers ----------------
//   private clampPct(x: number): number {
//     if (!Number.isFinite(x)) return 0;
//     if (x < 0) return 0;
//     if (x > 100) return 100;
//     return Math.round(x);
//   }
//   meterPctLow(p: LowStockVM): number {
//     const on = p.onHand ?? 0;
//     const rs = p.reserved ?? 0;
//     const avail = on - rs;
//     const denom = Math.max(1, (p.threshold ?? on ?? 1));
//     return this.clampPct((avail / denom) * 100);
//   }
//   meterPctDetail(): number {
//     const d = this.productDetail;
//     if (!d) return 0;
//     const avail = (d.available ?? Math.max(0, (d.onHand ?? 0) - (d.reserved ?? 0)));
//     const denom = Math.max(1, (d.reorderPoint ?? d.onHand ?? 1));
//     return this.clampPct((avail / denom) * 100);
//   }
//   available(p: LowStockVM) { return (p.onHand ?? 0) - (p.reserved ?? 0); }
//   statusChip(status: string | null | undefined) {
//     const s = (status || '').toUpperCase();
//     return {
//       'chip': true,
//       'chip-success': s === 'ALLOCATED',
//       'chip-warn': s === 'AWAITING_PRODUCTION',
//       'chip-muted': s === 'CREATED' || s === 'PAID',
//       'chip-info': s === 'SHIPPED'
//     };
//   }
//   trackById(_: number, row: any) {
//     return row?.poId ?? row?.productId ?? row?.id ?? row;
//   }
//   allocatedCount() { return this.orders.filter(o => (o.status || '').toUpperCase() === 'ALLOCATED').length; }
//   awaitingProdCount() { return this.orders.filter(o => (o.status || '').toUpperCase() === 'AWAITING_PRODUCTION').length; }
//   shippedCount() { return this.shipments.length; }

//   // ---------------- orders panel ----------------
//   openShipModal(o: PurchaseOrderVM) {
//     this.msg = this.err = null;
//     const id = o?.poId;
//     if (id == null) { this.err = 'Order id is missing.'; return; }
//     this.orderForAction = o;
//     this.shipModalVisible = true;
//     this.loadOrderDetail(id);
//   }

//   private loadOrderDetail(orderId: number) {
//     this.shipLoading = true;
//     this.api.getOrderDetail(orderId).subscribe({
//       next: (d: OrderCheckVM) => { this.orderDetail = this.normalizeOrderDetail(d); },
//       error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to load order detail'; },
//       complete: () => this.shipLoading = false
//     });
//   }

//   private normalizeOrderDetail(d: OrderCheckVM): OrderCheckVM {
//     const toNum = (v: any, def = 0) => {
//       const n = Number(v);
//       return Number.isFinite(n) ? n : def;
//     };
//     const orderIsAllocated = (d.status || '').toUpperCase() === 'ALLOCATED';

//     const items = (d.items || []).map((raw: any) => {
//       const name      = this.itemNameFromRow(raw);
//       const required  = toNum(raw.required ?? raw.qty ?? raw.quantity);
//       const onHand    = toNum(raw.onHand ?? raw.stock);
//       const reserved  = toNum(raw.reserved);
//       const available = Number.isFinite(raw.available) ? toNum(raw.available) : Math.max(0, onHand - reserved);

//       let allocatedQty = toNum(
//         raw.allocatedQty ?? raw.allocated ?? raw.reservedForOrder ?? raw.reservedForThisOrder
//       );
//       if (orderIsAllocated && allocatedQty === 0) allocatedQty = required;

//       const effectiveAvailable = allocatedQty > 0 ? allocatedQty : available;
//       const shortage = Math.max(0, required - effectiveAvailable);

//       return { ...raw, name, required, onHand, reserved, available, allocatedQty, shortage };
//     });

//     const allInStock = items.every((it: any) => (it.shortage ?? 0) === 0);
//     return { ...d, items, allInStock } as OrderCheckVM;
//   }

//   allocateNow() {
//     if (!this.orderForAction) return;
//     const id = this.orderForAction.poId;
//     if (id == null) { this.err = 'Order id is missing.'; return; }

//     this.msg = this.err = null;
//     this.shipLoading = true;
//     this.api.allocateOrder(id).subscribe({
//       next: (res:any) => {
//         this.msg = res?.message || 'Allocated';
//         this.loadOrderDetail(id);
//         this.refreshAll();
//       },
//       error: (e: any) => { console.error(e); this.err = (e?.error?.message || 'Allocation failed'); },
//       complete: () => this.shipLoading = false
//     });
//   }

//   shipNow() {
//     if (!this.orderForAction) return;
//     const id = this.orderForAction.poId;
//     if (id == null) { this.err = 'Order id is missing.'; return; }

//     this.msg = this.err = null;
//     this.shipLoading = true;
//     this.api.shipOrder(id).subscribe({
//       next: (res:any) => {
//         const shippedAt = new Date().toISOString();
//         const items = (this.orderDetail?.items || []).map(it => ({
//           name: this.itemNameFromRow(it),
//           qty: this.itemQtyFromRow(it)
//         }));
//         const s: ShipmentVM = { poId: id, status: 'SHIPPED', shippedAt, items };
//         this.prependShipmentsShared([s]);
//         this.msg = res?.message || 'Shipped';
//         this.shipModalVisible = false;
//         this.orderDetail = null;
//         this.orderForAction = null;
//         this.refreshAll();
//         setTimeout(() => this.goToShipments(), 50);
//       },
//       error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Ship failed'; },
//       complete: () => this.shipLoading = false
//     });
//   }

//   // ---------------- low stock ----------------
//   updateThreshold(row: LowStockVM) {
//     if (row.threshold == null || row.threshold < 0) return alert('Please enter a non-negative threshold.');
//     this.msg = this.err = null;
//     this.api.updateThreshold(row.productId, row.threshold).subscribe({
//       next: () => { this.msg = `Threshold saved for ${row.name}`; this.refreshAll(); },
//       error: (e: any) => { console.error(e); this.err = e?.error || 'Failed to save threshold'; }
//     });
//   }

//   autoSchedule(row: LowStockVM) {
//     this.msg = this.err = null;
//     this.api.autoSchedule(row.productId, this.minBatch).subscribe({
//       next: (res: AutoScheduleResponse | string) => {
//         let text: string;
//         if (typeof res === 'string') {
//           text = res;
//         } else if (res && typeof res === 'object' && 'scheduledId' in res && (res as AutoScheduleResponse).scheduledId != null) {
//           text = `Production scheduled (ID ${(res as AutoScheduleResponse).scheduledId})`;
//         } else {
//           text = (res as AutoScheduleResponse).message ?? JSON.stringify(res);
//         }
//         this.msg = `${row.name}: ${text}`;
//         this.refreshAll();
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.err = e?.error?.message || e?.message || 'Failed to auto-schedule';
//       }
//     });
//   }

//   // ---------------- product detail actions ----------------
//   saveDetailThreshold() {
//     const d = this.productDetail;
//     if (!d) return;
//     const row: LowStockVM = {
//       productId: d.id,
//       name: d.name,
//       onHand: d.onHand ?? 0,
//       reserved: d.reserved ?? 0,
//       available: d.available ?? Math.max(0, (d.onHand ?? 0) - (d.reserved ?? 0)),
//       threshold: d.reorderPoint ?? 0
//     };
//     this.updateThreshold(row);
//   }

//   autoScheduleFromDetail() {
//     const d = this.productDetail;
//     if (!d) return;
//     this.msg = this.err = null;

//     this.api.autoSchedule(d.id, this.minBatch).subscribe({
//       next: (res: AutoScheduleResponse | string) => {
//         let text: string;
//         if (typeof res === 'string') {
//           text = res;
//         } else if (res && typeof res === 'object' && 'scheduledId' in res && (res as AutoScheduleResponse).scheduledId != null) {
//           text = `Production scheduled (ID ${(res as AutoScheduleResponse).scheduledId})`;
//         } else {
//           text = (res as AutoScheduleResponse).message ?? JSON.stringify(res);
//         }
//         this.msg = `${d.name}: ${text}`;
//         this.refreshAll();
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.err = e?.error?.message || e?.message || 'Failed to auto-schedule';
//       }
//     });
//   }

//   // ---------------- open scheduling ----------------
//   openScheduling() {
//     this.msg = this.err = null;
//     this.addProdVisible = false;     // close others
//     this.shipModalVisible = false;
//     this.openSchedVisible = true;
//     this.prodSummary = null;
//     this.prodLookupLoading = false;
//   }

//   onProductIdChanged(id: number | null) {
//     this.prodSummary = null;
//     if (!id || id <= 0) return;
//     this.prodLookupLoading = true;
//     this.api.getProductSummary(id).subscribe({
//       next: (s) => { this.prodSummary = s; this.prodLookupLoading = false; },
//       error: (e: any) => {
//         console.error(e);
//         this.prodLookupLoading = false;
//         this.prodSummary = null;
//         this.err = e?.error?.message || 'Product not found';
//       }
//     });
//   }

//   private toIso(d: string | null) { return d ? new Date(d).toISOString() : null; }

//   submitOpenSchedule() {
//     if (!this.open.productId || this.open.productId <= 0) return alert('Enter a valid Product ID');
//     if (!this.open.quantity || this.open.quantity <= 0) return alert('Quantity must be > 0');
//     if (!this.open.startDate) return alert('Start date is required');

//     const payload = {
//       product: { id: this.open.productId },
//       quantity: this.open.quantity,
//       startDate: this.toIso(this.open.startDate),
//       endDate: this.toIso(this.open.endDate)
//     };

//     this.msg = this.err = null;
//     this.api.openScheduleEntity(payload).subscribe({
//       next: (res: any) => {
//         this.msg = res?.message || 'Open schedule created';
//         this.openSchedVisible = false;
//         this.refreshAll();
//       },
//       error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to open schedule'; }
//     });
//   }

//   safeMeterWidth(): number {
//     if (!this.prodSummary) return 0;
//     const avail = (this.prodSummary.available ?? 0);
//     const denom = Math.max(1, (this.prodSummary.reorderPoint ?? this.prodSummary.onHand ?? 1));
//     const pct = (avail / denom) * 100;
//     return this.clampPct(pct);
//   }

//   // ---------------- shipments helpers ----------------
//   totalQty(s: ShipmentVM): number {
//     return (s.items || []).reduce((acc, it) => acc + (it.qty || 0), 0);
//   }
//   goToShipments() {
//     this.showShipmentsSection = !this.showShipmentsSection;
//     if (this.showShipmentsSection) {
//       const el = document.getElementById('shipments-card');
//       if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
//     }
//   }

//   // ---------------- complete production ----------------
//   completeProductionPrompt() {
//     const input = prompt('Enter ProductionSchedule ID to complete:');
//     if (!input) return;
//     const id = Number(input);
//     if (Number.isNaN(id)) { alert('Invalid ID'); return; }

//     this.msg = this.err = null;
//     this.api.completeProduction(id).subscribe({
//       next: () => { this.msg = `Production #${id} completed`; this.refreshAll(); },
//       error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to complete production'; }
//     });
//   }

//   // ---------------- profile helpers ----------------
//   openProfile(): void {
//     this.profileVisible = true;
//     this.usersApi.getAllUsers().subscribe(users => {
//       const me = users.find((u: any) => u.email === this.email) || null;
//       this.profileUser  = me;
//       this.profileImage = me?.profileImg ?? null;
//       this.updateProfileImgUrl(this.profileImage);
//     });
//   }

//   onProfileSaved(): void {
//     this.usersApi.getAllUsers().subscribe(users => {
//       const me = users.find((u: any) => u.email === this.email);
//       if (me) {
//         this.profileUser = me;
//         this.profileImage = me.profileImg || null;
//         this.updateProfileImgUrl(this.profileImage);
//       }
//     });
//   }

//   getImageUrl(filename: string): string {
//     return this.usersApi.getPublicImageUrl(filename);
//   }

//   private updateProfileImgUrl(filename?: string | null) {
//     if (!filename) { this.profileImgUrl = undefined; return; }
//     this.profileImgUrl = this.sanitizer.bypassSecurityTrustUrl(this.getImageUrl(filename));
//   }

//   /** Helper for template: accepts filename or full URL */
//   getSafeUrl(value: string | null | undefined): SafeUrl {
//     if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
//     const isAbsolute = /^https?:\/\//i.test(value) || value.startsWith('data:');
//     const url = isAbsolute ? value : this.getImageUrl(value);
//     return this.sanitizer.bypassSecurityTrustUrl(url);
//   }

//   // ---------------- Add Product Modal ----------------
//   openAddProduct() {
//     this.msg = this.err = null;
//     this.openSchedVisible = false;   // close others
//     this.shipModalVisible = false;
//     this.addProdVisible = true;
//     this.newProd = {
//       name: '',
//       description: '',
//       unitPrice: 0,
//       quantity: 0,
//       image: '',
//       categoryId: null
//     };
//     this.loadCategories();
//   }

//   cancelAddProduct() {
//     this.addProdVisible = false;
//   }

//   private loadCategories() {
//     this.catErr = null;
//     this.catLoading = true;
//     this.api.getCategories().subscribe({
//       next: (rows) => {
//         this.categories = (rows || []).sort((a,b) => (a.name||'').localeCompare(b.name||''));
//       },
//       error: (e: any) => {
//         console.error(e);
//         this.catErr = e?.error?.message || 'Failed to load categories';
//       },
//       complete: () => this.catLoading = false
//     });
//   }

//   toggleNewCat() {
//     this.newCatMode = !this.newCatMode;
//     this.newCatName = '';
//     this.catErr = null;
//   }

//   saveNewCategory() {
//     if (!this.newCatName || !this.newCatName.trim()) {
//       this.catErr = 'Category name is required.';
//       return;
//     }
//     this.newCatSaving = true;
//     this.catErr = null;
//     this.api.createCategory(this.newCatName.trim()).subscribe({
//       next: (created:any) => {
//         const cat = {
//           id: created?.id ?? created?.categoryId ?? created?.categoriesId,
//           name: created?.name ?? created?.categoryName
//         };
//         if (cat?.id) {
//           this.categories = [cat, ...this.categories]
//             .sort((a,b) => (a.name||'').localeCompare(b.name||''));
//           this.newProd.categoryId = cat.id;
//           this.newCatMode = false;
//           this.newCatName = '';
//         }
//       },
//       error: (e:any) => {
//         console.error(e);
//         this.catErr = e?.error?.message || e?.error || 'Failed to create category';
//       },
//       complete: () => this.newCatSaving = false
//     });
//   }

//   private sanitizeNewProd(p: typeof this.newProd) {
//     return {
//       ...p,
//       name: (p.name || '').trim(),
//       description: (p.description || '').trim() || null,
//       image: (p.image || '').trim() || null,
//       unitPrice: p.unitPrice == null || p.unitPrice < 0 ? 0 : p.unitPrice,
//       quantity: p.quantity == null || p.quantity < 0 ? 0 : p.quantity,
//       categoryId: p.categoryId && p.categoryId > 0 ? p.categoryId : null
//     };
//   }

//   saveNewProduct() {
//     this.msg = this.err = null;

//     if (!this.newProd.name || !this.newProd.name.trim()) {
//       this.err = 'Product name is required.';
//       return;
//     }
//     if (this.newProd.unitPrice != null && this.newProd.unitPrice < 0) {
//       this.err = 'Unit price cannot be negative.';
//       return;
//     }
//     if (this.newProd.quantity != null && this.newProd.quantity < 0) {
//       this.err = 'Quantity cannot be negative.';
//       return;
//     }

//     const payload: any = this.sanitizeNewProd(this.newProd);

//     if (this.newCatMode && this.newCatName && this.newCatName.trim()) {
//       payload.categoryName = this.newCatName.trim();
//       payload.categoryId = null;
//     }

//     this.addProdSubmitting = true;
//     this.api.createProduct(payload).subscribe({
//       next: () => {
//         this.msg = 'Product created successfully';
//         this.addProdVisible = false;
//         this.addProdSubmitting = false;
//         this.newCatName = '';
//         this.refreshAll();
//       },
//       error: (e: any) => {
//         this.err = e?.error?.message || e?.error || 'Failed to create product';
//         this.addProdSubmitting = false;
//       }
//     });
//   }

//   // ---------------- WebSocket handlers ----------------
//   private handleWsEvent(ev: InventoryEvent) {
//     switch (ev.type) {
//       case 'product_onhand_changed':
//       case 'product_reserved_changed': {
//         const pid = (ev as any).productId;
//         const idx = this.lowStock.findIndex(x => x.productId === pid);
//         if (idx >= 0) {
//           const row = this.lowStock[idx];
//           const onHand   = (ev as any).onHand   ?? row.onHand;
//           const reserved = (ev as any).reserved ?? row.reserved;
//           const available = (ev as any).available ?? Math.max(0, onHand - reserved);
//           this.lowStock[idx] = { ...row, onHand, reserved, available };
//         }
//         if (this.productDetail?.id === pid) {
//           this.api.getProductSummary(pid).subscribe({
//             next: d => this.productDetail = { ...d, id: d.id, name: d.name || '(Product)' }
//           });
//         }
//         break;
//       }

//       case 'threshold_changed': {
//         const pid = (ev as any).productId;
//         const rp  = (ev as any).reorderPoint;

//         if (this.productDetail?.id === pid) {
//           this.productDetail = {
//             ...(this.productDetail as any),
//             id: this.productDetail!.id,
//             name: this.productDetail!.name,
//             reorderPoint: rp
//           } as any;
//         }

//         this.api.getLowStock().subscribe({
//           next: (low) => {
//             this.lowStock = (low || []).sort((a,b) => (a.name || '').localeCompare(b.name || ''));
//           }
//         });

//         break;
//       }

//       case 'production_opened': {
//         this.schedules = [
//           { id: (ev as any).psId, product: { id: (ev as any).productId } as any, quantity: (ev as any).quantity } as any,
//           ...this.schedules
//         ];
//         break;
//       }

//       case 'production_completed': {
//         this.api.getDashboardOrders().subscribe({
//           next: orders => {
//             const incoming = (orders || []).filter(o =>
//               (o?.orderType || '').toUpperCase() === 'CUSTOMER' &&
//               (o?.paymentStatus || '').toUpperCase() === 'PAID'
//             );
//             this.orders = incoming.filter(o => (o.status || '').toUpperCase() !== 'SHIPPED')
//                                   .sort((a,b) => (a.poId ?? 0) - (b.poId ?? 0));
//           }
//         });
//         this.api.getLowStock().subscribe({
//           next: low => {
//             this.lowStock = (low || []).sort((a,b) => (a.name || '').localeCompare(b.name || ''));
//           }
//         });
//         if (this.productDetail?.id === (ev as any).productId) {
//           this.api.getProductSummary((ev as any).productId).subscribe({
//             next: d => this.productDetail = { ...d, id: d.id, name: d.name || '(Product)' }
//           });
//         }
//         break;
//       }

//       case 'order_created':
//       case 'order_updated':
//       case 'order_status_changed': {
//         this.api.getDashboardOrders().subscribe({
//           next: (orders) => {
//             const incoming = (orders || []).filter(o =>
//               (o?.orderType || '').toUpperCase() === 'CUSTOMER' &&
//               (o?.paymentStatus || '').toUpperCase() === 'PAID'
//             );
//             const shippedOrders = incoming.filter(o => (o.status || '').toUpperCase() === 'SHIPPED');
//             if (shippedOrders.length) {
//               const existing = new Set((this.shipments || []).map(s => s.poId));
//               const toAppend: ShipmentVM[] = shippedOrders
//                 .filter(o => !existing.has(o.poId!))
//                 .map(o => ({
//                   poId: o.poId!, status: 'SHIPPED',
//                   shippedAt: (o as any).shippedAt || (o as any).updatedAt || new Date().toISOString(),
//                   items: (o.items || []).map(it => ({ name: this.itemNameFromRow(it), qty: this.itemQtyFromRow(it) }))
//                 }));
//               if (toAppend.length) this.prependShipmentsShared(toAppend);
//             }
//             const notShipped = incoming.filter(o => (o.status || '').toUpperCase() !== 'SHIPPED');
//             this.orders = notShipped.sort((a,b) => (a.poId ?? 0) - (b.poId ?? 0));
//           }
//         });
//         break;
//       }

//       case 'order_shipped': {
//         const id = (ev as any).orderId;
//         this.orders = this.orders.filter(o => o.poId !== id);
//         this.prependShipmentsShared([{
//           poId: id,
//           status: 'SHIPPED',
//           shippedAt: new Date().toISOString(),
//           items: []
//         }]);
//         break;
//       }

//       case 'return_flag': {
//         const name = (ev as any).name || `Product #${(ev as any).productId}`;
//         const cnt  = (ev as any).countInWindow ?? '?';
//         const wnd  = (ev as any).windowDays ?? '?';
//         const thr  = (ev as any).threshold ?? '?';
//         this.msg = `Heads up: repeated returns detected for ${name} (${cnt}/${wnd}d, threshold ${thr}).`;
//         break;
//       }

//       case 'negative_stock': {
//         const name = (ev as any).name || `Product #${(ev as any).productId}`;
//         this.msg = `Negative stock detected for ${name} (on-hand ${(ev as any).onHand}).`;
//         this.api.getLowStock().subscribe({ next: low => {
//           this.lowStock = (low || []).sort((a,b) => (a.name || '').localeCompare(b.name || ''));
//         }});
//         break;
//       }

//       default:
//         break;
//     }
//   }


//   downloadMovements(format: 'csv' | 'pdf' | 'xlsx') {
//   this.msg = this.err = null;
//   this.loading = true;

//   const opts: any = {}; // add filters here if you want (from, to, productId, etc.)

//   this.api.downloadMovements(format, opts).subscribe({
//     next: (blob) => {
//       const ext = format === 'xlsx' ? 'xlsx' : (format === 'pdf' ? 'pdf' : 'csv');
//       const filename = `movements_${new Date().toISOString().slice(0, 10)}.${ext}`;

//       const url = URL.createObjectURL(blob);
//       const a = document.createElement('a');
//       a.href = url;
//       a.download = filename;
//       document.body.appendChild(a);
//       a.click();
//       a.remove();
//       URL.revokeObjectURL(url);

//       this.msg = `Downloaded ${filename}`;
//       this.loading = false;
//     },
//     error: (e: any) => {
//       this.err = e?.error?.message || e?.message || 'Failed to download report';
//       this.loading = false;
//     }
//   });
// }

// }


// src/app/components/inventory-dashboard/inventory-dashboard.component.ts
// src/app/components/inventory-dashboard/inventory-dashboard.component.ts
import { Component, OnDestroy, OnInit, ElementRef, Renderer2,  HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { forkJoin, Subscription } from 'rxjs';
import { SupplierVM } from '../../models/inventory/inventory.model';

import { AuthService } from '../../services/authservice.service';
import {
  InventoryApiService,
  ShipmentVM,
  ReturnOrderRequest,
  ReturnOrderVM,
  ReportFormat
} from '../../services/inventory-api.service';
import { InventorySocketService, InventoryEvent } from '../../services/inventory-socket.service';
import { AdminUserService } from '../../services/adminuserservice.service';

import { InventoryLiveUpdatesService } from '../../services/inventory-live-updates.service';
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';
import { NgSelectModule } from '@ng-select/ng-select';
import { NgxChartsModule } from '@swimlane/ngx-charts';
import { ScaleType } from '@swimlane/ngx-charts';



import {
  PurchaseOrderVM,
  LowStockVM,
  ProductionSchedule,
  ProductSummaryVM,
  OrderCheckVM,
  ProductListVM
} from '../../models/inventory/inventory.model';

type ProductLite = { id: number; name: string };
type CategoryLite = { id: number; name: string };

/** Matches the backend response of /low-stock/{productId}/auto-schedule */
type AutoScheduleResponse = {
  message?: string;
  scheduledId?: number;
  quantity?: number;
  context?: any;
};

/** Local Page generic */
type Page<T> = {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

@Component({
  selector: 'app-inventory-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ProfileDialogComponent,NgSelectModule,NgxChartsModule],
  templateUrl: './inventory-dashboard.component.html',
  styleUrls: ['./inventory-dashboard.component.css']
})
export class InventoryDashboardComponent implements OnInit, OnDestroy {
  // ---------- auth/identity ----------
  email = '';
  role  = '';

  // total revenue KPI
  totalRevenueInr = 0;

  // ---------- generic UI state ----------
  loading = false;
  msg: string | null = null;
  err: string | null = null;

  // ---------- dashboard data ----------
  orders: PurchaseOrderVM[] = [];
  lowStock: LowStockVM[] = [];
  schedules: ProductionSchedule[] = [];

  // ---------- alerts dropdown ----------
  alertsDropdownVisible = false;
  private globalClickUnlistener?: () => void;


  // ---------- Add Raw Material ----------
  addRawVisible = false;
  addRawSubmitting = false;
  suppliers: SupplierVM[] = [];
  rawErr: string | null = null;
  rawMsg: string | null = null;
  newRaw = {
    name: '',
    description: '',
    unitPrice: 0,
    quantity: 0,
    image: '',
    supplierId: null as number | null,
  };


  // ---------- Filters & Search additions ----------
  orderSearch: string = '';
  orderStartDate: string | null = null;
  orderEndDate: string | null = null;

  lowStockSearch: string = '';

  returnSearch: string = '';
  returnStartDate: string | null = null;
  returnEndDate: string | null = null;

  // ---------- products list panel (paged) ----------
  productsLoading = false;
  productPage: Page<ProductListVM> | null = null;
  products: ProductLite[] = [];
  productSearch = '';
  prodCategoryId: number | null | undefined = undefined;
  prodLowOnly = false;
  readonly productPageSize = 10;

  productDetail: (ProductSummaryVM & { id: number; name: string }) | null = null;

  // ---------- shipments ----------
  shipments: ShipmentVM[] = [];
  showShipmentsSection = false;


  dropdownVisible: boolean = false;

  

  // ---------- open scheduling ----------
  minBatch = 5;
  openSchedVisible = false;
  open = {
    productId: 0,
    quantity: 1,
    startDate: new Date().toISOString().slice(0,10),
    endDate: null as string | null,
    remarks: ''
  };
  prodSummary: ProductSummaryVM | null = null;
  prodLookupLoading = false;

  // ---------- ship modal ----------
  shipModalVisible = false;
  shipLoading = false;
  orderDetail: OrderCheckVM | null = null;
  orderForAction: PurchaseOrderVM | null = null;

  // ---------- Add Product (inline modal) ----------
  addProdVisible = false;
  addProdSubmitting = false;
  newProd = {
    name: '',
    description: '',
    unitPrice: 0,
    quantity: 0,
    image: '',
    categoryId: null as number | null,
  };


notifications: { text: string; time: Date; read?: boolean }[] = [];



  // ---------- Categories & inline-create ----------
  catLoading = false;
  categories: CategoryLite[] = [];
  newCatMode = false;
  newCatName = '';
  newCatSaving = false;
  catErr: string | null = null;

  // ---------- Bulk category assignment ----------
  selectedProductIds = new Set<number>();
  bulkCategoryId: number | null = null;
  confirmBulkAssignVisible = false;
  bulkBusy = false;
  bulkSetPrimary = false;

  selectedCatIds: number[] = [];

  // ---------- Return Orders (list) ----------
  returnsVisible = false;
  returnList: ReturnOrderVM[] = [];
  returnsLoading = false;

  // ---------- Return creation (from shipment) ----------
  returnModalVisible = false;
  returnBusy = false;
  returnForm: {
    purchaseOrderId: number | null;
    returnedByUserId: number | null;
    returnDate: string;
    returnReason: string;
    status: string;
    items: Array<{
      purchaseOrderItemId: number | null;
      productId: number | null;
      name: string;
      ordered: number;
      returnQty: number;
      conditionNote: string;
    }>;
  } = {
    purchaseOrderId: null,
    returnedByUserId: null,
    returnDate: new Date().toISOString().slice(0,10),
    returnReason: '',
    status: 'REQUESTED',
    items: []
  };

  // --- Process Return (Inventory Manager) ---
  processVisible = false;
  processBusy = false;
  currentReturn: ReturnOrderVM | null = null;
  processForm: {
    status: 'RECEIVED' | 'APPROVED';
    processedByUserId: number | null;
    items: Array<{
      roiId: number;
      productId: number | null;
      name: string;
      requested: number;
      acceptQty: number;
      scrapQty: number;
      note: string;
    }>;
  } = {
    status: 'RECEIVED',
    processedByUserId: null,
    items: []
  };

  // ---------- Profile dialog ----------
  profileVisible = false;
  profileUser: any | null = null;
  profileImage: string | null = null;
  profileImgUrl?: SafeUrl;

  // ---------- sockets ----------
  private wsSub?: Subscription;

  constructor(
    private auth: AuthService,
    private router: Router,
    private api: InventoryApiService,
    private invWs: InventorySocketService,
    private usersApi: AdminUserService,
    private sanitizer: DomSanitizer,
    public liveUpdates: InventoryLiveUpdatesService,
    private renderer: Renderer2,
    private el: ElementRef,
    private eRef: ElementRef
  ) {}

  // ---------------- lifecycle ----------------
 ngOnInit(): void {
    const token = this.auth.getDecodedToken();
    if (!token || token.role !== 'INVENTORY_MANAGER') {
      this.router.navigate(['/unauthorized']);
      return;
    }
    this.email = token.sub;
    this.role  = token.role;
    this.prefetchAvatar();
    this.shipments = this.api.getCachedShipments();
    this.refreshAll();

    this.loadCategories();

    this.wsSub = this.invWs.stream().subscribe((ev) => {
      if (!ev) return;
      this.handleWsEvent(ev);
    });
  }

  private prefetchAvatar(): void {
    this.usersApi.getMyProfile().subscribe({
      next: me => {
        this.profileUser  = me;
        this.profileImage = me?.profileImg ?? null;
        this.updateProfileImgUrl(this.profileImage);
      },
      error: () => {
        this.profileImage = null;
        this.profileImgUrl = undefined;
      }
    });
  }

  

  ngOnDestroy(): void {
    this.wsSub?.unsubscribe();
    if (this.globalClickUnlistener) this.globalClickUnlistener();
  }


  get unreadCount(): number {
  return this.notifications.filter(n => !n.read).length;
}


// ---------- Filtered Lists ----------
//   get filteredOrders(): PurchaseOrderVM[] {
//   return (this.orders || [])
//     .filter(o => {
//       const q = this.orderSearch.trim().toLowerCase();
//       if (!q) return true;
//       return (
//         String(o.poId).includes(q) ||
//         (o.status || '').toLowerCase().includes(q) ||
//         (o.orderType || '').toLowerCase().includes(q) ||
//         (o.paymentStatus || '').toLowerCase().includes(q) ||
//         (o.items || []).some(it =>
//           (this.itemNameFromRow(it) || '').toLowerCase().includes(q)
//         )
//       );
//     })
//     .filter(o => {
//       const od = o.expectedDeliveryDate
//         ? new Date(o.expectedDeliveryDate).getTime()
//         : null;

//       if (this.orderStartDate && od !== null) {
//         const start = new Date(this.orderStartDate).getTime();
//         if (od < start) return false;
//       }

//       if (this.orderEndDate && od !== null) {
//         const end = new Date(this.orderEndDate).getTime();
//         if (od > end) return false;
//       }

//       return true;
//     });
// }

get filteredOrders(): PurchaseOrderVM[] {
  return (this.orders || [])
    .filter(o => {
      // Exclude orders that have "RETURNED" status
      if ((o.status || '').toUpperCase() === 'RETURNED') return false;

      const q = this.orderSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(o.poId).includes(q) ||
        (o.status || '').toLowerCase().includes(q) ||
        (o.orderType || '').toLowerCase().includes(q) ||
        (o.paymentStatus || '').toLowerCase().includes(q) ||
        (o.items || []).some(it =>
          (this.itemNameFromRow(it) || '').toLowerCase().includes(q)
        )
      );
    })
    .filter(o => {
      const od = o.expectedDeliveryDate
        ? new Date(o.expectedDeliveryDate).getTime()
        : null;

      if (this.orderStartDate && od !== null) {
        const start = new Date(this.orderStartDate).getTime();
        if (od < start) return false;
      }

      if (this.orderEndDate && od !== null) {
        const end = new Date(this.orderEndDate).getTime();
        if (od > end) return false;
      }

      return true;
    });
}



  get filteredLowStock(): LowStockVM[] {
    const q = this.lowStockSearch.trim().toLowerCase();
    if (!q) return this.lowStock;
    return (this.lowStock || []).filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      String(p.productId).includes(q)
    );
  }

  get filteredReturns(): ReturnOrderVM[] {
  return (this.returnList || [])
    .filter(r => {
      const q = this.returnSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(r.roId).includes(q) ||
        String(r.purchaseOrder?.poId || r.purchaseOrder?.id || '').includes(q) ||
        (r.roStatus || '').toLowerCase().includes(q) ||
        (r.roReturnReason || '').toLowerCase().includes(q)
      );
    })
    .filter(r => {
      const rd = r.roReturnDate ? new Date(r.roReturnDate).getTime() : null;

      if (this.returnStartDate && rd !== null) {
        const start = new Date(this.returnStartDate).getTime();
        if (rd < start) return false;
      }

      if (this.returnEndDate && rd !== null) {
        const end = new Date(this.returnEndDate).getTime();
        if (rd > end) return false;
      }

      return true;
    });
}


clearOrderFilters(): void {
  this.orderSearch = '';
  this.orderStartDate = null;
  this.orderEndDate = null;
}

clearLowStockFilters(): void {
  this.lowStockSearch = '';
}

clearReturnFilters(): void {
  this.returnSearch = '';
  this.returnStartDate = null;
  this.returnEndDate = null;
}


// ---------------- Add Raw Material Modal ----------------
  openAddRawMaterial() {
    this.msg = this.err = null;
    this.addRawVisible = true;
    this.newRaw = {
      name: '',
      description: '',
      unitPrice: 0,
      quantity: 0,
      image: '',
      supplierId: null
    };
    this.loadSuppliers();
  }
  cancelAddRaw() { this.addRawVisible = false; }

  private loadSuppliers() {
    this.api.getSuppliers().subscribe({
      next: (rows) => {
        this.suppliers = (rows || []).sort((a, b) =>
          (a.name || '').localeCompare(b.name || '')
        );
      },
      error: (e: any) => {
        console.error(e);
        this.rawErr = e?.error?.message || 'Failed to load suppliers';
      }
    });
  }

  private sanitizeNewRaw(r: typeof this.newRaw) {
    return {
      ...r,
      name: (r.name || '').trim(),
      description: (r.description || '').trim() || null,
      image: (r.image || '').trim() || null,
      unitPrice: r.unitPrice == null || r.unitPrice < 0 ? 0 : r.unitPrice,
      quantity: r.quantity == null || r.quantity < 0 ? 0 : r.quantity,
      supplierId: r.supplierId && r.supplierId > 0 ? r.supplierId : null
    };
  }

  saveNewRaw() {
  this.rawMsg = this.rawErr = null;

  if (!this.newRaw.name || !this.newRaw.name.trim()) {
    this.rawErr = 'Raw Material name is required.';
    return;
  }
  if (!this.newRaw.supplierId) {
    this.rawErr = 'Supplier is required.';
    return;
  }

  // Map frontend fields → backend DTO fields
  const s = this.sanitizeNewRaw(this.newRaw);
  const payload = {
    rwName: s.name,
    rwDescription: s.description,
    rwUnitPrice: s.unitPrice,
    rwQuantity: s.quantity,
    rwSupplierId: s.supplierId,
    rwImage: s.image
  };

  this.addRawSubmitting = true;
  this.api.createRawMaterial(payload).subscribe({
    next: () => {
      this.rawMsg = 'Raw Material created successfully';
      this.addRawVisible = false;
      this.addRawSubmitting = false;
      this.refreshAll();
    },
    error: (e: any) => {
      this.rawErr = e?.error?.message || e?.error || 'Failed to create raw material';
      this.addRawSubmitting = false;
    }
  });
}



  // ---------------- alerts dropdown ----------------
  toggleAlertsDropdown(): void {
  this.alertsDropdownVisible = !this.alertsDropdownVisible;
  if (this.alertsDropdownVisible) {
    // mark all notifications as read
    this.notifications = this.notifications.map(n => ({ ...n, read: true }));

    // close on outside click
    this.globalClickUnlistener = this.renderer.listen(
      'document',
      'click',
      (event: Event) => {
        if (
          this.alertsDropdownVisible &&
          this.el.nativeElement &&
          !this.el.nativeElement.contains(event.target)
        ) {
          this.alertsDropdownVisible = false;
        }
      }
    );
  } else if (this.globalClickUnlistener) {
    this.globalClickUnlistener();
    this.globalClickUnlistener = undefined;
  }
}

  // ---------------- notifications (was routing) ----------------
  openAlerts(): void {
    this.toggleAlertsDropdown();
  }

  // ---------------- shipments cache helpers ----------------
  private prependShipmentsShared(newOnes: ShipmentVM[]) {
    this.shipments = this.api.prependShipments(newOnes);
  }

  logout() { this.auth.logout(); }

  // ---------------- shipments cache helpers ----------------
  // private prependShipmentsShared(newOnes: ShipmentVM[]) {
  //   this.shipments = this.api.prependShipments(newOnes);
  // }

  // ---------------- item helpers ----------------
  itemNameFromRow(row: any): string {
    return (
      row?.product?.name ?? row?.rawMaterial?.name ?? row?.productName ??
      row?.rawMaterialName ?? row?.name ?? row?.itemName ?? row?.sku ?? 'Item'
    );
  }
  itemQtyFromRow(row: any): number {
    const q = row?.quantity ?? row?.qty ?? row?.required ?? row?.requestQty ?? 0;
    return Number.isFinite(q) ? q : 0;
  }

  // ---------------- main refresh ----------------
  refreshAll(): void {
    this.msg = this.err = null;
    this.loading = true;

    forkJoin({
      orders: this.api.getDashboardOrders(),
      low: this.api.getLowStock(),
      schedules: this.api.listProductionSchedules(),
      revenue: this.api.getTotalRevenue()
    }).subscribe({
      next: ({ orders, low, schedules, revenue }) => {
        // revenue can be { totalRevenue } or a number
        this.totalRevenueInr = Number((revenue as any)?.totalRevenue ?? revenue ?? 0) || 0;

        const incoming: PurchaseOrderVM[] = (orders || []).filter(o =>
          (o?.orderType || '').toUpperCase() === 'CUSTOMER' &&
          (o?.paymentStatus || '').toUpperCase() === 'PAID'
        );

        const shippedOrders = incoming.filter(o => (o.status || '').toUpperCase() === 'SHIPPED');
        if (shippedOrders.length) {
          const existing = new Set((this.shipments || []).map(s => s.poId));
          const toAppend: ShipmentVM[] = shippedOrders
            .filter(o => !existing.has(o.poId!))
            .map(o => ({
              poId: o.poId!,
              status: 'SHIPPED',
              shippedAt: (o as any).shippedAt || (o as any).updatedAt || new Date().toISOString(),
              items: (o.items || []).map(it => ({
                name: this.itemNameFromRow(it),
                qty: this.itemQtyFromRow(it)
              }))
            }));
          if (toAppend.length) this.prependShipmentsShared(toAppend);
        }

        const notShipped = incoming.filter(o => (o.status || '').toUpperCase() !== 'SHIPPED');
        this.orders    = notShipped.sort((a,b) => (a.poId ?? 0) - (b.poId ?? 0));
        this.lowStock  = (low || []).sort((a,b) => (a.name || '').localeCompare(b.name || ''));
        this.schedules = (schedules || []).sort((a,b) => a.id - b.id);

        this.loadAllProducts(true);
      },
      error: (e: any) => {
        console.error('Inventory load error:', e);
        this.err = typeof e?.error === 'string' ? e.error : 'Failed to load dashboard';
      },
      complete: () => (this.loading = false)
    });
  }

  // ---------------- products list (paged) ----------------
  private mapToLite(rows: ProductListVM[]): ProductLite[] {
    return (rows || []).map(r => ({
      id: (r as any).id ?? (r as any).productId ?? (r as any).productsId,
      name: (r as any).name ?? (r as any).productsName ?? '(Product)'
    })).filter(x => !!x.id);
  }

  private fetchProductsPage(pageIndex: number): void {
    this.productsLoading = true;
    const q = (this.productSearch || '').trim();
    this.api.productsPaged({
      page: pageIndex,
      size: this.productPageSize,
      categoryId: this.prodCategoryId ?? undefined,
      lowOnly: this.prodLowOnly,
      q: q || undefined
    }).subscribe({
      next: (pg: Page<ProductListVM>) => {
        this.productPage = pg;
        this.products = this.mapToLite(pg.content || []);
      },
      error: (e: any) => {
        console.error(e);
        this.err = e?.error?.message || 'Failed to load products';
      },
      complete: () => (this.productsLoading = false)
    });
  }

  loadAllProducts(resetPage = false): void {
    const page = resetPage ? 0 : (this.productPage?.number ?? 0);
    this.fetchProductsPage(page);
  }

  goPage(index: number): void {
    if (!this.productPage) { this.fetchProductsPage(0); return; }
    const total = Math.max(1, this.productPage.totalPages);
    const clamped = Math.max(0, Math.min(total - 1, index));
    if (clamped !== this.productPage.number) {
      this.fetchProductsPage(clamped);
    }
  }

  get filteredProducts(): ProductLite[] {
    const base = this.products || [];
    const q = (this.productSearch || '').trim().toLowerCase();
    if (!q) return base;
    return base.filter(p =>
      (p.name || '').toLowerCase().includes(q) || String(p.id).includes(q)
    );
  }

  selectProduct(p: ProductLite) {
    this.msg = this.err = null;
    this.productDetail = null;
    if (!p?.id) return;

    this.api.getProductSummary(p.id).subscribe({
      next: (d) => { this.productDetail = { ...d, id: d.id, name: d.name || '(Product)' }; },
      error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to load product detail'; }
    });
  }
  clearProductDetail() { this.productDetail = null; }

  // ---------- Bulk category assignment ----------
  isProdSelected(id: number) { return this.selectedProductIds.has(id); }

  toggleProdSelection(id: number, checked: boolean) {
    if (!id) return;
    checked ? this.selectedProductIds.add(id) : this.selectedProductIds.delete(id);
  }

  toggleSelectAllOnPage(checked: boolean) {
    this.filteredProducts.forEach(p => this.toggleProdSelection(p.id, checked));
  }

  selectedOnPageCount(): number {
    const idsOnPage = new Set(this.filteredProducts.map(p => p.id));
    let n = 0;
    this.selectedProductIds.forEach(id => { if (idsOnPage.has(id)) n++; });
    return n;
  }

  getCategoryName(id: number | null): string {
    if (!id) return '—';
    const c = (this.categories || []).find(x => x.id === id);
    return c?.name ?? `Category #${id}`;
  }

  openBulkAssignConfirm() {
    if (!this.bulkCategoryId) { this.err = 'Choose a category first.'; return; }
    if (this.selectedOnPageCount() === 0) { this.err = 'Select at least one product.'; return; }
    this.err = null;
    this.msg = null;
    this.confirmBulkAssignVisible = true;
  }

  cancelBulkAssignConfirm() { this.confirmBulkAssignVisible = false; }

  confirmBulkAssign() {
    if (!this.bulkCategoryId) return;
    const productIds = this.filteredProducts
      .filter(p => this.selectedProductIds.has(p.id))
      .map(p => p.id);

    if (productIds.length === 0) { this.err = 'Nothing selected on this page.'; return; }

    this.err = null;
    this.msg = null;
    this.bulkBusy = true;

    this.api.assignCategories({
      productIds,
      categoryIds: [this.bulkCategoryId],
      setPrimary: !!this.bulkSetPrimary
    }).subscribe({
      next: (res: any) => {
        const extra = res?.primaryUpdated ? ` (primary updated: ${res.primaryUpdated})` : '';
        this.msg = (typeof res === 'string' ? res : (res?.message || 'Categories assigned')) + extra;
        productIds.forEach(id => this.selectedProductIds.delete(id));
        this.bulkBusy = false;
        this.confirmBulkAssignVisible = false;
        this.loadAllProducts(false);
      },
      error: (e: any) => {
        console.error(e);
        this.err = e?.error?.message || e?.error || 'Failed to assign categories';
        this.bulkBusy = false;
      }
    });
  }

  // ---------------- UI helpers ----------------
  private clampPct(x: number): number {
    if (!Number.isFinite(x)) return 0;
    if (x < 0) return 0;
    if (x > 100) return 100;
    return Math.round(x);
  }
  meterPctLow(p: LowStockVM): number {
    const on = p.onHand ?? 0;
    const rs = p.reserved ?? 0;
    const avail = on - rs;
    const denom = Math.max(1, (p.threshold ?? on ?? 1));
    return this.clampPct((avail / denom) * 100);
  }
  meterPctDetail(): number {
    const d = this.productDetail;
    if (!d) return 0;
    const avail = (d.available ?? Math.max(0, (d.onHand ?? 0) - (d.reserved ?? 0)));
    const denom = Math.max(1, (d.reorderPoint ?? d.onHand ?? 1));
    return this.clampPct((avail / denom) * 100);
  }
  available(p: LowStockVM) { return (p.onHand ?? 0) - (p.reserved ?? 0); }
  statusChip(status: string | null | undefined) {
    const s = (status || '').toUpperCase();
    return {
      'chip': true,
      'chip-success': s === 'ALLOCATED',
      'chip-warn': s === 'AWAITING_PRODUCTION',
      'chip-muted': s === 'CREATED' || s === 'PAID',
      'chip-info': s === 'SHIPPED'
    };
  }
  trackById(_: number, row: any) {
    return row?.poId ?? row?.productId ?? row?.id ?? row?.roId ?? row;
  }
  allocatedCount() { return this.orders.filter(o => (o.status || '').toUpperCase() === 'ALLOCATED').length; }
  awaitingProdCount() { return this.orders.filter(o => (o.status || '').toUpperCase() === 'AWAITING_PRODUCTION').length; }
  shippedCount() { return this.shipments.length; }

  // ---------------- orders panel ----------------
  openShipModal(o: PurchaseOrderVM) {
    this.msg = this.err = null;
    const id = o?.poId;
    if (id == null) { this.err = 'Order id is missing.'; return; }
    this.orderForAction = o;
    this.shipModalVisible = true;
    this.loadOrderDetail(id);
  }

  private loadOrderDetail(orderId: number) {
    this.shipLoading = true;
    this.api.getOrderDetail(orderId).subscribe({
      next: (d: OrderCheckVM) => { this.orderDetail = this.normalizeOrderDetail(d); },
      error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to load order detail'; },
      complete: () => this.shipLoading = false
    });
  }

  private normalizeOrderDetail(d: OrderCheckVM): OrderCheckVM {
    const toNum = (v: any, def = 0) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : def;
    };
    const orderIsAllocated = (d.status || '').toUpperCase() === 'ALLOCATED';

    const items = (d.items || []).map((raw: any) => {
      const name      = this.itemNameFromRow(raw);
      const required  = toNum(raw.required ?? raw.qty ?? raw.quantity);
      const onHand    = toNum(raw.onHand ?? raw.stock);
      const reserved  = toNum(raw.reserved);
      const available = Number.isFinite(raw.available) ? toNum(raw.available) : Math.max(0, onHand - reserved);

      let allocatedQty = toNum(
        raw.allocatedQty ?? raw.allocated ?? raw.reservedForOrder ?? raw.reservedForThisOrder
      );
      if (orderIsAllocated && allocatedQty === 0) allocatedQty = required;

      const effectiveAvailable = allocatedQty > 0 ? allocatedQty : available;
      const shortage = Math.max(0, required - effectiveAvailable);

      return { ...raw, name, required, onHand, reserved, available, allocatedQty, shortage };
    });

    const allInStock = items.every((it: any) => (it.shortage ?? 0) === 0);
    return { ...d, items, allInStock } as OrderCheckVM;
  }

  allocateNow() {
    if (!this.orderForAction) return;
    const id = this.orderForAction.poId;
    if (id == null) { this.err = 'Order id is missing.'; return; }

    this.msg = this.err = null;
    this.shipLoading = true;
    this.api.allocateOrder(id).subscribe({
      next: (res:any) => {
        this.msg = res?.message || 'Allocated';
        this.loadOrderDetail(id);
        this.refreshAll();
      },
      error: (e: any) => { console.error(e); this.err = (e?.error?.message || 'Allocation failed'); },
      complete: () => this.shipLoading = false
    });
  }

  shipNow() {
    if (!this.orderForAction) return;
    const id = this.orderForAction.poId;
    if (id == null) { this.err = 'Order id is missing.'; return; }

    this.msg = this.err = null;
    this.shipLoading = true;
    this.api.shipOrder(id).subscribe({
      next: (res:any) => {
        const shippedAt = new Date().toISOString();
        const items = (this.orderDetail?.items || []).map(it => ({
          name: this.itemNameFromRow(it),
          qty: this.itemQtyFromRow(it)
        }));
        const s: ShipmentVM = { poId: id, status: 'SHIPPED', shippedAt, items };
        this.prependShipmentsShared([s]);
        this.msg = res?.message || 'Shipped';
        this.shipModalVisible = false;
        this.orderDetail = null;
        this.orderForAction = null;
        this.refreshAll();
        setTimeout(() => this.goToShipments(), 50);
      },
      error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Ship failed'; },
      complete: () => this.shipLoading = false
    });
  }

  // ---------------- low stock ----------------
  updateThreshold(row: LowStockVM) {
    if (row.threshold == null || row.threshold < 0) return alert('Please enter a non-negative threshold.');
    this.msg = this.err = null;
    this.api.updateThreshold(row.productId, row.threshold).subscribe({
      next: () => { this.msg = `Threshold saved for ${row.name}`; this.refreshAll(); },
      error: (e: any) => { console.error(e); this.err = e?.error || 'Failed to save threshold'; }
    });
  }

  autoSchedule(row: LowStockVM) {
    this.msg = this.err = null;
    this.api.autoSchedule(row.productId, this.minBatch).subscribe({
      next: (res: AutoScheduleResponse | string) => {
        let text: string;
        if (typeof res === 'string') {
          text = res;
        } else if ('scheduledId' in (res || {}) && (res as any).scheduledId != null) {
          text = `Production scheduled (ID ${(res as any).scheduledId})`;
        } else {
          text = (res as any)?.message ?? JSON.stringify(res);
        }
        this.msg = `${row.name}: ${text}`;
        this.refreshAll();
      },
      error: (e: any) => {
        console.error(e);
        this.err = e?.error?.message || e?.message || 'Failed to auto-schedule';
      }
    });
  }

  // ---------------- open scheduling ----------------
  openScheduling() {
    this.msg = this.err = null;
    this.addProdVisible = false;
    this.shipModalVisible = false;
    this.openSchedVisible = true;
    this.prodSummary = null;
    this.prodLookupLoading = false;
  }

  onProductIdChanged(id: number | null) {
    this.prodSummary = null;
    if (!id || id <= 0) return;
    this.prodLookupLoading = true;
    this.api.getProductSummary(id).subscribe({
      next: (s) => { this.prodSummary = s; this.prodLookupLoading = false; },
      error: (e: any) => {
        console.error(e);
        this.prodLookupLoading = false;
        this.prodSummary = null;
        this.err = e?.error?.message || 'Product not found';
      }
    });
  }

  private toIso(d: string | null) { return d ? new Date(d).toISOString() : null; }

  submitOpenSchedule() {
    if (!this.open.productId || this.open.productId <= 0) return alert('Enter a valid Product ID');
    if (!this.open.quantity || this.open.quantity <= 0) return alert('Quantity must be > 0');
    if (!this.open.startDate) return alert('Start date is required');

    const payload = {
      product: { id: this.open.productId },
      quantity: this.open.quantity,
      startDate: this.toIso(this.open.startDate),
      endDate: this.toIso(this.open.endDate)
    };

    this.msg = this.err = null;
    this.api.openScheduleEntity(payload).subscribe({
      next: (res: any) => {
        this.msg = res?.message || 'Open schedule created';
        this.openSchedVisible = false;
        this.refreshAll();
      },
      error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to open schedule'; }
    });
  }

  safeMeterWidth(): number {
    if (!this.prodSummary) return 0;
    const avail = (this.prodSummary.available ?? 0);
    const denom = Math.max(1, (this.prodSummary.reorderPoint ?? this.prodSummary.onHand ?? 1));
    const pct = (avail / denom) * 100;
    return this.clampPct(pct);
  }

  // ---------------- shipments helpers ----------------
  totalQty(s: ShipmentVM): number {
    return (s.items || []).reduce((acc, it) => acc + (it.qty || 0), 0);
  }
  goToShipments() {
    this.showShipmentsSection = !this.showShipmentsSection;
    if (this.showShipmentsSection) {
      const el = document.getElementById('shipments-card');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ---------------- complete production ----------------
  completeProductionPrompt() {
    const input = prompt('Enter ProductionSchedule ID to complete:');
    if (!input) return;
    const id = Number(input);
    if (Number.isNaN(id)) { alert('Invalid ID'); return; }

    this.msg = this.err = null;
    this.api.completeProduction(id).subscribe({
      next: () => { this.msg = `Production #${id} completed`; this.refreshAll(); },
      error: (e: any) => { console.error(e); this.err = e?.error?.message || 'Failed to complete production'; }
    });
  }

  // ---------------- profile helpers ----------------
  openProfile(): void {
    this.profileVisible = true;
    this.usersApi.getAllUsers().subscribe(users => {
      const me = users.find((u: any) => u.email === this.email) || null;
      this.profileUser  = me;
      this.profileImage = me?.profileImg ?? null;
      this.updateProfileImgUrl(this.profileImage);
    });
  }

  onProfileSaved(): void {
    this.usersApi.getAllUsers().subscribe(users => {
      const me = users.find((u: any) => u.email === this.email);
      if (me) {
        this.profileUser = me;
        this.profileImage = me.profileImg || null;
        this.updateProfileImgUrl(this.profileImage);
      }
    });
  }

  getImageUrl(filename: string): string {
    return this.usersApi.getPublicImageUrl(filename);
  }

  private updateProfileImgUrl(filename?: string | null) {
    if (!filename) { this.profileImgUrl = undefined; return; }
    this.profileImgUrl = this.sanitizer.bypassSecurityTrustUrl(this.getImageUrl(filename));
  }

  getSafeUrl(value: string | null | undefined): SafeUrl {
    if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
    const isAbsolute = /^https?:\/\//i.test(value) || value.startsWith('data:');
    const url = isAbsolute ? value : this.getImageUrl(value);
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  // ---------------- Add Product Modal ----------------
  openAddProduct() {
    this.msg = this.err = null;
    this.openSchedVisible = false;
    this.shipModalVisible = false;
    this.addProdVisible = true;
    this.newProd = {
      name: '',
      description: '',
      unitPrice: 0,
      quantity: 0,
      image: '',
      categoryId: null
    };
    this.loadCategories();
  }

  cancelAddProduct() { this.addProdVisible = false; }

  private loadCategories() {
    this.catErr = null;
    this.catLoading = true;
    this.api.getCategories().subscribe({
      next: (rows) => {
        this.categories = (rows || []).sort((a,b) => (a.name||'').localeCompare(b.name||''));
      },
      error: (e: any) => {
        console.error(e);
        this.catErr = e?.error?.message || 'Failed to load categories';
      },
      complete: () => this.catLoading = false
    });
  }

  toggleNewCat() {
    this.newCatMode = !this.newCatMode;
    this.newCatName = '';
    this.catErr = null;
  }

  saveNewCategory() {
    if (!this.newCatName || !this.newCatName.trim()) {
      this.catErr = 'Category name is required.';
      return;
    }
    this.newCatSaving = true;
    this.catErr = null;
    this.api.createCategory(this.newCatName.trim()).subscribe({
      next: (created:any) => {
        const cat = {
          id: created?.id ?? created?.categoryId ?? created?.categoriesId,
          name: created?.name ?? created?.categoryName
        };
        if (cat?.id) {
          this.categories = [cat, ...this.categories]
            .sort((a,b) => (a.name||'').localeCompare(b.name||''));
          this.newProd.categoryId = cat.id;
          this.newCatMode = false;
          this.newCatName = '';
        }
      },
      error: (e:any) => {
        console.error(e);
        this.catErr = e?.error?.message || e?.error || 'Failed to create category';
      },
      complete: () => this.newCatSaving = false
    });
  }

  private sanitizeNewProd(p: typeof this.newProd) {
    return {
      ...p,
      name: (p.name || '').trim(),
      description: (p.description || '').trim() || null,
      image: (p.image || '').trim() || null,
      unitPrice: p.unitPrice == null || p.unitPrice < 0 ? 0 : p.unitPrice,
      quantity: p.quantity == null || p.quantity < 0 ? 0 : p.quantity,
      categoryId: p.categoryId && p.categoryId > 0 ? p.categoryId : null
    };
  }

  saveNewProduct() {
    this.msg = this.err = null;

    if (!this.newProd.name || !this.newProd.name.trim()) {
      this.err = 'Product name is required.';
      return;
    }
    if (this.newProd.unitPrice != null && this.newProd.unitPrice < 0) {
      this.err = 'Unit price cannot be negative.';
      return;
    }
    if (this.newProd.quantity != null && this.newProd.quantity < 0) {
      this.err = 'Quantity cannot be negative.';
      return;
    }

    const payload: any = this.sanitizeNewProd(this.newProd);

    if (this.newCatMode && this.newCatName && this.newCatName.trim()) {
      payload.categoryName = this.newCatName.trim();
      payload.categoryId = null;
    }

    this.addProdSubmitting = true;
    this.api.createProduct(payload).subscribe({
      next: () => {
        this.msg = 'Product created successfully';
        this.addProdVisible = false;
        this.addProdSubmitting = false;
        this.newCatName = '';
        this.refreshAll();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.error || 'Failed to create product';
        this.addProdSubmitting = false;
      }
    });
  }

  // ---------------- WebSocket handlers ----------------
 private handleWsEvent(ev: InventoryEvent) {
  const now = new Date();
  switch (ev.type) {
    case 'order_created':
      this.notifications.unshift({ text: `Order #${(ev as any).orderId} created`, time: now });
      break;

    case 'order_shipped':
      this.notifications.unshift({ text: `Order #${(ev as any).orderId} shipped`, time: now });
      break;

    case 'low_stock_alert':
      this.notifications.unshift({ text: `Low stock: ${(ev as any).name || 'Product'} fell below threshold`, time: now });
      break;

    case 'negative_stock':
      this.notifications.unshift({ text: `⚠️ Negative stock detected for ${(ev as any).name}`, time: now });
      break;

    default:
      this.notifications.unshift({ text: `Event: ${ev.type}`, time: now });
      break;
  }

  // keep only last 50
  if (this.notifications.length > 50) {
    this.notifications.pop();
  }
}

  // ---------------- notifications (route) ----------------
  // openAlerts(): void {
  //   this.router.navigate(['/inventory/alerts']);
  // }

  /* =================== RETURN ORDERS (UI) =================== */

  toggleReturns() {
    this.returnsVisible = !this.returnsVisible;
    if (this.returnsVisible) this.fetchReturns();
  }

  fetchReturns() {
    this.returnsLoading = true;
    this.api.listReturnOrders().subscribe({
      next: rows => {
        const norm = (rows || []).map((r: any) => {
          const purchaseOrder =
            r.purchaseOrder ??
            (r.purchaseOrderId != null ? { id: r.purchaseOrderId, poId: r.purchaseOrderId } : null);

          return {
            ...r,
            roId:           r.roId           ?? r.id           ?? undefined,
            roReturnDate:   r.roReturnDate   ?? r.returnDate   ?? null,
            roReturnReason: r.roReturnReason ?? r.reason       ?? null,
            roStatus:       r.roStatus       ?? r.status       ?? null,
            purchaseOrder
          };
        });

        this.returnList = norm
          .slice()
          .sort((a: any, b: any) =>
            (b.roId ?? b.id ?? 0) - (a.roId ?? a.id ?? 0)
          );
      },
      error: (e) => {
        this.err = e?.error?.message || e?.message || 'Failed to load return orders';
      },
      complete: () => { this.returnsLoading = false; }
    });
  }

  private getCurrentUserId(): number | null {
    const id = (this.profileUser as any)?.id ?? (this.auth.getDecodedToken() as any)?.userId ?? (this.auth.getDecodedToken() as any)?.id;
    return Number.isFinite(Number(id)) ? Number(id) : null;
  }

  openReturnModalFromShipment(s: ShipmentVM) {
    if (!s?.poId) return;
    this.msg = this.err = null;

    // prefill form
    this.returnForm = {
      purchaseOrderId: s.poId,
      returnedByUserId: this.getCurrentUserId(),
      returnDate: new Date().toISOString().slice(0,10),
      returnReason: '',
      status: 'REQUESTED',
      items: []
    };

    // load order detail to map PO items → allow quantities
    this.shipLoading = true;
    this.api.getOrderDetail(s.poId).subscribe({
      next: d => {
        const nd = this.normalizeOrderDetail(d);
        const items = (nd.items || []).map((it: any) => {
          const poiId = it.purchaseOrderItemId ?? it.poItemId ?? it.id ?? null;
          const pid   = it.productId ?? it.product?.id ?? null;
          const ordered = Number(it.required ?? it.quantity ?? it.qty ?? 0);
          const name = this.itemNameFromRow(it);
          return { purchaseOrderItemId: poiId, productId: pid, name, ordered, returnQty: 0, conditionNote: '' };
        });
        this.returnForm.items = items;
        this.returnModalVisible = true;
      },
      error: (e) => { this.err = e?.error?.message || 'Failed to load order items for return'; },
      complete: () => { this.shipLoading = false; }
    });
  }

  updateReturnQty(idx: number, value: any) {
    const n = Math.max(0, Math.floor(Number(value) || 0));
    const it = this.returnForm.items[idx];
    if (!it) return;
    const max = Math.max(0, Math.floor(Number(it.ordered) || 0));
    it.returnQty = Math.min(n, max);
  }

  submitReturn() {
    if (!this.returnForm.purchaseOrderId) { alert('Missing Purchase Order ID'); return; }
    if (this.returnForm.returnedByUserId == null) { alert('Enter Returned By (User ID)'); return; }
    const chosen = this.returnForm.items.filter(i => i.returnQty > 0 && i.productId && i.purchaseOrderItemId);
    if (!chosen.length) { alert('Enter at least one item quantity to return'); return; }

    const payload: ReturnOrderRequest = {
      purchaseOrderId: this.returnForm.purchaseOrderId,
      returnedByUserId: this.returnForm.returnedByUserId!,
      returnDate: new Date(this.returnForm.returnDate).toISOString(),
      returnReason: this.returnForm.returnReason?.trim() || null,
      status: this.returnForm.status || 'REQUESTED',
      items: chosen.map(i => ({
        productId: Number(i.productId),
        purchaseOrderItemId: Number(i.purchaseOrderItemId),
        quantity: Number(i.returnQty),
        conditionNote: i.conditionNote?.trim() || null
      }))
    };

    this.returnBusy = true;
    this.msg = this.err = null;
    this.api.createReturnOrder(payload).subscribe({
      next: (res) => {
        const roId = (res?.data != null) ? res.data : undefined;
        this.msg = res?.message || (roId ? `Return order #${roId} created` : 'Return order created');
        this.returnBusy = false;
        this.returnModalVisible = false;
        this.fetchReturns();
        this.refreshAll();
      },
      error: (e) => {
        this.err = e?.error?.message || e?.message || 'Failed to submit return order';
        this.returnBusy = false;
      }
    });
  }

  /** open processing modal with full details */
  openProcessReturn(r: ReturnOrderVM) {
    this.err = this.msg = null;

    const norm: ReturnOrderVM = {
      ...r,
      roId:           (r as any).roId ?? (r as any).id,
      roReturnDate:   (r as any).roReturnDate ?? (r as any).returnDate,
      roReturnReason: (r as any).roReturnReason ?? (r as any).reason,
      roStatus:       (r as any).roStatus ?? (r as any).status,
      purchaseOrder:  r.purchaseOrder ?? ((r as any).purchaseOrderId != null
                        ? { id: (r as any).purchaseOrderId, poId: (r as any).purchaseOrderId } : null)
    };

    const items = (r.items || [])
      .map((it: any) => {
        const name       = it?.product?.name ?? it?.productName ?? it?.name ?? 'Item';
        const productId  = it?.product?.id ?? it?.productId ?? null;
        const roiId      = Number(it?.roiId ?? it?.id);
        const requested  = Number(it?.returnQuantity ?? it?.quantity ?? it?.qty ?? 0) || 0;
        return {
          roiId,
          productId,
          name,
          requested,
          acceptQty: requested,
          scrapQty: 0,
          note: it?.conditionNote ?? ''
        };
      })
      .filter(row => Number.isFinite(row.roiId));

    this.currentReturn = norm;
    this.processForm = {
      status: (norm.roStatus as any) === 'APPROVED' ? 'APPROVED' : 'RECEIVED',
      processedByUserId: this.getCurrentUserId(),
      items
    };

    this.processVisible = true;
  }

  updateProcessQty(index: number, kind: 'accept' | 'scrap', value: any) {
    const row = this.processForm.items[index];
    if (!row) return;

    const req   = Math.max(0, Math.floor(Number(row.requested)   || 0));
    const acc   = Math.max(0, Math.floor(Number(row.acceptQty)   || 0));
    const scrap = Math.max(0, Math.floor(Number(row.scrapQty)    || 0));
    const next  = Math.max(0, Math.floor(Number(value)           || 0));

    if (kind === 'accept') {
      row.acceptQty = Math.min(next, Math.max(0, req - scrap));
    } else {
      row.scrapQty  = Math.min(next, Math.max(0, req - acc));
    }
  }

  totalAccepted(): number {
    return (this.processForm.items || []).reduce((n, it) => n + (Math.floor(Number(it.acceptQty) || 0)), 0);
  }

  /** submit processing to backend */
  submitProcessReturn() {
    if (!this.currentReturn?.roId && !(this as any).currentReturn?.id) {
      this.err = 'Return order not found.';
      return;
    }
    const roId = this.currentReturn!.roId ?? (this as any).currentReturn!.id;

    for (const l of this.processForm.items) {
      if ((l.acceptQty || 0) + (l.scrapQty || 0) > l.requested) {
        this.err = `Line ${l.name || l.roiId}: accepted + scrap exceeds requested.`;
        return;
      }
    }

    const itemsPayload = (this.processForm.status === 'APPROVED')
      ? this.processForm.items.map(i => ({ roiId: i.roiId, acceptQty: 0, scrapQty: 0, note: i.note }))
      : this.processForm.items.map(i => ({ roiId: i.roiId, acceptQty: i.acceptQty, scrapQty: i.scrapQty, note: i.note }));

    this.processBusy = true;
    this.api.processReturnOrder(roId, {
      processedByUserId: this.processForm.processedByUserId ?? this.getCurrentUserId(),
      status: this.processForm.status,
      items: itemsPayload
    }).subscribe({
      next: (res: any) => {
        this.msg = res?.message || (this.processForm.status === 'RECEIVED'
          ? 'Posted to stock. Return received.'
          : 'Return approved.');
        this.processBusy = false;
        this.processVisible = false;
        this.fetchReturns();
        this.refreshAll();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.message || 'Failed to process return';
        this.processBusy = false;
      }
    });
  }

  // ---------------- product detail actions ----------------
  saveDetailThreshold() {
    const d = this.productDetail;
    if (!d) return;
    const row = {
      productId: d.id,
      name: d.name,
      onHand: d.onHand ?? 0,
      reserved: d.reserved ?? 0,
      available: d.available ?? Math.max(0, (d.onHand ?? 0) - (d.reserved ?? 0)),
      threshold: d.reorderPoint ?? 0
    };
    this.updateThreshold(row as any);
  }

  autoScheduleFromDetail(): void {
    const d = this.productDetail;
    if (!d) return;

    this.msg = this.err = null;

    this.api.autoSchedule(d.id, this.minBatch).subscribe({
      next: (res: any) => {
        let text: string;
        if (typeof res === 'string') {
          text = res;
        } else if (res && typeof res === 'object' && 'scheduledId' in res && res.scheduledId != null) {
          text = `Production scheduled (ID ${res.scheduledId})`;
        } else {
          text = res?.message ?? 'Scheduled';
        }
        this.msg = `${d.name}: ${text}`;
        this.refreshAll();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.message || 'Failed to auto-schedule';
      }
    });
  }

  // ---------------- Reports download ----------------
  downloadMovements(format: ReportFormat) {
    this.err = this.msg = null;
    this.api.downloadMovements(format).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const today = new Date().toISOString().slice(0, 10);
        a.download = `inventory-movements-${today}.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        this.msg = 'Report generated.';
      },
      error: (e) => {
        console.error(e);
        this.err = e?.error?.message || e?.message || 'Failed to download report';
      }
    });
  }



  // ---------- Manual Production Request (new) ----------
  manualReqVisible = false;
  manualReqSubmitting = false;
  manualReqErr: string | null = null;
  manualReqMsg: string | null = null;
  manualReqProductDetail: {
    id: number;
    name: string;
    onHand: number;
    reserved: number;
    available: number;
    reorderPoint: number;
  } | null = null;

  manualReq = {
    productId: null as number | null,
    productName: '',
    quantity: 0,
    reason: 'MANUAL',
    neededBy: '' as string, // yyyy-MM-dd
  };

  // openManualRequest(p?: { id?: number; name?: string } | ProductLite) {
  //   this.manualReqErr = this.manualReqMsg = null;
  //   const pid = Number((p as any)?.id ?? 0) || this.productDetail?.id || null;
  //   const pname = (p as any)?.name || this.productDetail?.name || '';
  //   this.manualReq = {
  //     productId: pid,
  //     productName: pname,
  //     quantity: this.minBatch,
  //     reason: 'MANUAL',
  //     neededBy: '',
  //   };
  //   if (pid) this.loadManualProductDetail(pid);
  //   this.manualReqVisible = true;
  // }

  openManualRequest(p?: { id?: number; name?: string } | ProductLite) {
  this.manualReqErr = this.manualReqMsg = null;

  const pid = Number((p as any)?.id ?? 0) || this.productDetail?.id || null;
  const pname = (p as any)?.name || this.productDetail?.name || '';

  this.manualReq = {
    productId: pid,
    productName: pname,
    quantity: this.minBatch,
    reason: 'MANUAL',
    neededBy: '',
  };

  // ✅ make sure products are available for ng-select
  if (!this.products || !this.products.length) {
    this.loadAllProducts(true);
  }

  if (pid) {
    this.loadManualProductDetail(pid);
  }

  this.manualReqVisible = true;
}


  cancelManualRequest() {
    this.manualReqVisible = false;
    this.manualReqProductDetail = null;
  }

  private toIsoOrNull(v?: string): string | null {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(+d) ? null : d.toISOString();
  }

  loadManualProductDetail(productId: number | null) {
  console.log("Selected Product ID:", productId); // ✅ Debug

  if (!productId) {
    this.manualReqProductDetail = null;
    return;
  }

  this.api.getProductSummary(productId).subscribe({
    next: (detail) => {
      console.log("Product Detail API Response:", detail); // ✅ Debug
      this.manualReqProductDetail = {
        id: detail.id,
        name: detail.name,
        onHand: detail.onHand ?? 0,
        reserved: detail.reserved ?? 0,
        available: (detail.onHand ?? 0) - (detail.reserved ?? 0),
        reorderPoint: detail.reorderPoint ?? 0,
      };
    },
    error: (err) => {
      console.error("Error fetching product detail", err);
      this.manualReqProductDetail = null;
    },
  });
}


  submitManualRequest() {
    this.manualReqErr = this.manualReqMsg = null;

    const pid = Number(this.manualReq.productId);
    const qty = Math.max(1, Math.floor(Number(this.manualReq.quantity) || 0));

    if (!pid) {
      this.manualReqErr = 'Choose a product.';
      return;
    }
    if (qty <= 0) {
      this.manualReqErr = 'Enter a positive quantity.';
      return;
    }

    const neededByIso = this.toIsoOrNull(this.manualReq.neededBy);

    const payload = {
      productId: pid,
      productName: (this.manualReq.productName || '').trim() || undefined,
      quantity: qty,
      reason: (this.manualReq.reason || 'MANUAL').toUpperCase(),
      neededBy: neededByIso ?? undefined,
      requestedBy: this.email,
    };

    this.manualReqSubmitting = true;
    const svc: any = this.api as any;
    const call$ =
      typeof svc.createProductionRequest === 'function'
        ? svc.createProductionRequest(payload)
        : svc.requestProduction(payload.productId, payload.quantity, payload.reason);

    call$.subscribe({
      next: (res: any) => {
        const id = res?.id ?? res?.data ?? '';
        this.manualReqMsg = `Production request created${id ? ' (#' + id + ')' : ''}.`;
        this.manualReqSubmitting = false;
        this.manualReqVisible = false;
        this.refreshAll();
      },
      error: (e: any) => {
        this.manualReqErr =
          e?.error?.message || e?.message || 'Failed to create production request';
        this.manualReqSubmitting = false;
      },
    });
  }



  toggleInventoryDropdown(): void {
    this.dropdownVisible = !this.dropdownVisible;
  }

@HostListener('document:click', ['$event'])
  onClickOutside(event: Event): void {
    if (this.dropdownVisible && !this.eRef.nativeElement.contains(event.target)) {
      this.dropdownVisible = false;
    }
  }


// ========== Ngx Charts Color Scheme ==========
colorScheme = {
  name: 'inventoryScheme',
  selectable: true,
  group: ScaleType.Ordinal,
  domain: ['#3b57d0']
};


  // ==================== Inventory Usage Trend ====================
inventoryUsage: any[] = [];
trendFrom: string = '';
trendTo: string = '';
loadingTrend = false;

loadInventoryUsage() {
  if (!this.trendFrom || !this.trendTo) {
    this.err = "Select both dates";
    return;
  }

  this.loadingTrend = true;

  this.api.getInventoryUsageTrend(this.trendFrom, this.trendTo).subscribe({
    next: (rows) => {
      this.inventoryUsage = rows.map(r => ({
        name: r.month,
        value: r.quantity
      }));
      this.loadingTrend = false;
    },
    error: (e) => {
      this.loadingTrend = false;
      this.err = e?.error?.message || 'Failed to load trend';
    }
  });
}

  
}




