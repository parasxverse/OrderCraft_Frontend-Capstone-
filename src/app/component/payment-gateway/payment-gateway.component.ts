// import { Component, OnInit } from '@angular/core';
// import { ActivatedRoute, Router } from '@angular/router';
// import { HttpClient } from '@angular/common/http';
// import { CommonModule } from '@angular/common';
// import { FormsModule, NgForm } from '@angular/forms';

// interface PayResponse {
//   publicTrackToken?: string;
// }

// type Mode = 'CARD' | 'UPI' | 'NETBANKING';

// @Component({
//   selector: 'app-payment-gateway',
//   standalone: true,
//   imports: [CommonModule, FormsModule],
//   templateUrl: './payment-gateway.component.html',
//   styleUrls: ['./payment-gateway.component.css']
// })
// export class PaymentGatewayComponent implements OnInit {
//   orderId!: number;
//   totalAmount = 0;

//   // shared
//   name = '';
//   paymentMode: Mode = 'CARD';

//   // card fields
//   cardNumber = '';    // formatted "1234 5678 9012 3456"
//   expiry = '';        // formatted "MM/YY"
//   cvv = '';           // 3 digits

//   // other modes
//   upiId = '';         // e.g. user@bank
//   bank = '';          // selected bank

//   // for NETBANKING dropdown (used by template)
//   readonly bankList: string[] = [
//     'SBI', 'HDFC', 'ICICI', 'Axis Bank', 'Kotak', 'Yes Bank',
//     'Punjab National Bank', 'Bank of Baroda'
//   ];

//   isProcessing = false;
//   paymentFailed = false;

//   constructor(
//     private route: ActivatedRoute,
//     private router: Router,
//     private http: HttpClient
//   ) {}

//   ngOnInit(): void {
//     this.orderId = +(this.route.snapshot.queryParamMap.get('orderId') || 0);
//     this.totalAmount = +(this.route.snapshot.queryParamMap.get('amount') || 0);
//   }

//   // ---------------- UI helpers / masks ----------------
//   private digitsOnlyStr(s: string): string {
//     return (s || '').replace(/\D/g, '');
//   }

//   // called from template (keep public)
//   formatCardNumber(): void {
//     const digits = this.digitsOnlyStr(this.cardNumber).slice(0, 16);
//     this.cardNumber = digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
//   }

//   // called from template (keep public)
//   formatExpiry(): void {
//     let v = this.digitsOnlyStr(this.expiry).slice(0, 4);
//     if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
//     this.expiry = v;
//   }

//   // called from template (keep public)
//   digitsOnly(field: 'cvv', max: number): void {
//     const raw = (this as any)[field] as string;
//     (this as any)[field] = this.digitsOnlyStr(raw).slice(0, max);
//   }

//   // Card brand (cosmetic – read by template)
//   get cardType(): string {
//     const d = this.digitsOnlyStr(this.cardNumber);
//     if (/^4/.test(d)) return 'VISA';
//     if (/^(5[1-5])/.test(d)) return 'MC';
//     if (/^3[47]/.test(d)) return 'AMEX';
//     if (/^(60|65|508|504|652)/.test(d)) return 'RUPAY';
//     return '';
//   }

//   // ---------------- Validation ----------------
//   private luhnOk(digits: string): boolean {
//     let sum = 0, alt = false;
//     for (let i = digits.length - 1; i >= 0; i--) {
//       let n = +digits[i];
//       if (alt) { n *= 2; if (n > 9) n -= 9; }
//       sum += n; alt = !alt;
//     }
//     return sum % 10 === 0;
//   }

//   isValidCardNumber(): boolean {
//   const d = this.cardNumber.replace(/\D/g, '');
//   return d.length === 16; // removed Luhn check
// }


//   isExpired(): boolean {
//     const m = this.expiry.match(/^(\d{2})\/(\d{2})$/);
//     if (!m) return true;
//     const mm = +m[1], yy = +m[2];
//     if (mm < 1 || mm > 12) return true;
//     const now = new Date();
//     const y = now.getFullYear() % 100;
//     const mNow = now.getMonth() + 1;
//     return yy < y || (yy === y && mm < mNow);
//   }

//   // must be public if referenced in template
//   public readonly upiRegex = /^[A-Za-z0-9.\-_]{2,}@[A-Za-z]{2,}$/;

//   /** Enables the Pay button only when the current mode’s fields are valid. */
//   isFormModeValid(form: NgForm): boolean {
//     if (!this.name || !this.name.trim()) return false;

//     if (this.paymentMode === 'CARD') {
//       return this.isValidCardNumber() && !this.isExpired() && this.cvv.length === 3;
//     }
//     if (this.paymentMode === 'UPI') {
//       return this.upiRegex.test(this.upiId || '');
//     }
//     if (this.paymentMode === 'NETBANKING') {
//       return !!this.bank;
//     }
//     return false;
//   }

//   // ---------------- Submit ----------------
//   /** Use with (ngSubmit)="payNow(f)" from the template. */
//   payNow(form: NgForm): void {
//     if (!this.isFormModeValid(form)) return;

//     this.paymentFailed = false;
//     this.isProcessing = true;

