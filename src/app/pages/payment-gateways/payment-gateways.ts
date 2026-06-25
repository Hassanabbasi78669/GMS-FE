import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { environment } from '@/environments/environment';
import { PaymentGatewayService, PaymentGatewayResponseDto, PaymentGatewayUpsertDto } from '@/app/core/services/payment-gateway.service';
import { ContextService } from '@/app/core/services/context.service';

@Component({
    selector: 'app-payment-gateways',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, SelectModule,
        ToggleSwitchModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './payment-gateways.html'
})
export class PaymentGatewaysPage implements OnInit {
    private readonly svc = inject(PaymentGatewayService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    rows = signal<PaymentGatewayResponseDto[]>([]);
    loading = signal(false);
    saving = signal(false);

    providers = [{ label: 'Stripe (Card)', value: 'Stripe' }];
    modeOptions() {
        return [
            { label: this.t.instant('paymentGateways.mode.Test'), value: 'Test' },
            { label: this.t.instant('paymentGateways.mode.Live'), value: 'Live' }
        ];
    }
    currencies = ['USD', 'EUR', 'GBP', 'AED', 'SAR', 'PKR', 'INR', 'AUD', 'CAD'].map(c => ({ label: c, value: c }));

    dialogVisible = false;
    form: PaymentGatewayUpsertDto = this.blank();

    ngOnInit() {
        this.ctx.init();
        this.reload();
    }

    reload() {
        this.loading.set(true);
        this.svc.getAll().subscribe({
            next: (r) => { this.rows.set(r); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('paymentGateways.loadFailed') }); }
        });
    }

    private blank(): PaymentGatewayUpsertDto {
        return {
            gatewayId: 0, companyId: 0, branchId: null, provider: 'Stripe', displayName: 'Card (Stripe)',
            mode: 'Test', currency: 'USD', publicKey: '', secretKey: '', webhookSecret: '', isEnabled: true, isDefault: false
        };
    }

    // Webhook URL the gym pastes into its Stripe dashboard.
    webhookUrl(g: PaymentGatewayResponseDto | PaymentGatewayUpsertDto): string {
        const company = g.companyId || this.ctx.activeCompanyId() || 0;
        return `${environment.apiUrl}/webhooks/stripe/${company}`;
    }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('paymentGateways.selectContext'), detail: this.t.instant('paymentGateways.selectContextDetail') }); return; }
        this.form = { ...this.blank(), companyId: this.ctx.activeCompanyId()!, branchId: this.ctx.activeBranchId() };
        this.dialogVisible = true;
    }

    edit(g: PaymentGatewayResponseDto) {
        this.form = {
            gatewayId: g.gatewayId, companyId: g.companyId, branchId: g.branchId ?? null, provider: g.provider,
            displayName: g.displayName, mode: g.mode, currency: g.currency, publicKey: g.publicKey ?? '',
            secretKey: '', webhookSecret: '', isEnabled: g.isEnabled, isDefault: g.isDefault
        };
        this.dialogVisible = true;
    }

    canSave(): boolean { return !!(this.form.companyId && this.form.provider && this.form.displayName && this.form.currency); }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.svc.upsert(this.form).subscribe({
            next: () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('paymentGateways.saved'), detail: this.t.instant('paymentGateways.gatewaySaved') }); this.reload(); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') }); }
        });
    }

    remove(g: PaymentGatewayResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('paymentGateways.deleteConfirm', { name: g.displayName }), header: this.t.instant('common.delete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(g.gatewayId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('common.deleted'), detail: this.t.instant('paymentGateways.gatewayRemoved') }); this.reload(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.failed') })
            })
        });
    }

    copyWebhook(g: PaymentGatewayResponseDto) {
        navigator.clipboard?.writeText(this.webhookUrl(g));
        this.msg.add({ severity: 'success', summary: this.t.instant('paymentGateways.copied'), detail: this.t.instant('paymentGateways.webhookCopied') });
    }
}
