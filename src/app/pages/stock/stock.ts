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
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { StockService, StockItemDto, StockMovementResponseDto } from '@/app/core/services/stock.service';
import { AccountService } from '@/app/core/services/account.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-stock',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService],
    templateUrl: './stock.html',
    styleUrl: './stock.scss'
})
export class StockPage implements OnInit {
    private readonly svc = inject(StockService);
    private readonly accountSvc = inject(AccountService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    items = signal<StockItemDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    assetAccounts = signal<Option[]>([]);
    expenseAccounts = signal<Option[]>([]);
    allAccounts = signal<Option[]>([]);

    readonly rows = 10;
    searchValue = '';

    selected: StockItemDto | null = null;

    // dialogs
    replenishVisible = false;
    writeOffVisible = false;
    adjustVisible = false;
    movementsVisible = false;

    replenishForm = { quantity: 0, unitCost: 0, reference: '', notes: '', inventoryAccountId: null as number | null, creditAccountId: null as number | null };
    writeOffForm = { quantity: 0, notes: '', lossAccountId: null as number | null, inventoryAccountId: null as number | null };
    adjustForm = { countedQuantity: 0, notes: '' };
    movements = signal<StockMovementResponseDto[]>([]);

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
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
        this.svc.getItems(req).subscribe({
            next: (res) => { this.items.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('stock.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    private gated(): boolean {
        if (this.ctx.isSingleContext()) return true;
        this.msg.add({ severity: 'warn', summary: this.t.instant('stock.selectContext'), detail: this.t.instant('stock.selectContextDetail') });
        return false;
    }

    openReplenish(i: StockItemDto) {
        if (!this.gated()) return;
        this.selected = i;
        this.replenishForm = { quantity: 0, unitCost: i.costPrice, reference: '', notes: '', inventoryAccountId: null, creditAccountId: null };
        this.replenishVisible = true;
    }
    openWriteOff(i: StockItemDto) {
        if (!this.gated()) return;
        this.selected = i;
        this.writeOffForm = { quantity: 0, notes: '', lossAccountId: null, inventoryAccountId: null };
        this.writeOffVisible = true;
    }
    openAdjust(i: StockItemDto) {
        if (!this.gated()) return;
        this.selected = i;
        this.adjustForm = { countedQuantity: i.quantityOnHand, notes: '' };
        this.adjustVisible = true;
    }
    openMovements(i: StockItemDto) {
        this.selected = i;
        this.movements.set([]);
        this.movementsVisible = true;
        this.svc.getMovements(i.itemId).subscribe({ next: (res) => this.movements.set(res.data), error: () => { } });
    }

    private companyId() { return this.ctx.activeCompanyId()!; }
    private branchId() { return this.ctx.activeBranchId(); }
    private done(detail: string) {
        this.saving.set(false);
        this.replenishVisible = this.writeOffVisible = this.adjustVisible = false;
        this.msg.add({ severity: 'success', summary: this.t.instant('stock.done'), detail });
        this.refresh();
    }
    private fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.operationFailed') }); };

    saveReplenish() {
        if (!this.selected || this.replenishForm.quantity <= 0) return;
        this.saving.set(true);
        this.svc.replenish({ companyId: this.companyId(), branchId: this.branchId(), itemId: this.selected.itemId, ...this.replenishForm })
            .subscribe({ next: () => this.done(this.t.instant('stock.added')), error: this.fail });
    }
    saveWriteOff() {
        if (!this.selected || this.writeOffForm.quantity <= 0) return;
        this.saving.set(true);
        this.svc.writeOff({ companyId: this.companyId(), branchId: this.branchId(), itemId: this.selected.itemId, ...this.writeOffForm })
            .subscribe({ next: () => this.done(this.t.instant('stock.writtenOff')), error: this.fail });
    }
    saveAdjust() {
        if (!this.selected) return;
        this.saving.set(true);
        this.svc.adjust({ companyId: this.companyId(), branchId: this.branchId(), itemId: this.selected.itemId, ...this.adjustForm })
            .subscribe({ next: () => this.done(this.t.instant('stock.adjusted')), error: this.fail });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    movementSeverity(t: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (t) {
            case 'Purchase': return 'success';
            case 'Sale': return 'info';
            case 'WriteOff': return 'danger';
            case 'Adjustment': return 'warn';
            default: return 'secondary';
        }
    }
}
