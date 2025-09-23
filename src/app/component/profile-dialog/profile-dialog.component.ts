import {
  Component, EventEmitter, Input, OnChanges, Output, HostListener, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AdminUserService } from '../../services/adminuserservice.service';

@Component({
  selector: 'app-profile-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <!-- Backdrop -->
    <div class="backdrop" *ngIf="visible" (click)="close.emit()"></div>

    <!-- Modal Sheet -->
    <div class="sheet" *ngIf="visible" role="dialog" aria-modal="true" aria-label="Update profile">
      <div class="panel" [class.saving]="saving" (click)="$event.stopPropagation()">

        <!-- Header (sticky) -->
        <header class="panel-header">
          <div class="header-left">
            <div class="avatar">
              <img *ngIf="imgPreview; else initialsTpl" [src]="imgPreview" alt="Profile image" />
              <ng-template #initialsTpl><span>{{ initials }}</span></ng-template>
            </div>
            <div class="title-wrap">
              <h3 class="title">Update Profile</h3>
              <div class="subtitle">{{ form.value.email || user?.email }}</div>
            </div>
          </div>

          <button class="icon-btn" type="button" (click)="close.emit()" aria-label="Close">✕</button>
        </header>

        <!-- Scrollable body -->
        <form [formGroup]="form" (ngSubmit)="save()" class="panel-body body-scroll" novalidate>
          <!-- Hidden submit so ENTER works -->
          <button type="submit" style="position:absolute; left:-9999px; width:1px; height:1px;"></button>

          <div class="grid">
            <div class="col">
            <label class="form-label fw-semibold">First Name<span class="text-danger">*</span></label>
              <input class="form-control"
                     formControlName="firstName"
                     [class.is-invalid]="t('firstName').touched && t('firstName').invalid" />
              <small class="error" *ngIf="t('firstName').touched && t('firstName').hasError('required')">
                First name is required.
              </small>
              <small class="error" *ngIf="t('firstName').touched && t('firstName').hasError('minlength')">
                Minimum 2 characters.
              </small>
            </div>

            <div class="col">
              <label class="form-label fw-semibold">Last Name<span class="text-danger">*</span></label>
              <input class="form-control"
                     formControlName="lastName"
                     [class.is-invalid]="t('lastName').touched && t('lastName').invalid" />
              <small class="error" *ngIf="t('lastName').touched && t('lastName').hasError('required')">
                Last name is required.
              </small>
              <small class="error" *ngIf="t('lastName').touched && t('lastName').hasError('minlength')">
                Minimum 2 characters.
              </small>
            </div>

            <div class="col" >
              <label class="form-label fw-semibold">Email<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="email" readonly  style="background-color:#E8E8E8"/>
              <small class="error" *ngIf="t('email').touched && t('email').invalid">Enter a valid email.</small>
            </div>

            <div class="col">
              <label class="form-label fw-semibold">Mobile<span class="text-danger">*</span></label>
              <input class="form-control"
                     formControlName="mobile"
                     placeholder="10 digits"
                     [class.is-invalid]="t('mobile').touched && t('mobile').invalid" />
              <small class="error" *ngIf="t('mobile').touched && t('mobile').hasError('required')">
                Mobile is required.
              </small>
              <small class="error" *ngIf="t('mobile').touched && t('mobile').hasError('pattern')">
                Enter a valid 10-digit number.
              </small>
            </div>

            <div class="col">
              <label class="form-label fw-semibold">Role<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="roleName" readonly  style="background-color:#E8E8E8"/>
            </div>

            <div class="col col-2">
              <label class="form-label fw-semibold">Street<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="street" />
            </div>

            <div class="col">
              <label class="form-label fw-semibold">City<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="city" />
            </div>

            <div class="col">
              <label class="form-label fw-semibold">State<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="state" />
            </div>

            <div class="col">
              <label class="form-label fw-semibold">Postal Code<span class="text-danger">*</span></label>
              <input class="form-control"
                     formControlName="postalCode"
                     placeholder="4–6 digits"
                     [class.is-invalid]="t('postalCode').touched && t('postalCode').invalid" />
              <small class="error" *ngIf="t('postalCode').touched && t('postalCode').hasError('pattern')">
                Postal code must be 4–6 digits.
              </small>
            </div>

            <div class="col">
              <label class="form-label fw-semibold">Country<span class="text-danger">*</span></label>
              <input class="form-control" formControlName="country" />
            </div>

            <div class="col col-2">
             <label class="form-label fw-semibold">Profile Image<span class="text-danger">*</span></label>
              <input type="file" class="form-control" accept="image/*" (change)="onFile($event)" />
              <div class="help">PNG/JPG up to 2MB</div>

              <div class="preview" *ngIf="imgPreview">
                <img [src]="imgPreview" alt="Preview" />
              </div>
            </div>
          </div>

          <div class="alerts">
            <div class="alert ok" *ngIf="okMsg">{{ okMsg }}</div>
            <div class="alert err" *ngIf="errMsg">{{ errMsg }}</div>
          </div>
        </form>

        <!-- Footer (sticky) -->
        <footer class="panel-footer">
          <button type="button" class="btn btn-light" (click)="close.emit()">Cancel</button>
          <!-- Save button is OUTSIDE the form, so we call a click handler -->
          <button class="btn btn-primary"
                  type="button"
                  (click)="onSaveClick()"
                  [disabled]="form.invalid || saving"
                  [attr.aria-busy]="saving ? 'true' : null">
            {{ saving ? 'Saving…' : 'Save changes' }}
          </button>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    :host {
      --w: 860px;
      --radius: 16px;
      --shadow: 0 30px 80px rgba(0,0,0,.25);
      --border: 1px solid #e5e7eb;
      --brand: #3f51b5;
    }

    /* Backdrop */
    .backdrop {
      position: fixed; inset: 0;
      background: rgba(0,0,0,.45);
      backdrop-filter: blur(2px);
      z-index: 1040;
    }

    /* Modal wrapper */
    .sheet {
      position: fixed; inset: 0;
      display: grid; place-items: center;
      padding: 24px;
      z-index: 1050;
      overscroll-behavior: contain;
    }

    /* Panel (flex column) */
    .panel {
      width: min(var(--w), 95vw);
      max-height: 92vh;
      background: #fff;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      border: var(--border);
      display: flex;
      flex-direction: column;
      overflow: hidden; /* so header/footer stay sticky and body scrolls */
      position: relative;
    }

    .panel.saving::after {
      content: "";
      position: absolute; inset: 0;
      background: rgba(255,255,255,.35);
      pointer-events: none;
    }

    /* Header */
    .panel-header {
      position: sticky; top: 0; z-index: 2;
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 14px;
      background: linear-gradient(180deg, rgba(63,81,181,.12), rgba(63,81,181,0));
      border-bottom: var(--border);
    }
    .header-left { display: flex; align-items: center; gap: 12px; }
    .avatar {
      width: 42px; height: 42px; border-radius: 50%;
      display: grid; place-items: center;
      background: #eef2ff; color: #3949ab; font-weight: 700;
      border: 1px solid #e5e7eb; overflow: hidden;
    }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .title-wrap { line-height: 1.2; }
    .title { margin: 0; font-size: 18px; font-weight: 700; color: #111827; }
    .subtitle { font-size: 12px; color: #6b7280; }

    .icon-btn {
      background: #0f172a; color: #fff;
      border: 0; border-radius: 10px;
      width: 34px; height: 34px; line-height: 34px;
      display: grid; place-items: center;
      cursor: pointer;
    }
    .icon-btn:hover { opacity: .95; }

    /* Body (scrollable) */
    .panel-body { padding: 14px; }
    .body-scroll { overflow: auto; }

    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .col { display: flex; flex-direction: column; gap: 6px; }
    .col-2 { grid-column: span 2; }

    label { font-size: 12px; color: #6b7280; }
    .form-control {
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 10px 12px;
      outline: none;
      transition: border-color .15s ease, box-shadow .15s ease;
    }
    .form-control:focus {
      border-color: #c7d2fe;
      box-shadow: 0 0 0 3px rgba(99,102,241,.15);
    }
    .form-control.is-invalid {
      border-color: #fca5a5;
      box-shadow: 0 0 0 3px rgba(239,68,68,.12);
    }
    .help { margin-top: 4px; font-size: 12px; color: #94a3b8; }

    .preview { margin-top: 10px; }
    .preview img {
      width: 84px; height: 84px; border-radius: 50%;
      border: 1px solid #e5e7eb; object-fit: cover;
    }

    .error { color: #b91c1c; font-size: 12px; }

    .alerts { margin-top: 8px; }
    .alert {
      padding: 8px 10px; border-radius: 10px; font-size: 13px; margin-top: 6px;
      border: 1px solid transparent;
    }
    .alert.ok  { background:#ecfdf5; color:#065f46; border-color:#a7f3d0; }
    .alert.err { background:#fee2e2; color:#991b1b; border-color:#fecaca; }

    /* Footer (sticky) */
    .panel-footer {
      position: sticky; bottom: 0; z-index: 2;
      border-top: var(--border);
      background: #fff;
      padding: 12px 14px;
      display: flex; justify-content: flex-end; gap: 10px;
    }
    .btn {
      border-radius: 10px; padding: .55rem .9rem;
      border: 1px solid #e5e7eb; cursor: pointer;
    }
    .btn-light { background: #f8fafc; }
    .btn-primary { background: var(--brand); border-color: var(--brand); color: #fff; }
    .btn[disabled] { opacity: .6; cursor: not-allowed; }

    @media (max-width: 720px) {
      :host { --w: 560px; }
      .grid { grid-template-columns: 1fr; }
      .col-2 { grid-column: span 1; }
    }
  `]
})
export class ProfileDialogComponent implements OnChanges {
  private fb = inject(FormBuilder);
  private usersApi = inject(AdminUserService);

  @Input() visible = false;
  @Input() user: any | null = null;           // pass full user object
  @Output() close = new EventEmitter<void>();
  @Output() saved = new EventEmitter<any>();

  form = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName:  ['', [Validators.required, Validators.minLength(2)]],
    email:     ['', [Validators.required, Validators.email]],
    mobile:    ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    roleName:  [''],
    street:    [''],
    city:      [''],
    state:     [''],
    postalCode:['', [Validators.pattern(/^[0-9]{4,6}$/)]],
    country:   [''],
  });

  saving = false;
  okMsg = '';
  errMsg = '';
  imgFile: File | null = null;
  imgPreview: string | null = null;
  initials = 'U';

  ngOnChanges(): void {
    if (!this.user) return;

    const [first, ...last] = (this.user.fullName || '').trim().split(/\s+/);
    const addr = this.user.address || {};

    this.form.patchValue({
      firstName: first || '',
      lastName:  last.join(' ') || '',
      email:     this.user.email || '',
      mobile:    this.user.mobile || '',
      roleName:  this.user.roleName || '',
      street:    addr.street || '',
      city:      addr.city || '',
      state:     addr.state || '',
      postalCode:addr.postalCode || '',
      country:   addr.country || ''
    });

    this.imgPreview = this.user.profileImg ? this.getImageUrl(this.user.profileImg) : null;
    this.initials = this.makeInitials(first, last.join(' '));
  }

  t(name: keyof typeof this.form.controls) { return this.form.get(name)!; }

  onFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0] || null;
    this.imgFile = null;
    if (!file) return;

    // Size check (2MB)
    if (file.size > 2 * 1024 * 1024) {
      this.errMsg = 'File too large. Please select an image up to 2MB.';
      return;
    }
    this.errMsg = '';

    this.imgFile = file;
    const r = new FileReader();
    r.onload = () => this.imgPreview = r.result as string;
    r.readAsDataURL(file);
  }

  onSaveClick() {
    this.okMsg = this.errMsg = '';
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.save(); // explicit call because button is outside the form
  }

  save() {
    if (!this.user?.id) { this.errMsg = 'User not loaded.'; return; }

    this.saving = true;
    this.okMsg = this.errMsg = '';

    const v = this.form.value;
    const fd = new FormData();
    fd.append('firstName',  (v.firstName || '').trim());
    fd.append('lastName',   (v.lastName  || '').trim());
    fd.append('email',      (v.email     || '').trim());
    fd.append('mobile',     (v.mobile    || '').trim());
    fd.append('roleName',    this.user.roleName || '');
    fd.append('street',     (v.street    || '').trim());
    fd.append('city',       (v.city      || '').trim());
    fd.append('state',      (v.state     || '').trim());
    fd.append('postalCode', (v.postalCode|| '').trim());
    fd.append('country',    (v.country   || '').trim());
    if (this.imgFile) fd.append('profileImg', this.imgFile);

    this.usersApi.updateUser(this.user.id, fd).subscribe({
      next: (u) => {
        this.saving = false;
        this.okMsg = 'Profile updated successfully.';
        this.saved.emit(u);
      },
      error: (err) => {
        this.saving = false;
        this.errMsg = err?.error?.message || 'Failed to update profile.';
      }
    });
  }

  private makeInitials(f = '', l = '') {
    const a = (f[0] || '').toUpperCase();
    const b = (l[0] || '').toUpperCase();
    return (a + b) || 'U';
  }

  private getImageUrl(filename: string) {
    return `http://localhost:8099/api/admin/users/image?filename=${filename}`;
  }

  @HostListener('document:keydown.escape')
  onEsc() { if (this.visible) this.close.emit(); }
}