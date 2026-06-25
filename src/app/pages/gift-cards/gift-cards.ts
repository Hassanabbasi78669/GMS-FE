import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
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
import { DatePickerModule } from 'primeng/datepicker';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { GiftCardService, GiftCardResponseDto } from '@/app/core/services/giftcard.service';
import { MemberService } from '@/app/core/services/member.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-gift-cards',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, InputNumberModule, SelectModule,
        DatePickerModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './gift-cards.html'
})
export class GiftCardsPage implements OnInit {
    private readonly svc = inject(GiftCardService);
    private readonly memberSvc = inject(MemberService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    cards = signal<GiftCardResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    memberOptions = signal<Option[]>([]);

    readonly rows = 10;
    searchValue = '';
    private readonly search$ = new Subject<void>();

    issueDialogVisible = false;
    issueSaving = signal(false);
    issueForm: { initialAmount: number; issuedToMemberId: number | null; expiryDate: Date | null } = { initialAmount: 0, issuedToMemberId: null, expiryDate: null };

    redeemDialogVisible = false;
    redeemSaving = signal(false);
    redeemForm = { code: '', amount: 0 };

    ngOnInit() {
        this.ctx.init();
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.cards.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('giftCards.loadError') }); }
        });
    }
    onSearch() { this.search$.next(); }

    // ----- Issue -----
    openIssue() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('giftCards.selectContext'), detail: this.t.instant('giftCards.selectContextDetail') }); return; }
        this.issueForm = { initialAmount: 0, issuedToMemberId: null, expiryDate: null };
        this.issueDialogVisible = true;
    }
    canIssue(): boolean { return this.issueForm.initialAmount > 0; }
    issue() {
        if (!this.canIssue()) return;
        this.issueSaving.set(true);
        this.svc.issue({
            companyId: this.ctx.activeCompanyId()!,
            initialAmount: this.issueForm.initialAmount,
            issuedToMemberId: this.issueForm.issuedToMemberId,
            expiryDate: this.issueForm.expiryDate ? this.issueForm.expiryDate.toISOString() : null
        }).subscribe({
            next: () => { this.issueSaving.set(false); this.issueDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('giftCards.issued') }); this.dt().reset(); },
            error: (err) => { this.issueSaving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    // ----- Redeem -----
    openRedeem(card?: GiftCardResponseDto) {
        this.redeemForm = { code: card?.code ?? '', amount: 0 };
        this.redeemDialogVisible = true;
    }
    canRedeem(): boolean { return !!(this.redeemForm.code?.trim() && this.redeemForm.amount > 0); }
    redeem() {
        if (!this.canRedeem()) return;
        this.redeemSaving.set(true);
        this.svc.redeem({ code: this.redeemForm.code.trim(), amount: this.redeemForm.amount }).subscribe({
            next: () => { this.redeemSaving.set(false); this.redeemDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('giftCards.redeemed') }); this.dt().reset(); },
            error: (err) => { this.redeemSaving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    voidCard(c: GiftCardResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('giftCards.voidConfirm', { code: c.code, balance: c.balance }), header: this.t.instant('giftCards.voidHeader'), icon: 'pi pi-ban', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.void(c.giftCardId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('common.success'), detail: this.t.instant('giftCards.voided') }); this.dt().reset(); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') })
            })
        });
    }

    statusSeverity(s: string): 'success' | 'warn' | 'secondary' | 'danger' {
        switch (s) { case 'Active': return 'success'; case 'Redeemed': return 'secondary'; case 'Void': return 'danger'; case 'Expired': return 'warn'; default: return 'secondary'; }
    }
}
