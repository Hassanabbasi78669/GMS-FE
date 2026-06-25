import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ToolbarModule } from 'primeng/toolbar';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CompanyService, CompanyResponseDto, CompanyCreateDto, CompanyUpdateDto } from '@/app/core/services/company.service';
import { CurrencyService, CurrencyDto } from '@/app/core/services/currency.service';
import { ImageUpload } from '@/app/shared/image-upload';

@Component({
    selector: 'app-company',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule,
        InputTextModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, ToolbarModule, IconFieldModule, InputIconModule, TooltipModule,
        ImageUpload, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './company.html',
    styleUrl: './company.scss'
})
export class CompanyPage implements OnInit {
    private readonly svc = inject(CompanyService);
    private readonly currencySvc = inject(CurrencyService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    companies = signal<CompanyResponseDto[]>([]);
    currencies = signal<(CurrencyDto & { label: string })[]>([]);
    loading = signal(false);
    saving = signal(false);

    dialogVisible = false;
    isEditing = false;
    searchValue = '';
    selectedId = 0;

    form: CompanyCreateDto = this.emptyForm();

    ngOnInit() { this.load(); this.loadCurrencies(); }

    loadCurrencies() {
        this.currencySvc.getAll().subscribe({
            next: (data) => this.currencies.set(data.map(c => ({ ...c, label: `${c.code} — ${c.name} (${c.symbol})` }))),
            error: () => { /* non-blocking: dropdown stays empty, default 'USD' still applies */ }
        });
    }

    load() {
        this.loading.set(true);
        this.svc.getAll().subscribe({
            next: (data) => { this.companies.set(data); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('company.error'), detail: this.t.instant('company.loadFailed') }); }
        });
    }

    openNew() {
        this.form = this.emptyForm();
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editCompany(c: CompanyResponseDto) {
        this.selectedId = c.companyId;
        this.form = {
            companyName: c.companyName, email: c.email, phone: c.phone,
            address: c.address, city: c.city, country: c.country,
            logo: c.logo, image: c.image, website: c.website, taxNumber: c.taxNumber,
            currency: c.currency ?? 'USD', isActive: c.isActive
        };
        this.isEditing = true;
        this.dialogVisible = true;
    }

    save() {
        if (!this.form.companyName) return;
        this.saving.set(true);

        const obs = this.isEditing
            ? this.svc.update({ ...this.form, companyId: this.selectedId } as CompanyUpdateDto)
            : this.svc.create(this.form);

        obs.subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('company.success'), detail: this.t.instant(this.isEditing ? 'company.updated' : 'company.created') });
                this.load();
            },
            error: () => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('company.error'), detail: this.t.instant('company.operationFailed') }); }
        });
    }

    toggleStatus(c: CompanyResponseDto) {
        this.svc.toggle(c.companyId).subscribe({
            next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('company.updatedTitle'), detail: this.t.instant('company.statusChanged') }); this.load(); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('company.error'), detail: this.t.instant('company.statusFailed') })
        });
    }

    confirmDelete(c: CompanyResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('company.deleteConfirm', { name: c.companyName }),
            header: this.t.instant('company.confirmDelete'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.delete(c.companyId).subscribe({
                    next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('company.deletedTitle'), detail: this.t.instant('company.deleted') }); this.load(); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('company.error'), detail: this.t.instant('company.deleteFailed') })
                });
            }
        });
    }

    closeDialog() { this.dialogVisible = false; }
    private emptyForm(): CompanyCreateDto {
        return { companyName: '', email: '', phone: '', address: '', city: '', country: '', logo: '', image: '', website: '', taxNumber: '', currency: 'USD', isActive: true };
    }
}