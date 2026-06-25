import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { SaleService, SaleListDto } from '@/app/core/services/sale.service';
import { ReceiptService } from '@/app/core/services/receipt.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

@Component({
    selector: 'app-sales-history',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, TagModule, ToastModule,
        IconFieldModule, InputIconModule, InputTextModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService],
    templateUrl: './sales-history.html',
    styleUrl: './sales-history.scss'
})
export class SalesHistoryPage implements OnInit {
    private readonly svc = inject(SaleService);
    private readonly receiptSvc = inject(ReceiptService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    sales = signal<SaleListDto[]>([]);
    total = signal(0);
    loading = signal(false);
    printingId = signal(0);

    readonly rows = 10;
    searchValue = '';
    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.sales.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('salesHistory.loadError') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }

    reprint(s: SaleListDto) {
        this.printingId.set(s.saleId);
        this.svc.getById(s.saleId).subscribe({
            next: (full) => { this.printingId.set(0); this.receiptSvc.printSale(full); },
            error: () => { this.printingId.set(0); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('salesHistory.receiptError') }); }
        });
    }

    typeSeverity(t: string): 'success' | 'info' | 'secondary' {
        return t === 'Member' ? 'success' : t === 'Staff' ? 'info' : 'secondary';
    }
}
