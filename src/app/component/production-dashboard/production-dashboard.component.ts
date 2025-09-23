import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/authservice.service';
import { AdminUserService } from '../../services/adminuserservice.service';
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';

type Task = {
  id?: number;
  name?: string;
  scheduleId?: number;
  plannedStart?: string;
  plannedEnd?: string;
  unitName?: string;
  machineCode?: string;
  workerName?: string;
  status?: string;
  percentComplete?: number;
  dueAt?: string;
  lastUpdated?: string;
};

type Schedule = any;
type Request = {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  reason: string;
  neededBy?: string;
  requestedBy?: string;
  status: string;
  categoryId?: number;
  categoryName?: string;
};

/* ===================== FLOW HELPERS ===================== */
const PROD_FLOW = [
  'PLANNED',
  'RELEASED',
  'IN_PROGRESS',
  'QA',
  'DONE',
  'CANCELLED',
] as const;
type ProdStatus = typeof PROD_FLOW[number];

function S(v?: string): string {
  return (v || '').toString().trim().toUpperCase();
}
function clampPct(n: any, def = 0) {
  const x = Number(n);
  if (!Number.isFinite(x)) return def;
  return Math.max(0, Math.min(100, Math.round(x)));
}
function isTaskDelayed(t: { plannedEnd?: string; status?: string }): boolean {
  const st = S(t.status);
  if (st === 'DONE' || st === 'CANCELLED') return false;
  if (!t?.plannedEnd) return false;
  const end = Date.parse(t.plannedEnd);
  return Number.isFinite(end) && end < Date.now();
}
function coerceProdTransition(from: string, to: string): ProdStatus {
  const A = S(from),
    B = S(to);
  const idxA = PROD_FLOW.indexOf(A as ProdStatus);
  const idxB = PROD_FLOW.indexOf(B as ProdStatus);
  if (idxB < 0) return (A as ProdStatus) || 'PLANNED';
  if (idxA < 0) return B as ProdStatus;
  if (idxB >= idxA || (A === 'DONE' && B === 'QA')) return B as ProdStatus;
  return A as ProdStatus;
}
function toIsoSafe(v?: string): string | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return isNaN(+d) ? undefined : d.toISOString();
}
/* ========================================================= */



