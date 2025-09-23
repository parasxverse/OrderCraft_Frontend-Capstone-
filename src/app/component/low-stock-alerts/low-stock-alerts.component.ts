// import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { Router, RouterModule } from '@angular/router';

// import { AlertsApiService } from '../../services/alerts-api.service';
// import { LowStockAlert } from '../../models/inventory/inventory.model';

// @Component({
//   selector: 'app-low-stock-alerts',
//   standalone: true,
//   imports: [CommonModule, RouterModule],
//   templateUrl: './low-stock-alerts.component.html',
//   styleUrls: ['./low-stock-alerts.component.css'],
//   changeDetection: ChangeDetectionStrategy.OnPush,
// })
// export class LowStockAlertsComponent implements OnInit {
//   loading = false;
//   msg: string | null = null;
//   err: string | null = null;

//   alerts: LowStockAlert[] = [];

//   constructor(
//     private api: AlertsApiService,
//     private router: Router,
//     private cdr: ChangeDetectorRef
//   ) {}

//   ngOnInit(): void {
//     // Kick a recompute, then load list (recomputeNow calls fetchList on completion)
//     this.recomputeNow();
//   }

//   /* ----------------- load / refresh ----------------- */
//   fetchList(): void {
//     this.msg = this.err = null;
//     this.loading = true;

//     this.api.listUnacked().subscribe({
//       next: (res: LowStockAlert[]) => {
//         const rows = (res || []).slice().sort((a, b) => {
//           // NEW < SNOOZED < RESOLVED
//           const ra = this.stateRank(a.state);
//           const rb = this.stateRank(b.state);
//           if (ra !== rb) return ra - rb;

//           // lower available first
//           const av = this.availableOf(a) - this.availableOf(b);
//           if (av !== 0) return av;

//           // most recent first
//           return this.triggeredMs(b) - this.triggeredMs(a);
//         });

//         this.alerts = rows;
//         this.loading = false;
//         if (!this.alerts.length) this.msg = 'No active alerts 🎉';
//         this.cdr.markForCheck();
//       },
//       error: (e: any) => {
//         this.err = e?.error?.message || e?.error || e?.message || 'Failed to load alerts';
//         this.loading = false;
//         this.cdr.markForCheck();
//       },
//     });
//   }

//   /** Server-side backstop recompute, then refresh list */
//   recomputeNow(): void {
//     this.msg = this.err = null;
//     this.loading = true;
//     this.api.recompute().subscribe({
//       next: () => this.fetchList(),
//       error: () => this.fetchList(), // still show whatever exists
//     });
//   }

//   /* ----------------- actions ----------------- */
//   ack(id: number, name?: string | null): void {
//     this.msg = this.err = null;
//     this.loading = true;

//     this.api.acknowledge(id).subscribe({
//       next: () => {
//         this.msg = `Acknowledged alert${name ? ' for ' + name : ''}`;
//         this.fetchList();
//       },
//       error: (e: any) => {
//         this.err = e?.error?.message || e?.error || e?.message || 'Failed to acknowledge alert';
//         this.loading = false;
//         this.cdr.markForCheck();
//       },
//     });
//   }

//   snooze(id: number): void {
//     const hoursStr = prompt('Snooze for how many hours?', '2');
//     if (hoursStr == null) return;

//     const hours = Number(hoursStr);
//     if (!Number.isFinite(hours) || hours <= 0) {
//       alert('Enter a positive number');
//       return;
//     }

//     this.msg = this.err = null;
//     this.loading = true;

//     this.api.snooze(id, hours).subscribe({
//       next: () => {
//         this.msg = `Snoozed for ${hours}h`;
//         this.fetchList();
//       },
//       error: (e: any) => {
//         this.err = e?.error?.message || e?.error || e?.message || 'Failed to snooze alert';
//         this.loading = false;
//         this.cdr.markForCheck();
//       },
//     });
//   }

//   backToInventory(): void {
//     this.router.navigate(['/inventory']);
//   }

//   /* ----------------- template helpers ----------------- */
//   private num(v: any, fallback = 0): number {
//     const n = Number(v);
//     return Number.isFinite(n) ? n : fallback;
//   }

//   availableOf(a: LowStockAlert): number {
//     return this.num((a as any)?.available, 0);
//   }

//   thresholdOf(a: LowStockAlert): number {
//     return this.num((a as any)?.threshold, 0);
//   }

//   /** Match backend rule: trigger when available < threshold */
//   isLow(a: LowStockAlert): boolean {
//     return this.availableOf(a) < this.thresholdOf(a);
//   }

//   productName(a: LowStockAlert): string {
//     const p: any = (a as any)?.product;
//     if (p?.name) return p.name;
//     const pid = p?.id;
//     return `Product #${pid != null ? String(pid) : '—'}`;
//   }

//   triggeredMs(a: LowStockAlert): number {
//     const t = (a as any)?.triggeredAt;
//     return t ? new Date(t).getTime() : 0;
//     }