//     this.http
//       .post<PayResponse>(`http://localhost:8099/api/purchase-orders/mock-pay/${this.orderId}`, {})
//       .subscribe({
//         next: (res) => {
//           this.isProcessing = false;
//           const token = res?.publicTrackToken;
//           if (token) {
//             this.router.navigate(['/track', token]);
//           } else {
//             this.router.navigate(['/payment-success'], { queryParams: { orderId: this.orderId } });
//           }
//         },
//         error: () => {
//           this.isProcessing = false;
//           this.paymentFailed = true;
//         }
//       });
//   }
// }


import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';

interface PayResponse {
  publicTrackToken?: string;
}

type Mode = 'CARD' | 'UPI' | 'NETBANKING';

@Component({
  selector: 'app-payment-gateway',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payment-gateway.component.html',
  styleUrls: ['./payment-gateway.component.css']
})
export class PaymentGatewayComponent implements OnInit {
  orderId!: number;
  totalAmount = 0;
  orderType: 'CUSTOMER' | 'SUPPLIER' = 'CUSTOMER'; // ✅ New field

  // shared
  name = '';
  paymentMode: Mode = 'CARD';

  // card fields
  cardNumber = '';
  expiry = '';
  cvv = '';

  // other modes
  upiId = '';
  bank = '';

  // for NETBANKING dropdown
  readonly bankList: string[] = [
    'SBI', 'HDFC', 'ICICI', 'Axis Bank', 'Kotak', 'Yes Bank',
    'Punjab National Bank', 'Bank of Baroda'
  ];

  isProcessing = false;
  paymentFailed = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.orderId = +(this.route.snapshot.queryParamMap.get('orderId') || 0);
    this.totalAmount = +(this.route.snapshot.queryParamMap.get('amount') || 0);
    this.orderType = (this.route.snapshot.queryParamMap.get('orderType') as 'CUSTOMER' | 'SUPPLIER') || 'CUSTOMER';
  }

  // ---------------- UI helpers ----------------
  private digitsOnlyStr(s: string): string {
    return (s || '').replace(/\D/g, '');
  }

  formatCardNumber(): void {
    const digits = this.digitsOnlyStr(this.cardNumber).slice(0, 16);
    this.cardNumber = digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }

  formatExpiry(): void {
    let v = this.digitsOnlyStr(this.expiry).slice(0, 4);
    if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
    this.expiry = v;
  }

  digitsOnly(field: 'cvv', max: number): void {
    const raw = (this as any)[field] as string;
    (this as any)[field] = this.digitsOnlyStr(raw).slice(0, max);
  }

  get cardType(): string {
    const d = this.digitsOnlyStr(this.cardNumber);
    if (/^4/.test(d)) return 'VISA';
    if (/^(5[1-5])/.test(d)) return 'MC';
    if (/^3[47]/.test(d)) return 'AMEX';
    if (/^(60|65|508|504|652)/.test(d)) return 'RUPAY';
    return '';
  }

  // ---------------- Validation ----------------
  private luhnOk(digits: string): boolean {
    let sum = 0, alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = +digits[i];
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n; alt = !alt;
    }
    return sum % 10 === 0;
  }

  isValidCardNumber(): boolean {
    const d = this.cardNumber.replace(/\D/g, '');
    return d.length === 16; // simplified check
  }

  isExpired(): boolean {
    const m = this.expiry.match(/^(\d{2})\/(\d{2})$/);
    if (!m) return true;
    const mm = +m[1], yy = +m[2];
    if (mm < 1 || mm > 12) return true;
    const now = new Date();
    const y = now.getFullYear() % 100;
    const mNow = now.getMonth() + 1;
    return yy < y || (yy === y && mm < mNow);
  }

  public readonly upiRegex = /^[A-Za-z0-9.\-_]{2,}@[A-Za-z]{2,}$/;

  isFormModeValid(form: NgForm): boolean {
    if (!this.name || !this.name.trim()) return false;

    if (this.paymentMode === 'CARD') {
      return this.isValidCardNumber() && !this.isExpired() && this.cvv.length === 3;
    }
    if (this.paymentMode === 'UPI') {
      return this.upiRegex.test(this.upiId || '');
    }
    if (this.paymentMode === 'NETBANKING') {
      return !!this.bank;
    }
    return false;
  }

  // ---------------- Submit ----------------
  payNow(form: NgForm): void {
    if (!this.isFormModeValid(form)) return;

    this.paymentFailed = false;
    this.isProcessing = true;

    this.http
      .post<PayResponse>(`http://localhost:8099/api/purchase-orders/mock-pay/${this.orderId}`, {})
      .subscribe({
        next: (res) => {
          this.isProcessing = false;

          if (this.orderType === 'SUPPLIER') {
            // ✅ Supplier → redirect to dashboard
            this.router.navigate(['/dashboard']);
          } else {
            // ✅ Customer → keep track
            const token = res?.publicTrackToken;
            if (token) {
              this.router.navigate(['/track', token]);
            } else {
              this.router.navigate(['/payment-success'], { queryParams: { orderId: this.orderId } });
            }
          }
        },
        error: () => {
          this.isProcessing = false;
          this.paymentFailed = true;
        }
      });
  }
}
