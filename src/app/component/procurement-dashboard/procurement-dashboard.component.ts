import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

import { AuthService } from '../../services/authservice.service';
import { AdminUserService } from '../../services/adminuserservice.service';
import { OrderService } from '../../services/orderservice.service';
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';

@Component({
  selector: 'app-procurement-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, ProfileDialogComponent],
  templateUrl: './procurement-dashboard.component.html',
  styleUrls: ['./procurement-dashboard.component.css']
})
export class ProcurementDashboardComponent implements OnInit {
  email = '';
  role = '';

  // header chip image (filename or url). We won't fetch it at init anymore.
  profileImage: string | null = null;

  // KPI values
  totalOrders = 0;
  shippedOrders = 0;
  totalRevenue = 0;
  currency = 'INR';

  actions = [
    { label: 'Create Purchase Order', route: 'create', icon: 'bi bi-plus-circle' },
    { label: 'Update Purchase Order', route: 'update', icon: 'bi bi-pencil-square' },
    { label: 'Cancel Purchase Order', route: 'cancel', icon: 'bi bi-x-circle text-danger' },
    { label: 'View All Orders', route: 'list', icon: 'bi bi-list-check' },
    { label: 'Download Reports', route: 'reports', icon: 'bi bi-download' },
    { label: 'Return Order', route: 'return', icon: 'bi bi-arrow-return-left' },
    { label: 'Track Order', route: 'track', icon: 'bi bi-truck' }
  ];

  constructor(
    private auth: AuthService,
    private router: Router,
    private userService: AdminUserService,
    private sanitizer: DomSanitizer,
    private orderService: OrderService
  ) {}

  ngOnInit(): void {
    const tokenData = this.auth.getDecodedToken();
    if (!tokenData || tokenData.role !== 'PROCUREMENT_OFFICER') {
      this.router.navigate(['/unauthorized']);
      return;
    }

    this.email = tokenData.sub;
    this.role = tokenData.role;

    // ❌ Removed eager call to /api/admin/users here
    // We will fetch the profile only when the dialog is opened.
    this.prefetchAvatar();
    // KPIs
    this.loadKpis();
    // Revenue
    this.loadRevenue();
  }

  /** Pull orders and compute totals for KPI cards (robust for many API shapes). */
  private loadKpis(): void {
    this.orderService.getAllPurchaseOrders().subscribe({
      next: (resp: any) => {
        const list = this.extractList(resp);
        this.totalOrders = list.length;

        const shippedSet = new Set(['SHIPPED', 'DISPATCHED', 'DELIVERED', 'OUT_FOR_DELIVERY']);
        this.shippedOrders = list.filter((o: any) => {
          const status =
            (o?.status ??
             o?.orderStatus ??
             o?.shippingStatus ??
             o?.currentStatus ??
             '')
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

  /** Pull total revenue if the service exposes it; otherwise keep defaults. */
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
          // leave currency as-is
        }
      });
    }
  }

  /** Normalizes common API response shapes into an array. */
  private extractList(resp: any): any[] {
    if (Array.isArray(resp)) return resp;
    if (resp?.data && Array.isArray(resp.data)) return resp.data;
    if (resp?.content && Array.isArray(resp.content)) return resp.content;
    if (resp?.items && Array.isArray(resp.items)) return resp.items;
    return [];
  }

  // ProcurementDashboardComponent.ts
  getImageUrl(filename: string): string {
    // was: /api/admin/users/image
    return this.userService.getPublicImageUrl(filename);
  }

  /** Accepts either a raw filename or a full URL and returns SafeUrl */
  getSafeUrl(value: string | null | undefined): SafeUrl {
    if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
    const isAbsolute = /^https?:\/\//i.test(value) || value.startsWith('data:');
    const url = isAbsolute ? value : this.getImageUrl(value);
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  logout(): void {
    this.auth.logout();
  }

  // -------- Profile dialog (lazy fetch) --------
  profileVisible = false;
  profileUser: any | null = null;

  // Always refetch when the dialog opens
  private prefetchAvatar(): void {
    this.userService.getMyProfile().subscribe({
      next: me => { this.profileImage = me?.profileImg ?? null; },
      error: () => { this.profileImage = null; }   // silent fallback
    });
  }

  openProfile() {
    this.profileVisible = true;
    this.userService.getMyProfile().subscribe(me => {
      this.profileUser  = me || null;
      this.profileImage = me?.profileImg ?? null;
    });
  }

  onProfileSaved(updated?: any) {
    if (updated) {                    // dialog emits updated user
      this.profileUser  = updated;
      this.profileImage = updated?.profileImg ?? null;
      return;
    }
    this.userService.getMyProfile().subscribe(me => {
      this.profileUser  = me || null;
      this.profileImage = me?.profileImg ?? null;
    });
  }

  /** Small helper to render currency sign for the revenue card */
  currencySymbol(c: string): string {
    switch ((c || '').toUpperCase()) {
      case 'INR': return '₹';
      case 'USD': return '$';
      case 'EUR': return '€';
      case 'GBP': return '£';
      default:    return '$';
    }
  }
}
