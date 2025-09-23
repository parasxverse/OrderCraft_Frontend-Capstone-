import { Injectable, OnDestroy } from '@angular/core';
import { filter, Subscription, debounceTime } from 'rxjs';
import { InventorySocketService, InventoryEvent } from './inventory-socket.service';
import { InventoryApiService } from './inventory-api.service';

@Injectable({ providedIn: 'root' })
export class InventoryLiveUpdatesService implements OnDestroy {
  private sub?: Subscription;
  private connSub?: Subscription;
  private pollTimer?: any;

  /** Exposed so components can show a banner when WS is down */
  public pollingActive = false;

  constructor(private socket: InventorySocketService, private api: InventoryApiService) {
    // consume socket events
    this.sub = this.socket.stream()
      .pipe(filter((e): e is InventoryEvent => !!e), debounceTime(100))
      .subscribe(e => this.handle(e));

    // start/stop polling when connection changes
    this.connSub = this.socket.isConnected().subscribe(isUp => {
      if (isUp) this.stopPolling();
      else this.startPolling();
    });
  }

  private startPolling() {
    if (this.pollTimer) return;
    this.pollingActive = true;

    const tick = () => {
      // Refresh the same views the WS would push
      this.api.reloadOrders();
      this.api.reloadLowStockWidget();
    };
    tick(); // run once immediately
    this.pollTimer = setInterval(tick, 30_000);
  }

  private stopPolling() {
    this.pollingActive = false;
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = undefined; }
  }

  private handle(e: InventoryEvent) {
    switch (e.type) {
      case 'order_created':
      case 'order_updated':
      case 'order_status_changed':
      case 'order_shipped':
        this.api.reloadOrders();
        break;

      case 'product_onhand_changed':
      case 'product_reserved_changed':
      case 'threshold_changed':
      case 'stock_changed':
        if ('productId' in e) this.api.reloadProduct((e as any).productId);
        this.api.reloadLowStockWidget();
        break;

      case 'low_stock_alert':
      case 'alert_updated':
      case 'alert_resolved':
        this.api.reloadLowStockWidget();
        break;
      default: break;
    }
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.connSub?.unsubscribe();
    this.stopPolling();
  }
}
