import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { DrawerModule } from 'primeng/drawer';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { MemberPortalService, PaymentIntentCreateDto, PaymentIntentResponseDto } from '@/app/core/services/member-portal.service';
import { PaymentGatewayService } from '@/app/core/services/payment-gateway.service';
import { MemberResponseDto, MemberChargeDto, MemberTrainersDto } from '@/app/core/services/member.service';
import { MembershipResponseDto } from '@/app/core/services/membership.service';
import { PaymentResponseDto } from '@/app/core/services/payment.service';
import { DietPlanResponseDto } from '@/app/core/services/dietplan.service';
import { SaleListDto } from '@/app/core/services/sale.service';
import { ClassSessionResponseDto } from '@/app/core/services/class.service';
import { ImageUpload } from '@/app/shared/image-upload';
import { CheckboxModule } from 'primeng/checkbox';
import { WaiverService, ActiveWaiverDto } from '@/app/core/services/waiver.service';
import { LoyaltyService, LoyaltyBalanceDto, LoyaltyTransactionDto } from '@/app/core/services/loyalty.service';
import { GiftCardService, GiftCardResponseDto } from '@/app/core/services/giftcard.service';

interface TabDef { key: string; label: string; icon: string; }
interface Payable { targetType: string; targetId: number; label: string; due: number; }

