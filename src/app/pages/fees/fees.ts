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
import { PaymentService, PaymentResponseDto, PaymentCreateDto, PaymentSummaryDto } from '@/app/core/services/payment.service';
import { MemberService, MemberLookupDto } from '@/app/core/services/member.service';
import { MembershipService } from '@/app/core/services/membership.service';
import { AccountService } from '@/app/core/services/account.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-fees',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './fees.html',
    styleUrl: './fees.scss'
})
export class FeesPage implements OnInit {
    private readonly svc = inject(PaymentService);
    private readonly memberSvc = inject(MemberService);
    private readonly membershipSvc = inject(MembershipService);
    private readonly accountSvc = inject(AccountService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    payments = signal<PaymentResponseDto[]>([]);
    summary = signal<PaymentSummaryDto>({ totalCollected: 0, totalDues: 0, todayCollected: 0, paymentCount: 0 });
    memberOptions = signal<Option[]>([]);
    membershipOptions = signal<Option[]>([]);
    depositAccounts = signal<Option[]>([]);
    incomeAccounts = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    paymentTypes() { return ['Membership', 'Registration', 'Misc', 'Refund'].map(t => ({ label: this.t.instant('fees.type' + t), value: t })); }
    methods() { return ['Cash', 'Card', 'Bank', 'Online', 'Other'].map(m => ({ label: this.t.instant('fees.method' + m), value: m })); }

    dialogVisible = false;
    searchValue = '';
    form: PaymentCreateDto = this.emptyForm();
    payDateStr = '';
    private selectedDue = 0;

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.loadSummary();
        this.loadMembers();
        this.accountSvc.getLookup().subscribe({
            next: (accts) => {
                this.depositAccounts.set(accts.filter(a => a.accountType === 'Asset').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
                this.incomeAccounts.set(accts.filter(a => a.accountType === 'Income').map(a => ({ label: `${a.accountCode} — ${a.accountName}`, value: a.accountId })));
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
            next: (res) => { this.payments.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('fees.error'), detail: this.t.instant('fees.loadError') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    loadSummary() {
        this.svc.getSummary().subscribe({ next: (s) => this.summary.set(s), error: () => { } });
    }

    loadMembers() {
        this.memberSvc.getLookup().subscribe({
            next: (list) => this.memberOptions.set(list.map(m => ({ label: `${m.fullName} (${m.memberCode})${m.totalDue > 0 ? ' • due ' + m.totalDue : ''}`, value: m.memberId }))),
            error: () => { }
        });
    }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.payDateStr = new Date().toISOString().slice(0, 10);
        this.membershipOptions.set([]);
        this.dialogVisible = true;
    }

    onMemberChange() {
        this.form.membershipId = null;
        if (!this.form.memberId) { this.membershipOptions.set([]); return; }
        this.membershipSvc.getByMember(this.form.memberId).subscribe({
            next: (list) => this.membershipOptions.set(
                list.map(ms => ({ label: `${ms.planName} • due ${ms.dueAmount}`, value: ms.membershipId }))
            ),
            error: () => this.membershipOptions.set([])
        });
    }

    onMembershipChange() {
        // Prefill amount with the membership's outstanding due.
        const label = this.membershipOptions().find(o => o.value === this.form.membershipId)?.label ?? '';
        const m = label.match(/due\s([\d.]+)/);
        this.selectedDue = m ? parseFloat(m[1]) : 0;
        this.form.discount = 0;
        this.form.amount = this.selectedDue;
    }

    // Discount lowers the bill; collected amount falls to (due - discount).
    onDiscountChange() {
        if (!this.form.membershipId) return;
        const net = this.selectedDue - (this.form.discount || 0);
        this.form.amount = net > 0 ? net : 0;
    }

    canSave(): boolean {
        return !!(this.form.memberId && this.form.amount > 0 && this.form.method && this.payDateStr);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.paymentDate = this.payDateStr;
        this.svc.create(this.form).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('fees.saveSuccess'), detail: this.t.instant('fees.paymentRecorded') });
                this.loadSummary();
                this.loadMembers();
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('fees.error'), detail: err?.error?.message || this.t.instant('fees.recordFailed') }); }
        });
    }

    confirmDelete(p: PaymentResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('fees.deleteConfirm', { receipt: p.receiptNo, amount: p.amount }),
            header: this.t.instant('fees.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(p.paymentId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('fees.paymentDeleted'), detail: this.t.instant('fees.paymentDeleted') }); this.loadSummary(); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('fees.error'), detail: this.t.instant('fees.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    typeSeverity(t: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (t) {
            case 'Membership': return 'success';
            case 'Registration': return 'info';
            case 'Refund': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyForm(): PaymentCreateDto {
        return { companyId: 0, branchId: null, memberId: 0, membershipId: null, paymentType: 'Membership', amount: 0, discount: 0, method: 'Cash', paymentDate: '', notes: '', depositAccountId: null, incomeAccountId: null };
    }
}
