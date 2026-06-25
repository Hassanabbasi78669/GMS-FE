import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { BillingService, BillingRunDto } from '@/app/core/services/billing.service';
import { ContextService } from '@/app/core/services/context.service';

@Component({
    selector: 'app-billing',
    standalone: true,
    imports: [
        CommonModule, ButtonModule, TableModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './billing.html'
})
export class BillingPage implements OnInit {
    private readonly svc = inject(BillingService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    runs = signal<BillingRunDto[]>([]);
    loading = signal(false);
    running = signal(false);

    ngOnInit() {
        this.ctx.init();
        this.load();
    }

    load() {
        this.loading.set(true);
        this.svc.getRuns().subscribe({
            next: (res) => { this.runs.set(res ?? []); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('billing.loadError') }); }
        });
    }

    runNow() {
        this.confirm.confirm({
            message: this.t.instant('billing.runConfirm'),
            header: this.t.instant('billing.runHeader'),
            icon: 'pi pi-sync',
            accept: () => {
                this.running.set(true);
                this.svc.runNow().subscribe({
                    next: (r) => {
                        this.running.set(false);
                        this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant('billing.runDoneDetail', { processed: r.processedCount, succeeded: r.succeededCount, failed: r.failedCount }) });
                        this.load();
                    },
                    error: (err) => { this.running.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('billing.runError') }); }
                });
            }
        });
    }

    triggerSeverity(trigger: string): 'info' | 'secondary' {
        return trigger === 'Manual' ? 'info' : 'secondary';
    }
}
