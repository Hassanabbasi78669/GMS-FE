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
import { ShiftService, ShiftResponseDto, ShiftCreateDto, ShiftUpdateDto } from '@/app/core/services/shift.service';
import { CompanyService } from '@/app/core/services/company.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-shifts',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './shifts.html',
    styleUrl: './shifts.scss'
})
export class ShiftsPage implements OnInit {
    private readonly svc = inject(ShiftService);
    private readonly companySvc = inject(CompanyService);
    private readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    shifts = signal<ShiftResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly shiftTypes = [
        { label: this.t.instant('shifts.typeDay'), value: 'Day' },
        { label: this.t.instant('shifts.typeNight'), value: 'Night' },
        { label: this.t.instant('shifts.typeRotational'), value: 'Rotational' },
        { label: this.t.instant('shifts.typeFlexible'), value: 'Flexible' }
    ];
    readonly colors = [
        { label: this.t.instant('shifts.colorBlue'), value: '#3b82f6' }, { label: this.t.instant('shifts.colorGreen'), value: '#10b981' }, { label: this.t.instant('shifts.colorAmber'), value: '#f59e0b' },
        { label: this.t.instant('shifts.colorRed'), value: '#ef4444' }, { label: this.t.instant('shifts.colorPurple'), value: '#8b5cf6' }, { label: this.t.instant('shifts.colorCyan'), value: '#06b6d4' }, { label: this.t.instant('shifts.colorPink'), value: '#ec4899' }
    ];

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: ShiftCreateDto = this.emptyForm();
    startStr = '09:00';
    endStr = '17:00';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { }
        });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.shifts.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('shifts.toast.error'), detail: this.t.instant('shifts.toast.failedLoad') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        this.form = this.emptyForm();
        const active = this.ctx.activeCompanyId();
        const opts = this.companyOptions();
        this.form.companyId = active ?? (opts.length === 1 ? opts[0].value : 0);
        this.startStr = '09:00';
        this.endStr = '17:00';
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editShift(s: ShiftResponseDto) {
        this.selectedId = s.shiftId;
        this.form = { ...s };
        this.startStr = (s.startTime ?? '').slice(0, 5);
        this.endStr = (s.endTime ?? '').slice(0, 5);
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.form.companyId && this.form.shiftName && this.startStr && this.endStr);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.startTime = `${this.startStr}:00`;
        this.form.endTime = `${this.endStr}:00`;

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, shiftId: this.selectedId } as ShiftUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('shifts.toast.success'), detail: this.isEditing ? this.t.instant('shifts.toast.updatedDetail') : this.t.instant('shifts.toast.createdDetail') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('shifts.toast.error'), detail: err?.error?.message || this.t.instant('shifts.toast.failed') }); }
        });
    }

    toggleStatus(s: ShiftResponseDto) {
        this.svc.toggle(s.shiftId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('shifts.toast.updated'), detail: this.t.instant('shifts.toast.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('shifts.toast.error'), detail: this.t.instant('shifts.toast.failed') })
        });
    }

    confirmDelete(s: ShiftResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('shifts.confirm.deleteMessage', { name: s.shiftName }),
            header: this.t.instant('shifts.confirm.deleteHeader'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(s.shiftId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('shifts.toast.deleted'), detail: this.t.instant('shifts.toast.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('shifts.toast.error'), detail: this.t.instant('shifts.toast.deleteFailed') })
                });
            }
        });
    }

    private refresh() { const dt = this.dt(); dt.onLazyLoad.emit(dt.createLazyLoadMetadata()); }

    private emptyForm(): ShiftCreateDto {
        return { companyId: 0, branchId: null, shiftName: '', shiftType: 'Day', startTime: '', endTime: '', gracePeriodMinutes: 15, breakMinutes: 0, color: '#3b82f6', notes: '', isActive: true };
    }
}
