import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ChartData, ChartOptions } from 'chart.js';

// ✅ Register all Chart.js pieces (includes DoughnutController, ArcElement, Legend, Tooltip, etc.)
import { Chart, registerables, Plugin } from 'chart.js';
Chart.register(...registerables);

import { AdminUserService } from '../../services/adminuserservice.service';
import { AuthService } from '../../services/authservice.service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

// 🔽 add the profile dialog
import { ProfileDialogComponent } from '../profile-dialog/profile-dialog.component';
import { ChatBotComponent } from '../chat-bot/chat-bot.component';
import { NotificationService, AdminNotification } from '../../services/notification.service';


/* ---------- Styling helpers ---------- */
const ROLE_COLORS = ['#6366F1', '#22C55E', '#F59E0B', '#EF4444', '#06B6D4', '#A855F7'];

// Center "Total" text plugin for the doughnut
const centerTextPlugin: Plugin<'doughnut'> = {
  id: 'centerText',
  afterDraw(chart) {
    const ds = chart.config.data.datasets?.[0];
    if (!ds?.data?.length) return;

    const meta = chart.getDatasetMeta(0);
    if (!meta?.data?.[0]) return;

    const total = (ds.data as number[]).reduce((a, b) => a + b, 0);
    const { x, y } = (meta.data[0] as any).getProps(['x', 'y'], true);
    const ctx = chart.ctx;

    ctx.save();
    ctx.font = '600 18px system-ui, -apple-system, Segoe UI, Roboto, Inter, Arial';
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(total), x, y - 6);

    ctx.font = '500 12px system-ui, -apple-system, Segoe UI, Roboto, Inter, Arial';
    ctx.fillStyle = '#6B7280';
    ctx.fillText('Total', x, y + 12);
    ctx.restore();
  }
};
Chart.register(centerTextPlugin);
/* ------------------------------------ */



