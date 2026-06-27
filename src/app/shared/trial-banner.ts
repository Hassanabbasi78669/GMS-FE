import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@ngx-translate/core';

import { TenantService, SubscriptionStatus } from '@/app/core/services/tenant.service';

/**
 * Sticky banner shown above the main content.
 * - Trialing  → info bar with days-left + "Subscribe now".
 * - PastDue / Expired / Canceled → red attention bar.
 * - Otherwise → renders nothing.
 */
@Component({
    selector: 'app-trial-banner',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, TranslatePipe],
    template: `
        @if (visible() && sub(); as s) {
            @if (s.status === 'Trialing') {
                <div class="trial-banner" style="background: var(--p-primary-50); border-bottom:1px solid var(--p-primary-200);">
                    <div class="flex items-center gap-3 flex-wrap">
                        <i class="pi pi-clock" style="color: var(--p-primary-600);"></i>
                        <span class="text-sm font-medium" style="color: var(--p-primary-700);">
                            {{ 'billingPlan.banner.trial' | translate:{ days: s.daysLeft } }}
                        </span>
                    </div>
                    <div class="flex items-center gap-2">
                        <p-button [label]="'billingPlan.banner.subscribeNow' | translate" icon="pi pi-star"
                            size="small" [routerLink]="['/subscription']" />
                        <button type="button" class="banner-dismiss" (click)="dismiss()" aria-label="dismiss">
                            <i class="pi pi-times"></i>
                        </button>
                    </div>
                </div>
            } @else if (s.status === 'PastDue' || s.status === 'Expired' || s.status === 'Canceled') {
                <div class="trial-banner" style="background: var(--p-red-50); border-bottom:1px solid var(--p-red-200);">
                    <div class="flex items-center gap-3 flex-wrap">
                        <i class="pi pi-exclamation-triangle" style="color: var(--p-red-600);"></i>
                        <span class="text-sm font-medium" style="color: var(--p-red-700);">
                            {{ 'billingPlan.banner.attention' | translate }}
                        </span>
                    </div>
                    <div class="flex items-center gap-2">
                        <p-button [label]="'billingPlan.banner.fixNow' | translate" icon="pi pi-credit-card"
                            size="small" severity="danger" [routerLink]="['/subscription']" />
                        <button type="button" class="banner-dismiss" (click)="dismiss()" aria-label="dismiss">
                            <i class="pi pi-times"></i>
                        </button>
                    </div>
                </div>
            }
        }
    `,
    styles: [`
        .trial-banner {
            position: sticky;
            top: 0;
            z-index: 998;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            flex-wrap: wrap;
            padding: 0.5rem 1.25rem;
        }
        .banner-dismiss {
            background: transparent;
            border: none;
            cursor: pointer;
            color: var(--text-color-secondary);
            opacity: 0.7;
            display: inline-flex;
            padding: 0.25rem;
        }
        .banner-dismiss:hover { opacity: 1; }
    `]
})
export class TrialBanner implements OnInit {
    private readonly tenant = inject(TenantService);

    sub = signal<SubscriptionStatus | null>(null);
    visible = signal(true);

    private static readonly DISMISS_KEY = 'gms.trialBanner.dismissed';

    ngOnInit() {
        if (sessionStorage.getItem(TrialBanner.DISMISS_KEY) === '1') {
            this.visible.set(false);
        }
        this.tenant.subscription().subscribe({
            next: (s) => this.sub.set(s),
            error: () => this.sub.set(null)
        });
    }

    dismiss() {
        this.visible.set(false);
        try { sessionStorage.setItem(TrialBanner.DISMISS_KEY, '1'); } catch { /* ignore */ }
    }
}