@Component({
    selector: 'app-member-portal',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        InputNumberModule, SelectModule, TagModule, ToastModule, DrawerModule, TooltipModule, CheckboxModule, ImageUpload, TranslatePipe
    ],
    providers: [MessageService],
    templateUrl: './member-portal.html'
})
export class MemberPortal implements OnInit {
    private readonly svc = inject(MemberPortalService);
    private readonly gatewaySvc = inject(PaymentGatewayService);
    private readonly waiverSvc = inject(WaiverService);
    private readonly loyaltySvc = inject(LoyaltyService);
    private readonly giftCardSvc = inject(GiftCardService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    member = signal<MemberResponseDto | null>(null);
    memberships = signal<MembershipResponseDto[]>([]);
    payments = signal<PaymentResponseDto[]>([]);
    charges = signal<MemberChargeDto[]>([]);
    trainers = signal<MemberTrainersDto | null>(null);
    dietPlans = signal<DietPlanResponseDto[]>([]);
    intents = signal<PaymentIntentResponseDto[]>([]);
    purchases = signal<SaleListDto[]>([]);
    classes = signal<ClassSessionResponseDto[]>([]);
    myClasses = signal<ClassSessionResponseDto[]>([]);

    activeTab = signal('membership');
    drawerOpen = false;
    selectSection(key: string) { this.activeTab.set(key); this.drawerOpen = false; }

    readonly tabs: TabDef[] = [
        { key: 'membership', label: 'memberPortal.tabMembership', icon: 'pi pi-id-card' },
        { key: 'fees', label: 'memberPortal.tabFeeHistory', icon: 'pi pi-wallet' },
        { key: 'classes', label: 'memberPortal.tabClasses', icon: 'pi pi-calendar' },
        { key: 'pay', label: 'memberPortal.tabPayFees', icon: 'pi pi-credit-card' },
        { key: 'purchases', label: 'memberPortal.tabStorePurchases', icon: 'pi pi-shopping-bag' },
        { key: 'trainers', label: 'memberPortal.tabTrainers', icon: 'pi pi-users' },
        { key: 'diet', label: 'memberPortal.tabDietPlans', icon: 'pi pi-heart' },
        { key: 'waiver', label: 'memberPortal.tabWaiver', icon: 'pi pi-file-edit' },
        { key: 'rewards', label: 'memberPortal.tabRewards', icon: 'pi pi-star' }
    ];
    currentLabel = computed(() => this.tabs.find(t => t.key === this.activeTab())?.label ?? '');

    payables = computed<Payable[]>(() => {
        const list: Payable[] = [];
        for (const m of this.memberships()) if ((m.dueAmount || 0) > 0) list.push({ targetType: 'Membership', targetId: m.membershipId, label: `${m.planName} membership`, due: m.dueAmount });
        for (const c of this.charges()) if ((c.dueAmount || 0) > 0) list.push({ targetType: 'Charge', targetId: c.chargeId, label: c.description || c.chargeType, due: c.dueAmount });
        return list;
    });
    totalDue = computed(() => this.payables().reduce((s, p) => s + p.due, 0));

    // Pay dialog
    payVisible = false;
    saving = signal(false);
    payForm = { targetType: 'Membership', targetId: 0, label: '', due: 0, amount: 0, method: 'EasyPaisa', bankRef: '', proofUrl: '' };
    // Built from configured online gateways (e.g. Card/Stripe) + the always-available manual options.
    methods = signal([{ label: 'EasyPaisa', value: 'EasyPaisa' }, { label: 'Bank Transfer', value: 'Bank' }]);
    // Methods that complete on the gateway's hosted page (redirect) — not manual.
    private onlineProviders = new Set<string>();

    // Diet view
    dietVisible = false;
    viewingDiet = signal<DietPlanResponseDto | null>(null);

    // Waiver
    activeWaiver = signal<ActiveWaiverDto | null>(null);
    waiverLoaded = signal(false);
    waiverSigned = signal(false);
    waiverForm = { signedName: '', agreed: false };
    waiverSaving = signal(false);

    // Rewards
    loyaltyBalance = signal<LoyaltyBalanceDto | null>(null);
    loyaltyHistory = signal<LoyaltyTransactionDto[]>([]);
    giftCode = '';
    giftCardLookup = signal<GiftCardResponseDto | null>(null);
    giftCardNotFound = signal(false);
    giftCardChecking = signal(false);

    ngOnInit() {
        this.svc.getProfile().subscribe({ next: (m) => { this.member.set(m); this.loadGateways(m); this.loadRewards(m.memberId); }, error: () => { } });
        this.refreshFinance();
        this.svc.getTrainers().subscribe({ next: (t) => this.trainers.set(t), error: () => { } });
        this.svc.getDietPlans().subscribe({ next: (r) => this.dietPlans.set(r.data), error: () => { } });
        this.svc.getPurchases().subscribe({ next: (p) => this.purchases.set(p), error: () => { } });
        this.loadClasses();
        this.loadWaiver();
    }

    private loadWaiver() {
        this.waiverSvc.activeForMember().subscribe({
            next: (w) => { this.activeWaiver.set(w); this.waiverLoaded.set(true); },
            error: () => this.waiverLoaded.set(true)
        });
    }

    signWaiver() {
        const w = this.activeWaiver();
        if (!w || !this.waiverForm.agreed || !this.waiverForm.signedName.trim()) return;
        this.waiverSaving.set(true);
        this.waiverSvc.sign({ waiverId: w.waiverId, signedName: this.waiverForm.signedName.trim(), agreed: true }).subscribe({
            next: () => {
                this.waiverSaving.set(false);
                this.waiverSigned.set(true);
                this.msg.add({ severity: 'success', summary: this.t.instant('memberPortal.waiverSigned'), detail: this.t.instant('memberPortal.waiverSignedDetail') });
            },
            error: (err) => { this.waiverSaving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('portal.error'), detail: err?.error?.message || this.t.instant('memberPortal.waiverSignError') }); }
        });
    }

    private loadRewards(memberId: number) {
        this.loyaltySvc.balance(memberId).subscribe({ next: (b) => this.loyaltyBalance.set(b), error: () => { } });
        this.loyaltySvc.history(memberId).subscribe({ next: (h) => this.loyaltyHistory.set(h), error: () => { } });
    }

    checkGiftCard() {
        const code = this.giftCode.trim();
        if (!code) return;
        this.giftCardChecking.set(true);
        this.giftCardNotFound.set(false);
        this.giftCardLookup.set(null);
        this.giftCardSvc.byCode(code).subscribe({
            next: (c) => { this.giftCardChecking.set(false); this.giftCardLookup.set(c); },
            error: () => { this.giftCardChecking.set(false); this.giftCardNotFound.set(true); }
        });
    }

    // Pull this member's company gateways and put online options (Card) first.
    private loadGateways(m: MemberResponseDto) {
        if (!m?.companyId) return;
        this.gatewaySvc.options(m.companyId, m.branchId).subscribe({
            next: (opts) => {
                this.onlineProviders = new Set(opts.map(o => o.provider));
                const online = opts.map(o => ({ label: o.displayName, value: o.provider }));
                this.methods.set([...online, { label: 'EasyPaisa', value: 'EasyPaisa' }, { label: 'Bank Transfer', value: 'Bank' }]);
                if (online.length) this.payForm.method = online[0].value;
            },
            error: () => { }
        });
    }

    private loadClasses() {
        this.svc.getClasses().subscribe({ next: (c) => this.classes.set(c), error: () => { } });
        this.svc.getMyClasses().subscribe({ next: (c) => this.myClasses.set(c), error: () => { } });
    }
    bookClass(s: ClassSessionResponseDto) {
        this.svc.bookClass(s.sessionId).subscribe({
            next: (r) => { this.msg.add({ severity: 'success', summary: this.t.instant('memberPortal.classToast'), detail: r.message }); this.loadClasses(); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('portal.error'), detail: err?.error?.message || this.t.instant('portal.failed') })
        });
    }
    cancelClass(s: ClassSessionResponseDto) {
        this.svc.cancelClass(s.sessionId).subscribe({
            next: (r) => { this.msg.add({ severity: 'info', summary: this.t.instant('memberPortal.classToast'), detail: r.message }); this.loadClasses(); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('portal.error'), detail: err?.error?.message || this.t.instant('portal.failed') })
        });
    }

    private refreshFinance() {
        this.svc.getMemberships().subscribe({ next: (l) => this.memberships.set(l), error: () => { } });
        this.svc.getPayments().subscribe({ next: (l) => this.payments.set(l), error: () => { } });
        this.svc.getCharges(true).subscribe({ next: (l) => this.charges.set(l), error: () => { } });
        this.svc.getMyIntents().subscribe({ next: (l) => this.intents.set(l), error: () => { } });
    }

    openPay(p: Payable) {
        const method = this.methods()[0]?.value ?? 'EasyPaisa';
        this.payForm = { targetType: p.targetType, targetId: p.targetId, label: p.label, due: p.due, amount: p.due, method, bankRef: '', proofUrl: '' };
        this.payVisible = true;
    }
    // True when the selected method redirects to a hosted gateway page.
    isOnlineMethod(): boolean { return this.onlineProviders.has(this.payForm.method); }
    canPay(): boolean {
        if (!(this.payForm.amount > 0)) return false;
        if (this.payForm.method === 'Bank') return !!this.payForm.bankRef;
        return true;
    }
    submitPay() {
        if (!this.canPay()) return;
        this.saving.set(true);
        const dto: PaymentIntentCreateDto = {
            amount: this.payForm.amount, method: this.payForm.method,
            targetType: this.payForm.targetType, targetId: this.payForm.targetId,
            bankRef: this.payForm.method === 'Bank' ? this.payForm.bankRef : undefined,
            proofUrl: this.payForm.method === 'Bank' ? this.payForm.proofUrl : undefined
        };
        this.svc.pay(dto).subscribe({
            next: (intent) => {
                this.saving.set(false);
                this.payVisible = false;
                if (intent.checkoutUrl) { window.location.href = intent.checkoutUrl; return; }
                this.msg.add({
                    severity: 'success', summary: this.t.instant('memberPortal.paySubmitted'),
                    detail: intent.method === 'Bank'
                        ? this.t.instant('memberPortal.payBankDetail', { ref: intent.gatewayRef })
                        : this.t.instant('memberPortal.payEasyPaisaDetail', { ref: intent.gatewayRef }),
                    life: 6000
                });
                this.refreshFinance();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('portal.error'), detail: err?.error?.message || this.t.instant('memberPortal.payFailed') }); }
        });
    }

    viewDiet(p: DietPlanResponseDto) {
        this.svc.getDietPlan(p.dietPlanId).subscribe({ next: (full) => { this.viewingDiet.set(full); this.dietVisible = true; }, error: () => { } });
    }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Active': case 'Paid': case 'Confirmed': return 'success';
            case 'Pending': case 'Partial': return 'warn';
            case 'Expired': case 'Cancelled': case 'Failed': case 'Unpaid': return 'danger';
            default: return 'secondary';
        }
    }
}
