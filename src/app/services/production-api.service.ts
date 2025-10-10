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
  priority?: string; // always string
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

/** BOM line returned by /api/production-schedule/bom/{productId} */
export interface BomItem {
  materialId: number;
  name: string;
  unit: string;
  qtyPerUnit: number;
  available: number;
  threshold: number;
}

/** Shortage line returned by /check-shortages */
export interface ShortageItem {
  material: string;
  required: number;
  available: number;
}

/* ================== Service ================== */
@Injectable({ providedIn: 'root' })
export class ProductionApiService {
  private http = inject(HttpClient);

  // change this once for all endpoints
  private baseUrl = 'http://localhost:8099';

  // ---------- Schedules ----------
  createSchedule(body: {
    productId: number;
    startDate?: string;
    endDate?: string;
    quantity: number;
    unitName: string;
    priority?: string;
    dueDate?: string;
  }) {
    return firstValueFrom(
      this.http.post<ProductionSchedule>(`${this.baseUrl}/api/production-schedule`, body)
    );
  }

  listSchedules() {
    return firstValueFrom(
      this.http.get<ProductionSchedule[]>(`${this.baseUrl}/api/production-schedule`)
    );
  }

  createScheduleFromRequest(body: {
    requestId: number;
    startDate?: string;
    endDate?: string;
    priority?: string;
    dueDate?: string;
  }) {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/api/production-schedule/from-request`, body)
    );
  }

  // ---------- Requests ----------
 // ---------- Requests ----------
    listRequests(status?: string) {
      const q = status ? `?status=${encodeURIComponent(status)}` : '';
      return firstValueFrom(
        this.http.get<ProductionRequest[]>(`${this.baseUrl}/api/production/requests${q}`)
      );
    }


  updateRequestStatus(id: number, status: string) {
    return firstValueFrom(
      this.http.post(`${this.baseUrl}/api/production/requests/${id}/status?status=${encodeURIComponent(status)}`, {})
    );
  }

  createRequest(body: ProductionRequest) {
    return firstValueFrom(
      this.http.post(`${this.baseUrl}/api/production/requests`, body)
    );
  }

  // ---------- Units ----------
  listUnits() {
    return firstValueFrom(
      this.http.get<ProductionUnit[]>(`${this.baseUrl}/api/production-units`)
    );
  }

  /** Units filtered by category id (used by schedule-from-request flow) */
  getUnitsByCategory(categoryId: number) {
    return firstValueFrom(
      this.http.get<ProductionUnit[]>(`${this.baseUrl}/api/production-units/by-category/${categoryId}`)
    );
  }

  /** Current active load for a unit/belt */
  getUnitLoad(unitName: string) {
  return firstValueFrom(
    this.http.get<number>(
      `${this.baseUrl}/api/production-schedule/units/${encodeURIComponent(unitName)}/load`
    )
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

  /** Active schedules for a given product */
getActiveSchedules(productId: number) {
  return firstValueFrom(
    this.http.get<ProductionSchedule[]>(
      `${this.baseUrl}/api/production-schedule/active/${productId}`
    )
  );
}


  // ---------- Tasks ----------
  // ---------- Tasks ----------
createTask(body: {
  scheduleId: number;
  name: string;
  quantity: number;
  plannedStart?: string;
  plannedEnd?: string;
}) {
  return firstValueFrom(
    this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks`, body)
  );
}

// ✅ NEW: list all tasks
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


  setDeadline(taskId: number, dueAt: string) {
    return firstValueFrom(
      this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/deadline`, { dueAt })
    );
  }

  recordProgress(taskId: number, body: { status?: string; percentComplete?: number }) {
    return firstValueFrom(
      this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/progress`, body)
    );
  }

  getTask(taskId: number) {
    return firstValueFrom(
      this.http.get<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}`)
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

  exportReport(from?: string, to?: string) {
    return firstValueFrom(
      this.http.post(`${this.baseUrl}/api/production/reports/progress`, { from, to }, { responseType: 'blob' })
    );
  }
}

/* Helper */
export function toIsoOrUndefined(v?: string): string | undefined {
  if (!v) return undefined;
  try { return new Date(v).toISOString(); } catch { return undefined; }
}


