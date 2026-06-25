import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
import { debounceTime, switchMap, map } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CheckboxModule } from 'primeng/checkbox';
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
import { RoleService, RoleResponseDto, RoleCreateDto, RoleUpdateDto, RolePermissionDto } from '@/app/core/services/role.service';
import { ModuleService, ModuleResponseDto } from '@/app/core/services/module.service';
import { CompanyService } from '@/app/core/services/company.service';

interface CompanyOption { label: string; value: number; }
type PermKey = 'canView' | 'canAdd' | 'canEdit' | 'canDelete' | 'canExport' | 'canApprove';

@Component({
    selector: 'app-roles',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, TextareaModule, SelectModule, MultiSelectModule, ToggleSwitchModule, CheckboxModule,
        TagModule, ToastModule, ConfirmDialogModule, ToolbarModule, IconFieldModule,
        InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './roles.html',
    styleUrl: './roles.scss'
})
export class RolesPage implements OnInit {
    private readonly svc = inject(RoleService);
    private readonly moduleSvc = inject(ModuleService);
    private readonly companySvc = inject(CompanyService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    roles = signal<RoleResponseDto[]>([]);
    companyOptions = signal<CompanyOption[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly permCols: { key: PermKey; labelKey: string }[] = [
        { key: 'canView', labelKey: 'roles.permView' },
        { key: 'canAdd', labelKey: 'roles.permAdd' },
        { key: 'canEdit', labelKey: 'roles.permEdit' },
        { key: 'canDelete', labelKey: 'roles.permDelete' },
        { key: 'canExport', labelKey: 'roles.permExport' },
        { key: 'canApprove', labelKey: 'roles.permApprove' }
    ];

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: RoleCreateDto = this.emptyForm();
    matrix: RolePermissionDto[] = [];
    private allModules: ModuleResponseDto[] = [];

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.loadCompanies();
        this.loadModules();
        this.search$.pipe(debounceTime(400)).subscribe(() => this.reloadFromStart());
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
            next: (res) => { this.roles.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('roles.error'), detail: this.t.instant('roles.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }
    reloadFromStart() { this.dt().reset(); }

    loadCompanies() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { /* non-fatal: company list optional */ }
        });
    }

    loadModules() {
        this.moduleSvc.getAll().subscribe({
            next: (data) => this.allModules = data,
            error: () => this.msg.add({ severity: 'warn', summary: this.t.instant('roles.warning'), detail: this.t.instant('roles.modulesLoadFailed') })
        });
    }

    /** Build the matrix from all modules, overlaying any existing role permissions. */
    private buildMatrix(existing: RolePermissionDto[] = []) {
        this.matrix = this.allModules.map(m => {
            const ex = existing.find(p => p.moduleId === m.moduleId);
            return {
                moduleId: m.moduleId,
                moduleCode: m.moduleCode,
                moduleName: m.moduleName,
                canView: ex?.canView ?? false,
                canAdd: ex?.canAdd ?? false,
                canEdit: ex?.canEdit ?? false,
                canDelete: ex?.canDelete ?? false,
                canExport: ex?.canExport ?? false,
                canApprove: ex?.canApprove ?? false
            };
        });
    }

    allChecked(key: PermKey): boolean {
        return this.matrix.length > 0 && this.matrix.every(r => r[key]);
    }
    setColumn(key: PermKey, val: boolean) {
        this.matrix.forEach(r => (r[key] = val));
    }

    createCompanyIds: number[] = [];   // master multi-create (one role per company; empty = system-wide)

    openNew() {
        this.form = this.emptyForm();
        this.createCompanyIds = [];
        this.buildMatrix();
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editRole(r: RoleResponseDto) {
        this.selectedId = r.roleId;
        // Fetch the role fresh to get its full permission set.
        this.svc.getById(r.roleId).subscribe({
            next: (full) => {
                this.form = {
                    companyId: full.companyId, roleName: full.roleName, roleCode: full.roleCode,
                    description: full.description, isSystemRole: full.isSystemRole, isActive: full.isActive,
                    permissions: []
                };
                this.buildMatrix(full.permissions);
                this.isEditing = true;
                this.dialogVisible = true;
            },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('roles.error'), detail: this.t.instant('roles.detailsLoadFailed') })
        });
    }

    save() {
        if (!this.form.roleName || !this.form.roleCode) return;
        this.saving.set(true);

        const permsToSave = this.matrix.filter(p =>
            p.canView || p.canAdd || p.canEdit || p.canDelete || p.canExport || p.canApprove);

        const dto: RoleCreateDto = { ...this.form, roleCode: this.form.roleCode.toUpperCase(), permissions: [] };

        const done = () => {
            this.saving.set(false);
            this.dialogVisible = false;
            this.msg.add({ severity: 'success', summary: this.t.instant('roles.success'), detail: this.t.instant(this.isEditing ? 'roles.updated' : 'roles.created') });
            this.reloadFromStart();
        };
        const fail = (err: any) => {
            this.saving.set(false);
            this.msg.add({ severity: 'error', summary: this.t.instant('roles.error'), detail: err?.error?.message || this.t.instant('roles.operationFailed') });
        };

        if (this.isEditing) {
            this.svc.update({ ...dto, roleId: this.selectedId } as RoleUpdateDto).pipe(
                switchMap(saved => this.svc.savePermissions(saved.roleId, permsToSave).pipe(map(() => saved)))
            ).subscribe({ next: done, error: fail });
        } else {
            // Create one role per selected company (empty = a single system-wide role), each with the same permissions.
            const targets: (number | null)[] = this.createCompanyIds.length ? this.createCompanyIds : [null];
            const calls = targets.map(cid =>
                this.svc.create({ ...dto, companyId: cid }).pipe(
                    switchMap(saved => this.svc.savePermissions(saved.roleId, permsToSave).pipe(map(() => saved)))
                ));
            forkJoin(calls).subscribe({ next: done, error: fail });
        }
    }

    toggleStatus(r: RoleResponseDto) {
        if (r.isSystemRole) return;
        this.svc.toggle(r.roleId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('roles.updatedTitle'), detail: this.t.instant('roles.statusChanged') }); this.refresh(); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('roles.error'), detail: err?.error?.message || this.t.instant('roles.statusFailed') })
        });
    }

    confirmDelete(r: RoleResponseDto) {
        if (r.isSystemRole) return;
        this.confirm.confirm({
            message: this.t.instant('roles.deleteConfirm', { name: r.roleName }),
            header: this.t.instant('roles.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(r.roleId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('roles.deletedTitle'), detail: this.t.instant('roles.deleted') }); this.refresh(); },
                    error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('roles.error'), detail: err?.error?.message || this.t.instant('roles.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    closeDialog() { this.dialogVisible = false; }

    private emptyForm(): RoleCreateDto {
        return { companyId: null, roleName: '', roleCode: '', description: '', isSystemRole: false, isActive: true, permissions: [] };
    }
}
