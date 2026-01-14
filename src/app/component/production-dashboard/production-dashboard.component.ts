import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

import { AuthService } from '../../services/authservice.service';
import { AdminUserService } from '../../services/adminuserservice.service';
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';

import {
  ProductionApiService,
  ProductionSchedule,
  ProductionTask,
  ProductionRequest,
  ProductionUnit,
  BomItem,
  ShortageItem,
  toIsoOrUndefined
} from '../../services/production-api.service';

/* ===================== FLOW HELPERS ===================== */
const PROD_FLOW = ['PLANNED','RELEASED','IN_PROGRESS','QA','DONE','CANCELLED'] as const;
type ProdStatus = typeof PROD_FLOW[number];

function S(v?: string): string { return (v || '').toString().trim().toUpperCase(); }
function clampPct(n: any, def = 0) { const x = Number(n); if (!Number.isFinite(x)) return def; return Math.max(0, Math.min(100, Math.round(x))); }
function isTaskDelayed(t: { plannedEnd?: string; status?: string }): boolean {
  const st = S(t.status); if (st === 'DONE' || st === 'CANCELLED') return false;
  if (!t?.plannedEnd) return false; const end = Date.parse(t.plannedEnd);
  return Number.isFinite(end) && end < Date.now();
}
function coerceProdTransition(from: string, to: string): ProdStatus {
  const A = S(from), B = S(to); const idxA = PROD_FLOW.indexOf(A as ProdStatus);
  const idxB = PROD_FLOW.indexOf(B as ProdStatus);
  if (idxB < 0) return (A as ProdStatus) || 'PLANNED';
  if (idxA < 0) return B as ProdStatus;
  if (idxB >= idxA || (A === 'DONE' && B === 'QA')) return B as ProdStatus;
  return A as ProdStatus;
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
  private api = inject(ProductionApiService);

  email = '';
  role = '';
  profileImage: string | null = null;
  profileVisible = false;
  profileUser: any | null = null;

  view: 'dashboard' | 'requests' | 'assign' | 'progress' | 'timeline' | 'reports' = 'dashboard';

  totalSchedules = 0;
  activeTasks = 0;
  delayedTasks = 0;
  completedTasks = 0;

  schedules: ProductionSchedule[] = [];
  requests: ProductionRequest[] = [];
  recentTasks: ProductionTask[] = [];
  delayedTop: ProductionTask[] = [];
  timelineRows: ProductionTask[] = [];
  reportRows: ProductionTask[] = [];
  units: ProductionUnit[] = [];

  tasks: ProductionTask[] = [];
  plannedTasks: ProductionTask[] = [];
  activeOrOngoingTasks: ProductionTask[] = [];
  allUpdatableTasks: ProductionTask[] = [];


  createSched = { productId: 0, start: '', end: '', quantity: 0, unitName: '', categoryName: '' };
  selectedRequestId: number | null = null;

  createTask = { scheduleId: 0, name: '', quantity: 0, plannedStart: '', plannedEnd: '' };
  assignForm = { taskId: 0, unitName: '', machineCode: '', workerName: '', startTime: '', endTime: '' };
  progressForm = { taskId: 0, status: 'IN_PROGRESS', percentComplete: 25 };
  deadlineForm = { taskId: 0, dueAt: '' };
  timelineForm = { scheduleId: null as number | null };

  reportForm = { from: '', to: '' };

  beltLoad: Record<string, number> = {};
  errorMsg: string | null = null;
  okMsg: string | null = null;
  private pollTimer?: any;

  // BOM + shortages
  bomRows: BomItem[] = [];
  bomShortages: ShortageItem[] = [];
  hasShortages = false;

  // Active schedules per product
  activeSchedules: any[] = [];

  ngOnInit(): void {
    const token = this.auth.getDecodedToken();
    if (!token || token.role !== 'PRODUCTION_MANAGER') {
      this.router.navigate(['/unauthorized']); return;
    }
    this.email = token.sub; this.role = token.role;

    this.prefetchAvatar();
    this.loadSchedules();
    this.loadRequests();
    this.loadKpisAndLists();
    this.pollTimer = setInterval(() => this.loadKpisAndLists(), 30_000);
    this.loadTasks();
  }

  ngOnDestroy(): void { if (this.pollTimer) clearInterval(this.pollTimer); }

  get selectedRequest(): ProductionRequest | null {
    return this.requests.find(r => r.id === this.selectedRequestId) || null;
  }

  /* ----------------- LOADERS ----------------- */
  private async loadSchedules() {
    this.schedules = await this.api.listSchedules().catch(() => []);
    this.totalSchedules = this.schedules.length;
  }

  private async loadRequests() {
    this.requests = await this.api.listRequests('PENDING').catch(() => []);
    this.units = await this.api.listUnits().catch(() => []);
  }

  // private async loadKpisAndLists() {
  //   const rows = await this.api.reportProgress({}).catch(() => []);
  //   const list: ProductionTask[] = (rows || []).map((t: ProductionTask) => {
  //     const status = S(t.status);
  //     const normalized = PROD_FLOW.includes(status as ProdStatus) ? status : status || 'PLANNED';
  //     const delayed = isTaskDelayed(t);
  //     return { ...t, status: normalized, ...(delayed ? ({ derivedStatus: 'DELAYED' } as any) : {}) };
  //   });
  //   this.recentTasks = list.filter(t => ['PLANNED', 'IN_PROGRESS','DELAYED'].includes(S(t.status))) .sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || '')).slice(0, 10);
  //   const stat = (t: any) => S(t.derivedStatus || t.status || 'PLANNED');
  //   this.completedTasks = list.filter(t => stat(t) === 'DONE').length;
  //   this.delayedTasks = list.filter(t => stat(t) === 'DELAYED').length;
  //   this.activeTasks = list.filter(t => ['PLANNED', 'RELEASED', 'IN_PROGRESS', 'QA'].includes(stat(t))).length;
  //   this.delayedTop = list.filter(t => stat(t) === 'DELAYED').slice(0, 5);
  // }

  private async loadKpisAndLists() {
  // Pull ALL tasks instead of date-filtered report
  const rows = await this.api.listTasks().catch(() => []);

  const list: ProductionTask[] = (rows || []).map(t => {
    const status = S(t.status);
    const normalized =
      PROD_FLOW.includes(status as ProdStatus) ? status : (status || 'PLANNED');

    const plannedStart = t.plannedStart ?? null;
    const plannedEnd = t.plannedEnd ?? null;
    const lastUpdated = t.lastUpdated ?? plannedEnd ?? plannedStart ?? null;

    const delayed = plannedEnd ? isTaskDelayed({ ...t, plannedEnd }) : false;

    return {
      ...t,
      status: normalized,
      plannedStart,
      plannedEnd,
      lastUpdated,
      ...(delayed ? ({ derivedStatus: 'DELAYED' } as any) : {})
    };
  });

  const stat = (t: any) => S(t.derivedStatus || t.status || 'PLANNED');

  // 📌 Recent Activity: all non-DONE tasks
  this.recentTasks = list
    .filter(t => stat(t) !== 'DONE')
    .sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || ''))
    .slice(0, 10);

  // 📊 KPIs
  this.completedTasks = list.filter(t => stat(t) === 'DONE').length;
  this.delayedTasks = list.filter(t => stat(t) === 'DELAYED').length;
  this.activeTasks = list.filter(t =>
    ['PLANNED', 'RELEASED', 'IN_PROGRESS', 'QA'].includes(stat(t))
  ).length;

  // 🚨 Top Delays
  this.delayedTop = list
    .filter(t => stat(t) === 'DELAYED')
    .slice(0, 5);
}



  private async loadTasks() {
  this.tasks = await this.api.listTasks().catch(() => []);

  // categorize by status
  const status = (t: any) => (t.status || '').toUpperCase();

  // For assignment — only tasks not yet started
  this.plannedTasks = this.tasks.filter(t =>
    ['PLANNED', 'RELEASED'].includes(status(t))
  );

  // For progress updates — only active or ongoing tasks
  this.activeOrOngoingTasks = this.tasks.filter(t =>
    ['IN_PROGRESS', 'QA', 'RELEASED', 'PLANNED'].includes(status(t))
  );

  // For deadlines — any active or delayed task
  this.allUpdatableTasks = this.tasks.filter(t =>
    ['PLANNED', 'IN_PROGRESS', 'QA', 'DELAYED'].includes(status(t))
  );
}


  /* ----------------- REQUEST HANDLING ----------------- */
  async onSelectRequest() {
  if (!this.selectedRequest) {
    this.createSched = { productId: 0, start: '', end: '', quantity: 0, unitName: '', categoryName: '' };
    this.bomRows = [];
    this.bomShortages = [];
    this.hasShortages = false;
    this.activeSchedules = [];
    return;
  }

  // 🟢 Fill basic schedule info
  this.createSched.productId = this.selectedRequest.productId;
  this.createSched.quantity = this.selectedRequest.quantity;
  this.createSched.categoryName = this.selectedRequest.categoryName ?? 'General';

  // 🧾 Load BOM
  this.bomRows = await this.api.getBom(this.selectedRequest.productId).catch(() => []);

  // 🧮 Check shortages
  this.bomShortages = await this.api
    .getShortages(this.selectedRequest.productId, this.selectedRequest.quantity)
    .catch(() => []);
  this.hasShortages = this.bomShortages.length > 0;

  // 🏭 Load units/belts by category
  if (this.selectedRequest.categoryId) {
    this.units = await this.api.getUnitsByCategory(this.selectedRequest.categoryId).catch(() => []);
  } else {
    this.units = [];
  }

  // ⚙️ Load belt active loads
  this.beltLoad = {};
  for (const u of this.units) {
    try {
      const res = await this.api.getUnitLoad(u.unitName);
      if (typeof res === 'number') this.beltLoad[u.unitName] = res;
    } catch {
      /* ignore per-unit failure */
    }
  }

  // 📅 Load currently active schedules for this product
  this.activeSchedules = this.schedules.filter(
    s =>
      s.productId === this.selectedRequest?.productId &&
      (!s.endDate || new Date(s.endDate) > new Date())
  );
}


  async onCreateSchedule() {
  try {
    if (!this.selectedRequest) throw new Error('Select a request first');
    if (!this.createSched.unitName) throw new Error('Select a production unit/belt');

    const body = {
      requestId: this.selectedRequest.id,
      unitName: this.createSched.unitName,
      startDate: toIsoOrUndefined(this.createSched.start),
      endDate: toIsoOrUndefined(this.createSched.end),
      priority: 'NORMAL',
      dueDate: toIsoOrUndefined(this.createSched.end),
    };

    // ✅ CAPTURE RESPONSE
    const schedule = await this.api.createScheduleFromRequest(body);

    this.ok(`✅ Schedule #${schedule.id} created successfully`);

    // ✅ RELOAD ONLY WHAT MATTERS
    await this.loadSchedules();
    await this.loadRequests();
    await this.loadTasksForSchedule(schedule.id);

    // refresh belt loads
    for (const u of this.units) {
      const res = await this.api.getUnitLoad(u.unitName).catch(() => 0);
      this.beltLoad[u.unitName] = res || 0;
    }

    // refresh active schedules
    this.activeSchedules = this.schedules.filter(
      s =>
        s.productId === this.selectedRequest?.productId &&
        (!s.endDate || new Date(s.endDate) > new Date())
    );

  } catch (e: any) {
    this.err(e);
  }
}


  /* ----------------- TASK ACTIONS ----------------- */
  async onAssignTask() {
  try {
    const t = await this.api.assignTask(this.assignForm.taskId, {
      unitName: this.assignForm.unitName || undefined,
      machineCode: this.assignForm.machineCode || undefined,
      workerName: this.assignForm.workerName || undefined,
      startTime: toIsoOrUndefined(this.assignForm.startTime),
      endTime: toIsoOrUndefined(this.assignForm.endTime),
    });

    this.ok(`Task #${t?.id ?? ''} assigned successfully`);
    await this.loadKpisAndLists();
    await this.loadTasks();

    // 🔄 Reload belt loads after assignment
    this.beltLoad = {};
    for (const u of this.units) {
      try {
        const res = await this.api.getUnitLoad(u.unitName);
        if (typeof res === 'number') this.beltLoad[u.unitName] = res;
      } catch {
        /* ignore */
      }
    }

    // 🔁 Optionally reload active schedules for selected product
    if (this.selectedRequest) {
      this.activeSchedules = this.schedules.filter(
        s =>
          s.productId === this.selectedRequest?.productId &&
          (!s.endDate || new Date(s.endDate) > new Date())
      );
    }
  } catch (e: any) {
    this.err(e);
  }
}


  async onSetDeadline() {
  try {
    const dueIso = toIsoOrUndefined(this.deadlineForm.dueAt);
    if (!dueIso) throw new Error('Choose a valid deadline');

    const existing = await this.api.getTask(this.deadlineForm.taskId).catch(() => null);
    if (existing?.plannedStart && Date.parse(dueIso) < Date.parse(existing.plannedStart)) {
      this.ok('Deadline adjusted to not precede planned start');
    }

    await this.api.setDeadline(this.deadlineForm.taskId, dueIso);
    this.ok(`Deadline set for task #${this.deadlineForm.taskId}`);

    // ✅ Refresh the dashboard and tasks immediately
    await Promise.all([
      this.loadKpisAndLists(),
      this.loadTasks()
    ]);
  } catch (e: any) {
    this.err(e);
  }
}


  async onRecordProgress() {
  try {
    const existing = await this.api.getTask(this.progressForm.taskId).catch(() => null);
    const from = existing?.status || '';
    const to = this.progressForm.status;

    const body: any = { percentComplete: clampPct(this.progressForm.percentComplete) };
    body.status = coerceProdTransition(from, to);

    if (S(body.status) === 'DONE') body.percentComplete = 100;
    if (S(body.status) === 'QA' && (body.percentComplete || 0) < 90) body.percentComplete = 90;

    await this.api.recordProgress(this.progressForm.taskId, body);

    this.ok(`Progress updated for task #${this.progressForm.taskId}`);

    // ✅ Refresh all dashboards automatically
    await Promise.all([
      this.loadKpisAndLists(),
      this.loadTasks(),
      this.loadSchedules()
    ]);
  } catch (e: any) {
    this.err(e);
  }
}


  async onLoadTimeline() {
    if (this.timelineForm.scheduleId == null) {
      this.err("Please select a schedule first");
      return;
    }
    const id = Number(this.timelineForm.scheduleId);
    this.timelineRows = await this.api.timeline(id).catch(() => []);
    this.ok('Timeline loaded');
  }

  async onReport() {
    this.reportRows = await this.api.reportProgress({
      from: toIsoOrUndefined(this.reportForm.from),
      to: toIsoOrUndefined(this.reportForm.to),
    }).catch(() => []);
    this.ok('Report ready');
  }

  /* ----------------- UTILS ----------------- */
  private err(e: any) {
    const msg = (e?.error?.message ?? e?.message ?? 'Request failed').toString();
    this.errorMsg = msg; setTimeout(() => (this.errorMsg = null), 4000);
  }
  private ok(m: string) {
    this.okMsg = m; setTimeout(() => (this.okMsg = null), 2500);
  }

  badge(status?: string): string {
    const s = S(status);
    if (s === 'DONE') return 'badge done';
    if (s === 'DELAYED') return 'badge delayed';
    if (['IN_PROGRESS','RELEASED','QA'].includes(s)) return 'badge inprogress';
    return 'badge planned';
  }

  getImageUrl(filename: string): string { return this.users.getPublicImageUrl(filename); }
  getSafeUrl(value: string | null | undefined): SafeUrl {
    if (!value) return this.sanitizer.bypassSecurityTrustUrl('');
    const isAbs = /^https?:\/\//i.test(value) || value.startsWith('data:');
    return this.sanitizer.bypassSecurityTrustUrl(isAbs ? value : this.getImageUrl(value));
  }
  logout(): void { this.auth.logout(); }

  private prefetchAvatar(): void {
    this.users.getMyProfile().subscribe({
      next: me => (this.profileImage = me?.profileImg ?? null),
      error: () => (this.profileImage = null),
    });
  }
  openProfile() {
    this.profileVisible = true;
    this.users.getMyProfile().subscribe(me => {
      this.profileUser = me || null; this.profileImage = me?.profileImg ?? null;
    });
  }
  onProfileSaved(updated?: any) {
    if (updated) { this.profileUser = updated; this.profileImage = updated?.profileImg ?? null; return; }
    this.users.getMyProfile().subscribe(me => {
      this.profileUser = me || null; this.profileImage = me?.profileImg ?? null;
    });
  }

  selectedTaskForAssign?: ProductionTask | null = null;

