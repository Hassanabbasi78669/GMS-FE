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
import { PromotionService, PromotionResponseDto, PromotionCreateDto, PromotionUpdateDto } from '@/app/core/services/promotion.service';
import { CompanyService } from '@/app/core/services/company.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-promotions',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './promotions.html',
    styleUrl: './promotions.scss'
})
export class PromotionsPage implements OnInit {
    private readonly svc = inject(PromotionService);
    private readonly companySvc = inject(CompanyService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    promotions = signal<PromotionResponseDto[]>([]);
    companyOptions = signal<Option[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    discountTypes() {
        return [
            { label: this.t.instant('promotions.discountPercentage'), value: 'Percentage' },
            { label: this.t.instant('promotions.discountFixed'), value: 'Fixed' }
        ];
    }
    appliesToOptions() {
        return [
            { label: this.t.instant('promotions.appliesMembership'), value: 'Membership' },
            { label: this.t.instant('promotions.appliesMonthlyFee'), value: 'MonthlyFee' },
            { label: this.t.instant('promotions.appliesBoth'), value: 'Both' }
        ];
    }

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: PromotionCreateDto = this.emptyForm();
    startStr = '';
    endStr = '';

    private readonly search$ = new Subject<void>();

    ngOnInit() {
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
        const sortOrder = e.sortOrder === 1 ? 'asc' : e.sortOrder === -1 ? 'desc' : undefined;

        const req: PagedRequest = {
            page, pageSize,
            search: this.searchValue?.trim() || undefined,
            sortField: (e.sortField as string) || undefined,
            sortOrder
        };

        this.svc.getPaged(req).subscribe({
            next: (res) => { this.promotions.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('promotions.toastErr'), detail: this.t.instant('promotions.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        this.form = this.emptyForm();
        const opts = this.companyOptions();
        if (opts.length === 1) this.form.companyId = opts[0].value;
        this.startStr = '';
        this.endStr = '';
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editPromo(p: PromotionResponseDto) {
        this.selectedId = p.promotionId;
        this.form = { ...p };
        this.startStr = (p.startDate ?? '').slice(0, 10);
        this.endStr = (p.endDate ?? '').slice(0, 10);
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.form.companyId && this.form.promoName && this.form.discountType && this.form.discountValue > 0);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.startDate = this.startStr || null;
        this.form.endDate = this.endStr || null;
        if (this.form.discountType !== 'Percentage') this.form.maxDiscount = null;

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, promotionId: this.selectedId } as PromotionUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('promotions.toastOk'), detail: this.isEditing ? this.t.instant('promotions.updated') : this.t.instant('promotions.created') });
                this.dt().reset();
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('promotions.toastErr'), detail: err?.error?.message || this.t.instant('promotions.opFailed') }); }
        });
    }

    toggleStatus(p: PromotionResponseDto) {
        this.svc.toggle(p.promotionId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('promotions.toastUpdated'), detail: this.t.instant('promotions.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('promotions.toastErr'), detail: this.t.instant('promotions.statusFailed') })
        });
    }

    confirmDelete(p: PromotionResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('promotions.deleteConfirm', { name: p.promoName }),
            header: this.t.instant('promotions.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(p.promotionId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('promotions.toastDeleted'), detail: this.t.instant('promotions.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('promotions.toastErr'), detail: this.t.instant('promotions.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    discountLabel(p: PromotionResponseDto): string {
        return p.discountType === 'Percentage' ? `${p.discountValue}%` : `${p.discountValue}`;
    }

    private emptyForm(): PromotionCreateDto {
        return {
            companyId: 0, promoName: '', promoCode: '', description: '', discountType: 'Percentage',
            discountValue: 0, maxDiscount: null, appliesTo: 'Both', startDate: null, endDate: null, isActive: true
        };
    }
}