@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, BaseChartDirective, ProfileDialogComponent,ChatBotComponent], // ⬅️ include dialog
  templateUrl: './admindashboard.component.html',
  styleUrls: ['./admindashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(AdminUserService);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);


  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  constructor(private sanitizer: DomSanitizer) {
    this.loadUsers();
  }

  form = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    mobile: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    roleName: ['', Validators.required],
    street: ['', Validators.required],
    city: ['', Validators.required],
    state: ['', Validators.required],
    postalCode: ['', [Validators.required, Validators.pattern(/^[0-9]{4,6}$/)]],
    country: ['', Validators.required]
  });

  users: any[] = [];
  filteredUsers: any[] = [];
  successMessage = '';
  errorMessage = '';
  showRegistrationForm = false;
  showUserList = false;
  searchTerm = '';
  editMode = false;
  selectedUserId: number | null = null;

  profileImgFile: File | null = null;
  profileImgPreview: string | null = null;

  // Header/admin info used in the chip
  adminEmail = '';
  adminRole = '';
  adminImage: string | null = null;

  // Profile dialog state
  profileVisible = false;
  profileUser: any | null = null;

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;

  // KPIs
  totalUsers = 0;
  activeUsers = 0;

  notifications: AdminNotification[] = [];
  unreadCount = 0;
  showNotifications = false;

  groupedNotifications = {
  today: [] as AdminNotification[],
  yesterday: [] as AdminNotification[],
  older: [] as AdminNotification[]
};



  // ---- Chart.js (ng2-charts v5+) ----
  rolePieType: 'doughnut' = 'doughnut';
  rolePieOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: 8 },
    cutout: '60%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 16,
          boxWidth: 10
        }
      },
      tooltip: {
        enabled: true,
        callbacks: {
          label: (ctx) => {
            const value = ctx.raw as number;
            const total = (ctx.dataset.data as number[]).reduce((a, b) => a + b, 0);
            const pct = total ? Math.round((value / total) * 100) : 0;
            return ` ${ctx.label}: ${value} (${pct}%)`;
          }
        }
      }
    },
    animation: {
      animateRotate: true,
      animateScale: true,
      duration: 800
    }
  };

  rolePieData: ChartData<'doughnut', number[], string> = {
    labels: [],
    datasets: [{
      data: [],
      backgroundColor: [],
      hoverBackgroundColor: [],
      borderColor: '#ffffff',
      borderWidth: 2,
      hoverOffset: 8,
      spacing: 2
    }]
  };

  ngOnInit(): void {
    this.loadAdminInfo();

     // 🔔 notifications
  this.notificationService.loadAll();
  this.notificationService.connect();

  this.notificationService.getNotifications()
  .subscribe(n => {
    this.notifications = this.filterOutAdminNotifications(n);
    this.rebuildNotificationGroups();
  });


  this.notificationService.getUnreadCount()
    .subscribe(c => this.unreadCount = c);
  }

  loadAdminInfo() {
    const tokenPayload = this.authService.getDecodedToken();
    if (tokenPayload) {
      this.adminEmail = tokenPayload.sub || tokenPayload.email || 'Unknown';
      this.adminRole = this.mapRoleName(tokenPayload.role || 'ADMIN');

      this.userService.getAllUsers().subscribe(users => {
        const currentUser = users.find((u: any) => u.email === this.adminEmail);
        if (currentUser?.profileImg) {
          this.adminImage = this.getImageUrl(currentUser.profileImg);
        }
      });
    }
  }

  mapRoleName(role: string): string {
    switch (role) {
      case 'ADMIN': return 'Admin';
      case 'INVENTORY_MANAGER': return 'Inventory Manager';
      case 'PRODUCTION_MANAGER': return 'Production Manager';
      case 'PROCUREMENT_OFFICER': return 'Procurement Officer';
      default: return role;
    }
  }

  logout() {
    if (confirm('Are you sure you want to logout?')) {
      this.authService.logout();
    }
  }

  toggleRegisterForm() {
    this.showRegistrationForm = !this.showRegistrationForm;
    this.showUserList = false;
    if (!this.showRegistrationForm) this.cancelEdit();
  }

  toggleUserList() {
    this.showUserList = !this.showUserList;
    this.showRegistrationForm = false;
  }

  onFileSelected(event: any) {
    this.profileImgFile = event.target.files[0];
    if (this.profileImgFile) {
      const reader = new FileReader();
      reader.onload = () => this.profileImgPreview = reader.result as string;
      reader.readAsDataURL(this.profileImgFile);
    }
  }

  getImageUrl(filename: string): string {
    return `http://localhost:8099/api/admin/users/image?filename=${filename}`;
  }

  getSafeUrl(url: string): SafeUrl {
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  registerUser() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formData = new FormData();
    formData.append('firstName', this.form.value.firstName || '');
    formData.append('lastName', this.form.value.lastName || '');
    formData.append('email', this.form.value.email || '');
    formData.append('mobile', this.form.value.mobile || '');
    formData.append('roleName', this.form.value.roleName || '');
    formData.append('street', this.form.value.street || '');
    formData.append('city', this.form.value.city || '');
    formData.append('state', this.form.value.state || '');
    formData.append('postalCode', this.form.value.postalCode || '');
    formData.append('country', this.form.value.country || '');
    if (this.profileImgFile) formData.append('profileImg', this.profileImgFile);

    if (this.editMode && this.selectedUserId) {
      this.userService.updateUser(this.selectedUserId, formData).subscribe({
        next: () => {
          this.successMessage = 'User updated successfully.';
          this.errorMessage = '';
          this.cancelEdit();
          this.loadUsers();
          this.showRegistrationForm = false;
          this.showUserList = true;
          setTimeout(() => this.successMessage = '', 5000);
        },
        error: (err) => {
          this.errorMessage = err.error?.message || 'Update failed';
          this.successMessage = '';
        }
      });
    } else {
      this.userService.registerUser(formData).subscribe({
        next: (res: any) => {
          this.successMessage = `User registered successfully. Password sent to ${res.email}`;
          this.errorMessage = '';
          this.form.reset({ roleName: 'USER' });
          this.profileImgFile = null;
          this.profileImgPreview = null;
          this.showRegistrationForm = true;
          this.showUserList = false;
          this.loadUsers();
          setTimeout(() => this.successMessage = '', 5000);
        },
        error: (err) => {
          this.errorMessage = err.error?.message || 'Registration failed';
          this.successMessage = '';
        }
      });
    }
  }

  editUser(user: any) {
    this.editMode = true;
    this.selectedUserId = user.id;
    this.showRegistrationForm = true;
    this.showUserList = false;

    const [first, ...last] = (user.fullName || '').split(' ');
    this.form.patchValue({
      firstName: first,
      lastName: last.join(' ') || '',
      email: user.email,
      mobile: user.mobile,
      roleName: user.roleName,
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      postalCode: user.address?.postalCode || '',
      country: user.address?.country || ''
    });

    this.profileImgPreview = user.profileImg ? this.getImageUrl(user.profileImg) : null;
  }

  cancelEdit() {
    this.editMode = false;
    this.selectedUserId = null;
    this.form.reset({ roleName: 'USER' });
    this.profileImgFile = null;
    this.profileImgPreview = null;
    this.showRegistrationForm = false;
    this.showUserList = false;
    this.loadUsers();
  }

  loadUsers() {
    this.userService.getAllUsers().subscribe({
      next: (data) => {
        this.users = data;
        this.filteredUsers = data;
        this.currentPage = 1;
        this.rebuildDashboardStats();
      },
      error: () => {
        this.users = [];
        this.filteredUsers = [];
        this.rebuildDashboardStats();
      }
    });
  }

  /** Build/refresh KPI + chart data from current users */
  private rebuildDashboardStats(): void {
    this.totalUsers = this.users.length;
    this.activeUsers = this.users.filter((u: any) => !u.accountLocked).length;

    const roleMap: Record<string, number> = {};
    for (const u of this.users) {
      const label = this.mapRoleName(u.roleName || 'USER');
      roleMap[label] = (roleMap[label] || 0) + 1;
    }

    const labels = Object.keys(roleMap);
    const values = Object.values(roleMap);

    this.rolePieData.labels = labels;
    this.rolePieData.datasets[0].data = values;

    // palette + hover colors
    const bg = labels.map((_, i) => ROLE_COLORS[i % ROLE_COLORS.length]);
    const hover = bg.map(hex => this.shade(hex, -12));
    this.rolePieData.datasets[0].backgroundColor = bg;
    this.rolePieData.datasets[0].hoverBackgroundColor = hover;

    this.chart?.update();
  }

  /** Darken/lighten hex color by percent (-100..100) */
  private shade(hex: string, percent: number): string {
    const p = Math.max(-100, Math.min(100, percent)) / 100;
    const num = parseInt(hex.replace('#', ''), 16);
    const r = (num >> 16) & 0xff;
    const g = (num >> 8) & 0xff;
    const b = num & 0xff;
    const adj = (v: number) => Math.round(v + (p < 0 ? v : 255 - v) * p);
    return `#${(adj(r) << 16 | adj(g) << 8 | adj(b)).toString(16).padStart(6, '0')}`;
  }

  filterUsers() {
    const search = this.searchTerm.toLowerCase();
    this.filteredUsers = this.users.filter(user =>
      (user.fullName || '').toLowerCase().includes(search) ||
      (user.email || '').toLowerCase().includes(search) ||
      (user.mobile || '').toLowerCase().includes(search)
    );
    this.currentPage = 1;
  }

  lockUnlockUser(user: any): void {

  // 🚫 HARD BLOCK: ADMIN CANNOT BE LOCKED
  if (user.roleName === 'ADMIN') {
    this.errorMessage = 'Admin users cannot be locked.';
    setTimeout(() => this.errorMessage = '', 4000);
    return;
  }

  this.userService.lockUser(user.id, !user.accountLocked).subscribe({
    next: () => {
      this.loadUsers();
      this.successMessage = user.accountLocked
        ? 'User unlocked successfully.'
        : 'User locked successfully.';
      setTimeout(() => this.successMessage = '', 4000);
    },
    error: () => {
      this.errorMessage = 'Failed to update user lock status.';
      setTimeout(() => this.errorMessage = '', 4000);
    }
  });
}


  deleteUser(userId: number) {
    if (confirm('Are you sure you want to delete this user?')) {
      this.userService.deleteUser(userId).subscribe({
        next: () => this.loadUsers(),
        error: () => alert('Failed to delete user')
      });
    }
  }

  getLockStatus(user: any): string {
    if (user.accountLocked) {
      return user.lockedByAdmin ? 'Locked by Admin' : 'Temporarily Locked';
    }
    return 'Active';
  }

  getLockBadgeClass(user: any): string {
    if (!user.accountLocked) return 'bg-success';
    if (user.lockedAt) return 'bg-warning text-dark';
    return 'bg-danger';
  }

  // Pagination helpers
  totalPages(): number {
    return Math.ceil(this.filteredUsers.length / this.itemsPerPage);
  }

  prevPage() {
    if (this.currentPage > 1) this.currentPage--;
  }

  nextPage() {
    if (this.currentPage < this.totalPages()) this.currentPage++;
  }

  goToPage(page: number) {
    this.currentPage = page;
  }

  private filterOutAdminNotifications(all: AdminNotification[]): AdminNotification[] {
  if (!this.adminEmail) return all;

  const adminEmailLower = this.adminEmail.toLowerCase();

  return all.filter(n =>
    !n.message?.toLowerCase().includes(adminEmailLower)
  );
}

