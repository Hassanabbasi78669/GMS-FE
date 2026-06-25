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
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToolbarModule } from 'primeng/toolbar';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { BranchService, BranchResponseDto, BranchCreateDto, BranchUpdateDto } from '@/app/core/services/branch.service';
import { CompanyService } from '@/app/core/services/company.service';

interface CompanyOption { label: string; value: number; }

@Component({
    selector: 'app-branch',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, ToolbarModule, IconFieldModule, InputIconModule, TooltipModule,
        TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './branch.html',
    styleUrl: './branch.scss'
})
export class BranchPage implements OnInit {
    private readonly svc = inject(BranchService);
    private readonly companySvc = inject(CompanyService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    branches = signal<BranchResponseDto[]>([]);
    companyOptions = signal<CompanyOption[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    companyFilter: number | null = null;
    selectedId = 0;

    form: BranchCreateDto = this.emptyForm();
    openingTimeStr = '';   // 'HH:mm' bound to <input type="time">
    closingTimeStr = '';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.loadCompanies();
        // Debounced search — resets to first page on each change.
        this.search$.pipe(debounceTime(400)).subscribe(() => this.reloadFromStart());
    }

    /** Single source of truth: PrimeNG fires this on init, page, sort, and rows change. */
    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const sortOrder = e.sortOrder === 1 ? 'asc' : e.sortOrder === -1 ? 'desc' : undefined;

        const req: PagedRequest = {
            page,
            pageSize,
            search: this.searchValue?.trim() || undefined,
            sortField: (e.sortField as string) || undefined,
            sortOrder
        };

        this.svc.getPaged(req, this.companyFilter).subscribe({
            next: (res) => { this.branches.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('branch.error'), detail: this.t.instant('branch.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    /** Jump back to page 1 and refetch (used by search + company filter). */
    reloadFromStart() { this.dt().reset(); }

    loadCompanies() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(
                data.map(c => ({ label: c.companyName, value: c.companyId }))
            ),
            error: () => this.msg.add({ severity: 'warn', summary: this.t.instant('branch.warning'), detail: this.t.instant('branch.companiesLoadFailed') })
        });
    }

    openNew() {
        this.form = this.emptyForm();
        this.openingTimeStr = '';
        this.closingTimeStr = '';
        // Pre-select the company if the list is filtered to one.
        if (this.companyFilter) this.form.companyId = this.companyFilter;
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editBranch(b: BranchResponseDto) {
        this.selectedId = b.branchId;
        this.form = {
            companyId: b.companyId, branchName: b.branchName, email: b.email,
            phone: b.phone, address: b.address, city: b.city,
            managerName: b.managerName, isActive: b.isActive,
            openingTime: b.openingTime, closingTime: b.closingTime
        };
        this.openingTimeStr = (b.openingTime ?? '').slice(0, 5);
        this.closingTimeStr = (b.closingTime ?? '').slice(0, 5);
        this.isEditing = true;
        this.dialogVisible = true;
    }

    save() {
        if (!this.form.branchName || !this.form.companyId) return;
        this.saving.set(true);

        // <input type="time"> gives 'HH:mm'; backend TimeSpan wants 'HH:mm:ss'.
        this.form.openingTime = this.openingTimeStr ? `${this.openingTimeStr}:00` : null;
        this.form.closingTime = this.closingTimeStr ? `${this.closingTimeStr}:00` : null;

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, branchId: this.selectedId } as BranchUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('branch.success'), detail: this.t.instant(this.isEditing ? 'branch.updated' : 'branch.created') });
                this.reloadFromStart();
            },
            error: () => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('branch.error'), detail: this.t.instant('branch.operationFailed') }); }
        });
    }

    toggleStatus(b: BranchResponseDto) {
        this.svc.toggle(b.branchId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('branch.updatedTitle'), detail: this.t.instant('branch.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('branch.error'), detail: this.t.instant('branch.statusFailed') })
        });
    }

    confirmDelete(b: BranchResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('branch.deleteConfirm', { name: b.branchName }),
            header: this.t.instant('branch.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(b.branchId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('branch.deletedTitle'), detail: this.t.instant('branch.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('branch.error'), detail: this.t.instant('branch.deleteFailed') })
                });
            }
        });
    }

    /** Re-run the current lazy state (keeps page/sort) — used after toggle/delete. */
    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    closeDialog() { this.dialogVisible = false; }

    private emptyForm(): BranchCreateDto {
        return {
            companyId: 0, branchName: '', email: '', phone: '', address: '',
            city: '', managerName: '', openingTime: null, closingTime: null, isActive: true
        };
    }
}
