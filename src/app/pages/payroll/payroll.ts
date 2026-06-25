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
import { PayrollService, PayrollResponseDto, PayrollCreateDto, PayrollSuggestDto } from '@/app/core/services/payroll.service';
import { StaffService, StaffLookupDto } from '@/app/core/services/staff.service';
import { AccountService } from '@/app/core/services/account.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-payroll',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './payroll.html',
    styleUrl: './payroll.scss'
})
export class PayrollPage implements OnInit {
    private readonly svc = inject(PayrollService);
    private readonly staffSvc = inject(StaffService);
    private readonly accountSvc = inject(AccountService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    payslips = signal<PayrollResponseDto[]>([]);
    staffOptions = signal<Option[]>([]);
    private staffLookup: StaffLookupDto[] = [];
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly months: Option[] = ['monthJanuary', 'monthFebruary', 'monthMarch', 'monthApril', 'monthMay', 'monthJune', 'monthJuly', 'monthAugust', 'monthSeptember', 'monthOctober', 'monthNovember', 'monthDecember'].map((m, i) => ({ label: this.t.instant('payroll.' + m), value: i + 1 }));
    readonly years: Option[] = [];
    readonly methods = [
        { label: this.t.instant('payroll.methodCash'), value: 'Cash' },
        { label: this.t.instant('payroll.methodBank'), value: 'Bank' },
        { label: this.t.instant('payroll.methodCard'), value: 'Card' },
        { label: this.t.instant('payroll.methodOnline'), value: 'Online' },
        { label: this.t.instant('payroll.methodOther'), value: 'Other' }
    ];

    dialogVisible = false;
    searchValue = '';
    form: PayrollCreateDto = this.emptyForm();
    payFull = false;
    suggestion = signal<PayrollSuggestDto | null>(null);

    payDialogVisible = false;
    payId = 0;
    payMethod = 'Cash';
    payExpenseId: number | null = null;
    payPaymentId: number | null = null;
    expenseAccounts = signal<Option[]>([]);
    paymentAccounts = signal<Option[]>([]);

    private readonly search$ = new Subject<void>();

    constructor() {
        const y = new Date().getFullYear();
        for (let i = y - 3; i <= y + 1; i++) this.years.push({ label: String(i), value: i });
    }

    ngOnInit() {
        this.ctx.init();
        this.staffSvc.getLookup(false).subscribe({
            next: (list) => {
                this.staffLookup = list;
                this.staffOptions.set(list.map(s => ({ label: `${s.fullName} (${s.staffCode})`, value: s.staffId })));
            },
            error: () => { }
        });
        this.accountSvc.getLookup().subscribe({
            next: (accts) => {
                this.expenseAccounts.set(accts.filter(a => a.accountType === 'Expense').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
                this.paymentAccounts.set(accts.filter(a => a.accountType === 'Asset').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
            },
            error: () => { }
        });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const sortOrder = e.sortOrder === 1 ? 'asc' : e.sortOrder === -1 ? 'desc' : undefined;

        const req: PagedRequest = {
            page, pageSize,
            search: this.searchValue?.trim() || undefined,
            sortField: (e.sortField as string) || undefined,
            sortOrder
        };

        this.svc.getPaged(req).subscribe({
            next: (res) => { this.payslips.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('payroll.toast.error'), detail: this.t.instant('payroll.toast.failedLoad') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        const now = new Date();
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.form.periodMonth = now.getMonth() + 1;
        this.form.periodYear = now.getFullYear();
        this.payFull = false;
        this.suggestion.set(null);
        this.dialogVisible = true;
    }

    onStaffChange() {
        const s = this.staffLookup.find(x => x.staffId === this.form.staffId);
        if (s) this.form.basicSalary = s.salary;
        this.recompute();
    }

    // Pull absent/short deductions and overtime pay from that month's attendance.
    recompute() {
        if (!this.form.staffId || !this.form.periodMonth || !this.form.periodYear) return;
        if (this.payFull) {
            this.suggestion.set(null);
            this.form.deductions = 0;
            return;
        }
        this.svc.suggest(this.form.staffId, this.form.periodYear, this.form.periodMonth).subscribe({
            next: (s) => {
                this.suggestion.set(s);
                this.form.deductions = s.suggestedDeduction;
                this.form.allowances = s.suggestedOvertimePay;
            },
            error: () => { }
        });
    }

    get netPreview(): number {
        return (this.form.basicSalary || 0) + (this.form.allowances || 0) + (this.form.bonus || 0) - (this.form.deductions || 0);
    }

    canSave(): boolean {
        return !!(this.form.staffId && this.form.periodMonth && this.form.periodYear);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.svc.create(this.form).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('payroll.toast.success'), detail: this.t.instant('payroll.toast.generated') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('payroll.toast.error'), detail: err?.error?.message || this.t.instant('payroll.toast.failed') }); }
        });
    }

    openPay(p: PayrollResponseDto) {
        this.payId = p.payrollId;
        this.payMethod = 'Cash';
        this.payExpenseId = null;
        this.payPaymentId = null;
        this.payDialogVisible = true;
    }

    savePay() {
        this.saving.set(true);
        this.svc.pay(this.payId, this.payMethod, this.payExpenseId, this.payPaymentId).subscribe({
            next: () => { this.saving.set(false); this.payDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('payroll.toast.paid'), detail: this.t.instant('payroll.toast.markedPaid') }); this.refresh(); },
            error: () => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('payroll.toast.error'), detail: this.t.instant('payroll.toast.failed') }); }
        });
    }

    confirmDelete(p: PayrollResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('payroll.confirm.deleteMessage'),
            header: this.t.instant('payroll.confirm.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(p.payrollId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('payroll.toast.deleted'), detail: this.t.instant('payroll.toast.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('payroll.toast.error'), detail: this.t.instant('payroll.toast.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    monthName(m: number): string { return this.months.find(x => x.value === m)?.label ?? String(m); }

    private emptyForm(): PayrollCreateDto {
        return { companyId: 0, branchId: null, staffId: 0, periodMonth: 1, periodYear: new Date().getFullYear(), basicSalary: 0, allowances: 0, deductions: 0, bonus: 0, notes: '' };
    }
}
