
import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';
import { Client, IMessage, StompHeaders, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { AuthService } from './authservice.service';

export type InventoryEvent =
  | { type: 'order_created' | 'order_updated' | 'order_status_changed' | 'order_shipped'; orderId: number; status?: string; paymentStatus?: string }
  | { type: 'product_onhand_changed'; productId: number; onHand: number; reserved: number; available: number }
  | { type: 'product_reserved_changed'; productId: number; reserved: number; onHand?: number; available?: number }
  | { type: 'threshold_changed'; productId: number; reorderPoint: number }
  | { type: 'production_opened'; psId: number; productId: number; quantity: number }
  | { type: 'production_completed'; psId: number; productId: number; delta: number }
  // NEW: from updated backend
  | { type: 'stock_changed'; productId: number }
  | { type: 'negative_stock'; productId: number; onHand: number; threshold?: number } 
  | { type: 'low_stock_alert' | 'alert_resolved' | 'alert_updated'; productId: number }
  | { type: string; [k: string]: any }

   // NEW: fraud guard (SKU-level)
  | { type: 'return_flag'; kind?: string; productId: number; name?: string; countInWindow?: number; windowDays?: number; threshold?: number; lastReference?: string }
  | { type: string; [k: string]: any };

@Injectable({ providedIn: 'root' })
export class InventorySocketService implements OnDestroy {
  private client!: Client;
  private sub?: StompSubscription;
  private tokenSub?: Subscription;

  private events$ = new BehaviorSubject<InventoryEvent | null>(null);
  private connected$ = new BehaviorSubject<boolean>(false);

  private readonly topic = '/topic/inventory';

  private visHandler = () => {
    if (document.visibilityState === 'visible' && !this.client.active && !!this.getRawToken()) {
      this.client.activate();
    }
  };

  constructor(private zone: NgZone, private auth: AuthService) {
    this.initClient();

    const maybeStart = () => {
      if (!this.client.active && !!this.getRawToken()) this.client.activate();
    };
    maybeStart();

    this.tokenSub = this.auth.getToken$().subscribe((tok) => {
      if (!tok) {
        try { this.sub?.unsubscribe(); } catch {}
        if (this.client.active) this.client.deactivate();
        this.zone.run(() => this.connected$.next(false));
        return;
      }
      if (this.client.active) {
        this.client.deactivate().then(() => maybeStart());
      } else {
        maybeStart();
      }
    });

    window.addEventListener('visibilitychange', this.visHandler);
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.tokenSub?.unsubscribe();
    window.removeEventListener('visibilitychange', this.visHandler);
  }

  stream(): Observable<InventoryEvent | null> { return this.events$.asObservable(); }
  isConnected(): Observable<boolean> { return this.connected$.asObservable(); }

  disconnect(): void {
    try { this.sub?.unsubscribe(); } catch {}
    try { if (this.client?.active) this.client.deactivate(); } catch {}
    this.connected$.next(false);
  }

  // ---------------- private ----------------

  private wsUrl(): string { return 'http://localhost:8099/ws-inventory'; }

  private getRawToken(): string | null { return this.auth.getJwt(); }

  private buildConnectHeaders(): StompHeaders {
    const raw = this.getRawToken();
    const headers: StompHeaders = {};
    if (raw) {
      const val = `Bearer ${raw}`;
      headers['Authorization'] = val;
      (headers as any)['authorization'] = val;
    }
    return headers;
  }

  private initClient(): void {
    const redact = (s: string) =>
      s.replace(/(authorization\s*:\s*Bearer\s+)[^\n]+/gi, '$1<redacted>')
       .replace(/(Authorization\s*:\s*Bearer\s+)[^\n]+/g, '$1<redacted>');

    this.client = new Client({
      webSocketFactory: () => new SockJS(this.wsUrl()),
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: (s) => {
        if (s.startsWith('>>> CONNECT') || s.startsWith('>>> SUBSCRIBE') || s.startsWith('<<<')) {
          console.log('[STOMP]', redact(s));
        }
      },
      beforeConnect: () => {
        const h = this.buildConnectHeaders();
        this.client.connectHeaders = h;
        if (!('Authorization' in h) && !('authorization' in h)) throw new Error('JWT not ready yet');
      },
      onConnect: () => {
        this.zone.run(() => this.connected$.next(true));
        try { this.sub?.unsubscribe(); } catch {}
        this.sub = this.client.subscribe(this.topic, (msg: IMessage) => {
          try {
            const payload: InventoryEvent = JSON.parse(msg.body);
            this.zone.run(() => this.events$.next(payload));
          } catch {}
        });
      },
      onWebSocketClose: () => this.zone.run(() => this.connected$.next(false)),
      onStompError: (frame) => {
        console.error('[STOMP ERROR]', frame.headers['message'], frame.body);
        this.zone.run(() => this.connected$.next(false));
      },
    });
  }
}
