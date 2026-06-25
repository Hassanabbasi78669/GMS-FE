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
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { LeaveService, LeaveResponseDto, LeaveCreateDto } from '@/app/core/services/leave.service';
import { StaffService } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-leaves',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './leaves.html',
    styleUrl: './leaves.scss'
})
export class LeavesPage implements OnInit {
    private readonly svc = inject(LeaveService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    leaves = signal<LeaveResponseDto[]>([]);
    staffOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly leaveTypes = [
        { label: this.t.instant('leaves.typeCasual'), value: 'Casual' },
        { label: this.t.instant('leaves.typeSick'), value: 'Sick' },
        { label: this.t.instant('leaves.typeAnnual'), value: 'Annual' },
        { label: this.t.instant('leaves.typeUnpaid'), value: 'Unpaid' },
        { label: this.t.instant('leaves.typeMaternity'), value: 'Maternity' },
        { label: this.t.instant('leaves.typeOther'), value: 'Other' }
    ];

    dialogVisible = false;
    searchValue = '';
    form: LeaveCreateDto = this.emptyForm();
    startStr = '';
    endStr = '';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.staffSvc.getLookup(false).subscribe({
            next: (list) => this.staffOptions.set(list.map(s => ({ label: `${s.fullName} (${s.staffCode})`, value: s.staffId }))),
            error: () => { }
        });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const sortOrder = e.sortOrder === 1 ? 'asc' : e.sortOrder === -1 ? 'desc' : undefined;

        const req: PagedRequest = {
            page, pageSize,
            search: this.searchValue?.trim() || undefined,
            sortField: (e.sortField as string) || undefined,
            sortOrder
        };

        this.svc.getPaged(req).subscribe({
            next: (res) => { this.leaves.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('leaves.toast.error'), detail: this.t.instant('leaves.toast.failedLoad') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.startStr = new Date().toISOString().slice(0, 10);
        this.endStr = this.startStr;
        this.recalcDays();
        this.dialogVisible = true;
    }

    recalcDays() {
        if (this.startStr && this.endStr) {
            const ms = new Date(this.endStr).getTime() - new Date(this.startStr).getTime();
            this.form.days = Math.max(1, Math.round(ms / 86400000) + 1);
        }
    }

    canSave(): boolean {
        return !!(this.form.staffId && this.form.leaveType && this.startStr && this.endStr && this.form.days > 0);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.startDate = this.startStr;
        this.form.endDate = this.endStr;
        this.svc.create(this.form).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('leaves.toast.success'), detail: this.t.instant('leaves.toast.submitted') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('leaves.toast.error'), detail: err?.error?.message || this.t.instant('leaves.toast.failed') }); }
        });
    }

    approve(l: LeaveResponseDto) {
        this.svc.approve(l.leaveId).subscribe({
            next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('leaves.toast.approved'), detail: this.t.instant('leaves.toast.leaveApproved') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('leaves.toast.error'), detail: this.t.instant('leaves.toast.failed') })
        });
    }

    reject(l: LeaveResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('leaves.confirm.rejectMessage', { type: l.leaveType, name: l.staffName }),
            header: this.t.instant('leaves.confirm.rejectHeader'),
            icon: 'pi pi-times-circle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.reject(l.leaveId).subscribe({
                    next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('leaves.toast.rejected'), detail: this.t.instant('leaves.toast.leaveRejected') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('leaves.toast.error'), detail: this.t.instant('leaves.toast.failed') })
                });
            }
        });
    }

    confirmDelete(l: LeaveResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('leaves.confirm.deleteMessage'),
            header: this.t.instant('leaves.confirm.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(l.leaveId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('leaves.toast.deleted'), detail: this.t.instant('leaves.toast.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('leaves.toast.error'), detail: this.t.instant('leaves.toast.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Approved': return 'success';
            case 'Pending': return 'warn';
            case 'Rejected': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyForm(): LeaveCreateDto {
        return { companyId: 0, branchId: null, staffId: 0, leaveType: 'Casual', startDate: '', endDate: '', days: 1, reason: '' };
    }
}
