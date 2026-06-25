import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith, map } from 'rxjs';
import { LanguageSwitcher } from '../../layout/component/language-switcher';
import {
    PublicSignupService,
    PublicCompanyInfo,
    PublicPlan,
    PublicSignupResult
} from '@/app/core/services/public-signup.service';

interface OptionItem {
    label: string;
    value: string;
}

@Component({
    selector: 'app-public-signup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        InputTextModule,
        SelectModule,
        MessageModule,
        ProgressSpinnerModule,
        LanguageSwitcher,
        TranslatePipe
    ],
    templateUrl: './public-signup.html'
})
export class PublicSignupPage {
    private readonly route = inject(ActivatedRoute);
    private readonly api = inject(PublicSignupService);
    private readonly translate = inject(TranslateService);

    // re-emits whenever the active language changes, so option labels re-translate
    private readonly langTick = toSignal(
        this.translate.onLangChange.pipe(
            map(() => Date.now()),
            startWith(0)
        ),
        { initialValue: 0 }
    );

    readonly companyId = signal<number>(0);
    readonly company = signal<PublicCompanyInfo | null>(null);
    readonly plans = signal<PublicPlan[]>([]);
    readonly selectedPlanId = signal<number | null>(null);

    readonly loadingInfo = signal(true);
    readonly loadError = signal(false);
    readonly submitting = signal(false);
    readonly result = signal<PublicSignupResult | null>(null);

    // form model
    firstName = '';
    lastName = '';
    email = '';
    phone = '';
    gender: string | null = null;
    paymentMethod = 'Card';

    private readonly genderKeys: OptionItem[] = [
        { label: 'signup.male', value: 'Male' },
        { label: 'signup.female', value: 'Female' },
        { label: 'signup.other', value: 'Other' }
    ];

    private readonly paymentKeys: OptionItem[] = [
        { label: 'signup.payCard', value: 'Card' },
        { label: 'signup.payEasyPaisa', value: 'EasyPaisa' },
        { label: 'signup.payBank', value: 'Bank' },
        { label: 'signup.payAtGym', value: 'AtGym' }
    ];

    readonly genderOptions = computed(() => {
        this.langTick();
        return this.genderKeys.map((o) => ({ label: this.translate.instant(o.label), value: o.value }));
    });

    readonly paymentOptions = computed(() => {
        this.langTick();
        return this.paymentKeys.map((o) => ({ label: this.translate.instant(o.label), value: o.value }));
    });

    readonly selectedPlan = computed(() => {
        const id = this.selectedPlanId();
        return this.plans().find((p) => p.planId === id) ?? null;
    });

    readonly currency = computed(() => this.company()?.currency || '');

    readonly canSubmit = computed(
        () =>
            !!this.firstName.trim() &&
            !!this.lastName.trim() &&
            !!this.email.trim() &&
            !!this.phone.trim() &&
            this.selectedPlanId() != null &&
            !this.submitting()
    );

    constructor() {
        const raw = this.route.snapshot.paramMap.get('companyId');
        const id = Number(raw);
        if (!raw || Number.isNaN(id) || id <= 0) {
            this.loadingInfo.set(false);
            this.loadError.set(true);
            return;
        }
        this.companyId.set(id);
        this.load(id);
    }

    private load(id: number): void {
        this.api.getInfo(id).subscribe({
            next: (info) => {
                this.company.set(info);
                this.loadingInfo.set(false);
            },
            error: () => {
                this.loadingInfo.set(false);
                this.loadError.set(true);
            }
        });
        this.api.getPlans(id).subscribe({
            next: (plans) => {
                this.plans.set(plans ?? []);
                if (plans?.length && this.selectedPlanId() == null) {
                    this.selectedPlanId.set(plans[0].planId);
                }
            },
            error: () => {
                this.plans.set([]);
            }
        });
    }

    selectPlan(plan: PublicPlan): void {
        this.selectedPlanId.set(plan.planId);
    }

    submit(): void {
        if (!this.canSubmit()) return;
        const planId = this.selectedPlanId();
        if (planId == null) return;

        this.submitting.set(true);
        this.api
            .signup({
                companyId: this.companyId(),
                firstName: this.firstName.trim(),
                lastName: this.lastName.trim(),
                email: this.email.trim(),
                phone: this.phone.trim(),
                gender: this.gender,
                planId,
                paymentMethod: this.paymentMethod
            })
            .subscribe({
                next: (res) => {
                    this.submitting.set(false);
                    if (res.checkoutUrl) {
                        window.location.href = res.checkoutUrl;
                        return;
                    }
                    this.result.set(res);
                },
                error: () => {
                    this.submitting.set(false);
                    this.result.set(null);
                    // surface an inline error via a synthetic result-less state
                    this.submitError.set(true);
                }
            });
    }

    readonly submitError = signal(false);

    clearError(): void {
        this.submitError.set(false);
    }
}