private rebuildNotificationGroups() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  this.groupedNotifications = { today: [], yesterday: [], older: [] };

  for (const n of this.notifications) {
    const d = new Date(n.createdAt);
    d.setHours(0, 0, 0, 0);

    if (+d === +today) {
      this.groupedNotifications.today.push(n);
    } else if (+d === +yesterday) {
      this.groupedNotifications.yesterday.push(n);
    } else {
      this.groupedNotifications.older.push(n);
    }
  }
}


  /* ---------- Profile dialog actions ---------- */

  openProfile(): void {
    // If user details already loaded, just show dialog
    if (this.profileUser) { this.profileVisible = true; return; }

    // Try local list first to avoid another request
    const fromList = this.users.find(u => u?.email === this.adminEmail);
    if (fromList) {
      this.profileUser = fromList;
      this.profileVisible = true;
      return;
    }

    // Otherwise fetch once
    this.userService.getAllUsers().subscribe(users => {
      this.profileUser = users.find((u: any) => u.email === this.adminEmail) || null;
      this.profileVisible = true;
    });
  }

  onProfileSaved(): void {
    // refresh header image + cached user
    this.userService.getAllUsers().subscribe(users => {
      const me = users.find((u: any) => u.email === this.adminEmail);
      this.adminImage  = me?.profileImg ? this.getImageUrl(me.profileImg) : this.adminImage;
      this.profileUser = me || this.profileUser;

      // If name/phone changed, also update in the in-memory list and KPIs if role changed
      if (me) {
        const idx = this.users.findIndex(u => u.id === me.id);
        if (idx > -1) this.users[idx] = me;
        this.filteredUsers = [...this.users];
        this.rebuildDashboardStats();
      }
    });
  }

toggleNotifications() {
  this.showNotifications = !this.showNotifications;

  // 🧹 auto-mark all as read when opened
  if (this.showNotifications) {
    this.notifications
      .filter(n => !n.read)
      .forEach(n => {
        this.notificationService.markRead(n.id!);
        n.read = true;
      });

    this.unreadCount = 0;
  }
}


markAsRead(n: AdminNotification) {
  if (n.id && !n.read) {
    this.notificationService.markRead(n.id);
  }
}

}


