import { Component, Input, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService, ChatResponse, Dashboard } from '../../services/chat.service';

type Msg = { q: string; a?: ChatResponse; t: number; error?: string };

@Component({
  selector: 'app-chat-bot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="chat-launcher" (click)="toggleOpen()" [title]="open() ? 'Hide chat' : 'Ask your data'">
    <span *ngIf="!open()">💬</span><span *ngIf="open()">✖</span>
  </div>

  <div class="chat-panel" *ngIf="open()">
    <div class="chat-header">
      <div class="title">Ask your data</div>
      <div class="badge">{{ dashboard | titlecase }}</div>
    </div>

    <div class="chat-body">
      <ng-container *ngFor="let m of messages()">
        <div class="msg user">{{ m.q }}</div>
        <div class="msg bot" *ngIf="m.a as a">
          <div class="answer">{{ a.answer }}</div>
          <details *ngIf="a.rows?.length" class="rows">
            <summary>Show rows ({{ a.rows?.length }})</summary>
            <table class="rows-table">
              <thead><tr><th *ngFor="let h of rowHeaders(a.rows!)">{{ h }}</th></tr></thead>
              <tbody>
                <tr *ngFor="let r of a.rows">
                  <td *ngFor="let h of rowHeaders(a.rows!)">{{ r[h] }}</td>
                </tr>
              </tbody>
            </table>
          </details>
          <details *ngIf="a.sql" class="sql"><summary>Show SQL</summary><pre>{{ a.sql }}</pre></details>
        </div>
        <div class="msg bot error" *ngIf="m.error">{{ m.error }}</div>
      </ng-container>
      <div class="msg bot" *ngIf="loading()">Thinking…</div>
    </div>

    <div class="chat-input">
      <input [(ngModel)]="text" (keyup.enter)="send()" [placeholder]="placeholder()" />
      <button (click)="send()" [disabled]="!text.trim() || loading()">Send</button>
    </div>
  </div>
  `,
  styles: [`
    :host { position: fixed; right: 1rem; bottom: 1rem; z-index: 1000; }
    .chat-launcher { width:56px;height:56px;border-radius:9999px;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer;font-size:22px; }
    .chat-panel { position:fixed; right:1rem; bottom:5rem; width:380px; max-width:90vw; background:#fff; border:1px solid #e5e7eb; border-radius:12px; box-shadow:0 12px 28px rgba(0,0,0,.18); display:flex; flex-direction:column; overflow:hidden; }
    .chat-header { display:flex; align-items:center; justify-content:space-between; padding:.75rem 1rem; background:#f8fafc; border-bottom:1px solid #e5e7eb; }
    .title { font-weight:600; } .badge { background:#eef2ff; color:#3730a3; padding:.125rem .5rem; border-radius:9999px; font-size:12px; }
    .chat-body { padding:.75rem; height:340px; overflow-y:auto; background:#fcfcfd; }
    .msg { margin:.35rem 0; max-width:90%; } .msg.user { margin-left:auto; background:#eff6ff; color:#1e3a8a; padding:.5rem .75rem; border-radius:12px 12px 2px 12px; }
    .msg.bot { margin-right:auto; background:#f3f4f6; color:#111827; padding:.5rem .75rem; border-radius:12px 12px 12px 2px; } .msg.bot.error { background:#fee2e2; color:#991b1b; }
    details { margin-top:.35rem; } pre { margin:.5rem 0 0 0; padding:.5rem; background:#111827; color:#e5e7eb; border-radius:8px; overflow:auto; }
    .rows-table { width:100%; border-collapse:collapse; font-size:.85rem; }
    .rows-table th, .rows-table td { border:1px solid #e5e7eb; padding:.35rem .5rem; text-align:left; }
    .chat-input { display:flex; gap:.5rem; padding:.5rem; border-top:1px solid #e5e7eb; }
    .chat-input input { flex:1; border:1px solid #d1d5db; border-radius:8px; padding:.5rem .6rem; outline:none; }
    .chat-input input:focus { border-color:#2563eb; box-shadow:0 0 0 2px rgba(37,99,235,.15); }
    .chat-input button { background:#2563eb; color:#fff; border:none; border-radius:8px; padding:.5rem .85rem; cursor:pointer; }
    .chat-input button[disabled] { opacity:.6; cursor:default; }
  `]
})
export class ChatBotComponent {
  @Input({ required: true }) dashboard!: Dashboard;
  private chat = inject(ChatService);
  open = signal(false); loading = signal(false); messages = signal<Msg[]>([]); text = '';

  toggleOpen() { this.open.set(!this.open()); }

  placeholder = computed(() => 'Ask anything: "pending POs", "stock of Widget", "active users", "production for Widget"');

  rowHeaders(rows: any[]): string[] { return rows?.length ? Object.keys(rows[0]) : []; }

  send() {
    const q = this.text.trim(); if (!q || this.loading()) return;
    const entry: Msg = { q, t: Date.now() }; this.messages.update(a => [...a, entry]); this.text = ''; this.loading.set(true);

    this.chat.ask({ message: q, dashboard: this.dashboard }).subscribe({
      next: (a) => { this.messages.update(arr => { arr[arr.length-1].a = a; return [...arr]; }); this.loading.set(false); },
      error: (err) => { const msg = err?.error?.message || 'Something went wrong.'; this.messages.update(arr => { arr[arr.length-1].error = msg; return [...arr]; }); this.loading.set(false); }
    });
  }
}
