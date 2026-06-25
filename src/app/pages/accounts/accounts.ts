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
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { AccountService, AccountResponseDto, AccountCreateDto, AccountUpdateDto } from '@/app/core/services/account.service';
import { CompanyService } from '@/app/core/services/company.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-accounts',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './accounts.html',
    styleUrl: './accounts.scss'
})
export class AccountsPage implements OnInit {
    private readonly svc = inject(AccountService);
    private readonly companySvc = inject(CompanyService);
    private readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    accounts = signal<AccountResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 25;
    readonly accountTypes = ['Asset', 'Liability', 'Equity', 'Income', 'Expense'].map(t => ({ label: t, value: t }));

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: AccountCreateDto = this.emptyForm();

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.companySvc.getAll().subscribe({ next: (d) => this.companyOptions.set(d.map(c => ({ label: c.companyName, value: c.companyId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.accounts.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('accounts.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    onTypeChange() {
        this.form.normalBalance = (this.form.accountType === 'Asset' || this.form.accountType === 'Expense') ? 'Debit' : 'Credit';
    }

    openNew() {
        this.form = this.emptyForm();
        const opts = this.companyOptions();
        this.form.companyId = this.ctx.activeCompanyId() ?? (opts.length === 1 ? opts[0].value : 0);
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editAccount(a: AccountResponseDto) {
        this.selectedId = a.accountId;
        this.form = { ...a };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean { return !!(this.form.companyId && this.form.accountCode && this.form.accountName && this.form.accountType); }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const obs = this.isEditing
            ? this.svc.update({ ...this.form, accountId: this.selectedId } as AccountUpdateDto)
            : this.svc.create(this.form);
        obs.subscribe({
            next: () => {
                this.saving.set(false); this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.isEditing ? this.t.instant('accounts.updated') : this.t.instant('accounts.created') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    confirmDelete(a: AccountResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('accounts.deleteConfirm', { name: `${a.accountCode} — ${a.accountName}` }),
            header: this.t.instant('common.confirmDelete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(a.accountId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('accounts.deleted') }); this.refresh(); },
                    error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.deleteFailed') })
                });
            }
        });
    }

    private refresh() { const dt = this.dt(); dt.onLazyLoad.emit(dt.createLazyLoadMetadata()); }

    typeSeverity(t: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (t) {
            case 'Asset': return 'info';
            case 'Liability': return 'warn';
            case 'Equity': return 'secondary';
            case 'Income': return 'success';
            case 'Expense': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyForm(): AccountCreateDto {
        return { companyId: 0, accountCode: '', accountName: '', accountType: 'Asset', normalBalance: 'Debit', parentAccountId: null, description: '', isActive: true };
    }
}
