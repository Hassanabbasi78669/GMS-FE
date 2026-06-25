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
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { DeviceService, DeviceResponseDto, DeviceCreateDto, DeviceUpdateDto } from '@/app/core/services/device.service';
import { ContextService } from '@/app/core/services/context.service';

@Component({
    selector: 'app-devices',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, SelectModule,
        ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './devices.html'
})
export class DevicesPage implements OnInit {
    private readonly svc = inject(DeviceService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    devices = signal<DeviceResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly deviceTypes = ['Biometric', 'Card', 'Turnstile'].map(t => ({ label: t, value: t }));
    searchValue = '';

    dialogVisible = false;
    isEditing = false;
    selectedId = 0;
    form: DeviceCreateDto = this.emptyForm();

    private readonly search$ = new Subject<void>();

    ngOnInit() { this.ctx.init(); this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset()); }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.devices.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('devices.loadFailed') }); }
        });
    }
    onSearch() { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('devices.selectContext'), detail: this.t.instant('devices.selectContextDetail') }); return; }
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.isEditing = false;
        this.dialogVisible = true;
    }
    editDevice(d: DeviceResponseDto) {
        this.selectedId = d.deviceId;
        this.form = { companyId: d.companyId, branchId: d.branchId ?? null, deviceCode: d.deviceCode, name: d.name, section: d.section, deviceType: d.deviceType, location: d.location, isActive: d.isActive };
        this.isEditing = true;
        this.dialogVisible = true;
    }
    canSave(): boolean { return !!(this.form.deviceCode && this.form.name); }
    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const done = () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.isEditing ? this.t.instant('devices.updated') : this.t.instant('devices.created') }); this.dt().reset(); };
        const fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('devices.operationFailed') }); };
        if (this.isEditing) this.svc.update({ ...this.form, deviceId: this.selectedId } as DeviceUpdateDto).subscribe({ next: done, error: fail });
        else this.svc.create(this.form).subscribe({ next: done, error: fail });
    }
    copyKey(d: DeviceResponseDto) {
        navigator.clipboard?.writeText(d.apiKey);
        this.msg.add({ severity: 'info', summary: this.t.instant('devices.copied'), detail: this.t.instant('devices.apiKeyCopied') });
    }
    confirmDelete(d: DeviceResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('devices.deleteConfirm', { name: d.name }), header: this.t.instant('common.confirmDelete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(d.deviceId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('devices.deleted') }); this.dt().reset(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
            })
        });
    }
    private emptyForm(): DeviceCreateDto {
        return { companyId: 0, branchId: null, deviceCode: '', name: '', section: '', deviceType: 'Biometric', location: '', isActive: true };
    }
}
