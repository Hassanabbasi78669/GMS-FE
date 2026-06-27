import { Routes } from '@angular/router';
import { authGuard } from '@/app/core/guards/auth.guard';
import { adminGuard, portalGuard, superAdminGuard } from '@/app/core/guards/role.guard';
import { AppLayout } from './app/layout/component/app.layout';
import { Dashboard } from './app/pages/dashboard/dashboard';
import { Documentation } from './app/pages/documentation/documentation';
import { Landing } from './app/pages/landing/landing';
import { Notfound } from './app/pages/notfound/notfound';

export const appRoutes: Routes = [
    {
        path: '',
        component: AppLayout,
        canActivate: [authGuard, adminGuard],
        children: [
            { path: '', component: Dashboard },
            { path: 'uikit', loadChildren: () => import('./app/pages/uikit/uikit.routes') },
            { path: 'documentation', component: Documentation },
            { path: 'pages', loadChildren: () => import('./app/pages/pages.routes') },
            { path: 'company', loadComponent: () => import('./app/pages/company/company').then(m => m.CompanyPage) },
            { path: 'branch', loadComponent: () => import('./app/pages/branch/branch').then(m => m.BranchPage) },
            { path: 'roles', loadComponent: () => import('./app/pages/roles/roles').then(m => m.RolesPage) },
            { path: 'users', loadComponent: () => import('./app/pages/users/users').then(m => m.UsersPage) },
            { path: 'plans', loadComponent: () => import('./app/pages/plans/plans').then(m => m.PlansPage) },
            { path: 'features', loadComponent: () => import('./app/pages/features/features').then(m => m.FeaturesPage) },
            { path: 'members', loadComponent: () => import('./app/pages/members/members').then(m => m.MembersPage) },
            { path: 'members/:id', loadComponent: () => import('./app/pages/members/member-detail').then(m => m.MemberDetailPage) },
            { path: 'fees', loadComponent: () => import('./app/pages/fees/fees').then(m => m.FeesPage) },
            { path: 'member-attendance', loadComponent: () => import('./app/pages/member-attendance/member-attendance').then(m => m.MemberAttendancePage) },
            { path: 'online-payments', loadComponent: () => import('./app/pages/online-payments/online-payments').then(m => m.OnlinePaymentsPage) },
            { path: 'expiring', loadComponent: () => import('./app/pages/expiring/expiring').then(m => m.ExpiringPage) },
            { path: 'member-calendar', loadComponent: () => import('./app/pages/member-attendance/member-calendar').then(m => m.MemberCalendarPage) },
            { path: 'staff-calendar', loadComponent: () => import('./app/pages/staff/staff-calendar').then(m => m.StaffCalendarPage) },
            { path: 'classes', loadComponent: () => import('./app/pages/classes/classes').then(m => m.ClassesPage) },
            { path: 'schedule', loadComponent: () => import('./app/pages/classes/schedule').then(m => m.SchedulePage) },
            { path: 'credit-notes', loadComponent: () => import('./app/pages/credit-notes/credit-notes').then(m => m.CreditNotesPage) },
            { path: 'billing', loadComponent: () => import('./app/pages/billing/billing').then(m => m.BillingPage) },
            { path: 'waivers', loadComponent: () => import('./app/pages/waivers/waivers').then(m => m.WaiversPage) },
            { path: 'loyalty', loadComponent: () => import('./app/pages/loyalty/loyalty').then(m => m.LoyaltyPage) },
            { path: 'gift-cards', loadComponent: () => import('./app/pages/gift-cards/gift-cards').then(m => m.GiftCardsPage) },
            { path: 'subscription', loadComponent: () => import('./app/pages/subscription/subscription').then(m => m.SubscriptionPage) },
            { path: 'tenants', canActivate: [superAdminGuard], loadComponent: () => import('./app/pages/tenants/tenants').then(m => m.TenantsPage) },
            { path: 'devices', loadComponent: () => import('./app/pages/devices/devices').then(m => m.DevicesPage) },
            { path: 'punch-logs', loadComponent: () => import('./app/pages/devices/punch-logs').then(m => m.PunchLogsPage) },
            { path: 'items', loadComponent: () => import('./app/pages/items/items').then(m => m.ItemsPage) },
            { path: 'stock', loadComponent: () => import('./app/pages/stock/stock').then(m => m.StockPage) },
            { path: 'assets', loadComponent: () => import('./app/pages/assets/assets').then(m => m.AssetsPage) },
            { path: 'pos', loadComponent: () => import('./app/pages/pos/pos').then(m => m.PosPage) },
            { path: 'sales', loadComponent: () => import('./app/pages/sales-history/sales-history').then(m => m.SalesHistoryPage) },
            { path: 'lockers', loadComponent: () => import('./app/pages/lockers/lockers').then(m => m.LockersPage) },
            { path: 'reports', loadComponent: () => import('./app/pages/reports/reports').then(m => m.ReportsPage) },
            { path: 'audit', loadComponent: () => import('./app/pages/audit/audit').then(m => m.AuditPage) },
            { path: 'diet', loadComponent: () => import('./app/pages/diet/diet').then(m => m.DietPage) },
            { path: 'modules', loadComponent: () => import('./app/pages/modules/module-access').then(m => m.ModuleAccessPage) },
            { path: 'payment-gateways', loadComponent: () => import('./app/pages/payment-gateways/payment-gateways').then(m => m.PaymentGatewaysPage) },
            { path: 'staff', loadComponent: () => import('./app/pages/staff/staff').then(m => m.StaffPage), data: { trainersOnly: false } },
            { path: 'staff/:id', loadComponent: () => import('./app/pages/staff/staff-detail').then(m => m.StaffDetailPage) },
            { path: 'trainers', loadComponent: () => import('./app/pages/staff/staff').then(m => m.StaffPage), data: { trainersOnly: true } },
            { path: 'promotions', loadComponent: () => import('./app/pages/promotions/promotions').then(m => m.PromotionsPage) },
            { path: 'leaves', loadComponent: () => import('./app/pages/leaves/leaves').then(m => m.LeavesPage) },
            { path: 'payroll', loadComponent: () => import('./app/pages/payroll/payroll').then(m => m.PayrollPage) },
            { path: 'shifts', loadComponent: () => import('./app/pages/shifts/shifts').then(m => m.ShiftsPage) },
            { path: 'roster', loadComponent: () => import('./app/pages/roster/roster').then(m => m.RosterPage) },
            { path: 'attendance', loadComponent: () => import('./app/pages/attendance/attendance').then(m => m.AttendancePage) },
            { path: 'accounts', loadComponent: () => import('./app/pages/accounts/accounts').then(m => m.AccountsPage) },
            { path: 'journal', loadComponent: () => import('./app/pages/journal/journal').then(m => m.JournalPage) },
            { path: 'ledger', loadComponent: () => import('./app/pages/ledger/ledger').then(m => m.LedgerPage) }

        ]
    },
    {
        path: 'portal',
        loadComponent: () => import('./app/portal/portal-layout').then(m => m.PortalLayout),
        canActivate: [authGuard, portalGuard],
        children: [
            { path: 'staff', loadComponent: () => import('./app/portal/staff/staff-portal').then(m => m.StaffPortal) },
            { path: 'member', loadComponent: () => import('./app/portal/member/member-portal').then(m => m.MemberPortal) },
            { path: '', redirectTo: 'member', pathMatch: 'full' }
        ]
    },
    { path: 'landing', component: Landing },
    { path: 'join/:companyId', loadComponent: () => import('./app/pages/public-signup/public-signup').then(m => m.PublicSignupPage) },
    { path: 'get-started', loadComponent: () => import('./app/pages/tenant-signup/tenant-signup').then(m => m.TenantSignupPage) },
    { path: 'notfound', component: Notfound },
    { path: 'auth', loadChildren: () => import('./app/pages/auth/auth.routes') },
    { path: '**', redirectTo: '/notfound' }
];