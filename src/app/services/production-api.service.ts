import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface ProductionSchedule {
  id: number;              // assuming controller exposes "id"
  startDate: string;
  endDate: string;
  quantity: number;
  product?: any;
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

@Injectable({ providedIn: 'root' })
export class ProductionApiService {
  private http = inject(HttpClient);

  // Change if your backend runs elsewhere
  private baseUrl = 'http://localhost:8099';

  // ----- Schedules (existing controller) -----
  createSchedule(body: { productId: number; startDate: string; endDate: string; quantity: number }) {
    return firstValueFrom(this.http.post<ProductionSchedule>(`${this.baseUrl}/api/production-schedule`, body));
  }
  listSchedules() {
    return firstValueFrom(this.http.get<ProductionSchedule[]>(`${this.baseUrl}/api/production-schedule`));
  }

  // ----- Tasks (minimal 4-file backend) -----
  createTask(body: { scheduleId: number; name: string; quantity: number; plannedStart?: string; plannedEnd?: string }) {
    return firstValueFrom(this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks`, body));
  }

  assignTask(taskId: number, body: { unitName?: string; machineCode?: string; workerName?: string; startTime?: string; endTime?: string }) {
    return firstValueFrom(this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/assign`, body));
  }

  setDeadline(taskId: number, dueAt: string) {
    return firstValueFrom(this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/deadline`, { dueAt }));
  }

  recordProgress(taskId: number, body: { status?: string; percentComplete?: number }) {
    return firstValueFrom(this.http.post<ProductionTask>(`${this.baseUrl}/api/production/tasks/${taskId}/progress`, body));
  }

  timeline(scheduleId: number) {
    return firstValueFrom(this.http.get<ProductionTask[]>(`${this.baseUrl}/api/production/timeline/${scheduleId}`));
  }

  reportProgress(body: { from?: string; to?: string }) {
    return firstValueFrom(this.http.post<ProductionTask[]>(`${this.baseUrl}/api/production/reports/progress`, body));
  }
}

// Helpers for datetime-local → ISO strings (server accepts UTC "Z" fine)
export function toIsoOrUndefined(v?: string): string | undefined {
  if (!v) return undefined;
  // v comes as "YYYY-MM-DDTHH:mm"
  try { return new Date(v).toISOString(); } catch { return undefined; }
}
