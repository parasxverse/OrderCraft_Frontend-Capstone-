import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

import { AuthService } from '../../services/authservice.service';
import { AdminUserService } from '../../services/adminuserservice.service';
import { OrderService } from '../../services/orderservice.service';
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';
import { NotificationService, AdminNotification } from '../../services/notification.service';


import {
  SupplierService,
  Supplier,
  Performance
} from '../../services/supplier.service';

import { NgxChartsModule } from '@swimlane/ngx-charts';

import { from, of } from 'rxjs';
import { mergeMap, map, toArray, catchError, filter as rxFilter } from 'rxjs/operators';
import { FormsModule } from '@angular/forms';

interface SupplierPerfSummary {
  supplierId: number;
  supplierName: string;
  records: number;
  avgDelivery: number;
  avgDefect: number;
  avgLeadTime: number;
  avgRating: number;
}

@Component({
  selector: 'app-procurement-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, ProfileDialogComponent, NgxChartsModule,FormsModule],
  templateUrl: './procurement-dashboard.component.html',
  styleUrls: ['./procurement-dashboard.component.css']
})
export class ProcurementDashboardComponent implements OnInit {

  email = '';
  role = '';
  Math = Math;

  profileImage: string | null = null;

  totalOrders = 0;
  shippedOrders = 0;
  totalRevenue = 0;
  currency = 'INR';

  // --- REPORT FILTERS FOR PDF / EXCEL ---
selectedSupplierId: number | null = null;
fromDate: string = '';
toDate: string = '';

// ---------- CHART FORMATTERS ----------
percentTick = (value: number): string => `${value}%`;

deliveryColor = {
  domain: ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444']
};

defectColor = {
  domain: ['#ef4444', '#f97316', '#facc15', '#22c55e']
};



  // Sidebar menu
  actions = [
    { label: 'Create Purchase Order', route: 'create', icon: 'bi bi-plus-circle' },
    { label: 'Update Purchase Order', route: 'update', icon: 'bi bi-pencil-square' },
    { label: 'Cancel Purchase Order', route: 'cancel', icon: 'bi bi-x-circle text-danger' },
    { label: 'View All Orders', route: 'list', icon: 'bi bi-list-check' },
    { label: 'Download Reports', route: 'reports', icon: 'bi bi-download' },
    { label: 'Return Order', route: 'return', icon: 'bi bi-arrow-return-left' },
    { label: 'Track Order', route: 'track', icon: 'bi bi-truck' }
  ];

  profileVisible = false;
  profileUser: any | null = null;

  notifications: AdminNotification[] = [];
  unreadNotificationCount = 0;
  notificationOpen = false;


  // Supplier analytics
  supplierAnalyticsLoading = false;
  supplierPerfBySupplier: SupplierPerfSummary[] = [];

  supplierOverall = {
    avgDelivery: 0,
    avgDefect: 0,
    avgLeadTime: 0,
    avgRating: 0
  };

  topDeliveryChartData: { name: string; value: number }[] = [];
  riskySuppliersChartData: { name: string; value: number }[] = [];

  highRiskSuppliers: SupplierPerfSummary[] = [];
  bestSuppliers: SupplierPerfSummary[] = [];

  constructor(
    private auth: AuthService,
    private router: Router,
    private userService: AdminUserService,
    private sanitizer: DomSanitizer,
    private orderService: OrderService,
    private supplierService: SupplierService,
    private notificationService: NotificationService 
  ) { }

  ngOnInit(): void {
    const tokenData = this.auth.getDecodedToken();
    if (!tokenData || tokenData.role !== 'PROCUREMENT_OFFICER') {
      this.router.navigate(['/unauthorized']);
      return;
    }

    this.email = tokenData.sub;
    this.role = tokenData.role;

    this.prefetchAvatar();
    this.loadKpis();
    this.loadRevenue();

    // Load analytics
    this.loadSupplierAnalytics();
    this.router.events.subscribe(() => {
    if (!this.isAnalyticsPage()) {
      this.resetFilters();
    }
  });

  this.notificationService.loadAll();
this.notificationService.connect();

this.notificationService.getNotifications().subscribe(list => {

  const procurementTypes = [
    'ORDER_CREATED',
    'ORDER_UPDATED',
    'ORDER_CANCELLED',
    'ORDER_SHIPPED',
    'ORDER_DELIVERED',
    'PAYMENT_CONFIRMED',
    'SUPPLIER_ALERT'
  ];

  // ✅ Filter only procurement notifications
  this.notifications = list.filter(n =>
    procurementTypes.includes(n.type)
  );

  // ✅ Compute unread ONLY from filtered list
  this.unreadNotificationCount =
    this.notifications.filter(n => !n.read).length;
});


  }

 

