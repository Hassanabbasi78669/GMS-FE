import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { PaymentIntentService } from '@/app/core/services/payment-intent.service';
import { PaymentIntentResponseDto } from '@/app/core/services/member-portal.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

@Component({
    selector: 'app-online-payments',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, InputTextModule, TagModule, ToastModule,
        ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './online-payments.html'
})
export class OnlinePaymentsPage implements OnInit {
    private readonly svc = inject(PaymentIntentService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    items = signal<PaymentIntentResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    readonly rows = 10;
    searchValue = '';

    ngOnInit() { }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPending(req).subscribe({
            next: (res) => { this.items.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('onlinePayments.error'), detail: this.t.instant('onlinePayments.loadError') }); }
        });
    }
    onSearch() { this.dt().reset(); }
    private refresh() { const d = this.dt(); d.onLazyLoad.emit(d.createLazyLoadMetadata()); }

    confirmPay(i: PaymentIntentResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('onlinePayments.payConfirm', { method: i.method, amount: i.amount, member: i.memberName }),
            header: this.t.instant('onlinePayments.payHeader'), icon: 'pi pi-check-circle', acceptButtonStyleClass: 'p-button-success',
            accept: () => this.svc.confirm(i.intentId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('onlinePayments.confirmedToast'), detail: this.t.instant('onlinePayments.paymentSettled') }); this.refresh(); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('onlinePayments.error'), detail: err?.error?.message || this.t.instant('onlinePayments.failed') })
            })
        });
    }
    rejectPay(i: PaymentIntentResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('onlinePayments.rejectConfirm', { ref: i.gatewayRef }),
            header: this.t.instant('onlinePayments.rejectHeader'), icon: 'pi pi-times-circle', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.reject(i.intentId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('onlinePayments.rejectedToast'), detail: this.t.instant('onlinePayments.paymentRejected') }); this.refresh(); },
                error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('onlinePayments.error'), detail: err?.error?.message || this.t.instant('onlinePayments.failed') })
            })
        });
    }
}
