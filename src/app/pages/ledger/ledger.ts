import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { JournalService, LedgerEntryDto } from '@/app/core/services/journal.service';
import { AccountService, AccountLookupDto } from '@/app/core/services/account.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-ledger',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, TableModule, InputTextModule, SelectModule, ToastModule, TranslatePipe, MoneyPipe],
    providers: [MessageService],
    templateUrl: './ledger.html',
    styleUrl: './ledger.scss'
})
export class LedgerPage implements OnInit {
    private readonly svc = inject(JournalService);
    private readonly accountSvc = inject(AccountService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    accountOptions = signal<Option[]>([]);
    private accounts: AccountLookupDto[] = [];
    entries = signal<LedgerEntryDto[]>([]);
    loading = signal(false);

    selectedAccountId: number | null = null;
    fromStr = '';
    toStr = '';

    ngOnInit() {
        this.accountSvc.getLookup().subscribe({
            next: (a) => { this.accounts = a; this.accountOptions.set(a.map(x => ({ label: `${x.accountCode} — ${x.accountName}`, value: x.accountId }))); },
            error: () => { }
        });
    }

    get accountLabel(): string {
        const a = this.accounts.find(x => x.accountId === this.selectedAccountId);
        return a ? `${a.accountCode} — ${a.accountName} (${a.accountType})` : '';
    }
    get closingBalance(): number {
        const e = this.entries();
        return e.length ? e[e.length - 1].balance : 0;
    }

    loadLedger() {
        if (!this.selectedAccountId) { this.entries.set([]); return; }
        this.loading.set(true);
        this.svc.getLedger(this.selectedAccountId, this.fromStr || undefined, this.toStr || undefined).subscribe({
            next: (e) => { this.entries.set(e); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('ledger.loadFailed') }); }
        });
    }
}