  // -----------------------------
  //        ORDER KPIS
  // -----------------------------
  private loadKpis(): void {
    this.orderService.getAllPurchaseOrders().subscribe({
      next: (resp: any) => {
        const list = this.extractList(resp);
        this.totalOrders = list.length;

        const shippedSet = new Set(['SHIPPED', 'DISPATCHED', 'DELIVERED', 'OUT_FOR_DELIVERY']);

        this.shippedOrders = list.filter((o: any) => {
          const status =
            (o?.status ?? o?.orderStatus ?? o?.shippingStatus ?? o?.currentStatus ?? '')
              .toString()
              .toUpperCase()
              .trim();
          return shippedSet.has(status);
        }).length;
      },
      error: () => {
        this.totalOrders = 0;
        this.shippedOrders = 0;
      }
    });
  }

  private loadRevenue(): void {
    const svc: any = this.orderService as any;

    if (typeof svc.getTotalRevenue === 'function') {
      svc.getTotalRevenue().subscribe({
        next: (r: any) => {
          this.totalRevenue = Number(r?.totalRevenue ?? 0);
          this.currency = (r?.currency ?? this.currency).toString().toUpperCase();
        },
        error: () => {
          this.totalRevenue = 0;
        }
      });
    }
  }

  private extractList(resp: any): any[] {
    if (Array.isArray(resp)) return resp;
    if (resp?.data     && Array.isArray(resp.data)) return resp.data;
    if (resp?.content  && Array.isArray(resp.content)) return resp.content;
    if (resp?.items    && Array.isArray(resp.items)) return resp.items;
    return [];
  }

  // -----------------------------
  //      PROFILE HANDLING
  // -----------------------------
  getImageUrl(filename: string): string {
    return this.userService.getPublicImageUrl(filename);
  }