@Component({
  selector: 'app-production-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ProfileDialogComponent],
  templateUrl: './production-dashboard.component.html',
  styleUrls: ['./production-dashboard.component.css'],
})
export class ProductionDashboardComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private router = inject(Router);
  private users = inject(AdminUserService);
  private sanitizer = inject(DomSanitizer);

  private readonly baseUrl = 'http://localhost:8099';

  email = '';
  role = '';
  profileImage: string | null = null;
  profileVisible = false;
  profileUser: any | null = null;

  view: 'dashboard' | 'requests' | 'assign' | 'progress' | 'timeline' | 'reports' =
    'dashboard';

  setView(v: typeof this.view) {
    this.view = v;
  }

  totalSchedules = 0;
  activeTasks = 0;
  delayedTasks = 0;
  completedTasks = 0;

  schedules: Schedule[] = [];
  requests: Request[] = [];
  recentTasks: Task[] = [];
  delayedTop: Task[] = [];
  timelineRows: Task[] = [];
  reportRows: Task[] = [];

  createSched = { productId: 0, start: '', end: '', quantity: 0, unitName: '', categoryName: '' };

  selectedRequestId: number | null = null;

  createTask = { scheduleId: 0, name: 'Cutting', quantity: 100, plannedStart: '', plannedEnd: '' };
  assignForm = { taskId: 0, unitName: '', machineCode: '', workerName: '', startTime: '', endTime: '' };
  progressForm = { taskId: 0, status: 'IN_PROGRESS', percentComplete: 25 };
  deadlineForm = { taskId: 0, dueAt: '' };
  timelineForm = { scheduleId: 0 };
  reportForm = { from: '', to: '' };

   availableBelts: string[] = [];

  beltLoad: Record<string, number> = {};
  errorMsg: string | null = null;
  okMsg: string | null = null;
  private pollTimer?: any;

  ngOnInit(): void {
    const token = this.auth.getDecodedToken();
    if (!token || token.role !== 'PRODUCTION_MANAGER') {
      this.router.navigate(['/unauthorized']);
      return;
    }
    this.email = token.sub;
    this.role = token.role;

    this.prefetchAvatar();
    this.loadSchedules();
    this.loadRequests();
    this.loadKpisAndLists();

    this.pollTimer = setInterval(() => this.loadKpisAndLists(), 30_000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  get selectedRequest(): Request | null {
    return this.requests.find(r => r.id === this.selectedRequestId) || null;
  }

  private loadSchedules(): void {
    this.http.get<Schedule[]>(`${this.baseUrl}/api/production-schedule`).subscribe({
      next: (resp: any) => {
        this.schedules = this.asList(resp);
        this.totalSchedules = this.schedules.length;
      },
      error: () => {
        this.schedules = [];
        this.totalSchedules = 0;
      },
    });
  }

  private loadRequests(): void {
    this.http.get<Request[]>(`${this.baseUrl}/api/production/requests?status=PENDING`).subscribe({
      next: (resp: any) => (this.requests = this.asList(resp)),
      error: () => (this.requests = []),
    });
  }

  private loadKpisAndLists(): void {
    this.http.post<Task[]>(`${this.baseUrl}/api/production/reports/progress`, {}).subscribe({
      next: (rows: any) => {
        const list: Task[] = this.asList(rows).map((t: Task) => {
          const status = S(t.status);
          const normalized = PROD_FLOW.includes(status as ProdStatus) ? status : status || 'PLANNED';
          const delayed = isTaskDelayed(t);
          return { ...t, status: normalized, ...(delayed ? ({ derivedStatus: 'DELAYED' } as any) : {}) };
        });

        this.recentTasks = list.sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || '')).slice(0, 10);
        const stat = (t: Task) => S((t as any).derivedStatus || t.status || 'PLANNED');
        this.completedTasks = list.filter(t => stat(t) === 'DONE').length;
        this.delayedTasks = list.filter(t => stat(t) === 'DELAYED').length;
        this.activeTasks = list.filter(t => ['PLANNED', 'RELEASED', 'IN_PROGRESS', 'QA'].includes(stat(t))).length;
        this.delayedTop = list.filter(t => stat(t) === 'DELAYED').slice(0, 5);
      },
      error: () => {
        this.recentTasks = [];
        this.completedTasks = this.delayedTasks = this.activeTasks = 0;
      },
    });
  }

  async onSelectRequest() {
  if (!this.selectedRequest) {
    this.createSched = { productId: 0, start: '', end: '', quantity: 0, unitName: '', categoryName: '' };
    this.availableBelts = [];
    return;
  }

  this.createSched.productId = this.selectedRequest.productId;
  this.createSched.quantity = this.selectedRequest.quantity;

  try {
    // fetch product summary from InventoryDashboardController
    const summary: any = await this.http
      .get(`${this.baseUrl}/api/production-schedule/products/${this.selectedRequest.productId}/summary`)
      .toPromise();

    const cat = summary?.categoryName || 'General';
    this.createSched.categoryName = cat;

    this.availableBelts = [`${cat}-Belt-A`, `${cat}-Belt-B`];
  } catch (e) {
    console.error('Failed to fetch product summary', e);
    this.availableBelts = ['General-Belt-A', 'General-Belt-B']; // fallback
  }
}


  // async onCreateSchedule() {
  //   try {
  //     if (!this.selectedRequest) throw new Error('Select a request first');
  //     if (!this.createSched.unitName) throw new Error('Choose a belt');

  //     const body = {
  //       productId: this.createSched.productId,
  //       startDate: this.toIso(this.createSched.start),
  //       endDate: this.toIso(this.createSched.end),
  //       quantity: this.createSched.quantity,
  //       unitName: this.createSched.unitName,
  //     };
  //     const s: any = await this.http.post(`${this.baseUrl}/api/production-schedule`, body).toPromise();
  //     this.ok('Schedule created');
  //     this.loadSchedules();

  //     const sid = this.getSchedId(s);
  //     if (!this.createTask.scheduleId) this.createTask.scheduleId = sid;
  //     if (!this.timelineForm.scheduleId) this.timelineForm.scheduleId = sid;

  //     await this.http
  //       .post(`${this.baseUrl}/api/production/requests/${this.selectedRequest.id}/status?status=SCHEDULED`, {})
  //       .toPromise();
  //     this.loadRequests();
  //   } catch (e: any) {
  //     this.err(e);
  //   }
  // }

