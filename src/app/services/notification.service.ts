import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { Client } from '@stomp/stompjs';
import { AuthService } from './authservice.service';
import SockJS from 'sockjs-client';

export interface AdminNotification {
  id?: number;
  type: string;
  message: string;
  createdAt: string;
  read: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {

  private api = 'http://localhost:8099/api/admin/notifications';

  private notifications$ = new BehaviorSubject<AdminNotification[]>([]);
  private unread$ = new BehaviorSubject<number>(0);

  private stomp!: Client;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  /* -------- REST -------- */

  loadAll() {
    this.http.get<AdminNotification[]>(this.api).subscribe(list => {
      this.notifications$.next(list);
      this.computeUnread(list);
    });
  }

  markRead(id: number) {
    return this.http.put(`${this.api}/${id}/read`, {}).subscribe(() => {
      const updated = this.notifications$.value.map(n =>
        n.id === id ? { ...n, read: true } : n
      );
      this.notifications$.next(updated);
      this.computeUnread(updated);
    });
  }

  /* -------- WebSocket -------- */

  connect() {
  const token = this.authService.getJwt();
  if (!token) return;

  this.stomp = new Client({
    webSocketFactory: () =>
      new SockJS('http://localhost:8099/ws-inventory'),

    connectHeaders: {
      Authorization: `Bearer ${token}`
    },

    reconnectDelay: 5000,

    onConnect: () => {
      this.stomp.subscribe('/topic/admin', msg => {
        const p = JSON.parse(msg.body);

        // ✅ keep your existing filter
        if (!['FAILED_LOGIN', 'AUTO_LOCK', 'LOCK', 'UNLOCK'].includes(p.type)) return;

        const n: AdminNotification = {
          type: p.type,
          message: p.text,
          createdAt: p.timestamp,
          read: false
        };

        const list = [n, ...this.notifications$.value];
        this.notifications$.next(list);
        this.computeUnread(list);
      });
    }
  });

  this.stomp.activate();
}


  /* -------- state -------- */

  getNotifications() {
    return this.notifications$.asObservable();
  }

  getUnreadCount() {
    return this.unread$.asObservable();
  }

  private computeUnread(list: AdminNotification[]) {
    this.unread$.next(list.filter(n => !n.read).length);
  }
}
