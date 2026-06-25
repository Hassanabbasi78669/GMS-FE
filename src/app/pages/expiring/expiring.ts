import { Component, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { MessageService } from 'primeng/api';
import { RouterModule } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { MembershipService, ExpiringMembershipRowDto } from '@/app/core/services/membership.service';

@Component({
    selector: 'app-expiring',
    standalone: true,
    imports: [
        CommonModule, FormsModule, RouterModule, ButtonModule, TableModule, InputTextModule, SelectModule,
        TagModule, ToastModule, IconFieldModule, InputIconModule, TranslatePipe
    ],
    providers: [MessageService],
    templateUrl: './expiring.html'
})
export class ExpiringPage {
    private readonly svc = inject(MembershipService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    items = signal<ExpiringMembershipRowDto[]>([]);
    total = signal(0);
    loading = signal(false);
    readonly rows = 10;
    searchValue = '';
    days = 30;
    readonly dayValues = [7, 15, 30, 60];
    dayOptions() {
        return this.dayValues.map(v => ({ label: this.t.instant('expiring.nextDays', { days: v }), value: v }));
    }
    private readonly search$ = new Subject<void>();

    constructor() { this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset()); }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getExpiring(req, this.days).subscribe({
            next: (res) => { this.items.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('expiring.toastErr'), detail: this.t.instant('expiring.loadFailed') }); }
        });
    }
    onSearch() { this.search$.next(); }
    onDays() { this.dt().reset(); }

    severity(days: number): 'danger' | 'warn' | 'success' {
        if (days <= 0) return 'danger';
        if (days <= 7) return 'warn';
        return 'success';
    }
    label(days: number): string {
        if (days < 0) return this.t.instant('expiring.expiredAgo', { days: -days });
        if (days === 0) return this.t.instant('expiring.expiresToday');
        return this.t.instant('expiring.daysLeft', { days });
    }
}
