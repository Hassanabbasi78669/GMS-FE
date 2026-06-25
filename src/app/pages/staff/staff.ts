import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
import { StaffService, StaffResponseDto, StaffCreateDto, StaffUpdateDto } from '@/app/core/services/staff.service';
import { UserService } from '@/app/core/services/user.service';
import { PortalAccountService } from '@/app/core/services/portal-account.service';
import { ContextService } from '@/app/core/services/context.service';
import { ImageUpload } from '@/app/shared/image-upload';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-staff',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, ImageUpload, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './staff.html',
    styleUrl: './staff.scss'
})
export class StaffPage implements OnInit {
    private readonly svc = inject(StaffService);
    private readonly userSvc = inject(UserService);
    private readonly portalSvc = inject(PortalAccountService);
    readonly ctx = inject(ContextService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    loginDialogVisible = false;
    loginStaffId = 0;
    loginStaffName = '';
    loginEmail = '';
    loginPassword = '';
    loginSaving = false;

    openCreateLogin(s: StaffResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.loginStaffId = s.staffId;
        this.loginStaffName = `${s.firstName} ${s.lastName}`;
        this.loginEmail = s.email ?? '';
        this.loginPassword = '';
        this.loginDialogVisible = true;
    }
    saveLogin() {
        if (!this.loginEmail || !this.loginPassword) return;
        this.loginSaving = true;
        this.portalSvc.createStaff({ staffId: this.loginStaffId, email: this.loginEmail, password: this.loginPassword }).subscribe({
            next: () => { this.loginSaving = false; this.loginDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('staff.toast.loginCreated'), detail: this.t.instant('staff.toast.loginCreatedDetail', { name: this.loginStaffName }) }); },
            error: (err) => { this.loginSaving = false; this.msg.add({ severity: 'error', summary: this.t.instant('staff.toast.error'), detail: err?.error?.message || this.t.instant('staff.toast.failedCreateLogin') }); }
        });
    }

    private readonly dt = viewChild.required<Table>('dt');

    /** Driven by route data: /staff -> false, /trainers -> true. */
    trainersOnly = false;

    staff = signal<StaffResponseDto[]>([]);
    userOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    designations() {
        return [
            { label: this.t.instant('staff.desigManager'), value: 'Manager' },
            { label: this.t.instant('staff.desigBranchManager'), value: 'Branch Manager' },
            { label: this.t.instant('staff.desigReceptionist'), value: 'Receptionist' },
            { label: this.t.instant('staff.desigTrainer'), value: 'Trainer' },
            { label: this.t.instant('staff.desigPersonalTrainer'), value: 'Personal Trainer' },
            { label: this.t.instant('staff.desigAccountant'), value: 'Accountant' },
            { label: this.t.instant('staff.desigSales'), value: 'Sales' },
            { label: this.t.instant('staff.desigCleaner'), value: 'Cleaner' },
            { label: this.t.instant('staff.desigSecurity'), value: 'Security' },
            { label: this.t.instant('staff.desigOther'), value: 'Other' }
        ];
    }
    genders() {
        return [
            { label: this.t.instant('staff.genderMale'), value: 'Male' },
            { label: this.t.instant('staff.genderFemale'), value: 'Female' },
            { label: this.t.instant('staff.genderOther'), value: 'Other' }
        ];
    }
    statuses() {
        return [
            { label: this.t.instant('staff.statusActive'), value: 'Active' },
            { label: this.t.instant('staff.statusInactive'), value: 'Inactive' },
            { label: this.t.instant('staff.statusOnLeave'), value: 'On Leave' }
        ];
    }

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: StaffCreateDto = this.emptyForm();
    dobStr = '';
    joinStr = '';

    feeTypes() {
        return [
            { label: this.t.instant('staff.feeTypeMonthly'), value: 'Monthly' },
            { label: this.t.instant('staff.feeTypeOneTime'), value: 'OneTime' }
        ];
    }
    readonly staffSteps = [{ n: 1, key: 'staff.stepPersonal' }, { n: 2, key: 'staff.stepContact' }, { n: 3, key: 'staff.stepJobRole' }];
    step = signal(1);
    nextStep() { if (this.step() < this.staffSteps.length) this.step.set(this.step() + 1); }
    prevStep() { if (this.step() > 1) this.step.set(this.step() - 1); }

    private readonly search$ = new Subject<void>();

    get title(): string { return this.t.instant(this.trainersOnly ? 'staff.titleTrainers' : 'staff.titleStaff'); }
    get icon(): string { return this.trainersOnly ? 'pi pi-bolt' : 'pi pi-briefcase'; }
    get subtitle(): string { return this.t.instant(this.trainersOnly ? 'staff.subtitleTrainers' : 'staff.subtitleStaff'); }
    get addLabel(): string { return this.t.instant(this.trainersOnly ? 'staff.addTrainer' : 'staff.addStaff'); }
    get dialogHeader(): string {
        return this.isEditing
            ? this.t.instant('staff.editTitle', { name: this.title })
            : this.t.instant(this.trainersOnly ? 'staff.newTrainer' : 'staff.newStaff');
    }

    ngOnInit() {
        this.trainersOnly = !!this.route.snapshot.data['trainersOnly'];
        this.ctx.init();
        this.userSvc.getAll().subscribe({
            next: (users) => this.userOptions.set(users.map(u => ({ label: `${u.fullName} (${u.email})`, value: u.userId }))),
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

        this.svc.getPaged(req, this.trainersOnly).subscribe({
            next: (res) => { this.staff.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('staff.toast.error'), detail: this.t.instant('staff.toast.failedLoad') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.form.isTrainer = this.trainersOnly;
        if (this.trainersOnly) this.form.designation = 'Trainer';
        this.dobStr = '';
        this.joinStr = new Date().toISOString().slice(0, 10);
        this.step.set(1);
        this.isEditing = false;
        this.dialogVisible = true;
    }

    openDetail(s: StaffResponseDto) { this.router.navigate(['/staff', s.staffId]); }

    editStaff(s: StaffResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.selectedId = s.staffId;
        this.form = { ...s };
        this.dobStr = (s.dateOfBirth ?? '').slice(0, 10);
        this.joinStr = (s.joinDate ?? '').slice(0, 10);
        this.step.set(1);
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.form.firstName && this.form.lastName && this.form.companyId);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.dateOfBirth = this.dobStr || null;
        this.form.joinDate = this.joinStr || null;

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, staffId: this.selectedId } as StaffUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('staff.toast.success'), detail: this.t.instant('staff.toast.resultDetail', { title: this.title, action: this.t.instant(this.isEditing ? 'staff.toast.updated' : 'staff.toast.created') }) });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('staff.toast.error'), detail: err?.error?.message || this.t.instant('staff.toast.operationFailed') }); }
        });
    }

    toggleStatus(s: StaffResponseDto) {
        this.svc.toggle(s.staffId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('staff.toast.statusUpdated'), detail: this.t.instant('staff.toast.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('staff.toast.error'), detail: this.t.instant('staff.toast.failedUpdateStatus') })
        });
    }

    confirmDelete(s: StaffResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('staff.confirm.deleteMessage', { name: `${s.firstName} ${s.lastName}` }),
            header: this.t.instant('staff.confirm.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(s.staffId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('staff.toast.deleted'), detail: this.t.instant('staff.toast.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('staff.toast.error'), detail: this.t.instant('staff.toast.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    initials(s: StaffResponseDto): string {
        return ((s.firstName?.[0] ?? '') + (s.lastName?.[0] ?? '')).toUpperCase() || '?';
    }
    statusSeverity(st?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (st) {
            case 'Active': return 'success';
            case 'On Leave': return 'warn';
            case 'Inactive': return 'secondary';
            default: return 'secondary';
        }
    }

    private emptyForm(): StaffCreateDto {
        return {
            companyId: 0, branchId: null, userId: null, firstName: '', lastName: '', gender: 'Male',
            dateOfBirth: null, cnic: '', biometricId: '', profileImage: null, email: '', phone: '', address: '', city: '',
            designation: '', department: '', joinDate: null, salary: 0, isTrainer: false,
            specialization: '', certifications: '', trainerFee: 0, trainerFeeType: 'Monthly',
            status: 'Active', notes: '', isActive: true
        };
    }
}
