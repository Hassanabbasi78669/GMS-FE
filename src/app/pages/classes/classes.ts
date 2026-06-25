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
import { ClassService, ClassResponseDto, ClassCreateDto, ClassUpdateDto } from '@/app/core/services/class.service';
import { StaffService } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-classes',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, TextareaModule,
        InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './classes.html'
})
export class ClassesPage implements OnInit {
    private readonly svc = inject(ClassService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    classes = signal<ClassResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);
    trainerOptions = signal<Option[]>([]);

    readonly rows = 10;
    searchValue = '';
    dialogVisible = false;
    isEditing = false;
    selectedId = 0;
    form: ClassCreateDto = this.emptyForm();

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.staffSvc.getLookup(true).subscribe({ next: (l) => this.trainerOptions.set(l.map(s => ({ label: s.fullName, value: s.staffId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.classes.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('classes.error'), detail: this.t.instant('classes.loadError') }); }
        });
    }
    onSearch() { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('classes.selectContext'), detail: this.t.instant('classes.selectContextDetail') }); return; }
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.isEditing = false;
        this.dialogVisible = true;
    }
    editClass(c: ClassResponseDto) {
        this.selectedId = c.classId;
        this.form = { companyId: c.companyId, branchId: c.branchId ?? null, name: c.name, category: c.category, description: c.description, defaultTrainerId: c.defaultTrainerId ?? null, capacity: c.capacity, durationMins: c.durationMins, color: c.color, fee: c.fee, isActive: c.isActive };
        this.isEditing = true;
        this.dialogVisible = true;
    }
    canSave(): boolean { return !!(this.form.name && this.form.capacity > 0 && this.form.durationMins > 0); }
    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const done = () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('classes.saveSuccess'), detail: this.t.instant(this.isEditing ? 'classes.updated' : 'classes.created') }); this.dt().reset(); };
        const fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('classes.error'), detail: err?.error?.message || this.t.instant('classes.operationFailed') }); };
        if (this.isEditing) this.svc.update({ ...this.form, classId: this.selectedId } as ClassUpdateDto).subscribe({ next: done, error: fail });
        else this.svc.create(this.form).subscribe({ next: done, error: fail });
    }
    confirmDelete(c: ClassResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('classes.deleteConfirm', { name: c.name }), header: this.t.instant('classes.deleteHeader'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(c.classId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.delete'), detail: this.t.instant('classes.deleted') }); this.dt().reset(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('classes.error'), detail: this.t.instant('classes.deleteFailed') })
            })
        });
    }
    private emptyForm(): ClassCreateDto {
        return { companyId: 0, branchId: null, name: '', category: '', description: '', defaultTrainerId: null, capacity: 20, durationMins: 60, color: '#6366f1', fee: 0, isActive: true };
    }
}
