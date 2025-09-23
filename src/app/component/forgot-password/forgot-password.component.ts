import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/authservice.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent {
  form: FormGroup;
  successMessage = '';
  errorMessage = '';

  constructor(private fb: FormBuilder, private auth: AuthService) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  sendResetLink() {
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // 🔔 Show validation messages
      return;
    }

    this.auth.forgotPassword(this.form.value.email).subscribe({
      next: (res: any) => {
        this.successMessage = typeof res === 'string' ? res : 'Reset link sent to your email.';
        this.errorMessage = '';
      },
      error: err => {
        this.successMessage = '';
        if (err.status === 403) {
          this.errorMessage = 'Your account is locked. Please contact admin to unlock it.';
        } else {
          this.errorMessage = err.error || 'Failed to send reset link.';
        }
      }
    });
  }
}
