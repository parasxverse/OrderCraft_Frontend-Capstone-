
import { Routes } from '@angular/router';
import { AuthGuard } from './guards/authguard.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },

  // Public
  { path: 'login', loadComponent: () =>
      import('./component/login-component/login-component.component')
        .then(m => m.LoginComponent) },
  // { path: 'register', loadComponent: () =>
  //     import('./component/register/register.component')
  //       .then(m => m.RegisterComponent) },
  { path: 'forgot-password', loadComponent: () =>
      import('./component/forgot-password/forgot-password.component')
        .then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () =>
      import('./component/reset-password/reset-password.component')
        .then(m => m.ResetPasswordComponent) },
  { path: 'track/:token', loadComponent: () =>
      import('./component/track-order/track-order.component')
        .then(m => m.TrackOrderComponent) },

  // Protected
  { path: 'changepassword', canActivate: [AuthGuard], loadComponent: () =>
      import('./component/changepassword/changepassword.component')
        .then(m => m.ChangePasswordComponent) },

  { path: 'admin', canActivate: [AuthGuard], loadComponent: () =>
      import('./component/admindashboard/admindashboard.component')
        .then(m => m.AdminDashboardComponent) },

  {
    path: 'procurement',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./component/procurement-dashboard/procurement-dashboard.component')
        .then(m => m.ProcurementDashboardComponent),
    children: [
      { path: 'create', loadComponent: () =>
          import('./component/order-create/order-create.component')
            .then(m => m.OrderCreateComponent) },
      { path: 'update', loadComponent: () =>
          import('./component/order-update/order-update.component')
            .then(m => m.UpdateOrderComponent) },
      { path: 'cancel', loadComponent: () =>
          import('./component/order-cancel/order-cancel.component')
            .then(m => m.OrderCancelComponent) },
      { path: 'list', loadComponent: () =>
          import('./component/order-list/order-list.component')
            .then(m => m.OrderListComponent) },
      { path: 'reports', loadComponent: () =>
          import('./component/report-download/report-download.component')
            .then(m => m.ReportDownloadComponent) },
      { path: 'track', loadComponent: () =>
          import('./component/po-track/po-track.component')
            .then(m => m.PoTrackComponent) },
      { path: 'return', canActivate: [AuthGuard], loadComponent: () =>
          import('./component/return-order/return-order.component')
            .then(m => m.ReturnOrderComponent) },

      { path: 'suppliers', loadComponent: () =>
          import('./component/supplier-management/supplier-management.component')
            .then(m => m.SupplierManagementComponent) },

        { path: 'analytics', loadComponent: () =>
      import('./component/procurement-dashboard/procurement-dashboard.component')
        .then(m => m.ProcurementDashboardComponent) },

      { path: '', loadComponent: () =>
          import('./component/blank/blank.component')
            .then(m => m.BlankComponent) }
    ]
  },

  { path: 'inventory', canActivate: [AuthGuard], loadComponent: () =>
      import('./component/inventory-dashboard/inventory-dashboard.component')
        .then(m => m.InventoryDashboardComponent) },

  { path: 'inventory/alerts', canActivate: [AuthGuard], loadComponent: () =>
      import('./component/low-stock-alerts/low-stock-alerts.component')
        .then(m => m.LowStockAlertsComponent) },

  { path: 'production', canActivate: [AuthGuard], loadComponent: () =>
      import('./component/production-dashboard/production-dashboard.component')
        .then(m => m.ProductionDashboardComponent) },

  { path: 'payment/:orderId', loadComponent: () =>
      import('./component/customer-payment/customer-payment.component')
        .then(m => m.CustomerPaymentComponent) },

  { path: 'payment-gateway', loadComponent: () =>
      import('./component/payment-gateway/payment-gateway.component')
        .then(m => m.PaymentGatewayComponent) },

  { path: '**', redirectTo: 'login' }
];
