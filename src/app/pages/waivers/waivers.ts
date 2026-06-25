import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { WaiverService, WaiverResponseDto, WaiverSignatureDto } from '@/app/core/services/waiver.service';
import { ContextService } from '@/app/core/services/context.service';

@Component({
    selector: 'app-waivers',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, TextareaModule, ToggleSwitchModule,
        TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './waivers.html'
})
export class WaiversPage implements OnInit {
    private readonly svc = inject(WaiverService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    waivers = signal<WaiverResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    searchValue = '';

    dialogVisible = false;
    editing = signal(false);
    form: { waiverId: number; title: string; body: string; version: number; isActive: boolean } =
        { waiverId: 0, title: '', body: '', version: 1, isActive: true };

    sigDialogVisible = false;
    sigLoading = signal(false);
    signatures = signal<WaiverSignatureDto[]>([]);
    sigWaiverTitle = signal('');

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.waivers.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('waivers.loadError') }); }
        });
    }
    onSearch() { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('waivers.selectContext'), detail: this.t.instant('waivers.selectContextDetail') }); return; }
        this.editing.set(false);
        this.form = { waiverId: 0, title: '', body: '', version: 1, isActive: true };
        this.dialogVisible = true;
    }
    openEdit(w: WaiverResponseDto) {
        this.editing.set(true);
        this.form = { waiverId: w.waiverId, title: w.title, body: w.body, version: w.version, isActive: w.isActive };
        this.dialogVisible = true;
    }
    canSave(): boolean { return !!(this.form.title?.trim() && this.form.body?.trim()); }
    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.svc.upsert({
            waiverId: this.form.waiverId,
            companyId: this.ctx.activeCompanyId()!,
            branchId: this.ctx.activeBranchId(),
            title: this.form.title.trim(),
            body: this.form.body,
            version: this.form.version,
            isActive: this.form.isActive
        }).subscribe({
            next: () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('waivers.saved') }); this.dt().reset(); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    toggleActive(w: WaiverResponseDto, active: boolean) {
        this.svc.setActive(w.waiverId, active).subscribe({
            next: () => { w.isActive = active; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('waivers.statusUpdated') }); },
            error: () => { this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.failed') }); this.dt().reset(); }
        });
    }

    remove(w: WaiverResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('waivers.deleteConfirm', { title: w.title }), header: this.t.instant('common.confirmDelete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(w.waiverId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('common.deleted'), detail: this.t.instant('waivers.deleted') }); this.dt().reset(); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('waivers.deleteSignedError') })
            })
        });
    }

    viewSignatures(w: WaiverResponseDto) {
        this.sigWaiverTitle.set(w.title);
        this.signatures.set([]);
        this.sigLoading.set(true);
        this.sigDialogVisible = true;
        this.svc.signatures(w.waiverId).subscribe({
            next: (list) => { this.signatures.set(list); this.sigLoading.set(false); },
            error: () => { this.sigLoading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('waivers.loadError') }); }
        });
    }
}
