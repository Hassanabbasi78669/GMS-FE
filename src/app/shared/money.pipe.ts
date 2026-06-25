import { Pipe, PipeTransform, inject } from '@angular/core';
import { CurrencyContextService } from '@/app/core/services/currency-context.service';

/**
 * Formats a number as money using the ACTIVE company's currency (symbol + decimals).
 * Usage: {{ amount | money }}  →  "$1,200.00" / "₨1,200" / "د.إ1,200.000"
 * Impure so it reflects currency/context changes.
 */
@Pipe({ name: 'money', standalone: true, pure: false })
export class MoneyPipe implements PipeTransform {
    private readonly svc = inject(CurrencyContextService);
    transform(value: number | null | undefined): string {
        return this.svc.format(value);
    }
}
