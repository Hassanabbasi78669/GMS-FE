import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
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
import { ItemService, ItemResponseDto, ItemCreateDto, ItemUpdateDto } from '@/app/core/services/item.service';
import { ContextService } from '@/app/core/services/context.service';
import { ImageUpload } from '@/app/shared/image-upload';
import { MoneyPipe } from '@/app/shared/money.pipe';

@Component({
    selector: 'app-items',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule,
        IconFieldModule, InputIconModule, TooltipModule, ImageUpload, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './items.html',
    styleUrl: './items.scss'
})
export class ItemsPage implements OnInit {
    private readonly svc = inject(ItemService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    items = signal<ItemResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);

    readonly rows = 10;
    readonly itemTypes = [
        { label: this.t.instant('items.typeSellable'), value: 'Sellable' },
        { label: this.t.instant('items.typeAsset'), value: 'Asset' }
    ];

    dialogVisible = false;
    isEditing = false;
    selectedId = 0;
    searchValue = '';
    form: ItemCreateDto = this.emptyForm();

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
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
            next: (res) => { this.items.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('items.loadFailed') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) return;
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editItem(i: ItemResponseDto) {
        this.selectedId = i.itemId;
        this.form = {
            companyId: i.companyId, branchId: i.branchId ?? null, itemName: i.itemName, itemType: i.itemType,
            imageUrl: i.imageUrl ?? null, category: i.category, unit: i.unit, packSize: i.packSize, salePrice: i.salePrice,
            costPrice: i.costPrice, taxPercent: i.taxPercent, reorderLevel: i.reorderLevel, isActive: i.isActive
        };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.form.itemName && this.form.itemType);
    }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        const done = () => {
            this.saving.set(false);
            this.dialogVisible = false;
            this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant(this.isEditing ? 'items.updated' : 'items.created') });
            this.dt().reset();
        };
        const fail = (err: any) => {
            this.saving.set(false);
            this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.operationFailed') });
        };
        if (this.isEditing) {
            this.svc.update({ ...this.form, itemId: this.selectedId } as ItemUpdateDto).subscribe({ next: done, error: fail });
        } else {
            this.svc.create(this.form).subscribe({ next: done, error: fail });
        }
    }

    toggleStatus(i: ItemResponseDto) {
        this.svc.toggle(i.itemId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('common.updated'), detail: this.t.instant('items.statusChanged') }); this.refresh(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('items.statusUpdateFailed') })
        });
    }

    confirmDelete(i: ItemResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('items.deleteConfirm', { name: i.itemName }),
            header: this.t.instant('items.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(i.itemId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('items.deleted') }); this.refresh(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
                });
            }
        });
    }

    private refresh() {
        const dt = this.dt();
        dt.onLazyLoad.emit(dt.createLazyLoadMetadata());
    }

    private emptyForm(): ItemCreateDto {
        return { companyId: 0, branchId: null, itemName: '', itemType: 'Sellable', imageUrl: null, category: '', unit: '', packSize: 1, salePrice: 0, costPrice: 0, taxPercent: 0, reorderLevel: 0, isActive: true };
    }
}