  getSafeUrl(value: string | null | undefined): SafeUrl {
    if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
    const isAbsolute = /^https?:\/\//i.test(value) || value.startsWith('data:');
    const url = isAbsolute ? value : this.getImageUrl(value);
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  private prefetchAvatar(): void {
    this.userService.getMyProfile().subscribe({
      next: me => { this.profileImage = me?.profileImg ?? null; },
      error: () => { this.profileImage = null; }
    });
  }

  openProfile() {
    this.profileVisible = true;

    this.userService.getMyProfile().subscribe(me => {
      this.profileUser = me || null;
      this.profileImage = me?.profileImg ?? null;
    });
  }

  onProfileSaved(updated?: any) {
    if (updated) {
      this.profileUser = updated;
      this.profileImage = updated?.profileImg ?? null;
      return;
    }

    this.userService.getMyProfile().subscribe(me => {
      this.profileUser = me || null;
      this.profileImage = me?.profileImg ?? null;
    });
  }

  logout(): void {
    this.auth.logout();
  }

  currencySymbol(c: string): string {
    switch ((c || '').toUpperCase()) {
      case 'INR': return '₹';
      case 'USD': return '$';
      case 'EUR': return '€';
      case 'GBP': return '£';
      default: return '$';
    }
  }

  // -----------------------------
  //     SUPPLIER ANALYTICS
  // -----------------------------
  private loadSupplierAnalytics(): void {
    this.supplierAnalyticsLoading = true;

    this.supplierService.getSuppliers('', 0, 500).subscribe({
      next: res => {
        const suppliers: Supplier[] = res?.content ?? [];
        if (!suppliers.length) {
          this.supplierAnalyticsLoading = false;
          return;
        }
        this.buildSupplierPerfFromList(suppliers);
      },
      error: () => {
        this.supplierAnalyticsLoading = false;
      }
    });
  }

  private buildSupplierPerfFromList(suppliers: Supplier[]): void {
    from(suppliers).pipe(
      mergeMap(
        (s: Supplier) => {
          if (!s.id) return of(null);

          return this.supplierService.getPerformanceHistory(s.id).pipe(
            map((perfs: Performance[]) => this.computeSupplierPerfSummary(s, perfs)),
            catchError(() => of(null))
          );
        },
        8
      ),
      rxFilter((x): x is SupplierPerfSummary => x !== null),
      toArray()
    ).subscribe({
      next: summaries => {
        this.supplierPerfBySupplier = summaries;
        this.buildSupplierAnalyticsViews();
      },
      error: () => {
        this.supplierAnalyticsLoading = false;
      },
      complete: () => {
        this.supplierAnalyticsLoading = false;
      }
    });
  }

  private computeSupplierPerfSummary(supplier: Supplier, perfs: Performance[]): SupplierPerfSummary {
    const supplierName = supplier.name ?? `Supplier #${supplier.id}`;

    if (!perfs || !perfs.length) {
      return {
        supplierId: supplier.id ?? 0,
        supplierName,
        records: 0,
        avgDelivery: 0,
        avgDefect: 0,
        avgLeadTime: 0,
        avgRating: 0
      };
    }

    let sumDel = 0, sumDef = 0, sumLead = 0, sumRating = 0;

    perfs.forEach(p => {
      sumDel += p.onTimeDeliveryPercent ?? 0;
      sumDef += p.defectRate ?? 0;
      sumLead += p.averageLeadTime ?? 0;
      sumRating += p.rating ?? 0;
    });

    const n = perfs.length;

    return {
      supplierId: supplier.id ?? 0,
      supplierName,
      records: n,
      avgDelivery: +(sumDel / n).toFixed(2),
      avgDefect: +(sumDef / n).toFixed(2),
      avgLeadTime: +(sumLead / n).toFixed(2),
      avgRating: +(sumRating / n).toFixed(2)
    };
  }

  private buildSupplierAnalyticsViews(): void {
    const withData = this.supplierPerfBySupplier.filter(s => s.records > 0);

    if (!withData.length) {
      this.supplierOverall = {
        avgDelivery: 0,
        avgDefect: 0,
        avgLeadTime: 0,
        avgRating: 0
      };
      this.topDeliveryChartData = [];
      this.riskySuppliersChartData = [];
      this.highRiskSuppliers = [];
      this.bestSuppliers = [];
      return;
    }

    let totalRecords = 0;
    let sumDel = 0, sumDef = 0, sumLead = 0, sumRating = 0;

    withData.forEach(s => {
      totalRecords += s.records;
      sumDel += s.avgDelivery * s.records;
      sumDef += s.avgDefect * s.records;
      sumLead += s.avgLeadTime * s.records;
      sumRating += s.avgRating * s.records;
    });

    this.supplierOverall = {
      avgDelivery: +(sumDel / totalRecords).toFixed(2),
      avgDefect: +(sumDef / totalRecords).toFixed(2),
      avgLeadTime: +(sumLead / totalRecords).toFixed(2),
      avgRating: +(sumRating / totalRecords).toFixed(2)
    };

    // Charts
    this.topDeliveryChartData = [...withData]
      .sort((a, b) => b.avgDelivery - a.avgDelivery)
      .slice(0, 5)
      .map(s => ({ name: s.supplierName, value: s.avgDelivery }));

    this.riskySuppliersChartData = [...withData]
      .sort((a, b) => b.avgDefect - a.avgDefect)
      .slice(0, 5)
      .map(s => ({ name: s.supplierName, value: s.avgDefect }));

    // Tables
    this.highRiskSuppliers = withData
      .filter(s => s.avgDefect >= 5)
      .sort((a, b) => b.avgDefect - a.avgDefect)
      .slice(0, 10);

    this.bestSuppliers = withData
      .filter(s => s.avgDelivery >= 90 && s.avgRating >= 4)
      .sort((a, b) => b.avgDelivery - a.avgDelivery)
      .slice(0, 10);
  }

  // -----------------------------
  //    EXPORT FUNCTIONS
  // -----------------------------
  exportAnalyticsCsv(): void {
  const rows: string[][] = [];

  // Header
  rows.push([
    'Supplier',
    'Avg Delivery %',
    'Avg Defect %',
    'Avg Lead Time',
    'Avg Rating'
  ]);

  // Body
  this.supplierPerfBySupplier.forEach(s => {
    rows.push([
      s.supplierName?.toString() ?? '',
      s.avgDelivery.toString(),
      s.avgDefect.toString(),
      s.avgLeadTime.toString(),
      s.avgRating.toString()
    ]);
  });

  // Convert to CSV format
  const csvContent = rows.map(r => r.join(',')).join('\n');

  // Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `supplier-analytics-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}


exportAnalyticsPdf() {

  if (!this.selectedSupplierId) {
    alert("Please select a supplier.");
    return;
  }

  if (!this.fromDate || !this.toDate) {
    alert("Please select both From and To dates.");
    return;
  }

  const params = new URLSearchParams({
    supplierId: this.selectedSupplierId.toString(),
    from: this.fromDate,
    to: this.toDate
  });

  fetch(`http://localhost:8099/api/reports/supplier-performance/export/pdf?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  })
  .then(res => res.blob())
  .then(blob => {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = 'supplier_performance.pdf';
    a.click();
    URL.revokeObjectURL(url);
  })
  .catch(() => alert('Failed to download PDF'));
}

exportAllSuppliersPdf() {

  if (!this.fromDate || !this.toDate) {
    alert("Please select both From and To dates.");
    return;
  }

  const params = new URLSearchParams({
    from: this.fromDate,
    to: this.toDate
  });

  fetch(`http://localhost:8099/api/reports/supplier-performance/export/pdf/all?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  })
  .then(res => res.blob())
  .then(blob => {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = 'all_suppliers_performance.pdf';
    a.click();
    URL.revokeObjectURL(url);
  })
  .catch(() => alert('Failed to download combined PDF'));
}

exportSingleSupplierCsv() {
  if (!this.selectedSupplierId) {
    alert("Please select a supplier.");
    return;
  }

  if (!this.fromDate || !this.toDate) {
    alert("Please select both From and To dates.");
    return;
  }

  const params = new URLSearchParams({
    supplierId: this.selectedSupplierId.toString(),
    from: this.fromDate,
    to: this.toDate
  });

  fetch(`http://localhost:8099/api/reports/supplier-performance?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  })
  .then(res => res.json())
  .then(data => {
    if (!data || !data.length) {
      alert("No data found for selected supplier.");
      return;
    }

    const rows = [];
    rows.push(["Period Start", "Period End", "Delivery %", "Defect %", "Lead Time", "Rating"]);

    data.forEach((p: any) => {

      rows.push([
        p.periodStart,
        p.periodEnd,
        p.onTimeDeliveryPercent,
        p.defectRate,
        p.averageLeadTime,
        p.rating
      ]);
    });

    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });

    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = `supplier_${this.selectedSupplierId}_analytics.csv`;
    link.click();

    URL.revokeObjectURL(url);
  });
}

exportAllSuppliersCsv() {

  if (!this.fromDate || !this.toDate) {
    alert("Please select both From and To dates.");
    return;
  }

  fetch(`http://localhost:8099/api/suppliers/performance/all?from=${this.fromDate}&to=${this.toDate}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  })
  .then(res => res.json())
  .then(data => {

    if (!data || !data.length) {
      alert("No supplier performance available.");
      return;
    }

    const rows = [];
    rows.push(["Supplier", "Period Start", "Period End", "Delivery %", "Defect %", "Lead Time", "Rating"]);

    data.forEach((p: any) => {

      rows.push([
        p.supplierName,
        p.periodStart,
        p.periodEnd,
        p.onTimeDeliveryPercent,
        p.defectRate,
        p.averageLeadTime,
        p.rating
      ]);
    });

    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });

    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);

    a.href = url;
    a.download = "all_suppliers_analytics.csv";
    a.click();

    URL.revokeObjectURL(url);
  });
}


handlePdfExport() {
  if (this.selectedSupplierId) {
      // CASE: Specific supplier
      this.exportAnalyticsPdf();  // your existing function
  } else {
      // CASE: All suppliers
      this.exportAllSuppliersPdf();  
  }

  this.resetFilters();
}

handleCsvExport() {
  if (this.selectedSupplierId) {
    this.exportSingleSupplierCsv();
  } else {
    this.exportAllSuppliersCsv();
  }

  this.resetFilters();
}

resetFilters() {
  this.selectedSupplierId = null;
  this.fromDate = '';
  this.toDate = '';
}

toggleNotificationPanel() {
  this.notificationOpen = !this.notificationOpen;
}

markNotificationRead(n: AdminNotification) {
  if (!n.id || n.read) return;

  this.notificationService.markRead(n.id);

  // 🔥 Update local state immediately
  n.read = true;
  this.unreadNotificationCount =
    this.notifications.filter(x => !x.read).length;
}

markAllNotificationsRead() {
  this.notifications
    .filter(n => !n.read && n.id)
    .forEach(n => {
      this.notificationService.markRead(n.id!);
      n.read = true;
    });

  this.unreadNotificationCount = 0;
}

  // -----------------------------
  //     ROUTER HELPER
  // -----------------------------
  isAnalyticsPage(): boolean {
    return this.router.url.includes('/procurement/analytics');
  }
}


