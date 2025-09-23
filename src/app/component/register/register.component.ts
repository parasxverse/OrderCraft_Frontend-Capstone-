// import { Component, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
// import { AuthService } from '../../services/authservice.service';
// import { Router } from '@angular/router';

// @Component({
//   selector: 'app-register',
//   standalone: true,
//   imports: [CommonModule, ReactiveFormsModule],
//   templateUrl: './register.component.html'
// })
// export class RegisterComponent implements OnInit {
//   form: FormGroup;
//   successMessage = '';
//   errorMessage = '';
//   isAdmin = false;

//   constructor(
//     private fb: FormBuilder,
//     private auth: AuthService,
//     private router: Router
//   ) {
//     this.form = this.fb.group({
//       firstName: ['', Validators.required],
//       lastName: ['', Validators.required],
//       email: ['', [Validators.required, Validators.email]],
//       roleName: ['USER', Validators.required],
//       street: ['', Validators.required],
//       city: ['', Validators.required],
//       state: ['', Validators.required],
//       postalCode: ['', Validators.required],
//       country: ['', Validators.required]
//     });
//   }

//   ngOnInit() {
//     const decoded = this.auth.getDecodedToken();
//     this.isAdmin = decoded?.role === 'ADMIN';
//   }

//   register() {
//     if (this.form.invalid) return;

//     const payload = {
//       firstName: this.form.value.firstName,
//       lastName: this.form.value.lastName,
//       email: this.form.value.email,
//       roleName: this.form.value.roleName,
//       address: {
//         street: this.form.value.street,
//         city: this.form.value.city,
//         state: this.form.value.state,
//         postalCode: this.form.value.postalCode,
//         country: this.form.value.country
//       }
//     };

//     this.auth.register(payload).subscribe({
//       next: (res: any) => {
//         this.successMessage = `User registered. Password sent to: ${res.email}`;
//         this.errorMessage = '';
//         this.form.reset({ roleName: 'USER' });
//       },
//       error: (err) => {
//         if (err.error?.message?.includes('Email already in use')) {
//           this.errorMessage = 'This email is already registered.';
//         } else {
//           this.errorMessage = err.error?.message || 'Registration failed';
//         }
//         this.successMessage = '';
//       }
//     });
//   }
// }