async onCreateSchedule() {
  try {
    if (!this.selectedRequest) throw new Error('Select a request first');
    if (!this.createSched.unitName) throw new Error('Choose a belt');

    // 1. Create the schedule
    const body = {
      productId: this.createSched.productId,
      startDate: this.toIso(this.createSched.start),
      endDate: this.toIso(this.createSched.end),
      quantity: this.createSched.quantity,
      unitName: this.createSched.unitName,
    };
    const s: any = await this.http
      .post(`${this.baseUrl}/api/production-schedule`, body)
      .toPromise();

    this.ok('Schedule created');
    this.loadSchedules();

    const sid = this.getSchedId(s);
    if (!this.createTask.scheduleId) this.createTask.scheduleId = sid;
    if (!this.timelineForm.scheduleId) this.timelineForm.scheduleId = sid;

    // 2. Mark the request as scheduled (already in your code)
    await this.http
      .post(
        `${this.baseUrl}/api/production/requests/${this.selectedRequest.id}/status?status=SCHEDULED`,
        {}
      )
      .toPromise();

    // 3. Send missing fields (neededBy, requestedBy, category)
    const updateBody = {
      productId: this.selectedRequest.productId,
      productName: this.selectedRequest.productName,
      quantity: this.selectedRequest.quantity,
      reason: this.selectedRequest.reason,
      neededBy: this.createSched.end || new Date().toISOString(),
      requestedBy: this.email, // from JWT
      categoryId: this.selectedRequest.categoryId || null,
      categoryName: this.createSched.categoryName || 'General',
    };

    await this.http
      .post(`${this.baseUrl}/api/production/requests`, updateBody)
      .toPromise();

    // Reload requests so table shows the fresh values
    this.loadRequests();
  } catch (e: any) {
    this.err(e);
  }
}


  async onCreateTask() {
    try {
      const body = {
        scheduleId: Number(this.createTask.scheduleId),
        name: this.createTask.name,
        quantity: Number(this.createTask.quantity) || 0,
        plannedStart: this.toIso(this.createTask.plannedStart),
        plannedEnd: this.toIso(this.createTask.plannedEnd),
      };
      const t: any = await this.http
        .post(`${this.baseUrl}/api/production/tasks`, body)
        .toPromise();
      this.ok(`Task #${t?.id ?? ''} created`);

      if (t?.id) {
        this.assignForm.taskId = this.progressForm.taskId =
          this.deadlineForm.taskId = Number(t.id);
      }

      this.loadKpisAndLists();
    } catch (e: any) {
      this.err(e);
    }
  }

  async onAssignTask() {
    try {
      const id = Number(this.assignForm.taskId);
      const body = {
        unitName: this.assignForm.unitName || undefined,
        machineCode: this.assignForm.machineCode || undefined,
        workerName: this.assignForm.workerName || undefined,
        startTime: this.toIso(this.assignForm.startTime),
        endTime: this.toIso(this.assignForm.endTime),
      };
      const t: any = await this.http
        .post(`${this.baseUrl}/api/production/tasks/${id}/assign`, body)
        .toPromise();
      this.ok(`Task #${t?.id ?? id} assigned`);
      this.loadKpisAndLists();
    } catch (e: any) {
      this.err(e);
    }
  }

  async onSetDeadline() {
    try {
      const id = Number(this.deadlineForm.taskId);
      const dueIso = toIsoSafe(this.deadlineForm.dueAt);
      if (!dueIso) throw new Error('Choose a valid deadline');
      const existing: any = await this.http
        .get(`${this.baseUrl}/api/production/tasks/${id}`)
        .toPromise()
        .catch(() => null);
      if (
        existing?.plannedStart &&
        Date.parse(dueIso) < Date.parse(existing.plannedStart)
      ) {
        this.ok('Deadline adjusted to not precede planned start');
      }
      const t: any = await this.http
        .post(`${this.baseUrl}/api/production/tasks/${id}/deadline`, {
          dueAt: dueIso,
        })
        .toPromise();
      this.ok(`Deadline set for task #${t?.id ?? id}`);
      this.loadKpisAndLists();
    } catch (e: any) {
      this.err(e);
    }
  }

  async onRecordProgress() {
    try {
      const id = Number(this.progressForm.taskId);
      const body: any = {};
      if (this.progressForm.percentComplete != null) {
        body.percentComplete = clampPct(this.progressForm.percentComplete);
      }
      if (this.progressForm.status) {
        const existing: any = await this.http
          .get(`${this.baseUrl}/api/production/tasks/${id}`)
          .toPromise()
          .catch(() => null);
        const from = existing?.status || '';
        const to = this.progressForm.status;
        body.status = coerceProdTransition(from, to);
        if (
          S(body.status) === 'DONE' &&
          (body.percentComplete == null || body.percentComplete < 100)
        ) {
          body.percentComplete = 100;
        }
        if (S(body.status) === 'QA' && (body.percentComplete || 0) < 90) {
          body.percentComplete = 90;
        }
      }
      const t: any = await this.http
        .post(`${this.baseUrl}/api/production/tasks/${id}/progress`, body)
        .toPromise();
      this.ok(`Progress updated for task #${t?.id ?? id}`);
      this.loadKpisAndLists();
    } catch (e: any) {
      this.err(e);
    }
  }

  async onLoadTimeline() {
    try {
      const sid = Number(this.timelineForm.scheduleId);
      const rows: any = await this.http
        .get(`${this.baseUrl}/api/production/timeline/${sid}`)
        .toPromise();
      const list = this.asList(rows)
        .slice()
        .sort(
          (a: Task, b: Task) =>
            Date.parse(a?.plannedStart || '') -
            Date.parse(b?.plannedStart || '')
        );
      this.timelineRows = list;
      this.ok('Timeline loaded');
    } catch (e: any) {
      this.err(e);
    }
  }

  async onReport() {
    try {
      const body = {
        from: this.toIso(this.reportForm.from),
        to: this.toIso(this.reportForm.to),
      };
      const rows: any = await this.http
        .post(`${this.baseUrl}/api/production/reports/progress`, body)
        .toPromise();
      this.reportRows = this.asList(rows);
      this.ok('Report ready');
    } catch (e: any) {
      this.err(e);
    }
  }

  // ---- helpers -------------------------------------------------------------
   getSchedId(s: Schedule): number {
    return Number(s?.id ?? s?.psID ?? s?.psId ?? 0);
  }

  private asList(resp: any): any[] {
    if (Array.isArray(resp)) return resp;
    if (resp?.data && Array.isArray(resp.data)) return resp.data;
    if (resp?.content && Array.isArray(resp.content)) return resp.content;
    if (resp?.items && Array.isArray(resp.items)) return resp.items;
    return [];
  }

  private toIso(v?: string): string | undefined {
    if (!v) return undefined;
    try {
      return new Date(v).toISOString();
    } catch {
      return undefined;
    }
  }

  // belts dynamically from category
  get dynamicBelts(): string[] {
    const cat = this.createSched.categoryName || 'General';
    return [`${cat}-Belt-A`, `${cat}-Belt-B`];
  }

  // profile + utils
  getImageUrl(filename: string): string {
    return this.users.getPublicImageUrl(filename);
  }
  getSafeUrl(value: string | null | undefined): SafeUrl {
    if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
    const isAbs = /^https?:\/\//i.test(value) || value.startsWith('data:');
    return this.sanitizer.bypassSecurityTrustUrl(isAbs ? value : this.getImageUrl(value));
  }
  logout(): void {
    this.auth.logout();
  }
  private prefetchAvatar(): void {
    this.users.getMyProfile().subscribe({
      next: (me) => (this.profileImage = me?.profileImg ?? null),
      error: () => (this.profileImage = null),
    });
  }
  openProfile() {
    this.profileVisible = true;
    this.users.getMyProfile().subscribe((me) => {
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
    this.users.getMyProfile().subscribe((me) => {
      this.profileUser = me || null;
      this.profileImage = me?.profileImg ?? null;
    });
  }

  private err(e: any) {
    const msg = (e?.error?.message ?? e?.message ?? 'Request failed').toString();
    this.errorMsg = msg;
    setTimeout(() => (this.errorMsg = null), 4000);
  }
  private ok(m: string) {
    this.okMsg = m;
    setTimeout(() => (this.okMsg = null), 2500);
  }

  badge(status?: string): string {
    const s = S(status);
    if (s === 'DONE') return 'badge done';
    if (s === 'DELAYED') return 'badge delayed';
    if (s === 'IN_PROGRESS' || s === 'RELEASED' || s === 'QA') return 'badge inprogress';
    return 'badge planned';
  }

// helper: decide CSS class based on belt load
beltClass(belt: string): string {
  const load = this.beltLoad[belt] || 0;
  if (load >= 1000) return 'belt-full';   // fully occupied
  if (load > 700) return 'belt-tight';    // nearly full
  return 'belt-free';                     // safe
}


}