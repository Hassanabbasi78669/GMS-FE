import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { AssetService, AssetResponseDto, AssetCreateDto, AssetMaintenanceResponseDto } from '@/app/core/services/asset.service';
import { ItemService } from '@/app/core/services/item.service';
import { AccountService } from '@/app/core/services/account.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-assets',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './assets.html',
    styleUrl: './assets.scss'
})
export class AssetsPage implements OnInit {
    private readonly svc = inject(AssetService);
    private readonly itemSvc = inject(ItemService);
    private readonly accountSvc = inject(AccountService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    assets = signal<AssetResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    itemOptions = signal<Option[]>([]);
    assetAccounts = signal<Option[]>([]);
    expenseAccounts = signal<Option[]>([]);
    allAccounts = signal<Option[]>([]);

    readonly rows = 10;
    readonly statusFilters = [
        { label: this.t.instant('common.all'), value: '' },
        { label: this.t.instant('assets.usable'), value: 'Usable' },
        { label: this.t.instant('assets.unusable'), value: 'Unusable' },
        { label: this.t.instant('assets.underRepair'), value: 'UnderRepair' }
    ];
    statusFilter = '';
    searchValue = '';

    selected: AssetResponseDto | null = null;

    addVisible = false;
    addForm: AssetCreateDto = this.emptyAdd();
    purchaseStr = '';

    unusableVisible = false;
    unusableReason = '';

    repairVisible = false;
    repairForm = { maintenanceType: 'Repair', cost: 0, notes: '', repairsAccountId: null as number | null, creditAccountId: null as number | null };
    readonly repairTypes = [
        { label: this.t.instant('assets.typeRepair'), value: 'Repair' },
        { label: this.t.instant('assets.typeService'), value: 'Service' }
    ];

    maintenanceVisible = false;
    maintenance = signal<AssetMaintenanceResponseDto[]>([]);

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.itemSvc.getLookup('Asset').subscribe({
            next: (list) => this.itemOptions.set(list.map(i => ({ label: `${i.itemName} (${i.itemCode})`, value: i.itemId }))),
            error: () => { }
        });
        this.accountSvc.getLookup().subscribe({
            next: (accts) => {
                this.allAccounts.set(accts.map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
                this.assetAccounts.set(accts.filter(a => a.accountType === 'Asset').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
                this.expenseAccounts.set(accts.filter(a => a.accountType === 'Expense').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
            },
            error: () => { }
        });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, this.statusFilter || undefined).subscribe({
            next: (res) => { this.assets.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('assets.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }
    onFilter() { this.dt().reset(); }

    private gated(): boolean {
        if (this.ctx.isSingleContext()) return true;
        this.msg.add({ severity: 'warn', summary: this.t.instant('assets.selectContext'), detail: this.t.instant('assets.selectContextDetail') });
        return false;
    }

    openAdd() {
        if (!this.gated()) return;
        this.addForm = this.emptyAdd();
        this.addForm.companyId = this.ctx.activeCompanyId()!;
        this.addForm.branchId = this.ctx.activeBranchId();
        this.purchaseStr = new Date().toISOString().slice(0, 10);
        this.addVisible = true;
    }
    canAdd(): boolean { return !!this.addForm.itemId; }
    saveAdd() {
        if (!this.canAdd()) return;
        this.saving.set(true);
        this.addForm.purchaseDate = this.purchaseStr || null;
        this.svc.create(this.addForm).subscribe({
            next: () => { this.saving.set(false); this.addVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('assets.added'), detail: this.t.instant('assets.addedDetail') }); this.refresh(); },
            error: this.fail
        });
    }

    openUnusable(a: AssetResponseDto) { if (!this.gated()) return; this.selected = a; this.unusableReason = ''; this.unusableVisible = true; }
    saveUnusable() {
        if (!this.selected) return;
        this.saving.set(true);
        this.svc.markUnusable(this.selected.assetId, this.unusableReason).subscribe({
            next: () => { this.saving.set(false); this.unusableVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.updated'), detail: this.t.instant('assets.markedUnusable') }); this.refresh(); },
            error: this.fail
        });
    }

    markUsable(a: AssetResponseDto) {
        if (!this.gated()) return;
        this.svc.markUsable(a.assetId).subscribe({
            next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.updated'), detail: this.t.instant('assets.backInService') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.failed') })
        });
    }

    openRepair(a: AssetResponseDto) {
        if (!this.gated()) return;
        this.selected = a;
        this.repairForm = { maintenanceType: 'Repair', cost: 0, notes: '', repairsAccountId: null, creditAccountId: null };
        this.repairVisible = true;
    }
    saveRepair() {
        if (!this.selected || this.repairForm.cost < 0) return;
        this.saving.set(true);
        this.svc.addMaintenance({ assetId: this.selected.assetId, ...this.repairForm }).subscribe({
            next: () => { this.saving.set(false); this.repairVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('assets.logged'), detail: this.t.instant('assets.repairLogged') }); this.refresh(); },
            error: this.fail
        });
    }

    openMaintenance(a: AssetResponseDto) {
        this.selected = a;
        this.maintenance.set([]);
        this.maintenanceVisible = true;
        this.svc.getMaintenance(a.assetId).subscribe({ next: (m) => this.maintenance.set(m), error: () => { } });
    }

    confirmDelete(a: AssetResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('assets.deleteConfirm', { name: a.assetTag || a.itemName }),
            header: this.t.instant('assets.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(a.assetId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('assets.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
                });
            }
        });
    }

    private fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.operationFailed') }); };

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Usable': return 'success';
            case 'UnderRepair': return 'warn';
            case 'Unusable': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyAdd(): AssetCreateDto {
        return { companyId: 0, branchId: null, itemId: 0, assetTag: '', purchaseDate: null, purchaseCost: 0, section: '', notes: '', equipmentAccountId: null, creditAccountId: null };
    }
}
