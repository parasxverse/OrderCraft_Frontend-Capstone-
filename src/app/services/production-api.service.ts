import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/* ================== Models ================== */
export interface ProductionSchedule {
  id: number;
  startDate: string;
  endDate?: string;
  quantity: number;
  unitName?: string;
  productId?: number;
  productName?: string;
  priority?: string;
  dueDate?: string;
}

export interface ProductionTask {
  id: number;
  scheduleId: number;
  name: string;
  quantity: number;
  unitName?: string;
  machineCode?: string;
  workerName?: string;
  plannedStart?: string;
  plannedEnd?: string;
  dueAt?: string;
  status?: string;
  percentComplete?: number;
  lastUpdated?: string;
}

export interface ProductionRequest {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  reason?: string;
  neededBy?: string;
  requestedBy?: string;
  status: string;
  categoryId?: number;
  categoryName?: string;
}

export interface ProductionUnit {
  unitName: string;
  capacity: number;
  activeLoad?: number;
}

export interface BomItem {
  materialId: number;
  name: string;
  unit: string;
  qtyPerUnit: number;
  available: number;
  threshold: number;
}

export interface ShortageItem {
  material: string;
  required: number;
  available: number;
}


export interface ProductionTimelineTaskView {
  id: number;
  scheduleId: number;
  name: string;
  unitName?: string;
  machineCode?: string;
  workerName?: string;
  status?: string;
  percentComplete?: number;
  plannedStart?: string;
  plannedEnd?: string;
  dueAt?: string;
}

export interface ProductionTimelineView {
  scheduleId: number;
  productName: string;
  start: string;
  end?: string;
  quantity: number;
  tasks: ProductionTimelineTaskView[];
}

export interface ProductionSummaryVM {
  totalTasks: number;
  completed: number;
  delayed: number;
  completionRate: number;
}


/* ================== Service ================== */
@Injectable({ providedIn: 'root' })
export class ProductionApiService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:8099';

  // ---------- Schedules ----------
  createScheduleFromRequest(body: {
    requestId: number;
    unitName: string;
    startDate?: string;
    endDate?: string;
    priority?: string;
    dueDate?: string;
  }) {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/api/production-schedule/from-request`, body)
    );
  }

  listSchedules() {
    return firstValueFrom(
      this.http.get<ProductionSchedule[]>(`${this.baseUrl}/api/production-schedule`)
    );
  }

  // ---------- Requests ----------
  listRequests(status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return firstValueFrom(
      this.http.get<ProductionRequest[]>(`${this.baseUrl}/api/production/requests${q}`)
    );
  }

  // ---------- Units ----------
  listUnits() {
    return firstValueFrom(
      this.http.get<ProductionUnit[]>(`${this.baseUrl}/api/production-units`)
    );
  }

  getUnitsByCategory(categoryId: number) {
    return firstValueFrom(
      this.http.get<ProductionUnit[]>(`${this.baseUrl}/api/production-units/by-category/${categoryId}`)
    );
  }

  getUnitLoad(unitName: string) {
    return firstValueFrom(
      this.http.get<number>(
        `${this.baseUrl}/api/production-schedule/units/${encodeURIComponent(unitName)}/load`
      )
    );
  }
  // ✅ REPORT DOWNLOADS (PDF / EXCEL / CSV)
downloadReportFile(format: 'pdf' | 'xlsx' | 'csv', from?: string, to?: string) {
  const params: any = {};

  if (from) params.from = from;
  if (to) params.to = to;
  params.format = format;

  return firstValueFrom(
    this.http.get(`${this.baseUrl}/api/reports/export`, {
      params,
      responseType: 'blob', // Important for binary files
    })
  );
}


  // ---------- BOM & Shortages ----------
  getBom(productId: number) {
    return firstValueFrom(
      this.http.get<BomItem[]>(`${this.baseUrl}/api/production-schedule/bom/${productId}`)
    );
  }

  getShortages(productId: number, quantity: number) {
    return firstValueFrom(
      this.http.get<ShortageItem[]>(
        `${this.baseUrl}/api/production-schedule/check-shortages/${productId}?quantity=${quantity}`
      )
    );
  }

  // ---------- Tasks ----------
  listTasks(status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return firstValueFrom(
      this.http.get<ProductionTask[]>(`${this.baseUrl}/api/production/tasks${q}`)
    );
  }

  assignTask(taskId: number, body: {
    unitName?: string;
    machineCode?: string;
    workerName?: string;
    startTime?: string;
    endTime?: string;
  }) {
    return firstValueFrom(
      this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/assign`, body)
    );
  }

  getTask(taskId: number) {
    return firstValueFrom(
      this.http.get<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}`)
    );
  }

  recordProgress(taskId: number, body: { status?: string; percentComplete?: number }) {
    return firstValueFrom(
      this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/progress`, body)
    );
  }

  setDeadline(taskId: number, dueAt: string) {
    return firstValueFrom(
      this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/deadline`, { dueAt })
    );
  }

  listTasksBySchedule(scheduleId: number) {
  return firstValueFrom(
    this.http.get<ProductionTask[]>(
      `${this.baseUrl}/api/production/tasks?scheduleId=${scheduleId}`
    )
  );
}


  // ---------- REPORTING (timeline + summary) using /api/reports ----------
  /**
   * GET /api/reports/timeline?from=&to=
   * from/to: ISO strings like 2024-01-01T00:00
   */
  getProductionTimeline(from: string, to: string) {
    const params: any = { from, to };
    return firstValueFrom(
      this.http.get<ProductionTimelineView[]>(`${this.baseUrl}/api/reports/timeline`, { params })
    );
  }

  /**
   * GET /api/reports/summary?from=&to=
   */
  getProductionSummary(from: string, to: string) {
    const params: any = { from, to };
    return firstValueFrom(
      this.http.get<ProductionSummaryVM>(`${this.baseUrl}/api/reports/summary`, { params })
    );
  }




  // ---------- Reports ----------
  timeline(scheduleId: number) {
    return firstValueFrom(
      this.http.get<ProductionTask[]>(`${this.baseUrl}/api/production/timeline/${scheduleId}`)
    );
  }

  reportProgress(body: { from?: string; to?: string }) {
    return firstValueFrom(
      this.http.post<ProductionTask[]>(`${this.baseUrl}/api/production/reports/progress`, body)
    );
  }
}

/* Helper */
export function toIsoOrUndefined(v?: string): string | undefined {
  if (!v) return undefined;
  try { return new Date(v).toISOString(); } catch { return undefined; }
}

