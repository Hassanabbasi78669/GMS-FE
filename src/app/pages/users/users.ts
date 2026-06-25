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
import { MultiSelectModule } from 'primeng/multiselect';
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
import { UserService, UserResponseDto, UserCreateDto, UserUpdateDto } from '@/app/core/services/user.service';
import { CompanyService } from '@/app/core/services/company.service';
import { BranchService, BranchResponseDto } from '@/app/core/services/branch.service';
import { RoleService } from '@/app/core/services/role.service';
import { ImageUpload } from '@/app/shared/image-upload';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-users',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, SelectModule, MultiSelectModule, ToggleSwitchModule, TagModule,
        ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule,
        ImageUpload, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './users.html',
    styleUrl: './users.scss'
})
export class UsersPage implements OnInit {
    private readonly svc = inject(UserService);
    private readonly companySvc = inject(CompanyService);
    private readonly branchSvc = inject(BranchService);
    private readonly roleSvc = inject(RoleService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    users = signal<UserResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    roleOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    private allBranches: BranchResponseDto[] = [];

    readonly rows = 10;
    private readonly userTypeDefs: { labelKey: string; value: string }[] = [
        { labelKey: 'users.typeSuperAdmin', value: 'SUPERADMIN' },
        { labelKey: 'users.typeAdmin', value: 'ADMIN' },
        { labelKey: 'users.typeStaff', value: 'STAFF' },
        { labelKey: 'users.typeMember', value: 'MEMBER' }
    ];

    get userTypes(): { label: string; value: string }[] {
        return this.userTypeDefs.map(t => ({ label: this.t.instant(t.labelKey), value: t.value }));
    }

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;
    createPassword = '';

    form: UserCreateDto = this.emptyForm();

    // Change-password dialog
    pwdDialogVisible = false;
    pwdUserId = 0;
    pwdUserName = '';
    currentPassword = '';
    newPassword = '';
    confirmPassword = '';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.loadLookups();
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
            next: (res) => { this.users.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('users.error'), detail: this.t.instant('users.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    private loadLookups() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { }
        });
        this.branchSvc.getAll().subscribe({
            next: (data) => this.allBranches = data,
            error: () => { }
        });
        this.roleSvc.getAll().subscribe({
            next: (data) => this.roleOptions.set(data.map(r => ({ label: r.roleName, value: r.roleId }))),
            error: () => { }
        });
    }

    filteredBranchOptions(): Option[] {
        const selected = this.form.companyIds;
        const list = selected.length
            ? this.allBranches.filter(b => selected.includes(b.companyId))
            : this.allBranches;
        return list.map(b => ({ label: `${b.branchName} (${b.companyName})`, value: b.branchId }));
    }

    onCompaniesChange() {
        // Drop any selected branch that no longer belongs to a selected company.
        const valid = new Set(this.filteredBranchOptions().map(o => o.value));
        this.form.branchIds = this.form.branchIds.filter(id => valid.has(id));
    }

    openNew() {
        this.form = this.emptyForm();
        this.createPassword = '';
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editUser(u: UserResponseDto) {
        this.selectedId = u.userId;
        // Map role names back to ids via the loaded role options.
        const roleIds = this.roleOptions().filter(o => u.roles.includes(o.label)).map(o => o.value);
        this.form = {
            companyId: u.companyId, branchId: u.branchId,
            firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone,
            password: '', userType: u.userType, profileImage: u.profileImage, isActive: u.isActive,
            roleIds, companyIds: [...u.companyIds], branchIds: [...u.branchIds]
        };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.form.firstName && this.form.lastName && this.form.email && this.form.userType
            && (this.isEditing || this.createPassword));
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);

        // Primary/home context = first selected company/branch.
        this.form.companyId = this.form.companyIds[0] ?? null;
        this.form.branchId = this.form.branchIds[0] ?? null;

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, userId: this.selectedId } as UserUpdateDto)
            : this.svc.create({ ...this.form, password: this.createPassword });

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('users.success'), detail: this.t.instant(this.isEditing ? 'users.updated' : 'users.created') });
                this.dt().reset();
            },
            error: (err) => {
                this.saving.set(false);
                this.msg.add({ severity: 'error', summary: this.t.instant('users.error'), detail: err?.error?.message || this.t.instant('users.operationFailed') });
            }
        });
    }

    openPassword(u: UserResponseDto) {
        this.pwdUserId = u.userId;
        this.pwdUserName = u.fullName;
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        this.pwdDialogVisible = true;
    }

    savePassword() {
        if (!this.currentPassword || !this.newPassword || this.newPassword !== this.confirmPassword) return;
        this.saving.set(true);
        this.svc.changePassword({ userId: this.pwdUserId, currentPassword: this.currentPassword, newPassword: this.newPassword }).subscribe({
            next: () => {
                this.saving.set(false);
                this.pwdDialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('users.success'), detail: this.t.instant('users.passwordChanged') });
            },
            error: (err) => {
                this.saving.set(false);
                this.msg.add({ severity: 'error', summary: this.t.instant('users.error'), detail: err?.error?.message || this.t.instant('users.passwordFailed') });
            }
        });
    }

    toggleStatus(u: UserResponseDto) {
        this.svc.toggle(u.userId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('users.updatedTitle'), detail: this.t.instant('users.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('users.error'), detail: this.t.instant('users.statusFailed') })
        });
    }

    confirmDelete(u: UserResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('users.deleteConfirm', { name: u.fullName }),
            header: this.t.instant('users.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(u.userId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('users.deletedTitle'), detail: this.t.instant('users.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('users.error'), detail: this.t.instant('users.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    // --- display helpers ---
    initials(u: UserResponseDto): string {
        return ((u.firstName?.[0] ?? '') + (u.lastName?.[0] ?? '')).toUpperCase() || '?';
    }
    avatarColor(u: UserResponseDto): string {
        const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
        return colors[(u.userId ?? 0) % colors.length];
    }
    typeSeverity(t: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (t) {
            case 'SUPERADMIN': return 'danger';
            case 'ADMIN': return 'warn';
            case 'STAFF': return 'info';
            case 'MEMBER': return 'success';
            default: return 'secondary';
        }
    }

    private emptyForm(): UserCreateDto {
        return {
            companyId: null, branchId: null, firstName: '', lastName: '', email: '', phone: '',
            password: '', userType: 'STAFF', profileImage: null, isActive: true,
            roleIds: [], companyIds: [], branchIds: []
        };
    }
}
