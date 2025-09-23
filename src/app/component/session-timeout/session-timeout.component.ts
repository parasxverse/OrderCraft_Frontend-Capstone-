import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-session-timeout',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div *ngIf="show" class="modal-backdrop">
      <div class="modal-content">
        <h4>Session Timeout Warning</h4>
        <p>Your session will expire in {{ countdown }} seconds.</p>
        <button (click)="stay.emit()" class="btn btn-primary">Stay Logged In</button>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1050;
    }
    .modal-content {
      background: #fff;
      padding: 2rem;
      border-radius: 8px;
      text-align: center;
      max-width: 400px;
    }
  `]
})
export class SessionTimeoutComponent {
  @Input() countdown: number = 30;
  @Input() show: boolean = false;
  @Output() stay = new EventEmitter<void>();
}
