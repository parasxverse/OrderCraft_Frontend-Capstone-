import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupplierService, Supplier } from '../../services/supplier.service';
import { Subject, debounceTime } from 'rxjs';

@Component({
  selector: 'app-supplier-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './supplier-management.component.html'
})
export class SupplierManagementComponent implements OnInit {
  suppliers: Supplier[] = [];
  pagedSuppliers: Supplier[] = [];
  search: string = '';

  // RxJS subject for debounced search
  private searchSubject = new Subject<string>();

  // Pagination
  page = 0;
  size = 5;
  totalItems = 0;
  totalPages = 1;

  // Modal state
  showModal = false;
  editMode = false;
  currentSupplier: Supplier = { name: '', address: {} };

  constructor(private supplierService: SupplierService) {}

  ngOnInit(): void {
    // 🔹 listen to searchSubject with debounce
    this.searchSubject.pipe(debounceTime(300)).subscribe((value) => {
      this.search = value;
      this.loadSuppliers();
    });

    this.loadSuppliers();
  }

  // 🔹 called whenever user types
  onSearchChange(value: string): void {
    this.searchSubject.next(value);
  }

  loadSuppliers(): void {
    this.supplierService.getSuppliers(this.search).subscribe({
      next: (res: Supplier[]) => {
        this.suppliers = res || [];
        this.totalItems = this.suppliers.length;
        this.totalPages = Math.max(1, Math.ceil(this.totalItems / this.size));
        this.setPage(0);
      },
      error: err => console.error(err)
    });
  }

  setPage(page: number): void {
    if (page < 0 || page >= this.totalPages) return;
    this.page = page;
    const start = page * this.size;
    const end = start + this.size;
    this.pagedSuppliers = this.suppliers.slice(start, end);
  }

  nextPage(): void {
    this.setPage(this.page + 1);
  }

  prevPage(): void {
    this.setPage(this.page - 1);
  }

  openNewSupplier(): void {
    this.editMode = false;
    this.currentSupplier = { name: '', address: {} };
    this.showModal = true;
  }

  openEditSupplier(s: Supplier): void {
    this.editMode = true;
    this.currentSupplier = { ...s, address: { ...s.address } };
    if (!this.currentSupplier.address) this.currentSupplier.address = {};
    this.showModal = true;
  }

  saveSupplier(): void {
    if (this.editMode && this.currentSupplier.id) {
      this.supplierService.updateSupplier(this.currentSupplier.id, this.currentSupplier).subscribe({
        next: () => {
          this.showModal = false;
          this.loadSuppliers();
        },
        error: err => console.error(err)
      });
    } else {
      this.supplierService.createSupplier(this.currentSupplier).subscribe({
        next: () => {
          this.showModal = false;
          this.loadSuppliers();
        },
        error: err => console.error(err)
      });
    }
  }

  deleteSupplier(id: number | undefined): void {
    if (!id) return;
    if (confirm('Are you sure you want to delete this supplier?')) {
      this.supplierService.deleteSupplier(id).subscribe({
        next: () => this.loadSuppliers(),
        error: err => console.error(err)
      });
    }
  }
}
