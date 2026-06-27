import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { TenantService, TenantPlan, SubscriptionStatus } from '@/app/core/services/tenant.service';

@Component({
    selector: 'app-subscription',
    standalone: true,
    imports: [CommonModule, ButtonModule, TagModule, CardModule, ToastModule, SkeletonModule, TranslatePipe],
    providers: [MessageService],
    templateUrl: './subscription.html'
})
export class SubscriptionPage implements OnInit {
    private readonly tenant = inject(TenantService);
    private readonly route = inject(ActivatedRoute);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    plans = signal<TenantPlan[]>([]);
    sub = signal<SubscriptionStatus | null>(null);
    loading = signal(true);
    subscribing = signal<string | null>(null);

    /** success | cancel | null — from the Stripe return query param. */
    returnState = signal<'success' | 'cancel' | null>(null);

    ngOnInit() {
        const status = this.route.snapshot.queryParamMap.get('status');
        if (status === 'success' || status === 'cancel') {
            this.returnState.set(status);
            if (status === 'cancel') {
                this.msg.add({ severity: 'warn', summary: this.t.instant('billingPlan.canceledTitle'), detail: this.t.instant('billingPlan.canceledDetail') });
            }
        }
        this.refresh();
    }

    private refresh() {
        this.loading.set(true);
        this.tenant.plans().subscribe({
            next: (p) => this.plans.set(p ?? []),
            error: () => this.plans.set([])
        });
        this.tenant.subscription().subscribe({
            next: (s) => { this.sub.set(s); this.loading.set(false); },
            error: () => { this.loading.set(false); }
        });
    }

    /** True when the company has a paid (non-trial) active subscription. */
    isActive(): boolean {
        const s = this.sub();
        return !!s && s.active && s.status === 'Active';
    }

    isCurrentPlan(code: string): boolean {
        const s = this.sub();
        return !!s && this.isActive() && s.planCode === code;
    }

    subscribe(code: string) {
        this.subscribing.set(code);
        this.tenant.checkout(code).subscribe({
            next: (res) => {
                if (res?.checkoutUrl) {
                    window.location.href = res.checkoutUrl;
                } else {
                    this.subscribing.set(null);
                    this.msg.add({ severity: 'error', summary: this.t.instant('billingPlan.error'), detail: this.t.instant('billingPlan.checkoutFailed') });
                }
            },
            error: (err) => {
                this.subscribing.set(null);
                this.msg.add({ severity: 'error', summary: this.t.instant('billingPlan.error'), detail: err?.error?.message || this.t.instant('billingPlan.checkoutFailed') });
            }
        });
    }

    statusSeverity(status: string | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (status) {
            case 'Active': return 'success';
            case 'Trialing': return 'info';
            case 'PastDue': return 'warn';
            case 'Expired':
            case 'Canceled': return 'danger';
            default: return 'secondary';
        }
    }
}
