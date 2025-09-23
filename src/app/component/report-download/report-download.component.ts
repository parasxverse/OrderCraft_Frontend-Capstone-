// import { Component } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { HttpClient } from '@angular/common/http';

// @Component({
//   selector: 'app-report-download',
//   standalone: true,
//   imports: [CommonModule],
//   templateUrl: './report-download.component.html',
//   styleUrls: ['./report-download.component.css']
// })
// export class ReportDownloadComponent {
//   constructor(private http: HttpClient) {}

//   downloadReport(type: 'pdf' | 'excel') {
//     const url = `http://localhost:8099/api/reports/orders/${type}`;
//     const contentType =
//       type === 'pdf'
//         ? 'application/pdf'
//         : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

//     this.http.get(url, { responseType: 'blob' }).subscribe({
//       next: (blob) => {
//         const a = document.createElement('a');
//         a.href = window.URL.createObjectURL(blob);
//         a.download = `orders.${type === 'pdf' ? 'pdf' : 'xlsx'}`;
//         a.click();
//       },
//       error: () => alert('Failed to download report')
//     });
//   }
// }


import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';

@Component({
  selector: 'app-report-download',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './report-download.component.html',
  styleUrls: ['./report-download.component.css']
})
export class ReportDownloadComponent {
  orderSearch = '';        // 🔎 search by ID or Name
  orderStartDate = '';     // 📅 from
  orderEndDate = '';       // 📅 to

  constructor(private http: HttpClient) {}

  downloadReport(type: 'pdf' | 'excel') {
    let params = new HttpParams();

    if (this.orderSearch.trim()) {
      params = params.set('search', this.orderSearch.trim());
    }
    if (this.orderStartDate) {
      params = params.set('from', this.orderStartDate);
    }
    if (this.orderEndDate) {
      params = params.set('to', this.orderEndDate);
    }

    const url = `http://localhost:8099/api/reports/orders/${type}`;
    const filename = `orders.${type === 'pdf' ? 'pdf' : 'xlsx'}`;

    this.http.get(url, { responseType: 'blob', params }).subscribe({
      next: (blob) => {
        const a = document.createElement('a');
        a.href = window.URL.createObjectURL(blob);
        a.download = filename;
        a.click();
      },
      error: () => alert('❌ Failed to download report')
    });
  }

  clearFilters() {
    this.orderSearch = '';
    this.orderStartDate = '';
    this.orderEndDate = '';
  }
}
