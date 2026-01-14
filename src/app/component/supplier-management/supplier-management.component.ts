import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { renderAsync } from 'docx-preview';

import {
  SupplierService,
  Supplier,
  Contact,
  Performance,
  Payment,
  Contract
} from '../../services/supplier.service';

import { Subject, debounceTime } from 'rxjs';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-supplier-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './supplier-management.component.html'
})
export class SupplierManagementComponent implements OnInit {
  suppliers: Supplier[] = [];
  pagedSuppliers: Supplier[] = [];

  // For reports we want all suppliers (not just current page)
  allSuppliers: Supplier[] = [];

  search = '';
  searchSubject = new Subject<string>();

  page = 0;
  size = 5;
  totalPages = 1;

  showModal = false;
  editMode = false;
  activeTab: 'details' | 'contacts' | 'performance' | 'payments' | 'contracts' = 'details';

  viewMode = false; // true = view only, false = edit/new


  currentSupplier: Supplier = { name: '', address: {} };

  // Related data
  contacts: Contact[] = [];
  performances: Performance[] = [];
  payments: Payment[] = [];
  contracts: Contract[] = [];

  newContact: Contact = {};
  newPerformance: Performance = {};
  newPayment: Payment = {};

  // Payment editing
  editingPaymentId: number | null = null;
  editingPayment: Payment = {} as Payment;

  // Contract upload
  selectedContractFile?: File;
  contractEffectiveDate = '';
  contractExpiryDate = '';

  // Contract editing / preview state
  editingContractId: number | null = null;
  editingContract: Contract = {} as Contract;

  previewContract: Contract | null = null;
  previewUrl: SafeResourceUrl | null = null;

  // Simple role-based control
  currentUserRole: string = 'PROCUREMENT_OFFICER';
  accessRoles: string[] = ['ADMIN', 'PROC_MANAGER', 'PROCUREMENT_OFFICER', 'VIEWER'];

  // Contracts search + sort
  contractSearch: string = '';
  contractSortField: 'file' | 'effective' | 'expiry' | 'version' = 'version';
  contractSortDir: 'asc' | 'desc' = 'desc';

  // ----------------------------
  // SUPPLIER PERFORMANCE REPORT
  // ----------------------------
  reportSupplierId: number | null = null;
  reportFrom: string = '';
  reportTo: string = '';
  reportData: Performance[] = [];
  reportLoading = false;

  reportKpi = {
    avgDelivery: 0,
    avgDefects: 0,
    avgLeadTime: 0,
    avgRating: 0
  };

  private perfChart: Chart | null = null;

  constructor(
    private supplierService: SupplierService,
    private sanitizer: DomSanitizer
  ) {}

  get canManageContracts(): boolean {
    return ['ADMIN', 'PROCUREMENT_OFFICER', 'PROC_MANAGER'].includes(
      this.currentUserRole
    );
  }

  ngOnInit(): void {
    this.searchSubject.pipe(debounceTime(300)).subscribe((value) => {
      this.search = value;
      this.loadSuppliers();
    });

    this.loadSuppliers();
    this.loadAllSuppliersForReport();
  }

  // Load paged suppliers for table
  loadSuppliers() {
    this.supplierService.getSuppliers(this.search, this.page, this.size).subscribe({
      next: (res) => {
        this.suppliers = res.content || [];
        this.totalPages = res.totalPages || 1;
        this.pagedSuppliers = this.suppliers;
      }
    });
  }

  // Load many suppliers for report dropdown (large page size)
  loadAllSuppliersForReport() {
    this.supplierService.getSuppliers('', 0, 1000).subscribe({
      next: (res) => {
        this.allSuppliers = res.content || [];
      }
    });
  }

  onSearchChange(v: string) {
    this.searchSubject.next(v);
  }

  // ------------------------------
  // Modal management
  // ------------------------------

  openNewSupplier() {
    this.viewMode = false;
    this.editMode = false;
    this.currentSupplier = { name: '', address: {} };
    this.resetTabsData();
    this.activeTab = 'details';
    this.showModal = true;

    // For new supplier, clear report context
    this.reportSupplierId = null;
    this.clearReport();
  }

