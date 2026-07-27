import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AppMenuitem } from './app.menuitem';
import { ModuleService, ModuleResponseDto } from '@/app/core/services/module.service';
import { ContextService } from '@/app/core/services/context.service';
import { CurrencyContextService } from '@/app/core/services/currency-context.service';
import { AuthService } from '@/app/core/services/auth.service';

// A menu leaf optionally maps to a system module (by name). Leaves with no
// moduleName (e.g. Dashboard, admin tools) are always shown.
interface MenuNode extends MenuItem {
    moduleName?: string;
    path?: string;
    items?: MenuNode[];
    superAdminOnly?: boolean;   // platform owner only (e.g. Tenants console)
}

@Component({
    selector: 'app-menu',
    standalone: true,
    imports: [CommonModule, AppMenuitem, RouterModule],
    template: `<ul class="layout-menu">
        @for (item of model; track item.label) {
            @if (!item.separator) {
                <li app-menuitem [item]="item" [root]="true"></li>
            } @else {
                <li class="menu-separator"></li>
            }
        }
    </ul> `,
})
export class AppMenu implements OnInit {
    private readonly moduleSvc = inject(ModuleService);
    private readonly ctx = inject(ContextService);
    private readonly currencyCtx = inject(CurrencyContextService);
    private readonly auth = inject(AuthService);

    model: MenuItem[] = [];
    private fullModel: MenuNode[] = [];
    private readonly disabled = signal<Set<string>>(new Set<string>());

    constructor() {
        this.ctx.init();
        this.currencyCtx.init();

        // Reload the enabled modules whenever the active company/branch changes.
        effect(() => {
            const company = this.ctx.activeCompanyId() ?? this.singleCompanyId();
            const branch = this.ctx.activeBranchId();
            this.loadDisabled(company, branch);
        });

        // Rebuild the visible menu when the disabled set changes.
        effect(() => {
            this.model = this.applyFilter(this.disabled());
        });
    }

    ngOnInit() {
        this.fullModel = this.buildModel();
        this.model = this.applyFilter(this.disabled());
    }

    /** If the user can access exactly one company, scope the menu to it even in global view. */
    private singleCompanyId(): number | null {
        const cs = this.ctx.companies();
        return cs.length === 1 ? cs[0].value : null;
    }

    private loadDisabled(companyId: number | null, branchId: number | null) {
        const apply = (mods: ModuleResponseDto[]) =>
            this.disabled.set(new Set(mods.filter(m => !m.isAssigned).map(m => this.norm(m.moduleName))));

        if (branchId) {
            this.moduleSvc.getForBranch(branchId).subscribe({ next: apply, error: () => this.disabled.set(new Set()) });
        } else if (companyId) {
            this.moduleSvc.getForCompany(companyId).subscribe({ next: apply, error: () => this.disabled.set(new Set()) });
        } else {
            this.disabled.set(new Set()); // global view → show everything the user can access
        }
    }

    private norm(s: string): string {
        return (s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '').replace(/s$/, '');
    }

    private applyFilter(disabled: Set<string>): MenuItem[] {
        const isSuper = this.auth.isSuperAdmin();
        const keep = (leaf: MenuNode) =>
            (!leaf.moduleName || !disabled.has(this.norm(leaf.moduleName))) &&
            (!leaf.superAdminOnly || isSuper);
        return this.fullModel
            .map(section => ({
                ...section,
                items: (section.items ?? [])
                    .map(node => {
                        // Collapsible parent group → filter its leaves, drop if empty.
                        if (node.items && node.items.length) {
                            const kids = node.items.filter(keep);
                            return kids.length ? { ...node, items: kids } : null;
                        }
                        // Direct leaf (e.g. Dashboard).
                        return keep(node) ? node : null;
                    })
                    .filter((n): n is MenuNode => n !== null)
            }))
            .filter(section => !!section.separator || (section.items && section.items.length > 0)) as MenuItem[];
    }

