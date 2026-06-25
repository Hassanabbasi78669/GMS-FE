import { Injectable, computed, inject, signal } from '@angular/core';
import { CurrencyService, CurrencyDto } from '@/app/core/services/currency.service';
import { CompanyService } from '@/app/core/services/company.service';
import { ContextService } from '@/app/core/services/context.service';

const FALLBACK: CurrencyDto = { code: 'USD', name: 'US Dollar', symbol: '$', decimals: 2 };

/**
 * Resolves the currency to format amounts in, based on the active company context.
 * Admin screens format money via the `money` pipe, which reads `active()`.
 */
@Injectable({ providedIn: 'root' })
export class CurrencyContextService {
    private readonly ctx = inject(ContextService);
    private readonly currencySvc = inject(CurrencyService);
    private readonly companySvc = inject(CompanyService);

    private readonly catalog = signal<CurrencyDto[]>([]);
    private readonly companyCurrencies = signal<Record<number, string>>({});
    private inited = false;

    /** The currency for the active company (falls back to USD in global view / when unknown). */
    readonly active = computed<CurrencyDto>(() => {
        const companyId = this.ctx.activeCompanyId();
        const code = (companyId != null ? this.companyCurrencies()[companyId] : null) || 'USD';
        return this.catalog().find(c => c.code === code) ?? { ...FALLBACK, code, name: code, symbol: code + ' ' };
    });

    /** Load the currency catalog + per-company currency map once (after login). Idempotent. */
    init(): void {
        if (this.inited) return;
        this.inited = true;
        this.currencySvc.getAll().subscribe({ next: c => this.catalog.set(c), error: () => { } });
        this.companySvc.getAll().subscribe({
            next: (list: any[]) => {
                const map: Record<number, string> = {};
                for (const c of list) map[c.companyId] = c.currency || 'USD';
                this.companyCurrencies.set(map);
            },
            error: () => { }
        });
    }

    /** Format a number as money with the active currency's symbol + decimal places. */
    format(value: number | null | undefined): string {
        const cur = this.active();
        const n = typeof value === 'number' ? value : 0;
        const num = n.toLocaleString(undefined, { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals });
        return `${cur.symbol}${num}`;
    }
}
