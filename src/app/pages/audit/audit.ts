import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { AuditService, AuditLogResponseDto } from '@/app/core/services/audit.service';

@Component({
    selector: 'app-audit',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, SelectModule,
        TagModule, ToastModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService],
    templateUrl: './audit.html',
    styleUrl: './audit.scss'
})
export class AuditPage implements OnInit {
    private readonly svc = inject(AuditService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    logs = signal<AuditLogResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    entities = signal<{ label: string; value: string }[]>([]);

    readonly rows = 15;
    readonly actions = [
        { label: this.t.instant('audit.allActions'), value: '' },
        { label: this.t.instant('audit.create'), value: 'Create' },
        { label: this.t.instant('audit.update'), value: 'Update' },
        { label: this.t.instant('audit.delete'), value: 'Delete' }
    ];
    actionFilter = '';
    entityFilter = '';
    fromStr = '';
    toStr = '';
    searchValue = '';

    detailVisible = false;
    selected: AuditLogResponseDto | null = null;

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.svc.getEntities().subscribe({
            next: (list) => this.entities.set([{ label: this.t.instant('audit.allEntities'), value: '' }, ...list.map(e => ({ label: e, value: e }))]),
            error: () => { }
        });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, {
            action: this.actionFilter || undefined,
            entityName: this.entityFilter || undefined,
            from: this.fromStr || undefined,
            to: this.toStr || undefined
        }).subscribe({
            next: (res) => { this.logs.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('audit.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }
    onFilter() { this.dt().reset(); }

    view(l: AuditLogResponseDto) { this.selected = l; this.detailVisible = true; }

    actionSeverity(a: string): 'success' | 'info' | 'danger' | 'secondary' {
        switch (a) { case 'Create': return 'success'; case 'Update': return 'info'; case 'Delete': return 'danger'; default: return 'secondary'; }
    }

    prettyEntity(name: string): string {
        return name.replace(/^tbl/, '');
    }
}
