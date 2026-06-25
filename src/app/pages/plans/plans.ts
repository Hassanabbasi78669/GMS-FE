import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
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
import { MembershipPlanService, MembershipPlanResponseDto, MembershipPlanCreateDto, MembershipPlanUpdateDto } from '@/app/core/services/membership-plan.service';
import { CompanyService } from '@/app/core/services/company.service';
import { FeatureService, FeatureResponseDto } from '@/app/core/services/feature.service';
import { StaffService } from '@/app/core/services/staff.service';
import { CheckboxModule } from 'primeng/checkbox';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-plans',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, TextareaModule, InputNumberModule, SelectModule, MultiSelectModule, ToggleSwitchModule,
        CheckboxModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './plans.html',
    styleUrl: './plans.scss'
})
export class PlansPage implements OnInit {
    private readonly svc = inject(MembershipPlanService);
    private readonly companySvc = inject(CompanyService);
    private readonly featureSvc = inject(FeatureService);
    private readonly staffSvc = inject(StaffService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    plans = signal<MembershipPlanResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    trainerOptions = signal<Option[]>([]);
    allFeatures = signal<FeatureResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly planTypes: { label: string; value: string; days: number }[] = [
        { label: 'Daily', value: 'Daily', days: 1 },
        { label: 'Weekly', value: 'Weekly', days: 7 },
        { label: 'Monthly', value: 'Monthly', days: 30 },
        { label: 'Quarterly', value: 'Quarterly', days: 90 },
        { label: 'Half-Yearly', value: 'HalfYearly', days: 180 },
        { label: 'Annual', value: 'Annual', days: 365 },
        { label: 'Custom', value: 'Custom', days: 0 }
    ];

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: MembershipPlanCreateDto = this.emptyForm();
    createCompanyIds: number[] = [];   // master multi-create (one plan per company)

    // Company used for filtering the feature checklist (single company only).
    get effectiveCompanyId(): number {
        return this.isEditing ? this.form.companyId : (this.createCompanyIds.length === 1 ? this.createCompanyIds[0] : 0);
    }

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.loadCompanies();
        this.loadFeatures();
        this.loadTrainers();
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    loadTrainers() {
        this.staffSvc.getLookup(true).subscribe({
            next: (data) => this.trainerOptions.set(data.map(s => ({ label: s.fullName, value: s.staffId }))),
            error: () => { }
        });
    }

    loadFeatures() {
        this.featureSvc.getAll().subscribe({
            next: (data) => this.allFeatures.set(data),
            error: () => { }
        });
    }

    /** Features for the plan's company (empty until a SINGLE company is chosen). */
    filteredFeatures(): FeatureResponseDto[] {
        const cid = this.effectiveCompanyId;
        return cid ? this.allFeatures().filter(f => f.companyId === cid) : [];
    }
    isFeatureSelected(id: number): boolean {
        return this.form.featureIds.includes(id);
    }
    toggleFeature(id: number, checked: boolean) {
        this.form.featureIds = checked
            ? [...this.form.featureIds, id]
            : this.form.featureIds.filter(x => x !== id);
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
            next: (res) => { this.plans.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('plans.toastErr'), detail: this.t.instant('plans.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    loadCompanies() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { }
        });
    }

    onTypeChange() {
        const t = this.planTypes.find(x => x.value === this.form.planType);
        if (t && t.value !== 'Custom') this.form.durationDays = t.days;
    }

    openNew() {
        this.form = this.emptyForm();
        const opts = this.companyOptions();
        this.createCompanyIds = opts.length === 1 ? [opts[0].value] : [];
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editPlan(p: MembershipPlanResponseDto) {
        this.selectedId = p.planId;
        this.form = {
            companyId: p.companyId, planName: p.planName, description: p.description,
            planType: p.planType, durationDays: p.durationDays, price: p.price,
            registrationFee: p.registrationFee, maxFreezeDays: p.maxFreezeDays,
            features: p.features, includedTrainerId: p.includedTrainerId ?? null,
            allowMultipleEntry: p.allowMultipleEntry ?? false,
            isActive: p.isActive, featureIds: [...p.featureIds]
        };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        const companyOk = this.isEditing ? !!this.form.companyId : this.createCompanyIds.length > 0;
        return !!(companyOk && this.form.planName && this.form.planType
            && this.form.durationDays > 0 && this.form.price >= 0);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);

        const done = () => {
            this.saving.set(false);
            this.dialogVisible = false;
            this.msg.add({ severity: 'success', summary: this.t.instant('plans.toastOk'), detail: this.isEditing ? this.t.instant('plans.updated') : this.t.instant('plans.created') });
            this.dt().reset();
        };
        const fail = (err: any) => {
            this.saving.set(false);
            this.msg.add({ severity: 'error', summary: this.t.instant('plans.toastErr'), detail: err?.error?.message || this.t.instant('plans.opFailed') });
        };

        if (this.isEditing) {
            this.svc.update({ ...this.form, planId: this.selectedId } as MembershipPlanUpdateDto).subscribe({ next: done, error: fail });
        } else {
            // One plan per selected company. Features apply only when exactly one company is chosen.
            const single = this.createCompanyIds.length === 1;
            const calls = this.createCompanyIds.map(cid =>
                this.svc.create({ ...this.form, companyId: cid, featureIds: single ? this.form.featureIds : [] }));
            forkJoin(calls).subscribe({ next: done, error: fail });
        }
    }

    toggleStatus(p: MembershipPlanResponseDto) {
        this.svc.toggle(p.planId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('plans.toastUpdated'), detail: this.t.instant('plans.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('plans.toastErr'), detail: this.t.instant('plans.statusFailed') })
        });
    }

    confirmDelete(p: MembershipPlanResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('plans.deleteConfirm', { name: p.planName }),
            header: this.t.instant('plans.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(p.planId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('plans.toastDeleted'), detail: this.t.instant('plans.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('plans.toastErr'), detail: this.t.instant('plans.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    typeLabel(value: string): string {
        const key = this.planTypes.find(t => t.value === value)?.value;
        return key ? this.t.instant('plans.type.' + key) : value;
    }

    /** Plan-type options with translated labels for the dropdown. */
    planTypeOptions() {
        return this.planTypes.map(t => ({ ...t, label: this.t.instant('plans.type.' + t.value) }));
    }

    private emptyForm(): MembershipPlanCreateDto {
        return {
            companyId: 0, planName: '', description: '', planType: 'Monthly', durationDays: 30,
            price: 0, registrationFee: 0, maxFreezeDays: 0, features: '', includedTrainerId: null, allowMultipleEntry: false, isActive: true, featureIds: []
        };
    }
}
