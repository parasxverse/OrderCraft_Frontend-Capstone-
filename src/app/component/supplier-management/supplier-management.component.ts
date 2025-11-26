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

@Component({
  selector: 'app-supplier-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './supplier-management.component.html'
})
export class SupplierManagementComponent implements OnInit {
  suppliers: Supplier[] = [];
  pagedSuppliers: Supplier[] = [];

  search = '';
  searchSubject = new Subject<string>();

  page = 0;
  size = 5;
  totalPages = 1;

  showModal = false;
  editMode = false;
  activeTab: 'details' | 'contacts' | 'performance' | 'payments' | 'contracts' = 'details';

  currentSupplier: Supplier = { name: '', address: {} };

  // Related data
  contacts: Contact[] = [];
  performances: Performance[] = [];
  payments: Payment[] = [];
  contracts: Contract[] = [];

  newContact: Contact = {};
  newPerformance: Performance = {};
  newPayment: Payment = {};

  // Contract upload
  selectedContractFile?: File;
  contractEffectiveDate = '';
  contractExpiryDate = '';

  // Contract editing / preview state
  editingContractId: number | null = null;
  editingContract: Contract = {} as Contract;

  previewContract: Contract | null = null;
  previewUrl: SafeResourceUrl | null = null;

  // Simple role-based control (you can wire this to real auth later)
  currentUserRole: string = 'PROCUREMENT_OFFICER';
  accessRoles: string[] = ['ADMIN', 'PROC_MANAGER', 'PROCUREMENT_OFFICER', 'VIEWER'];

  // Contracts search + sort
  contractSearch: string = '';
  contractSortField: 'file' | 'effective' | 'expiry' | 'version' = 'version';
  contractSortDir: 'asc' | 'desc' = 'desc';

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
  }

  onSearchChange(v: string) {
    this.searchSubject.next(v);
  }

  loadSuppliers() {
    this.supplierService.getSuppliers(this.search, this.page, this.size).subscribe({
      next: (res) => {
        this.suppliers = res.content || [];
        this.totalPages = res.totalPages || 1;
        this.pagedSuppliers = this.suppliers;
      }
    });
  }

  // ------------------------------
  // Modal management
  // ------------------------------

  openNewSupplier() {
    this.editMode = false;
    this.currentSupplier = { name: '', address: {} };
    this.resetTabsData();
    this.activeTab = 'details';
    this.showModal = true;
  }

  openEditSupplier(s: Supplier) {
    this.editMode = true;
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
}
