import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '@/app/core/services/auth.service';

@Component({
    selector: 'app-staff-home',
    standalone: true,
    imports: [CommonModule, TranslatePipe],
    template: `
        <div class="card">
            <h2 class="text-xl font-bold m-0">{{ 'portal.welcome' | translate }}, {{ auth.currentUser()?.fullName }}</h2>
            <p class="text-muted-color mt-1">{{ 'staffPortal.homeIntro' | translate }}</p>
            <div class="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
                @for (t of tiles; track t) {
                    <div class="rounded-xl border border-surface-200 dark:border-surface-700 p-4 text-muted-color">
                        <i class="{{ t.icon }} text-primary text-xl"></i>
                        <div class="font-medium mt-2 text-color">{{ t.label | translate }}</div>
                        <div class="text-xs">{{ 'portal.comingNext' | translate }}</div>
                    </div>
                }
            </div>
        </div>
    `
})
export class StaffHome {
    readonly auth = inject(AuthService);
    readonly tiles = [
        { label: 'staffPortal.tileProfile', icon: 'pi pi-user' },
        { label: 'staffPortal.tileAttendance', icon: 'pi pi-calendar-clock' },
        { label: 'staffPortal.tileLeaves', icon: 'pi pi-calendar-minus' },
        { label: 'staffPortal.tileShifts', icon: 'pi pi-clock' },
        { label: 'staffPortal.tilePayroll', icon: 'pi pi-wallet' },
        { label: 'staffPortal.tileMembersDiet', icon: 'pi pi-heart' }
    ];
}