  openEditSupplier(s: Supplier) {
    this.viewMode = false;
    this.editMode = true;
    this.currentSupplier = { ...s, address: { ...s.address } };

    this.activeTab = 'details';
    this.showModal = true;

    // When editing a supplier, default reports to this supplier
    this.reportSupplierId = s.id ?? null;

    // default date range: last 30 days
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 30);
    this.reportFrom = from.toISOString().slice(0, 10);
    this.reportTo = to.toISOString().slice(0, 10);

    if (s.id) {
      this.loadContacts(s.id);
      this.loadPerformance(s.id);
      this.loadPayments(s.id);
      this.loadContracts(s.id);
      this.clearReport();
    }
  }

  resetTabsData() {
    this.contacts = [];
    this.performances = [];
    this.payments = [];
    this.contracts = [];
    this.editingContractId = null;
    this.editingContract = {} as Contract;
    this.contractSearch = '';
  }

  // ------------------------------
  // Save supplier with validation
  // ------------------------------

  saveSupplier(form?: NgForm) {
    // If form is provided from template and invalid, show errors and stop
    if (form && form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    if (this.editMode) {
      this.supplierService
        .updateSupplier(this.currentSupplier.id!, this.currentSupplier)
        .subscribe(() => {
          this.showModal = false;
          this.loadSuppliers();
        });
    } else {
      this.supplierService.createSupplier(this.currentSupplier).subscribe(() => {
        this.showModal = false;
        this.loadSuppliers();
      });
    }
  }

  deleteSupplier(id?: number) {
    if (!id) return;
    if (confirm('Delete supplier?')) {
      this.supplierService.deleteSupplier(id).subscribe(() => this.loadSuppliers());
    }
  }

  // ------------------------------
  // Contacts
  // ------------------------------

  loadContacts(id: number) {
    this.supplierService.getContacts(id).subscribe((res) => (this.contacts = res));
  }

  addContact() {
    if (!this.currentSupplier.id) return;
    this.supplierService
      .addContact(this.currentSupplier.id, this.newContact)
      .subscribe((res) => {
        this.contacts.push(res);
        this.newContact = {};
      });
  }

  // ------------------------------
  // Performance
  // ------------------------------

  loadPerformance(id: number) {
    this.supplierService
      .getPerformanceHistory(id)
      .subscribe((res) => (this.performances = res));
  }

  addPerformance() {
    if (!this.currentSupplier.id) return;
    this.supplierService
      .addPerformance(this.currentSupplier.id, this.newPerformance)
      .subscribe((res) => {
        this.performances.push(res);
        this.newPerformance = {};
      });
  }

  // ------------------------------
  // Payments
  // ------------------------------

  loadPayments(id: number) {
    this.supplierService.getPayments(id).subscribe((res) => (this.payments = res));
  }

  addPayment() {
    if (!this.currentSupplier.id) return;
    this.supplierService
      .addPayment(this.currentSupplier.id, this.newPayment)
      .subscribe((res) => {
        this.payments.push(res);
        this.newPayment = {};
      });
  }

  startEditPayment(p: Payment) {
    if (!p.id) return;
    this.editingPaymentId = p.id;
    this.editingPayment = { ...p };
  }

  cancelEditPayment() {
    this.editingPaymentId = null;
    this.editingPayment = {} as Payment;
  }

  savePaymentEdit() {
    if (!this.currentSupplier.id || !this.editingPaymentId) return;

    this.supplierService
      .updatePayment(this.currentSupplier.id, this.editingPayment)
      .subscribe((updated: Payment) => {
        const idx = this.payments.findIndex((x) => x.id === updated.id);
        if (idx !== -1) {
          this.payments[idx] = updated;
        }
        this.cancelEditPayment();
      });
  }

  deletePayment(p: Payment) {
    if (!p.id || !this.currentSupplier.id) return;
    if (!confirm('Delete this payment?')) return;

    this.supplierService.deletePayment(this.currentSupplier.id, p.id).subscribe(() => {
      this.payments = this.payments.filter((x) => x.id !== p.id);
    });
  }

  // ------------------------------
  // Pagination
  // ------------------------------

  nextPage() {
    if (this.page + 1 < this.totalPages) {
      this.page++;
      this.loadSuppliers();
    }
  }

  prevPage() {
    if (this.page > 0) {
      this.page--;
      this.loadSuppliers();
    }
  }

  // ------------------------------
  // Contracts
  // ------------------------------

  onContractFileSelect(event: any) {
    this.selectedContractFile = event.target.files[0];
  }

  loadContracts(id: number) {
    this.supplierService.getContracts(id).subscribe((res) => (this.contracts = res));
  }

  uploadContract() {
    if (!this.currentSupplier.id || !this.selectedContractFile) return;

    this.supplierService
      .uploadContract(
        this.currentSupplier.id,
        this.selectedContractFile,
        this.contractEffectiveDate,
        this.contractExpiryDate
      )
      .subscribe(() => {
        this.loadContracts(this.currentSupplier.id!);
        this.selectedContractFile = undefined;
        this.contractEffectiveDate = '';
        this.contractExpiryDate = '';
      });
  }

  // Editing helpers
  isEditing(c: Contract): boolean {
    return this.editingContractId === c.id;
  }

  startEditContract(c: Contract) {
    if (!c.id || !this.canManageContracts) return;
    this.editingContractId = c.id;
    this.editingContract = { ...c };
  }

  cancelEditContract() {
    this.editingContractId = null;
    this.editingContract = {} as Contract;
  }

  saveContractEdit() {
    if (!this.currentSupplier.id || !this.editingContractId) return;

    this.supplierService
      .updateContract(this.currentSupplier.id, this.editingContract)
      .subscribe((updated) => {
        const idx = this.contracts.findIndex((c) => c.id === updated.id);
        if (idx >= 0) {
          this.contracts[idx] = updated;
        }
        this.cancelEditContract();
      });
  }

  deleteContract(c: Contract) {
    if (!this.currentSupplier.id || !c.id || !this.canManageContracts) return;
    if (!confirm('Delete this contract?')) return;

    this.supplierService
      .deleteContract(this.currentSupplier.id, c.id)
      .subscribe(() => {
        this.contracts = this.contracts.filter((x) => x.id !== c.id);
      });
  }

  // ---------------- FILE TYPE HELPERS ----------------
  isPdf(url?: string): boolean {
    return url ? url.toLowerCase().endsWith('.pdf') : false;
  }

  isDocx(url?: string): boolean {
    return url ? url.toLowerCase().endsWith('.docx') : false;
  }

  // Determine if URL is public https
  isPublicUrl(url: string): boolean {
    return url.startsWith('https://');
  }

  // Google Docs Viewer (works for non-public URLs)
  googleDocsEmbed(url: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`
    );
  }

  // Office viewer (only public https)
  officeEmbed(url: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
    );
  }

  // Unsupported
  isUnsupported(url?: string): boolean {
    if (!url) return true;
    return !this.isPdf(url) && !this.isDocx(url);
  }

  // ----------- CONTRACT STATUS / LATEST VERSION -----------

  get latestContractVersion(): number | null {
    if (!this.contracts.length) return null;
    return Math.max(...this.contracts.map((c) => c.version ?? 0));
  }

  isLatestVersion(c: Contract): boolean {
    return (
      c.version != null &&
      this.latestContractVersion != null &&
      c.version === this.latestContractVersion
    );
  }

  getContractStatus(c: Contract): 'EXPIRED' | 'EXPIRING' | 'ACTIVE' | 'NO_EXPIRY' {
    if (!c.expiryDate) return 'NO_EXPIRY';

    const today = new Date();
    const exp = new Date(c.expiryDate);

    today.setHours(0, 0, 0, 0);
    exp.setHours(0, 0, 0, 0);

    if (exp < today) return 'EXPIRED';

    const diffMs = exp.getTime() - today.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays <= 30) return 'EXPIRING';

    return 'ACTIVE';
  }

  getContractStatusLabel(c: Contract): string {
    switch (this.getContractStatus(c)) {
      case 'EXPIRED':
        return 'Expired';
      case 'EXPIRING':
        return 'Expiring Soon';
      case 'ACTIVE':
        return 'Active';
      default:
        return 'No Expiry';
    }
  }

  getContractStatusBadgeClass(c: Contract): string {
    switch (this.getContractStatus(c)) {
      case 'EXPIRED':
        return 'badge bg-danger';
      case 'EXPIRING':
        return 'badge bg-warning text-dark';
      case 'ACTIVE':
        return 'badge bg-success';
      default:
        return 'badge bg-secondary';
    }
  }

  getContractRowClass(c: Contract): any {
    const status = this.getContractStatus(c);
    return {
      'table-danger': status === 'EXPIRED',
      'table-warning': status === 'EXPIRING',
      'table-success': status === 'ACTIVE'
    };
  }

  // ----------- CONTRACT SEARCH + SORT -----------

  changeContractSort(field: 'file' | 'effective' | 'expiry' | 'version') {
    if (this.contractSortField === field) {
      this.contractSortDir = this.contractSortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.contractSortField = field;
      this.contractSortDir = field === 'version' ? 'desc' : 'asc';
    }
  }

  get filteredContracts(): Contract[] {
    let list = [...this.contracts];

    // Search filter
    if (this.contractSearch.trim()) {
      const term = this.contractSearch.toLowerCase();
      list = list.filter((c) => {
        const fileName = c.fileUrl?.split('/').pop()?.toLowerCase() ?? '';
        const uploadedBy = c.uploadedBy?.toLowerCase() ?? '';
        const accessRole = c.accessRole?.toLowerCase() ?? '';
        return fileName.includes(term) || uploadedBy.includes(term) || accessRole.includes(term);
      });
    }

    // Sorting
    const dir = this.contractSortDir === 'asc' ? 1 : -1;

    list.sort((a, b) => {
      let av: any;
      let bv: any;

      switch (this.contractSortField) {
        case 'file':
          av = a.fileUrl?.split('/').pop() ?? '';
          bv = b.fileUrl?.split('/').pop() ?? '';
          return av.localeCompare(bv) * dir;

        case 'effective':
          av = a.effectiveDate ?? '';
          bv = b.effectiveDate ?? '';
          return av.localeCompare(bv) * dir;

        case 'expiry':
          av = a.expiryDate ?? '';
          bv = b.expiryDate ?? '';
          return av.localeCompare(bv) * dir;

        case 'version':
        default:
          av = a.version ?? 0;
          bv = b.version ?? 0;
          return (av - bv) * dir;
      }
    });

    return list;
  }

  // ----------- OPEN CONTRACT PREVIEW -----------

  openContractPreview(c: Contract) {
    if (!c.fileUrl) return;

    this.previewContract = c;
    const url = c.fileUrl;

    if (this.isDocx(url)) {
      fetch(url)
        .then((res) => res.arrayBuffer())
        .then((buffer) => {
          setTimeout(() => {
            const container: any = document.getElementById('docxContainer');
            if (container) {
              container.innerHTML = ''; // clear old preview
              renderAsync(buffer, container);
            }
          }, 50);
        });
      return;
    }

    if (this.isPdf(url)) {
      this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
      return;
    }

    this.previewUrl = null;
  }

  // ---- Close Preview ----
  closeContractPreview() {
    this.previewContract = null;
    this.previewUrl = null;
  }

  getFileName(url?: string): string {
    if (!url) return '';
    return url.split('/').pop() || '';
  }

  // ---------------------------------
  // SUPPLIER PERFORMANCE REPORT LOGIC
  // ---------------------------------

  clearReport() {
    this.reportData = [];
    this.reportKpi = {
      avgDelivery: 0,
      avgDefects: 0,
      avgLeadTime: 0,
      avgRating: 0
    };
    if (this.perfChart) {
      this.perfChart.destroy();
      this.perfChart = null;
    }
  }

  generateSupplierReport() {
    if (!this.reportSupplierId || !this.reportFrom || !this.reportTo) {
      alert('Please select supplier and date range.');
      return;
    }

    this.reportLoading = true;

    this.supplierService
      .getPerformanceReport(this.reportSupplierId, this.reportFrom, this.reportTo)
      .subscribe({
        next: (data: Performance[]) => {
          this.reportData = data || [];
          this.computeReportKpi();
          this.buildPerformanceChart();
        },
        error: () => {
          this.reportLoading = false;
        },
        complete: () => {
          this.reportLoading = false;
        }
      });
  }

  computeReportKpi() {
    if (!this.reportData.length) {
      this.reportKpi = {
        avgDelivery: 0,
        avgDefects: 0,
        avgLeadTime: 0,
        avgRating: 0
      };
      return;
    }

    let sumDelivery = 0;
    let sumDefects = 0;
    let sumLead = 0;
    let sumRating = 0;
    const n = this.reportData.length;

    this.reportData.forEach((p) => {
      sumDelivery += p.onTimeDeliveryPercent ?? 0;
      sumDefects += p.defectRate ?? 0;
      sumLead += p.averageLeadTime ?? 0;
      sumRating += p.rating ?? 0;
    });

    this.reportKpi = {
      avgDelivery: +(sumDelivery / n).toFixed(2),
      avgDefects: +(sumDefects / n).toFixed(2),
      avgLeadTime: +(sumLead / n).toFixed(2),
      avgRating: +(sumRating / n).toFixed(2)
    };
  }

  buildPerformanceChart() {
    if (this.perfChart) {
      this.perfChart.destroy();
      this.perfChart = null;
    }

    if (!this.reportData.length) {
      return;
    }

    const labels = this.reportData.map((p) => p.periodStart);
    const deliveryData = this.reportData.map((p) => p.onTimeDeliveryPercent ?? 0);
    const defectData = this.reportData.map((p) => p.defectRate ?? 0);
    const leadTimeData = this.reportData.map((p) => p.averageLeadTime ?? 0);

    const canvas: any = document.getElementById('supplierPerfChart');
    if (!canvas) return;

    this.perfChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'On-Time Delivery %',
            data: deliveryData,
            borderColor: 'blue',
            tension: 0.2
          },
          {
            label: 'Defect Rate',
            data: defectData,
            borderColor: 'red',
            tension: 0.2
          },
          {
            label: 'Avg Lead Time (days)',
            data: leadTimeData,
            borderColor: 'green',
            tension: 0.2
          }
        ]
      }
    });
  }

  exportSupplierReportExcel() {
    if (!this.reportSupplierId || !this.reportFrom || !this.reportTo) {
      alert('Please select supplier and date range first.');
      return;
    }

    this.supplierService
      .downloadPerformanceReportExcel(this.reportSupplierId, this.reportFrom, this.reportTo)
      .subscribe((blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'supplier_performance.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      });
  }

exportSupplierReportPdf() {
  if (!this.reportSupplierId || !this.reportFrom || !this.reportTo) {
    alert('Please select supplier and date range first.');
    return;
  }

  this.supplierService
    .downloadSingleSupplierPdf(this.reportSupplierId, this.reportFrom, this.reportTo)
    .subscribe((blob: Blob) => {
      const a = document.createElement('a');
      const url = window.URL.createObjectURL(blob);
      a.href = url;
      a.download = `supplier_${this.reportSupplierId}_performance.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    });
}

openViewSupplier(s: Supplier) {
  this.viewMode = true;
  this.editMode = false;

  this.currentSupplier = { ...s, address: { ...s.address } };
  this.activeTab = 'details';
  this.showModal = true;

  if (s.id) {
    this.loadContacts(s.id);
    this.loadPerformance(s.id);
    this.loadPayments(s.id);
    this.loadContracts(s.id);
  }
}


getContractFileName(url?: string): string {
  if (!url) return 'No File';
  const parts = url.split('/');
  return parts[parts.length - 1] || 'No File';
}


}
