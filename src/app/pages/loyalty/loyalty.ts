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
import { TagModule } from 'primeng/tag';
import { TabsModule } from 'primeng/tabs';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { LoyaltyService, LoyaltyTransactionDto, ReferralResponseDto } from '@/app/core/services/loyalty.service';
import { MemberService } from '@/app/core/services/member.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }
type PointsMode = 'earn' | 'redeem' | 'adjust';

@Component({
    selector: 'app-loyalty',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, InputNumberModule, SelectModule,
        TagModule, TabsModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './loyalty.html'
})
export class LoyaltyPage implements OnInit {
    private readonly svc = inject(LoyaltyService);
    private readonly memberSvc = inject(MemberService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    memberOptions = signal<Option[]>([]);

    // ----- Points -----
    selectedMemberId = signal<number | null>(null);
    balance = signal<number | null>(null);
    balanceLoading = signal(false);
    history = signal<LoyaltyTransactionDto[]>([]);
    historyLoading = signal(false);

    pointsDialogVisible = false;
    pointsMode: PointsMode = 'earn';
    pointsSaving = signal(false);
    pointsForm = { points: 0, reason: '' };

    // ----- Referrals -----
    referrals = signal<ReferralResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    readonly rows = 10;
    searchValue = '';
    private readonly search$ = new Subject<void>();

    referralDialogVisible = false;
    referralSaving = signal(false);
    referralForm = { referrerMemberId: 0, referredName: '', referredPhone: '', rewardPoints: 0 };

    ngOnInit() {
        this.ctx.init();
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    // ----- Points -----
    onMemberChange(id: number | null) {
        this.selectedMemberId.set(id);
        this.balance.set(null);
        this.history.set([]);
        if (!id) return;
        this.balanceLoading.set(true);
        this.svc.balance(id).subscribe({
            next: (b) => { this.balance.set(b.points); this.balanceLoading.set(false); },
            error: () => { this.balance.set(0); this.balanceLoading.set(false); }
        });
        this.loadHistory();
    }
    loadHistory() {
        const id = this.selectedMemberId();
        if (!id) return;
        this.historyLoading.set(true);
        this.svc.history(id).subscribe({
            next: (h) => { this.history.set(h); this.historyLoading.set(false); },
            error: () => { this.historyLoading.set(false); }
        });
    }
    openPoints(mode: PointsMode) {
        if (!this.selectedMemberId()) return;
        this.pointsMode = mode;
        this.pointsForm = { points: 0, reason: '' };
        this.pointsDialogVisible = true;
    }
    pointsDialogHeader(): string {
        return this.t.instant(this.pointsMode === 'earn' ? 'loyalty.earnPoints' : this.pointsMode === 'redeem' ? 'loyalty.redeemPoints' : 'loyalty.adjustPoints');
    }
    canSavePoints(): boolean { return !!(this.selectedMemberId() && this.pointsForm.points !== 0); }
    savePoints() {
        const id = this.selectedMemberId();
        if (!id || !this.canSavePoints()) return;
        this.pointsSaving.set(true);
        const dto = { memberId: id, points: this.pointsForm.points, reason: this.pointsForm.reason };
        const call = this.pointsMode === 'earn' ? this.svc.earn(dto) : this.pointsMode === 'redeem' ? this.svc.redeem(dto) : this.svc.adjust(dto);
        call.subscribe({
            next: () => {
                this.pointsSaving.set(false); this.pointsDialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('loyalty.pointsUpdated') });
                this.onMemberChange(id);
            },
            error: (err) => { this.pointsSaving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }
    txnSeverity(type: string): 'success' | 'warn' | 'secondary' | 'danger' {
        switch (type) { case 'Earn': return 'success'; case 'Redeem': return 'warn'; case 'Adjust': return 'secondary'; default: return 'secondary'; }
    }

    // ----- Referrals -----
    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getReferralsPaged(req).subscribe({
            next: (res) => { this.referrals.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('loyalty.loadError') }); }
        });
    }
    onSearch() { this.search$.next(); }

    openReferral() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('loyalty.selectContext'), detail: this.t.instant('loyalty.selectContextDetail') }); return; }
        this.referralForm = { referrerMemberId: 0, referredName: '', referredPhone: '', rewardPoints: 0 };
        this.referralDialogVisible = true;
    }
    canSaveReferral(): boolean { return !!(this.referralForm.referrerMemberId && this.referralForm.referredName?.trim()); }
    saveReferral() {
        if (!this.canSaveReferral()) return;
        this.referralSaving.set(true);
        this.svc.createReferral({
            companyId: this.ctx.activeCompanyId()!,
            referrerMemberId: this.referralForm.referrerMemberId,
            referredName: this.referralForm.referredName?.trim(),
            referredPhone: this.referralForm.referredPhone?.trim(),
            rewardPoints: this.referralForm.rewardPoints
        }).subscribe({
            next: () => { this.referralSaving.set(false); this.referralDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('loyalty.referralAdded') }); this.dt().reset(); },
            error: (err) => { this.referralSaving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }
    rewardReferral(r: ReferralResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('loyalty.rewardConfirm', { name: r.referrerName, points: r.rewardPoints }), header: this.t.instant('loyalty.rewardHeader'), icon: 'pi pi-star',
            accept: () => this.svc.rewardReferral(r.referralId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('loyalty.referralRewarded') }); this.dt().reset(); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') })
            })
        });
    }
    referralSeverity(s: string): 'success' | 'warn' | 'secondary' | 'danger' {
        switch (s) { case 'Pending': return 'warn'; case 'Joined': return 'secondary'; case 'Rewarded': return 'success'; default: return 'secondary'; }
    }
}
