import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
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
import { MemberService, MemberResponseDto, MemberCreateDto, MemberUpdateDto } from '@/app/core/services/member.service';
import { StaffService } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';
import { PortalAccountService } from '@/app/core/services/portal-account.service';
import { ImageUpload } from '@/app/shared/image-upload';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-members',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, MultiSelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, ImageUpload, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './members.html',
    styleUrl: './members.scss'
})
export class MembersPage implements OnInit {
    private readonly svc = inject(MemberService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly router = inject(Router);
    private readonly portalSvc = inject(PortalAccountService);
    private readonly t = inject(TranslateService);

    loginDialogVisible = false;
    loginMemberId = 0;
    loginMemberName = '';
    loginEmail = '';
    loginPassword = '';
    loginSaving = false;

    openCreateLogin(m: MemberResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.loginMemberId = m.memberId;
        this.loginMemberName = `${m.firstName} ${m.lastName}`;
        this.loginEmail = m.email ?? '';
        this.loginPassword = '';
        this.loginDialogVisible = true;
    }
    saveLogin() {
        if (!this.loginEmail || !this.loginPassword) return;
        this.loginSaving = true;
        this.portalSvc.createMember({ memberId: this.loginMemberId, email: this.loginEmail, password: this.loginPassword }).subscribe({
            next: () => { this.loginSaving = false; this.loginDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('members.loginCreated'), detail: this.t.instant('members.canSignIn', { name: this.loginMemberName }) }); },
            error: (err: any) => { this.loginSaving = false; this.msg.add({ severity: 'error', summary: this.t.instant('members.toastErr'), detail: err?.error?.message || this.t.instant('members.loginFailed') }); }
        });
    }

    private readonly dt = viewChild.required<Table>('dt');

    members = signal<MemberResponseDto[]>([]);
    trainerOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly genderValues = ['Male', 'Female', 'Other'];
    readonly statusValues = ['Active', 'Inactive', 'Frozen'];
    readonly bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => ({ label: b, value: b }));
    readonly sourceValues = ['Walk-in', 'Referral', 'Online', 'Social Media', 'Other'];
    genders() { return this.genderValues.map(v => ({ label: this.t.instant('members.gender.' + v), value: v })); }
    statuses() { return this.statusValues.map(v => ({ label: this.t.instant('members.statusOpt.' + v), value: v })); }
    sources() { return this.sourceValues.map(v => ({ label: this.t.instant('members.source.' + v), value: v })); }

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: MemberCreateDto = this.emptyForm();
    dobStr = '';
    joinStr = '';

    readonly memberSteps = [
        { n: 1, label: 'members.step.personal' }, { n: 2, label: 'members.step.contact' }, { n: 3, label: 'members.step.health' }, { n: 4, label: 'members.step.membership' }
    ];
    step = signal(1);
    nextStep() { if (this.step() < this.memberSteps.length) this.step.set(this.step() + 1); }
    prevStep() { if (this.step() > 1) this.step.set(this.step() - 1); }

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.staffSvc.getLookup(true).subscribe({
            next: (list) => this.trainerOptions.set(list.map(t => ({ label: `${t.fullName}${t.designation ? ' • ' + t.designation : ''}`, value: t.staffId }))),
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
            next: (res) => { this.members.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('members.toastErr'), detail: this.t.instant('members.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openDetail(m: MemberResponseDto) { this.router.navigate(['/members', m.memberId]); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.dobStr = '';
        this.joinStr = new Date().toISOString().slice(0, 10);
        this.step.set(1);
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editMember(m: MemberResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.selectedId = m.memberId;
        this.form = { ...m };
        this.dobStr = (m.dateOfBirth ?? '').slice(0, 10);
        this.joinStr = (m.joinDate ?? '').slice(0, 10);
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
            ? this.svc.update({ ...this.form, memberId: this.selectedId } as MemberUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('members.toastOk'), detail: this.isEditing ? this.t.instant('members.updated') : this.t.instant('members.created') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('members.toastErr'), detail: err?.error?.message || this.t.instant('members.opFailed') }); }
        });
    }

    toggleStatus(m: MemberResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.svc.toggle(m.memberId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('members.toastUpdated'), detail: this.t.instant('members.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('members.toastErr'), detail: this.t.instant('members.statusFailed') })
        });
    }

    confirmDelete(m: MemberResponseDto, ev?: Event) {
        ev?.stopPropagation();
        this.confirm.confirm({
            message: this.t.instant('members.deleteConfirm', { name: m.firstName + ' ' + m.lastName }),
            header: this.t.instant('members.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(m.memberId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('members.toastDeleted'), detail: this.t.instant('members.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('members.toastErr'), detail: this.t.instant('members.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    initials(m: MemberResponseDto): string {
        return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase() || '?';
    }
    statusSeverity(s?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Active': return 'success';
            case 'Frozen': return 'info';
            case 'Expired': return 'danger';
            case 'Inactive': return 'secondary';
            default: return 'secondary';
        }
    }

    private emptyForm(): MemberCreateDto {
        return {
            companyId: 0, branchId: null, firstName: '', lastName: '', gender: 'Male',
            dateOfBirth: null, cnic: '', biometricId: '', profileImage: null, email: '', phone: '', alternatePhone: '',
            address: '', city: '', country: 'Pakistan', emergencyContactName: '', emergencyContactPhone: '',
            emergencyRelation: '', bloodGroup: '', height: null, weight: null, medicalConditions: '',
            goal: '', occupation: '', source: 'Walk-in', referredBy: '', joinDate: null,
            status: 'Active', notes: '', isActive: true, trainerIds: []
        };
    }
}