    private buildModel(): MenuNode[] {
        // One section hosting collapsible parent groups. Each group has a unique
        // `path` so it expands on click and auto-opens when a child route is active.
        // Labels are i18n keys (resolved by the `translate` pipe in app.menuitem).
        return [
            {
                label: 'menu.menu',
                items: [
                    { label: 'menu.dashboard', icon: 'pi pi-fw pi-home', routerLink: ['/'] },
                    {
                        label: 'menu.administration', icon: 'pi pi-fw pi-cog', path: 'administration',
                        items: [
                            { label: 'menu.companies', icon: 'pi pi-fw pi-building', routerLink: ['/company'], moduleName: 'Company' },
                            { label: 'menu.branches', icon: 'pi pi-fw pi-map-marker', routerLink: ['/branch'], moduleName: 'Branch' },
                            { label: 'menu.roles', icon: 'pi pi-fw pi-shield', routerLink: ['/roles'], moduleName: 'Roles' },
                            { label: 'menu.users', icon: 'pi pi-fw pi-users', routerLink: ['/users'], moduleName: 'Users' },
                            { label: 'menu.moduleAccess', icon: 'pi pi-fw pi-th-large', routerLink: ['/modules'] },
                            { label: 'menu.paymentGateways', icon: 'pi pi-fw pi-credit-card', routerLink: ['/payment-gateways'] },
                            { label: 'menu.subscription', icon: 'pi pi-fw pi-star', routerLink: ['/subscription'] },
                            { label: 'menu.tenants', icon: 'pi pi-fw pi-building', routerLink: ['/tenants'], superAdminOnly: true },
                        ]
                    },
                    {
                        label: 'menu.members', icon: 'pi pi-fw pi-id-card', path: 'members',
                        items: [
                            { label: 'menu.members', icon: 'pi pi-fw pi-id-card', routerLink: ['/members'], moduleName: 'Members' },
                            { label: 'menu.expiringMemberships', icon: 'pi pi-fw pi-clock', routerLink: ['/expiring'], moduleName: 'Members' },
                            { label: 'menu.retention', icon: 'pi pi-fw pi-heart-fill', routerLink: ['/retention'], moduleName: 'Members' },
                            { label: 'menu.membershipPlans', icon: 'pi pi-fw pi-tags', routerLink: ['/plans'], moduleName: 'Membership Plans' },
                            { label: 'menu.planFeatures', icon: 'pi pi-fw pi-list-check', routerLink: ['/features'] },
                            { label: 'menu.promotions', icon: 'pi pi-fw pi-percentage', routerLink: ['/promotions'], moduleName: 'Promotions' },
                            { label: 'menu.classTypes', icon: 'pi pi-fw pi-bookmark', routerLink: ['/classes'], moduleName: 'Classes' },
                            { label: 'menu.classSchedule', icon: 'pi pi-fw pi-calendar-plus', routerLink: ['/schedule'], moduleName: 'Classes' },
                            { label: 'menu.feeManagement', icon: 'pi pi-fw pi-money-bill', routerLink: ['/fees'], moduleName: 'Fee Management' },
                            { label: 'menu.attendance', icon: 'pi pi-fw pi-calendar-clock', routerLink: ['/member-attendance'], moduleName: 'Member Attendance' },
                            { label: 'menu.checkinCalendar', icon: 'pi pi-fw pi-calendar', routerLink: ['/member-calendar'], moduleName: 'Member Attendance' },
                            { label: 'menu.onlinePayments', icon: 'pi pi-fw pi-credit-card', routerLink: ['/online-payments'], moduleName: 'Fee Management' },
                            { label: 'menu.creditNotes', icon: 'pi pi-fw pi-ticket', routerLink: ['/credit-notes'], moduleName: 'Fee Management' },
                            { label: 'menu.autoRenewals', icon: 'pi pi-fw pi-sync', routerLink: ['/billing'], moduleName: 'Fee Management' },
                            { label: 'menu.waivers', icon: 'pi pi-fw pi-file-edit', routerLink: ['/waivers'], moduleName: 'Members' },
                            { label: 'menu.loyalty', icon: 'pi pi-fw pi-star', routerLink: ['/loyalty'], moduleName: 'Members' },
                            { label: 'menu.giftCards', icon: 'pi pi-fw pi-gift', routerLink: ['/gift-cards'], moduleName: 'Members' },
                        ]
                    },
                    {
                        label: 'menu.staffManagement', icon: 'pi pi-fw pi-briefcase', path: 'staff',
                        items: [
                            { label: 'menu.staff', icon: 'pi pi-fw pi-briefcase', routerLink: ['/staff'], moduleName: 'Staff' },
                            { label: 'menu.trainers', icon: 'pi pi-fw pi-bolt', routerLink: ['/trainers'], moduleName: 'Trainers' },
                            { label: 'menu.shifts', icon: 'pi pi-fw pi-clock', routerLink: ['/shifts'], moduleName: 'Shifts' },
                            { label: 'menu.roster', icon: 'pi pi-fw pi-calendar', routerLink: ['/roster'], moduleName: 'Roster' },
                            { label: 'menu.attendance', icon: 'pi pi-fw pi-calendar-clock', routerLink: ['/attendance'], moduleName: 'Attendance' },
                            { label: 'menu.checkinCalendar', icon: 'pi pi-fw pi-calendar', routerLink: ['/staff-calendar'], moduleName: 'Attendance' },
                            { label: 'menu.leaves', icon: 'pi pi-fw pi-calendar-minus', routerLink: ['/leaves'], moduleName: 'Leave Management' },
                            { label: 'menu.payroll', icon: 'pi pi-fw pi-wallet', routerLink: ['/payroll'], moduleName: 'Payroll' },
                        ]
                    },
                    {
                        label: 'menu.operations', icon: 'pi pi-fw pi-box', path: 'operations',
                        items: [
                            { label: 'menu.tuckShop', icon: 'pi pi-fw pi-shopping-cart', routerLink: ['/shop'], moduleName: 'Tuck Shop' },
                            { label: 'menu.equipment', icon: 'pi pi-fw pi-cog', routerLink: ['/equipment'], moduleName: 'Equipment' },
                            { label: 'menu.lockers', icon: 'pi pi-fw pi-lock', routerLink: ['/lockers'], moduleName: 'Lockers' },
                            { label: 'menu.diet', icon: 'pi pi-fw pi-heart', routerLink: ['/diet'], moduleName: 'Diet & Nutrition' },
                        ]
                    },
                    {
                        label: 'menu.inventory', icon: 'pi pi-fw pi-box', path: 'inventory',
                        items: [
                            { label: 'menu.items', icon: 'pi pi-fw pi-tag', routerLink: ['/items'], moduleName: 'Inventory' },
                            { label: 'menu.stock', icon: 'pi pi-fw pi-database', routerLink: ['/stock'], moduleName: 'Inventory' },
                            { label: 'menu.assets', icon: 'pi pi-fw pi-wrench', routerLink: ['/assets'], moduleName: 'Inventory' },
                        ]
                    },
                    {
                        label: 'menu.pos', icon: 'pi pi-fw pi-shopping-cart', path: 'pos',
                        items: [
                            { label: 'menu.newSale', icon: 'pi pi-fw pi-shopping-cart', routerLink: ['/pos'], moduleName: 'Point of Sale' },
                            { label: 'menu.salesHistory', icon: 'pi pi-fw pi-history', routerLink: ['/sales'], moduleName: 'Point of Sale' },
                        ]
                    },
                    {
                        label: 'menu.accessControl', icon: 'pi pi-fw pi-server', path: 'access',
                        items: [
                            { label: 'menu.biometricDevices', icon: 'pi pi-fw pi-server', routerLink: ['/devices'], moduleName: 'Devices' },
                            { label: 'menu.punchLogs', icon: 'pi pi-fw pi-list', routerLink: ['/punch-logs'], moduleName: 'Devices' },
                        ]
                    },
                    {
                        label: 'menu.accounting', icon: 'pi pi-fw pi-calculator', path: 'accounting',
                        items: [
                            { label: 'menu.chartOfAccounts', icon: 'pi pi-fw pi-sitemap', routerLink: ['/accounts'], moduleName: 'Chart of Accounts' },
                            { label: 'menu.journalEntries', icon: 'pi pi-fw pi-book', routerLink: ['/journal'], moduleName: 'Journal' },
                            { label: 'menu.generalLedger', icon: 'pi pi-fw pi-list', routerLink: ['/ledger'], moduleName: 'Ledger' },
                        ]
                    },
                    {
                        label: 'menu.reports', icon: 'pi pi-fw pi-chart-bar', path: 'reports',
                        items: [
                            { label: 'menu.reports', icon: 'pi pi-fw pi-chart-bar', routerLink: ['/reports'], moduleName: 'Reports' },
                            { label: 'menu.auditLogs', icon: 'pi pi-fw pi-list', routerLink: ['/audit'], moduleName: 'Audit Logs' },
                        ]
                    }
                ]
            }
        ];
    }
}