onSelectAssignTask() {
  const t = this.tasks.find(x => x.id === this.assignForm.taskId);
  this.selectedTaskForAssign = t || null;
  if (t) {
    this.assignForm.unitName = t.unitName || '';
    this.assignForm.machineCode = t.machineCode || '';
    this.assignForm.workerName = t.workerName || '';
  }
}

downloadReport(format: 'csv' | 'pdf' | 'xlsx' = 'csv') {
  const from = this.reportForm.from;
  const to = this.reportForm.to;

  this.api.downloadReportFile(format, from, to).then(blob => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');

    // choose correct extension
    const ext = format === 'pdf' ? 'pdf' : format === 'xlsx' ? 'xlsx' : 'csv';
    a.href = url;
    a.download = `production-report-${new Date().toISOString().slice(0,10)}.${ext}`;
    a.click();
    window.URL.revokeObjectURL(url);
  }).catch(err => {
    this.errorMsg = 'Failed to download report: ' + (err?.message || err);
    setTimeout(() => (this.errorMsg = null), 4000);
  });
}




// 🔍 Search and filter variables
recentSearch: string = '';
recentStatus: string = 'ALL';

// 🔎 Combined filtered recent tasks (by text + status)
get filteredRecentTasks(): ProductionTask[] {
  let list = this.recentTasks;

  // Apply status filter (if not ALL)
  if (this.recentStatus && this.recentStatus !== 'ALL') {
    list = list.filter(t => S(t.status) === this.recentStatus);
  }

  // Apply search filter
  if (this.recentSearch.trim()) {
    const term = this.recentSearch.toLowerCase();
    list = list.filter(t =>
      (t.name?.toLowerCase().includes(term) ||
       String(t.scheduleId ?? '').includes(term) ||
       t.status?.toLowerCase().includes(term))
    );
  }

  return list;
}


private async loadTasksForSchedule(scheduleId: number) {
  this.tasks = await this.api.listTasksBySchedule(scheduleId).catch(() => []);

  const status = (t: any) => (t.status || '').toUpperCase();

  this.tasks = this.tasks.map(t => ({
    ...t,
    unitName: t.unitName ?? 'UNASSIGNED',
    machineCode: t.machineCode ?? '-',
    workerName: t.workerName ?? '-',
  }));

  this.plannedTasks = this.tasks.filter(t =>
    ['PLANNED', 'RELEASED'].includes(status(t))
  );

  this.activeOrOngoingTasks = this.tasks.filter(t =>
    ['IN_PROGRESS', 'QA', 'RELEASED', 'PLANNED'].includes(status(t))
  );

  this.allUpdatableTasks = this.tasks.filter(t =>
    ['PLANNED', 'IN_PROGRESS', 'QA', 'DELAYED'].includes(status(t))
  );
}

}
