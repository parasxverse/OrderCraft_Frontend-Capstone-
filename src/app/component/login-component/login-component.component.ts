import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { AuthService } from '../../services/authservice.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, HttpClientModule],
  templateUrl: './login-component.component.html',
  styleUrls: ['./login-component.component.css']
})
export class LoginComponent implements OnInit {
  form: FormGroup;
  loading = false;
  errorMessage = '';

  // Local CAPTCHA
  captchaId = '';
  captchaImage = '';
  captchaTtl = 120;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private auth: AuthService
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
      captchaAnswer: ['', [Validators.required, Validators.minLength(4)]]
    });
  }

  ngOnInit(): void {
    this.loadCaptcha();
  }

  loadCaptcha() {
    this.auth.getCaptcha().subscribe({
      next: c => {
        this.captchaId = c.id;
        this.captchaImage = c.imageDataUrl;
        this.captchaTtl = c.ttlSeconds ?? 120;
        this.form.get('captchaAnswer')?.setValue('');
      },
      error: _ => this.errorMessage = 'Failed to load verification image.'
    });
  }

  login() {
    if (this.form.invalid) return;

    this.loading = true;
    this.errorMessage = '';

    const { email, password, captchaAnswer } = this.form.value;
    this.auth.login({ email, password }, this.captchaId, captchaAnswer).subscribe({
      next: (res: any) => {
        const mustChange = res?.mustChange;
        const payload = this.auth.getDecodedToken();
        const role = (payload?.role || '').toUpperCase();
        localStorage.setItem('role', role);

        if (mustChange) {
          this.router.navigate(['/changepassword']);
        } else {
          switch (role) {
            case 'ADMIN': this.router.navigate(['/admin']); break;
            case 'INVENTORY_MANAGER': this.router.navigate(['/inventory']); break;
            case 'PRODUCTION_MANAGER': this.router.navigate(['/production']); break;
            case 'PROCUREMENT_OFFICER': this.router.navigate(['/procurement']); break;
            default: this.router.navigate(['/admin']); break;
          }
        }

        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err?.error?.message || 'Invalid credentials';
        this.loading = false;
        this.loadCaptcha(); // refresh image & id after any failure
      }
    });
  }
}

// import { Component, OnInit } from '@angular/core';
// import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';  // Import ReactiveFormsModule
// import { Router } from '@angular/router';
// import { AuthService } from '../../services/authservice.service';
// import { CommonModule } from '@angular/common';  // Import CommonModule

// @Component({
//   selector: 'app-login',
//   standalone: true,  // Declare this as a standalone component
//   imports: [ReactiveFormsModule, CommonModule],  // Add necessary imports here
//   templateUrl: './login-component.component.html',
//   styleUrls: ['./login-component.component.css']
// })
// export class LoginComponent implements OnInit {
//   form: FormGroup;
//   loading = false;
//   errorMessage = '';
//   hidePassword = true;  // This controls password visibility

//   captchaId = '';
//   captchaImage = '';
//   captchaTtl = 120;

//   constructor(
//     private fb: FormBuilder,
//     private router: Router,
//     private auth: AuthService
//   ) {
//     this.form = this.fb.group({
//       email: ['', [Validators.required, Validators.email]],
//       password: ['', [Validators.required]],
//       captchaAnswer: ['', [Validators.required, Validators.minLength(4)]]
//     });
//   }

//   ngOnInit(): void {
//     this.loadCaptcha();
//   }

//   loadCaptcha() {
//     this.auth.getCaptcha().subscribe({
//       next: c => {
//         this.captchaId = c.id;
//         this.captchaImage = c.imageDataUrl;
//         this.captchaTtl = c.ttlSeconds ?? 120;
//         this.form.get('captchaAnswer')?.setValue('');
//       },
//       error: _ => this.errorMessage = 'Failed to load verification image.'
//     });
//   }

//   login() {
//     if (this.form.invalid) return;

//     this.loading = true;
//     this.errorMessage = '';

//     const { email, password, captchaAnswer } = this.form.value;
//     this.auth.login({ email, password }, this.captchaId, captchaAnswer).subscribe({
//       next: (res: any) => {
//         const mustChange = res?.mustChange;
//         const payload = this.auth.getDecodedToken();
//         const role = (payload?.role || '').toUpperCase();
//         localStorage.setItem('role', role);

//         if (mustChange) {
//           this.router.navigate(['/changepassword']);
//         } else {
//           switch (role) {
//             case 'ADMIN': this.router.navigate(['/admin']); break;
//             case 'INVENTORY_MANAGER': this.router.navigate(['/inventory']); break;
//             case 'PRODUCTION_MANAGER': this.router.navigate(['/production']); break;
//             case 'PROCUREMENT_OFFICER': this.router.navigate(['/procurement']); break;
//             default: this.router.navigate(['/admin']); break;
//           }
//         }

//         this.loading = false;
//       },
//       error: (err) => {
//         this.errorMessage = err?.error?.message || 'Invalid credentials';
//         this.loading = false;
//         this.loadCaptcha(); // refresh image & id after any failure
//       }
//     });
//   }

//   togglePasswordVisibility() {
//     this.hidePassword = !this.hidePassword;  // Toggle password visibility
//   }
// }
