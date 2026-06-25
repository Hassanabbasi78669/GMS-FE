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
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { LockerService, LockerResponseDto, LockerCreateDto, LockerUpdateDto, LockerAssignDto } from '@/app/core/services/locker.service';
import { MemberService } from '@/app/core/services/member.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-lockers',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, CheckboxModule, TagModule,
        ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './lockers.html',
    styleUrl: './lockers.scss'
})
export class LockersPage implements OnInit {
    private readonly svc = inject(LockerService);
    private readonly memberSvc = inject(MemberService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    lockers = signal<LockerResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);
    memberOptions = signal<Option[]>([]);

    readonly rows = 10;
    private readonly sizeKeys = ['Small', 'Medium', 'Large'];
    private readonly statusKeys = ['Available', 'Occupied', 'Maintenance'];
    sizes() { return this.sizeKeys.map(s => ({ label: this.t.instant('lockers.size.' + s), value: s })); }
    statusFilters() { return [{ label: this.t.instant('common.all'), value: '' }, ...this.statusKeys.map(s => ({ label: this.t.instant('lockers.status.' + s), value: s }))]; }
    statusFilter = '';
    searchValue = '';

    dialogVisible = false;
    isEditing = false;
    selectedId = 0;
    form: LockerCreateDto = this.emptyForm();

    assignVisible = false;
    selected: LockerResponseDto | null = null;
    assignForm: LockerAssignDto = { lockerId: 0, memberId: 0, startDate: null, months: 1, fee: 0, addCharge: true };
    assignStartStr = '';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, this.statusFilter || undefined).subscribe({
            next: (res) => { this.lockers.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('lockers.loadError') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }
    onFilter() { this.dt().reset(); }

    private gated(): boolean {
        if (this.ctx.isSingleContext()) return true;
        this.msg.add({ severity: 'warn', summary: this.t.instant('lockers.selectContext'), detail: this.t.instant('lockers.selectContextDetail') });
        return false;
    }

    openNew() {
        if (!this.gated()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editLocker(l: LockerResponseDto) {
        this.selectedId = l.lockerId;
        this.form = { companyId: l.companyId, branchId: l.branchId ?? null, lockerNumber: l.lockerNumber, section: l.section, size: l.size, rentFee: l.rentFee, notes: l.notes, isActive: l.isActive };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean { return !!this.form.lockerNumber; }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const done = () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant(this.isEditing ? 'lockers.updated' : 'lockers.created') }); this.dt().reset(); };
        const fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.operationFailed') }); };
        if (this.isEditing) this.svc.update({ ...this.form, lockerId: this.selectedId } as LockerUpdateDto).subscribe({ next: done, error: fail });
        else this.svc.create(this.form).subscribe({ next: done, error: fail });
    }

    openAssign(l: LockerResponseDto) {
        if (!this.gated()) return;
        this.selected = l;
        this.assignForm = { lockerId: l.lockerId, memberId: 0, startDate: null, months: 1, fee: l.rentFee, addCharge: true };
        this.assignStartStr = new Date().toISOString().slice(0, 10);
        this.assignVisible = true;
    }

    canAssign(): boolean { return !!(this.assignForm.memberId && this.assignForm.months > 0); }

    saveAssign() {
        if (!this.canAssign()) return;
        this.saving.set(true);
        this.assignForm.startDate = this.assignStartStr || null;
        this.svc.assign(this.assignForm).subscribe({
            next: () => { this.saving.set(false); this.assignVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('lockers.assignedToast'), detail: this.t.instant('lockers.assignedDetail') }); this.refresh(); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('lockers.assignFailed') }); }
        });
    }

    release(l: LockerResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('lockers.releaseConfirm', { number: l.lockerNumber, member: l.assignedMemberName }),
            header: this.t.instant('lockers.releaseHeader'), icon: 'pi pi-unlock', acceptButtonStyleClass: 'p-button-warn',
            accept: () => this.svc.release(l.lockerId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('lockers.releasedToast'), detail: this.t.instant('lockers.releasedDetail') }); this.refresh(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('lockers.releaseFailed') })
            })
        });
    }

    toggleMaintenance(l: LockerResponseDto) {
        this.svc.toggleMaintenance(l.lockerId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('common.updated'), detail: this.t.instant('lockers.statusChanged') }); this.refresh(); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') })
        });
    }

    confirmDelete(l: LockerResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('lockers.deleteConfirm', { number: l.lockerNumber }),
            header: this.t.instant('common.confirmDelete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(l.lockerId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('lockers.deletedDetail') }); this.refresh(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
            })
        });
    }

    private refresh() { const dt = this.dt(); dt.onLazyLoad.emit(dt.createLazyLoadMetadata()); }

    isExpired(l: LockerResponseDto): boolean {
        return l.status === 'Occupied' && !!l.expiryDate && new Date(l.expiryDate) < new Date();
    }

    statusSeverity(s: string): 'success' | 'warn' | 'danger' | 'secondary' {
        switch (s) { case 'Available': return 'success'; case 'Occupied': return 'danger'; case 'Maintenance': return 'warn'; default: return 'secondary'; }
    }

    private emptyForm(): LockerCreateDto {
        return { companyId: 0, branchId: null, lockerNumber: '', section: '', size: 'Medium', rentFee: 0, notes: '', isActive: true };
    }
}