//   /** Safe reader for snoozeUntil supporting string or Date or missing */
//   getSnoozeUntil(a: LowStockAlert): Date | null {
//     const raw: any = (a as any)?.snoozeUntil ?? null;
//     if (!raw) return null;
//     return typeof raw === 'string' ? new Date(raw) : raw;
//   }

//   stateRank(state?: string | null): number {
//     const s = (state || '').toUpperCase();
//     if (s === 'NEW') return 0;
//     if (s === 'SNOOZED') return 1;
//     if (s === 'RESOLVED') return 2;
//     return 3;
//   }

//   trackById(_: number, a: LowStockAlert) {
//     return (a as any).id ?? a;
//   }
// }


import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

import { AlertsApiService } from '../../services/alerts-api.service';
import { LowStockAlert } from '../../models/inventory/inventory.model';

@Component({
  selector: 'app-low-stock-alerts',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './low-stock-alerts.component.html',
  styleUrls: ['./low-stock-alerts.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LowStockAlertsComponent implements OnInit, OnDestroy {
  loading = false;
  msg: string | null = null;
  err: string | null = null;

  alerts: LowStockAlert[] = [];
  private interval?: any;   // 🔄 holds refresh timer

  constructor(
    private api: AlertsApiService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    // Kick a recompute, then load list
    this.recomputeNow();

    // 🔄 auto-refresh every 60s
    this.interval = setInterval(() => this.fetchList(), 60000);
  }

  ngOnDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  /* ----------------- load / refresh ----------------- */
  fetchList(): void {
    this.msg = this.err = null;
    this.loading = true;

    this.api.listUnacked().subscribe({
      next: (res: LowStockAlert[]) => {
        const rows = (res || []).slice().sort((a, b) => {
          const ra = this.stateRank(a.state);
          const rb = this.stateRank(b.state);
          if (ra !== rb) return ra - rb;
          const av = this.availableOf(a) - this.availableOf(b);
          if (av !== 0) return av;
          return this.triggeredMs(b) - this.triggeredMs(a);
        });

        this.alerts = rows;
        this.loading = false;
        if (!this.alerts.length) this.msg = 'No active alerts 🎉';
        this.cdr.markForCheck();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.error || e?.message || 'Failed to load alerts';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  /** Server-side backstop recompute, then refresh list */
  recomputeNow(): void {
    this.msg = this.err = null;
    this.loading = true;
    this.api.recompute().subscribe({
      next: () => this.fetchList(),
      error: () => this.fetchList(), // still show whatever exists
    });
  }

  /* ----------------- actions ----------------- */
  ack(id: number, name?: string | null): void {
    this.msg = this.err = null;
    this.loading = true;
    this.api.acknowledge(id).subscribe({
      next: () => {
        this.msg = `Acknowledged alert${name ? ' for ' + name : ''}`;
        this.fetchList();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.error || e?.message || 'Failed to acknowledge alert';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  snooze(id: number): void {
    const hoursStr = prompt('Snooze for how many hours?', '2');
    if (hoursStr == null) return;
    const hours = Number(hoursStr);
    if (!Number.isFinite(hours) || hours <= 0) {
      alert('Enter a positive number');
      return;
    }
    this.msg = this.err = null;
    this.loading = true;
    this.api.snooze(id, hours).subscribe({
      next: () => {
        this.msg = `Snoozed for ${hours}h`;
        this.fetchList();
      },
      error: (e: any) => {
        this.err = e?.error?.message || e?.error || e?.message || 'Failed to snooze alert';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  backToInventory(): void {
    this.router.navigate(['/inventory']);
  }

  /* ----------------- template helpers ----------------- */
  private num(v: any, fallback = 0): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  availableOf(a: LowStockAlert): number { return this.num((a as any)?.available, 0); }
  thresholdOf(a: LowStockAlert): number { return this.num((a as any)?.threshold, 0); }
  isLow(a: LowStockAlert): boolean { return this.availableOf(a) < this.thresholdOf(a); }
  productName(a: LowStockAlert): string {
    const p: any = (a as any)?.product;
    if (p?.name) return p.name;
    const pid = p?.id;
    return `Product #${pid != null ? String(pid) : '—'}`;
  }
  triggeredMs(a: LowStockAlert): number {
    const t = (a as any)?.triggeredAt;
    return t ? new Date(t).getTime() : 0;
  }
  getSnoozeUntil(a: LowStockAlert): Date | null {
    const raw: any = (a as any)?.snoozeUntil ?? null;
    if (!raw) return null;
    return typeof raw === 'string' ? new Date(raw) : raw;
  }
  stateRank(state?: string | null): number {
    const s = (state || '').toUpperCase();
    if (s === 'NEW') return 0;
    if (s === 'SNOOZED') return 1;
    if (s === 'RESOLVED') return 2;
    return 3;
  }
  trackById(_: number, a: LowStockAlert) {
    return (a as any).id ?? a;
  }
}
