import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { ReportService, ReportSummaryDto, SaleReportDto, PaymentReportDto, InventoryReportDto } from '@/app/core/services/report.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface TabDef { key: string; label: string; icon: string; }

@Component({
    selector: 'app-reports',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, InputTextModule, SelectModule, CheckboxModule,
        TableModule, TagModule, IconFieldModule, InputIconModule, ToastModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService],
    templateUrl: './reports.html',
    styleUrl: './reports.scss'
})
export class ReportsPage implements OnInit {
    private readonly t = inject(TranslateService);
    private readonly svc = inject(ReportService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);

    readonly tabs: TabDef[] = [
        { key: 'overview', label: this.t.instant('reports.tabOverview'), icon: 'pi pi-chart-pie' },
        { key: 'sales', label: this.t.instant('reports.tabSales'), icon: 'pi pi-shopping-cart' },
        { key: 'payments', label: this.t.instant('reports.tabPayments'), icon: 'pi pi-wallet' },
        { key: 'inventory', label: this.t.instant('reports.tabInventory'), icon: 'pi pi-box' }
    ];
    activeTab = signal('overview');

    readonly rows = 10;
    private monthStart = '';
    private todayStr = '';

    // ----- Overview -----
    summary = signal<ReportSummaryDto | null>(null);
    sumLoading = signal(false);
    ovFrom = ''; ovTo = '';

    // ----- Sales -----
    private readonly salesDt = viewChild<Table>('salesDt');
    sales = signal<SaleReportDto[]>([]); salesTotal = signal(0); salesLoading = signal(false);
    salesFrom = ''; salesTo = ''; salesCustomer = ''; salesMode = ''; salesSearch = '';
    readonly customerTypes = [{ label: this.t.instant('reports.allBuyers'), value: '' }, { label: this.t.instant('reports.member'), value: 'Member' }, { label: this.t.instant('reports.staff'), value: 'Staff' }, { label: this.t.instant('reports.walkIn'), value: 'WalkIn' }];
    readonly saleModes = [{ label: this.t.instant('common.all'), value: '' }, { label: this.t.instant('reports.payNow'), value: 'Immediate' }, { label: this.t.instant('reports.dues'), value: 'Dues' }];

    // ----- Payments -----
    private readonly payDt = viewChild<Table>('payDt');
    payments = signal<PaymentReportDto[]>([]); payTotal = signal(0); payLoading = signal(false);
    payFrom = ''; payTo = ''; payType = ''; payMethod = ''; paySearch = '';
    readonly payTypes = [{ label: this.t.instant('reports.allTypes'), value: '' }, { label: this.t.instant('reports.membership'), value: 'Membership' }, { label: this.t.instant('reports.registration'), value: 'Registration' }, { label: this.t.instant('reports.misc'), value: 'Misc' }, { label: this.t.instant('reports.refund'), value: 'Refund' }];
    readonly methods = [{ label: this.t.instant('reports.allMethods'), value: '' }, { label: this.t.instant('reports.cash'), value: 'Cash' }, { label: this.t.instant('reports.card'), value: 'Card' }, { label: this.t.instant('reports.bank'), value: 'Bank' }, { label: this.t.instant('reports.online'), value: 'Online' }, { label: this.t.instant('reports.other'), value: 'Other' }];

    // ----- Inventory -----
    private readonly invDt = viewChild<Table>('invDt');
    inventory = signal<InventoryReportDto[]>([]); invTotal = signal(0); invLoading = signal(false);
    invType = ''; invCategory = ''; invLowOnly = false; invSearch = '';
    readonly itemTypes = [{ label: this.t.instant('reports.allTypes'), value: '' }, { label: this.t.instant('reports.sellable'), value: 'Sellable' }, { label: this.t.instant('reports.asset'), value: 'Asset' }];

    ngOnInit() {
        this.ctx.init();
        const now = new Date();
        this.monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
        this.todayStr = now.toISOString().slice(0, 10);
        this.ovFrom = this.salesFrom = this.payFrom = this.monthStart;
        this.ovTo = this.salesTo = this.payTo = this.todayStr;
        this.runOverview();
    }

    private req(e: TableLazyLoadEvent, search: string): PagedRequest {
        const pageSize = e.rows ?? this.rows;
        return { page: Math.floor((e.first ?? 0) / pageSize) + 1, pageSize, search: search?.trim() || undefined };
    }

    // Overview
    runOverview() {
        this.sumLoading.set(true);
        this.svc.getSummary(this.ovFrom || undefined, this.ovTo || undefined).subscribe({
            next: (s) => { this.summary.set(s); this.sumLoading.set(false); },
            error: () => { this.sumLoading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('reports.loadFailed') }); }
        });
    }

    // Sales
    loadSales(e: TableLazyLoadEvent) {
        this.salesLoading.set(true);
        this.svc.getSales(this.req(e, this.salesSearch), { from: this.salesFrom || undefined, to: this.salesTo || undefined, customerType: this.salesCustomer || undefined, paymentMode: this.salesMode || undefined })
            .subscribe({ next: (r) => { this.sales.set(r.data); this.salesTotal.set(r.totalRecords); this.salesLoading.set(false); }, error: () => this.salesLoading.set(false) });
    }
    filterSales() { this.salesDt()?.reset(); }

    // Payments
    loadPayments(e: TableLazyLoadEvent) {
        this.payLoading.set(true);
        this.svc.getPayments(this.req(e, this.paySearch), { from: this.payFrom || undefined, to: this.payTo || undefined, paymentType: this.payType || undefined, method: this.payMethod || undefined })
            .subscribe({ next: (r) => { this.payments.set(r.data); this.payTotal.set(r.totalRecords); this.payLoading.set(false); }, error: () => this.payLoading.set(false) });
    }
    filterPayments() { this.payDt()?.reset(); }

    // Inventory
    loadInventory(e: TableLazyLoadEvent) {
        this.invLoading.set(true);
        this.svc.getInventory(this.req(e, this.invSearch), { itemType: this.invType || undefined, category: this.invCategory || undefined, lowStockOnly: this.invLowOnly ? 'true' : undefined })
            .subscribe({ next: (r) => { this.inventory.set(r.data); this.invTotal.set(r.totalRecords); this.invLoading.set(false); }, error: () => this.invLoading.set(false) });
    }
    filterInventory() { this.invDt()?.reset(); }

    typeSeverity(t: string): 'success' | 'info' | 'secondary' { return t === 'Member' ? 'success' : t === 'Staff' ? 'info' : 'secondary'; }
}
