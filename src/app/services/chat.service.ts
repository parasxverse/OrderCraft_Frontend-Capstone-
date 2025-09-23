import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { Observable } from 'rxjs';
import { environment } from '../../environment/environment';

export type Dashboard = 'admin' | 'procurement' | 'inventory' | 'production';

export interface ChatRequest {
  message: string;
  dashboard: Dashboard;
}

export interface ChatResponse {
  answer: string;
  sql?: string;
  rows?: any[];
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private http = inject(HttpClient);
  private base = environment.apiBase;

  ask(req: ChatRequest): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.base}/api/chat/query`, req);
  }
}
