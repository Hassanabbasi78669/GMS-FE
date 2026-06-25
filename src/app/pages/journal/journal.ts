import { Component, OnInit, inject, signal, viewChild, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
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
import { JournalService, JournalResponseDto, JournalCreateDto, JournalLineDto } from '@/app/core/services/journal.service';
import { AccountService } from '@/app/core/services/account.service';
import { CompanyService } from '@/app/core/services/company.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-journal',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './journal.html',
    styleUrl: './journal.scss'
})
export class JournalPage implements OnInit {
    private readonly svc = inject(JournalService);
    private readonly accountSvc = inject(AccountService);
    private readonly companySvc = inject(CompanyService);
    private readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    journals = signal<JournalResponseDto[]>([]);
    accountOptions = signal<Option[]>([]);
    companyOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 15;

    dialogVisible = false;
    searchValue = '';

    companyId = 0;
    entryDate = '';
    reference = '';
    description = '';
    lines = signal<JournalLineDto[]>([]);

    viewVisible = false;
    viewEntry = signal<JournalResponseDto | null>(null);

    readonly totalDebit = computed(() => this.lines().reduce((s, l) => s + (+l.debit || 0), 0));
    readonly totalCredit = computed(() => this.lines().reduce((s, l) => s + (+l.credit || 0), 0));
    readonly balanced = computed(() => this.totalDebit() > 0 && Math.round(this.totalDebit() * 100) === Math.round(this.totalCredit() * 100));

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.accountSvc.getLookup().subscribe({ next: (a) => this.accountOptions.set(a.map(x => ({ label: `${x.accountCode} — ${x.accountName}`, value: x.accountId }))), error: () => { } });
        this.companySvc.getAll().subscribe({ next: (c) => this.companyOptions.set(c.map(x => ({ label: x.companyName, value: x.companyId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.journals.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('journal.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        const opts = this.companyOptions();
        this.companyId = this.ctx.activeCompanyId() ?? (opts.length === 1 ? opts[0].value : 0);
        this.entryDate = new Date().toISOString().slice(0, 10);
        this.reference = '';
        this.description = '';
        this.lines.set([{ accountId: 0, debit: 0, credit: 0, lineDescription: '' }, { accountId: 0, debit: 0, credit: 0, lineDescription: '' }]);
        this.dialogVisible = true;
    }

    addLine() { this.lines.update(l => [...l, { accountId: 0, debit: 0, credit: 0, lineDescription: '' }]); }
    removeLine(i: number) { this.lines.update(l => l.filter((_, idx) => idx !== i)); }
    onDebit(i: number) { this.lines.update(l => l.map((x, idx) => idx === i && (+x.debit) ? { ...x, credit: 0 } : x)); }
    onCredit(i: number) { this.lines.update(l => l.map((x, idx) => idx === i && (+x.credit) ? { ...x, debit: 0 } : x)); }

    canSave(): boolean {
        return !!this.companyId && !!this.entryDate && this.balanced() &&
            this.lines().filter(l => (+l.debit || +l.credit) && l.accountId).length >= 2;
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const dto: JournalCreateDto = {
            companyId: this.companyId,
            branchId: this.ctx.activeBranchId(),
            entryDate: this.entryDate,
            reference: this.reference || undefined,
            description: this.description || undefined,
            source: 'Manual',
            lines: this.lines().filter(l => l.accountId && (+l.debit || +l.credit))
        };
        this.svc.create(dto).subscribe({
            next: () => {
                this.saving.set(false); this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('journal.posted'), detail: this.t.instant('journal.postedDetail') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    view(j: JournalResponseDto) {
        this.svc.getById(j.journalId).subscribe({ next: (full) => { this.viewEntry.set(full); this.viewVisible = true; }, error: () => { } });
    }

    confirmDelete(j: JournalResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('journal.voidConfirm', { ref: j.reference || ('#' + j.journalId) }),
            header: this.t.instant('journal.voidEntry'), icon: 'pi pi-ban', acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(j.journalId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('journal.voided'), detail: this.t.instant('journal.voidedDetail') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.failed') })
                });
            }
        });
    }

    private refresh() { const dt = this.dt(); dt.onLazyLoad.emit(dt.createLazyLoadMetadata()); }
}
