import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { DevicePunchService, DevicePunchResponseDto } from '@/app/core/services/device.service';

@Component({
    selector: 'app-punch-logs',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, TableModule, InputTextModule, SelectModule, TagModule, ToastModule, IconFieldModule, InputIconModule, TranslatePipe],
    providers: [MessageService],
    templateUrl: './punch-logs.html'
})
export class PunchLogsPage implements OnInit {
    private readonly svc = inject(DevicePunchService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    items = signal<DevicePunchResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    processing = signal(false);
    pending = signal(0);

    readonly rows = 15;
    readonly statusFilters = [
        { label: this.t.instant('common.all'), value: '' }, { label: this.t.instant('devices.punchLogs.pending'), value: 'Pending' }, { label: this.t.instant('devices.punchLogs.processed'), value: 'Processed' },
        { label: this.t.instant('devices.punchLogs.unmatched'), value: 'Unmatched' }, { label: this.t.instant('devices.punchLogs.errorStatus'), value: 'Error' }
    ];
    statusFilter = '';
    searchValue = '';

    ngOnInit() { this.loadPending(); }

    loadPending() { this.svc.pendingCount().subscribe({ next: (r) => this.pending.set(r.count), error: () => { } }); }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, this.statusFilter || undefined).subscribe({
            next: (res) => { this.items.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('devices.punchLogs.loadFailed') }); }
        });
    }
    onSearch() { this.dt().reset(); }
    onFilter() { this.dt().reset(); }

    process() {
        this.processing.set(true);
        this.svc.process().subscribe({
            next: (r) => {
                this.processing.set(false);
                this.msg.add({ severity: 'success', summary: this.t.instant('devices.punchLogs.processedToast'), detail: this.t.instant('devices.punchLogs.processedDetail', { processed: r.processed, unmatched: r.unmatched, total: r.total }) });
                this.loadPending();
                this.dt().reset();
            },
            error: () => { this.processing.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('devices.punchLogs.processingFailed') }); }
        });
    }

    statusSeverity(s: string): 'success' | 'warn' | 'danger' | 'secondary' {
        switch (s) { case 'Processed': return 'success'; case 'Pending': return 'warn'; case 'Unmatched': case 'Error': return 'danger'; default: return 'secondary'; }
    }
}
