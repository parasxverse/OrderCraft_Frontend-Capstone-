
import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from './services/authservice.service';
import { SessionTimeoutComponent } from './component/session-timeout/session-timeout.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SessionTimeoutComponent],
  template: `
    <router-outlet></router-outlet>

    <app-session-timeout
      [countdown]="auth.countdownValue"
      [show]="auth.showCountdownModal"
      (stay)="auth.stayLoggedIn(this)">
    </app-session-timeout>
  `,
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  auth = inject(AuthService);
  cd = inject(ChangeDetectorRef);

  constructor() {
    // ✅ Start timers on login, stop on logout — no duplicate listeners
    this.auth.getToken$()
      .pipe(takeUntilDestroyed())
      .subscribe(token => {
        if (token) this.auth.initSessionTimeout(this);
        else this.auth.stopTimers();
      });
  }
}
