import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { MemberService, MemberResponseDto, MemberTrainersDto, MemberTrainerCreateDto, MemberTrainerResponseDto, MemberChargeDto } from '@/app/core/services/member.service';
import { MembershipService, MembershipResponseDto, MembershipCreateDto } from '@/app/core/services/membership.service';
import { CreditNoteService } from '@/app/core/services/creditnote.service';
import { MembershipPlanService, MembershipPlanResponseDto } from '@/app/core/services/membership-plan.service';
import { PaymentService, PaymentResponseDto, PaymentCreateDto } from '@/app/core/services/payment.service';
import { PromotionService, PromotionResponseDto, promoDiscount } from '@/app/core/services/promotion.service';
import { StaffService, StaffLookupDto } from '@/app/core/services/staff.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface TabDef { key: string; label: string; icon: string; }

@Component({
    selector: 'app-member-detail',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, ToggleSwitchModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './member-detail.html',
    styleUrl: './member-detail.scss'
})
export class MemberDetailPage implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly memberSvc = inject(MemberService);
    private readonly membershipSvc = inject(MembershipService);
    private readonly creditSvc = inject(CreditNoteService);
    creditBalance = signal(0);
    private readonly planSvc = inject(MembershipPlanService);
    private readonly paymentSvc = inject(PaymentService);
    private readonly promoSvc = inject(PromotionService);
    private readonly staffSvc = inject(StaffService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    member = signal<MemberResponseDto | null>(null);
    memberships = signal<MembershipResponseDto[]>([]);
    plans = signal<MembershipPlanResponseDto[]>([]);
    promotions = signal<PromotionResponseDto[]>([]);
    payments = signal<PaymentResponseDto[]>([]);
    trainers = signal<MemberTrainersDto | null>(null);
    charges = signal<MemberChargeDto[]>([]);
    trainerOptions = signal<{ label: string; value: number }[]>([]);
    private trainerLookup: StaffLookupDto[] = [];
    loading = signal(false);
    saving = signal(false);

    // Add personal-trainer dialog
    trainerDialogVisible = false;
    trainerForm: MemberTrainerCreateDto = this.emptyTrainer();
    feeTypes() { return [{ label: this.t.instant('plans.type.Monthly'), value: 'Monthly' }, { label: this.t.instant('members.detail.oneTime'), value: 'OneTime' }]; }

    // Record-payment dialog
    payDialogVisible = false;
    payForm: PaymentCreateDto = this.emptyPay();
    payDateStr = '';
    private selectedPayDue = 0;
    methods() { return ['Cash', 'Card', 'Bank', 'Online', 'Other'].map(m => ({ label: this.t.instant('members.detail.method' + m), value: m })); }
    paymentTypes() { return ['Membership', 'Registration', 'Misc', 'Refund'].map(t => ({ label: this.t.instant('members.detail.payType' + t), value: t })); }

    readonly tabs: TabDef[] = [
        { key: 'overview', label: 'members.detail.tabOverview', icon: 'pi pi-user' },
        { key: 'memberships', label: 'members.detail.tabMemberships', icon: 'pi pi-tags' },
        { key: 'payments', label: 'members.detail.tabPayments', icon: 'pi pi-wallet' },
        { key: 'trainers', label: 'members.detail.tabTrainers', icon: 'pi pi-users' },
        { key: 'attendance', label: 'members.detail.tabAttendance', icon: 'pi pi-calendar' },
        { key: 'measurements', label: 'members.detail.tabMeasurements', icon: 'pi pi-chart-line' },
        { key: 'documents', label: 'members.detail.tabDocuments', icon: 'pi pi-folder' }
    ];
    activeTab = signal('overview');

    // Add-membership dialog
    msDialogVisible = false;
    msForm: MembershipCreateDto = this.emptyMs();
    msStartStr = '';

    readonly totalDue = computed(() => this.memberships().reduce((s, m) => s + (m.dueAmount || 0), 0));
    readonly totalPaid = computed(() => this.memberships().reduce((s, m) => s + (m.paidAmount || 0), 0));

    ngOnInit() {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (id) this.loadAll(id);
    }

    private loadAll(id: number) {
        this.loading.set(true);
        this.memberSvc.getById(id).subscribe({
            next: (m) => {
                this.member.set(m);
                this.loading.set(false);
                this.planSvc.getAll(m.companyId).subscribe({ next: (p) => this.plans.set(p), error: () => { } });
                this.promoSvc.getActive(m.companyId).subscribe({ next: (p) => this.promotions.set(p), error: () => { } });
                this.staffSvc.getLookup(true).subscribe({
                    next: (s) => {
                        this.trainerLookup = s;
                        this.trainerOptions.set(s.map(x => ({ label: x.trainerFee > 0 ? `${x.fullName} • ${x.trainerFee}/${x.trainerFeeType === 'OneTime' ? this.t.instant('members.detail.feeOneTimeShort') : this.t.instant('members.detail.feeMonthShort')}` : x.fullName, value: x.staffId })));
                    },
                    error: () => { }
                });
            },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('members.detail.loadMemberFailed') }); }
        });
        this.loadMemberships(id);
    }

    private loadMemberships(id: number) {
        this.membershipSvc.getByMember(id).subscribe({
            next: (list) => this.memberships.set(list),
            error: () => { }
        });
        this.creditSvc.balance(id).subscribe({ next: (r) => this.creditBalance.set(r.balance), error: () => { } });
        this.paymentSvc.getByMember(id).subscribe({
            next: (list) => this.payments.set(list),
            error: () => { }
        });
        this.memberSvc.getTrainers(id).subscribe({
            next: (t) => this.trainers.set(t),
            error: () => { }
        });
        this.memberSvc.getCharges(id).subscribe({
            next: (c) => this.charges.set(c),
            error: () => { }
        });
    }

    // --- Personal trainers ---
    openAddTrainer() {
        this.trainerForm = this.emptyTrainer();
        this.trainerForm.memberId = this.member()!.memberId;
        this.trainerDialogVisible = true;
    }
    onTrainerSelect() {
        const t = this.trainerLookup.find(x => x.staffId === this.trainerForm.trainerId);
        if (t) {
            this.trainerForm.fee = t.trainerFee;
            this.trainerForm.feeType = t.trainerFeeType || 'Monthly';
        }
    }
    canSaveTrainer(): boolean {
        return !!(this.trainerForm.trainerId && this.trainerForm.fee >= 0 && this.trainerForm.feeType);
    }
    saveTrainer() {
        if (!this.canSaveTrainer()) return;
        this.saving.set(true);
        this.memberSvc.addTrainer(this.trainerForm).subscribe({
            next: () => {
                this.saving.set(false);
                this.trainerDialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('members.detail.trainerAssigned') });
                this.loadAll(this.member()!.memberId);
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('members.detail.trainerAssignFailed') }); }
        });
    }
    removeTrainer(t: MemberTrainerResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('members.detail.removeTrainerConfirm', { name: t.trainerName }),
            header: this.t.instant('common.confirm'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.memberSvc.removeTrainer(t.memberTrainerId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.removed'), detail: this.t.instant('members.detail.trainerRemoved') }); this.loadAll(this.member()!.memberId); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('members.detail.removeFailed') })
                });
            }
        });
    }
    private emptyTrainer(): MemberTrainerCreateDto {
        return { memberId: 0, trainerId: 0, fee: 0, feeType: 'Monthly', startDate: null, focus: '' };
    }

    // --- Record payment ---
    openRecordPayment() {
        const m = this.member()!;
        this.payForm = this.emptyPay();
        this.payForm.memberId = m.memberId;
        this.payForm.companyId = m.companyId;
        this.payForm.branchId = m.branchId ?? null;
        this.payDateStr = new Date().toISOString().slice(0, 10);
        this.payDialogVisible = true;
    }

    membershipPayOptions() {
        return this.memberships().map(ms => ({ label: `${ms.planName} • due ${ms.dueAmount}`, value: ms.membershipId }));
    }
    onPayMembershipChange() {
        const ms = this.memberships().find(x => x.membershipId === this.payForm.membershipId);
        if (ms) { this.payForm.chargeId = null; this.selectedPayDue = ms.dueAmount; this.payForm.discount = 0; this.payForm.amount = ms.dueAmount; }
    }
    chargePayOptions() {
        return this.charges().filter(c => c.dueAmount > 0)
            .map(c => ({ label: `${c.description || c.chargeType} • due ${c.dueAmount}`, value: c.chargeId }));
    }
    onPayChargeChange() {
        const c = this.charges().find(x => x.chargeId === this.payForm.chargeId);
        if (c) { this.payForm.membershipId = null; this.payForm.paymentType = 'Misc'; this.selectedPayDue = c.dueAmount; this.payForm.discount = 0; this.payForm.amount = c.dueAmount; }
    }
    // Discount lowers the bill; collected amount falls to (due - discount).
    onPayDiscountChange() {
        if (!this.payForm.membershipId && !this.payForm.chargeId) return;
        const net = this.selectedPayDue - (this.payForm.discount || 0);
        this.payForm.amount = net > 0 ? net : 0;
    }
    canSavePayment(): boolean {
        return !!(this.payForm.memberId && this.payForm.amount > 0 && this.payForm.method && this.payDateStr);
    }
    savePayment() {
        if (!this.canSavePayment()) return;
        this.saving.set(true);
        this.payForm.paymentDate = this.payDateStr;
        this.paymentSvc.create(this.payForm).subscribe({
            next: () => {
                this.saving.set(false);
                this.payDialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('members.detail.paymentRecorded') });
                this.loadAll(this.member()!.memberId);
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('members.detail.paymentRecordFailed') }); }
        });
    }
    deletePayment(p: PaymentResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('members.detail.deletePaymentConfirm', { receipt: p.receiptNo }),
            header: this.t.instant('common.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.paymentSvc.delete(p.paymentId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('members.detail.paymentDeleted') }); this.loadAll(this.member()!.memberId); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
                });
            }
        });
    }
    private emptyPay(): PaymentCreateDto {
        return { companyId: 0, branchId: null, memberId: 0, membershipId: null, chargeId: null, paymentType: 'Membership', amount: 0, discount: 0, method: 'Cash', paymentDate: '', notes: '' };
    }

    back() { this.router.navigate(['/members']); }

    // --- Add membership ---
    openAddMembership() {
        this.msForm = this.emptyMs();
        this.msForm.memberId = this.member()!.memberId;
        this.msForm.branchId = this.member()!.branchId ?? null;
        this.msStartStr = new Date().toISOString().slice(0, 10);
        this.msDialogVisible = true;
    }

    onPlanChange() {
        const plan = this.plans().find(p => p.planId === this.msForm.planId);
        if (plan) this.msForm.price = plan.price;
        this.applyPromo();
    }

    onPromoChange() {
        if (!this.msForm.promotionId) { this.msForm.discount = 0; return; }
        this.applyPromo();
    }

    /** Recompute the membership discount from the selected promotion (if any). */
    private applyPromo() {
        const promo = this.promotions().find(p => p.promotionId === this.msForm.promotionId);
        if (promo) this.msForm.discount = promoDiscount(promo, this.msForm.price || 0);
    }

    get selectedPlan(): MembershipPlanResponseDto | undefined {
        return this.plans().find(p => p.planId === this.msForm.planId);
    }
    get endPreview(): Date | null {
        const plan = this.selectedPlan;
        if (!plan || !this.msStartStr) return null;
        const d = new Date(this.msStartStr);
        d.setDate(d.getDate() + plan.durationDays);
        return d;
    }
    get finalPreview(): number { return (this.msForm.price || 0) - (this.msForm.discount || 0); }
    get duePreview(): number { return this.finalPreview - (this.msForm.paidAmount || 0); }

    saveMembership() {
        if (!this.msForm.planId || !this.msStartStr) return;
        this.saving.set(true);
        this.msForm.startDate = this.msStartStr;
        this.msForm.endDate = null; // backend computes from plan
        this.membershipSvc.create(this.msForm).subscribe({
            next: () => {
                this.saving.set(false);
                this.msDialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('members.detail.membershipAdded') });
                this.loadAll(this.member()!.memberId);
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('members.detail.membershipAddFailed') }); }
        });
    }

    deleteMembership(ms: MembershipResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('members.detail.deleteMembershipConfirm', { name: ms.planName }),
            header: this.t.instant('common.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.membershipSvc.delete(ms.membershipId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('members.detail.membershipDeleted') }); this.loadAll(this.member()!.memberId); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
                });
            }
        });
    }

    // --- membership lifecycle ---
    freezeVisible = false;
    freezeMs: MembershipResponseDto | null = null;
    freezeDays = 7;
    freezeReason = '';
    freezeStartStr = '';

    changeVisible = false;
    changeMs: MembershipResponseDto | null = null;
    changePlanId: number | null = null;

    openFreeze(ms: MembershipResponseDto) {
        this.freezeMs = ms; this.freezeDays = 7; this.freezeReason = '';
        this.freezeStartStr = new Date().toISOString().slice(0, 10);
        this.freezeVisible = true;
    }
    saveFreeze() {
        if (!this.freezeMs || this.freezeDays < 1) return;
        this.saving.set(true);
        this.membershipSvc.freeze({ membershipId: this.freezeMs.membershipId, startDate: this.freezeStartStr || null, days: this.freezeDays, reason: this.freezeReason }).subscribe({
            next: (r) => { this.saving.set(false); this.freezeVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.frozen'), detail: r.message }); this.loadAll(this.member()!.memberId); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('members.detail.freezeFailed') }); }
        });
    }
    resumeMembership(ms: MembershipResponseDto) {
        this.membershipSvc.resume(ms.membershipId).subscribe({
            next: (r) => { this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.resumed'), detail: r.message }); this.loadAll(this.member()!.memberId); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') })
        });
    }
    openChangePlan(ms: MembershipResponseDto) { this.changeMs = ms; this.changePlanId = null; this.changeVisible = true; }
    saveChangePlan() {
        if (!this.changeMs || !this.changePlanId) return;
        this.saving.set(true);
        this.membershipSvc.changePlan(this.changeMs.membershipId, this.changePlanId).subscribe({
            next: () => { this.saving.set(false); this.changeVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.planChanged'), detail: this.t.instant('members.detail.planChangedDetail') }); this.loadAll(this.member()!.memberId); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }
    // --- refunds & credit ---
    refundVisible = false;
    refundMs: MembershipResponseDto | null = null;
    refundForm = { amount: 0, method: 'Credit', reason: '' };
    refundMethods() { return [{ label: this.t.instant('members.detail.storeCredit'), value: 'Credit' }, { label: this.t.instant('members.detail.methodCash'), value: 'Cash' }]; }

    openRefund(ms: MembershipResponseDto) {
        this.refundMs = ms;
        this.refundForm = { amount: ms.paidAmount, method: 'Credit', reason: '' };
        this.refundVisible = true;
    }
    saveRefund() {
        if (!this.refundMs || this.refundForm.amount <= 0) return;
        this.saving.set(true);
        this.creditSvc.refund({ membershipId: this.refundMs.membershipId, amount: this.refundForm.amount, method: this.refundForm.method, reason: this.refundForm.reason }).subscribe({
            next: (r) => { this.saving.set(false); this.refundVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.refunded'), detail: r.message }); this.loadAll(this.member()!.memberId); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('members.detail.refundFailed') }); }
        });
    }
    applyCreditToMembership(ms: MembershipResponseDto) {
        const amount = Math.min(this.creditBalance(), ms.dueAmount);
        if (amount <= 0) return;
        this.confirm.confirm({
            message: this.t.instant('members.detail.applyCreditConfirm', { amount: amount.toFixed(2), plan: ms.planName }),
            header: this.t.instant('members.detail.applyCredit'), icon: 'pi pi-wallet', acceptButtonStyleClass: 'p-button-success',
            accept: () => this.creditSvc.apply({ memberId: ms.memberId, targetType: 'Membership', targetId: ms.membershipId, amount }).subscribe({
                next: (r) => { this.msg.add({ severity: 'success', summary: this.t.instant('members.detail.applied'), detail: r.message }); this.loadAll(this.member()!.memberId); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') })
            })
        });
    }

    toggleAutoRenew(ms: MembershipResponseDto) {
        const value = !ms.autoRenew;
        this.membershipSvc.setAutoRenew(ms.membershipId, value).subscribe({
            next: () => { ms.autoRenew = value; this.msg.add({ severity: 'info', summary: this.t.instant('members.detail.autoRenew'), detail: this.t.instant(value ? 'common.enabled' : 'common.disabled') }); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.failed') })
        });
    }

    // --- display helpers ---
    initials(m: MemberResponseDto): string {
        return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase() || '?';
    }
    statusSeverity(s?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Active': return 'success';
            case 'Frozen': return 'info';
            case 'Expired': return 'danger';
            case 'Cancelled': return 'danger';
            case 'Inactive': return 'secondary';
            default: return 'secondary';
        }
    }

    private emptyMs(): MembershipCreateDto {
        return { memberId: 0, planId: 0, branchId: null, startDate: '', endDate: null, price: 0, discount: 0, paidAmount: 0, promotionId: null, notes: '' };
    }
}
