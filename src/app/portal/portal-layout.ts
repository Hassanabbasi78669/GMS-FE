import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuthService } from '@/app/core/services/auth.service';

@Component({
    selector: 'app-portal-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, TranslatePipe],
    template: `
        <div class="min-h-screen bg-surface-50 dark:bg-surface-950">
            <div class="flex items-center justify-between px-5 h-16 text-white"
                style="background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-700));">
                <div class="flex items-center gap-3">
                    <i class="pi pi-bolt text-xl"></i>
                    <span class="font-bold text-lg">{{ portalTitle }}</span>
                </div>
                <div class="flex items-center gap-3">
                    <span class="text-white/90 text-sm">{{ auth.currentUser()?.fullName }}</span>
                    <p-button [label]="'topbar.logout' | translate" icon="pi pi-sign-out" severity="contrast" size="small" [text]="true" (onClick)="logout()" />
                </div>
            </div>
            <div class="max-w-6xl mx-auto p-3 md:p-6">
                <router-outlet />
            </div>
        </div>
    `
})
export class PortalLayout {
    readonly auth = inject(AuthService);
    private readonly t = inject(TranslateService);

    get portalTitle(): string {
        return (this.auth.currentUser()?.userType ?? '').toUpperCase() === 'STAFF'
            ? this.t.instant('portal.staffTitle')
            : this.t.instant('portal.memberTitle');
    }

    logout() { this.auth.logout(); }
}
