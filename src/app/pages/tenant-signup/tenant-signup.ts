import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { RippleModule } from 'primeng/ripple';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TranslatePipe } from '@ngx-translate/core';
import { AppFloatingConfigurator } from '../../layout/component/app.floatingconfigurator';
import { LanguageSwitcher } from '../../layout/component/language-switcher';
import { AuthService } from '@/app/core/services/auth.service';
import { StorageService } from '@/app/core/services/storage.service';
import { TenantService, TenantPlan } from '@/app/core/services/tenant.service';

@Component({
    selector: 'app-tenant-signup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        InputTextModule,
        IconFieldModule,
        InputIconModule,
        PasswordModule,
        SelectModule,
        MessageModule,
        RippleModule,
        RouterModule,
        ProgressSpinnerModule,
        AppFloatingConfigurator,
        LanguageSwitcher,
        TranslatePipe
    ],
    templateUrl: './tenant-signup.html'
})
export class TenantSignupPage {
    private readonly tenant = inject(TenantService);
    private readonly auth = inject(AuthService);
    private readonly storage = inject(StorageService);
    private readonly router = inject(Router);

    // form model
    companyName = '';
    ownerName = '';
    email = '';
    password = '';

    readonly plans = signal<TenantPlan[]>([]);
    readonly selectedPlanCode = signal<string | null>(null);
    readonly loadingPlans = signal(true);
    readonly submitting = signal(false);
    readonly errorMessage = signal<string | null>(null);

    readonly canSubmit = computed(
        () =>
            !!this.companyName.trim() &&
            !!this.ownerName.trim() &&
            !!this.email.trim() &&
            !!this.password &&
            !this.submitting()
    );

    constructor() {
        // already logged in? skip straight to the app.
        if (this.auth.isAuthenticated()) {
            this.router.navigateByUrl(this.auth.homeRoute());
            return;
        }
        this.loadPlans();
    }

    private loadPlans(): void {
        this.tenant.plans().subscribe({
            next: (plans) => {
                this.plans.set(plans ?? []);
                const highlighted = plans?.find((p) => p.highlighted) ?? plans?.[0];
                if (highlighted) {
                    this.selectedPlanCode.set(highlighted.code);
                }
                this.loadingPlans.set(false);
            },
            error: () => {
                this.plans.set([]);
                this.loadingPlans.set(false);
            }
        });
    }

    selectPlan(plan: TenantPlan): void {
        this.selectedPlanCode.set(plan.code);
    }

    submit(): void {
        if (!this.canSubmit()) {
            return;
        }

        this.submitting.set(true);
        this.errorMessage.set(null);

        this.tenant
            .signup({
                companyName: this.companyName.trim(),
                ownerName: this.ownerName.trim(),
                email: this.email.trim(),
                password: this.password,
                planCode: this.selectedPlanCode() ?? undefined
            })
            .subscribe({
                next: (result) => {
                    // Persist the JWT exactly like AuthService does (StorageService key 'gms_token'),
                    // so the auth interceptor authenticates the follow-up /auth/me call.
                    this.storage.setToken(result.token);

                    // Hydrate the current user, then land on the dashboard.
                    this.auth.loadCurrentUser().subscribe({
                        next: () => {
                            this.submitting.set(false);
                            this.router.navigateByUrl('/');
                        },
                        error: () => {
                            // Token is stored; even if /auth/me hiccups, proceed into the app.
                            this.submitting.set(false);
                            this.router.navigateByUrl('/');
                        }
                    });
                },
                error: (error) => {
                    this.submitting.set(false);
                    const message = error?.error?.message ?? error?.error;
                    this.errorMessage.set(
                        typeof message === 'string' && message.trim() ? message : null
                    );
                }
            });
    }
}
