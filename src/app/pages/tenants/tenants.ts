import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { TenantService, SubscriptionStatus } from '@/app/core/services/tenant.service';

@Component({
    selector: 'app-tenants',
    standalone: true,
    imports: [
        CommonModule, FormsModule, TableModule, TagModule, InputTextModule,
        IconFieldModule, InputIconModule, ToastModule, TranslatePipe
    ],
    providers: [MessageService],
    templateUrl: './tenants.html'
})
export class TenantsPage implements OnInit {
    private readonly svc = inject(TenantService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    tenants = signal<SubscriptionStatus[]>([]);
    loading = signal(false);
    searchValue = signal('');

    readonly rows = 10;

    private readonly normStatus = (s: string) => (s || '').toLowerCase();

    filtered = computed(() => {
        const q = this.searchValue().trim().toLowerCase();
        const list = this.tenants();
        if (!q) return list;
        return list.filter(x => (x.companyName || '').toLowerCase().includes(q));
    });

    total = computed(() => this.tenants().length);
    trialingCount = computed(() => this.tenants().filter(x => this.normStatus(x.status) === 'trialing').length);
    activeCount = computed(() => this.tenants().filter(x => this.normStatus(x.status) === 'active').length);
    pastDueCount = computed(() => this.tenants().filter(x => {
        const s = this.normStatus(x.status);
        return s === 'pastdue' || s === 'canceled' || s === 'cancelled' || s === 'expired';
    }).length);

    ngOnInit() {
        this.loading.set(true);
        this.svc.allTenants().subscribe({
            next: (res) => { this.tenants.set(res ?? []); this.loading.set(false); },
            error: () => {
                this.loading.set(false);
                this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('tenants.loadError') });
            }
        });
    }

    onSearch(dt: Table) { dt.first = 0; }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (this.normStatus(s)) {
            case 'active': return 'success';
            case 'trialing': return 'info';
            case 'pastdue': return 'warn';
            case 'canceled':
            case 'cancelled':
            case 'expired': return 'danger';
            default: return 'secondary';
        }
    }

    /** Best-effort renewal/trial date for the "Trial ends / Renews" column. */
    renewDate(t: SubscriptionStatus): string | undefined {
        return this.normStatus(t.status) === 'trialing' ? (t.trialEndsAt ?? t.currentPeriodEnd) : (t.currentPeriodEnd ?? t.trialEndsAt);
    }
}
