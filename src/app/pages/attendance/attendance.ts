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
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { AttendanceService, AttendanceResponseDto, AttendanceMarkDto } from '@/app/core/services/attendance.service';
import { StaffService } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-attendance',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './attendance.html',
    styleUrl: './attendance.scss'
})
export class AttendancePage implements OnInit {
    private readonly svc = inject(AttendanceService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    rows_ = signal<AttendanceResponseDto[]>([]);
    staffOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 25;
    readonly statusOptions = [
        { label: this.t.instant('attendance.statusAuto'), value: '' },
        { label: this.t.instant('attendance.statusAbsent'), value: 'Absent' },
        { label: this.t.instant('attendance.statusLeave'), value: 'Leave' },
        { label: this.t.instant('attendance.statusHoliday'), value: 'Holiday' }
    ];

    fromStr = new Date().toISOString().slice(0, 10);
    toStr = new Date().toISOString().slice(0, 10);
    searchValue = '';

    dialogVisible = false;
    form: AttendanceMarkDto = this.emptyForm();
    inStr = '';
    outStr = '';
    statusSel = '';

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
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, this.fromStr, this.toStr).subscribe({
            next: (res) => { this.rows_.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('attendance.toast.error'), detail: this.t.instant('attendance.toast.failedLoad') }); }
        });
    }

    applyRange() { this.dt().reset(); }
    onSearch(_: string) { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.form.attendanceDate = this.fromStr || new Date().toISOString().slice(0, 10);
        this.inStr = '09:00';
        this.outStr = '17:00';
        this.statusSel = '';
        this.dialogVisible = true;
    }

    canSave(): boolean { return !!(this.form.staffId && this.form.attendanceDate); }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.status = this.statusSel || null;
        const isAbsence = this.statusSel === 'Absent' || this.statusSel === 'Leave' || this.statusSel === 'Holiday';
        this.form.checkIn = !isAbsence && this.inStr ? `${this.inStr}:00` : null;
        this.form.checkOut = !isAbsence && this.outStr ? `${this.outStr}:00` : null;

        this.svc.mark(this.form).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('attendance.toast.saved'), detail: this.t.instant('attendance.toast.recorded') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('attendance.toast.error'), detail: err?.error?.message || this.t.instant('attendance.toast.failed') }); }
        });
    }

    processBiometric() {
        this.svc.processBiometric(this.fromStr).subscribe({
            next: (r) => {
                this.msg.add({ severity: 'info', summary: this.t.instant('attendance.toast.processed'), detail: `${r.processed} ${this.t.instant('attendance.toast.processedDetail')}` });
                this.dt().reset();
            },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('attendance.toast.error'), detail: this.t.instant('attendance.toast.processingFailed') })
        });
    }

    confirmDelete(a: AttendanceResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('attendance.confirm.deleteMessage', { name: a.staffName, date: a.attendanceDate }),
            header: this.t.instant('attendance.confirm.deleteHeader'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(a.attendanceId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('attendance.toast.deleted'), detail: this.t.instant('attendance.toast.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('attendance.toast.error'), detail: this.t.instant('attendance.toast.deleteFailed') })
                });
            }
        });
    }

    private refresh() { const dt = this.dt(); dt.onLazyLoad.emit(dt.createLazyLoadMetadata()); }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Present': return 'success';
            case 'Late': return 'warn';
            case 'Half-Day': return 'info';
            case 'Absent': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyForm(): AttendanceMarkDto {
        return { companyId: 0, branchId: null, staffId: 0, attendanceDate: '', checkIn: null, checkOut: null, status: null, notes: '' };
    }
}
