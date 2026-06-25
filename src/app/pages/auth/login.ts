import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { PasswordModule } from 'primeng/password';
import { RippleModule } from 'primeng/ripple';
import { TranslatePipe } from '@ngx-translate/core';
import Swal from 'sweetalert2';
import { AppFloatingConfigurator } from '../../layout/component/app.floatingconfigurator';
import { LanguageSwitcher } from '../../layout/component/language-switcher';
import { AuthService } from '@/app/core/services/auth.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [ButtonModule, CheckboxModule, InputTextModule, IconFieldModule, InputIconModule, PasswordModule, FormsModule, RouterModule, RippleModule, AppFloatingConfigurator, LanguageSwitcher, TranslatePipe],
    template: `
        <app-floating-configurator />
        <div class="absolute top-4 end-4 z-10"><app-language-switcher /></div>
        <div class="min-h-screen flex bg-surface-50 dark:bg-surface-950">
            <!-- Brand panel -->
            <div class="hidden lg:flex flex-col justify-between w-1/2 p-12 relative overflow-hidden text-white"
                style="background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-700));">
                <div class="absolute -top-24 -end-24 w-96 h-96 rounded-full bg-white/10"></div>
                <div class="absolute -bottom-32 -start-16 w-[28rem] h-[28rem] rounded-full bg-white/10"></div>

                <div class="relative flex items-center gap-3">
                    <div class="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur">
                        <i class="pi pi-bolt text-xl"></i>
                    </div>
                    <span class="text-2xl font-bold tracking-wide">GMS</span>
                </div>

                <div class="relative">
                    <h1 class="text-4xl font-bold leading-tight mb-4">Run your gym,<br/>not your spreadsheets.</h1>
                    <p class="text-white/80 text-lg mb-8 max-w-md">Members, memberships, staff, attendance and payments — across every company and branch, in one place.</p>
                    <ul class="flex flex-col gap-3 text-white/90">
                        <li class="flex items-center gap-3"><i class="pi pi-check-circle"></i> Multi-company &amp; multi-branch access</li>
                        <li class="flex items-center gap-3"><i class="pi pi-check-circle"></i> Memberships, plans &amp; dues tracking</li>
                        <li class="flex items-center gap-3"><i class="pi pi-check-circle"></i> Role-based permissions</li>
                    </ul>
                </div>

                <span class="relative text-white/60 text-sm">© 2026 Gym Management System</span>
            </div>

            <!-- Form panel -->
            <div class="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div class="w-full max-w-md">
                    <div class="text-center mb-8">
                        <div class="inline-flex w-16 h-16 rounded-2xl items-center justify-center mb-4 bg-primary-100 dark:bg-primary-400/20">
                            <i class="pi pi-building-columns text-3xl text-primary"></i>
                        </div>
                        <h2 class="text-surface-900 dark:text-surface-0 text-3xl font-bold mb-1">{{ 'login.welcome' | translate }}</h2>
                        <span class="text-muted-color">{{ 'login.subtitle' | translate }}</span>
                    </div>

                    <form (ngSubmit)="onSubmit()" class="flex flex-col gap-5">
                        <div>
                            <label for="email1" class="block font-medium mb-2 text-surface-900 dark:text-surface-0">{{ 'login.email' | translate }}</label>
                            <p-iconfield>
                                <p-inputicon class="pi pi-envelope" />
                                <input pInputText id="email1" type="email" [placeholder]="'login.emailPlaceholder' | translate"
                                    class="w-full" [(ngModel)]="email" name="email" required autocomplete="username" />
                            </p-iconfield>
                        </div>

                        <div>
                            <label for="password1" class="block font-medium mb-2 text-surface-900 dark:text-surface-0">{{ 'login.password' | translate }}</label>
                            <p-password id="password1" [(ngModel)]="password" name="password" [placeholder]="'login.passwordPlaceholder' | translate"
                                [toggleMask]="true" [fluid]="true" [feedback]="false" required autocomplete="current-password" />
                        </div>

                        <div class="flex items-center justify-between">
                            <div class="flex items-center gap-2">
                                <p-checkbox [(ngModel)]="rememberMe" name="rememberMe" inputId="rememberme1" binary />
                                <label for="rememberme1" class="cursor-pointer">{{ 'login.rememberMe' | translate }}</label>
                            </div>
                            <a class="text-primary font-medium text-sm cursor-pointer hover:underline">{{ 'login.forgotPassword' | translate }}</a>
                        </div>

                        <p-button type="submit" [label]="'login.signIn' | translate" icon="pi pi-sign-in" styleClass="w-full"
                            [loading]="loading" [disabled]="loading || !email || !password" />
                    </form>

                    <p class="text-center text-muted-color text-sm mt-8">
                        Need access? Contact your gym administrator.
                    </p>
                </div>
            </div>
        </div>
    `
})
export class Login {
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);

    email = '';
    password = '';
    rememberMe = false;
    loading = false;

    constructor() {
        if (this.authService.isAuthenticated()) {
            this.router.navigateByUrl(this.authService.homeRoute());
        }
    }

    onSubmit(): void {
        if (!this.email || !this.password || this.loading) {
            return;
        }

        this.loading = true;

        this.authService
            .login({
                email: this.email.trim(),
                password: this.password
            })
            .subscribe({
                next: () => {
                    this.authService.loadCurrentUser().subscribe({
                        next: () => {
                            this.loading = false;
                            this.router.navigateByUrl(this.authService.homeRoute());
                        },
                        error: () => {
                            this.loading = false;
                            this.router.navigateByUrl(this.authService.homeRoute());
                        }
                    });
                },
                error: (error) => {
                    this.loading = false;
                    const message = error?.error?.message ?? error?.error ?? 'Invalid email or password.';
                    Swal.fire({
                        icon: 'error',
                        title: 'Login failed',
                        text: typeof message === 'string' ? message : 'Invalid email or password.',
                        confirmButtonColor: 'var(--primary-color)'
                    });
                }
            });
    }
}
