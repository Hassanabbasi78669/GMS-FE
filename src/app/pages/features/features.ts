import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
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
import { FeatureService, FeatureResponseDto, FeatureCreateDto, FeatureUpdateDto } from '@/app/core/services/feature.service';
import { CompanyService } from '@/app/core/services/company.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-features',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, SelectModule, MultiSelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './features.html',
    styleUrl: './features.scss'
})
export class FeaturesPage implements OnInit {
    private readonly svc = inject(FeatureService);
    private readonly companySvc = inject(CompanyService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    features = signal<FeatureResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: FeatureCreateDto = this.emptyForm();
    createCompanyIds: number[] = [];   // master multi-create (one feature per company)

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.loadCompanies();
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
            next: (res) => { this.features.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('features.toastErr'), detail: this.t.instant('features.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    loadCompanies() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { }
        });
    }

    openNew() {
        this.form = this.emptyForm();
        const opts = this.companyOptions();
        this.createCompanyIds = opts.length === 1 ? [opts[0].value] : [];
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editFeature(f: FeatureResponseDto) {
        this.selectedId = f.featureId;
        this.form = {
            companyId: f.companyId, featureName: f.featureName,
            description: f.description, icon: f.icon, isActive: f.isActive
        };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        const companyOk = this.isEditing ? !!this.form.companyId : this.createCompanyIds.length > 0;
        return !!(companyOk && this.form.featureName);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);

        const done = () => {
            this.saving.set(false);
            this.dialogVisible = false;
            this.msg.add({ severity: 'success', summary: this.t.instant('features.toastOk'), detail: this.isEditing ? this.t.instant('features.updated') : this.t.instant('features.created') });
            this.dt().reset();
        };
        const fail = (err: any) => {
            this.saving.set(false);
            this.msg.add({ severity: 'error', summary: this.t.instant('features.toastErr'), detail: err?.error?.message || this.t.instant('features.opFailed') });
        };

        if (this.isEditing) {
            this.svc.update({ ...this.form, featureId: this.selectedId } as FeatureUpdateDto).subscribe({ next: done, error: fail });
        } else {
            const calls = this.createCompanyIds.map(cid => this.svc.create({ ...this.form, companyId: cid }));
            forkJoin(calls).subscribe({ next: done, error: fail });
        }
    }

    toggleStatus(f: FeatureResponseDto) {
        this.svc.toggle(f.featureId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('features.toastUpdated'), detail: this.t.instant('features.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('features.toastErr'), detail: this.t.instant('features.statusFailed') })
        });
    }

    confirmDelete(f: FeatureResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('features.deleteConfirm', { name: f.featureName }),
            header: this.t.instant('features.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(f.featureId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('features.toastDeleted'), detail: this.t.instant('features.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('features.toastErr'), detail: this.t.instant('features.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    private emptyForm(): FeatureCreateDto {
        return { companyId: 0, featureName: '', description: '', icon: 'pi pi-check', isActive: true };
    }
}
