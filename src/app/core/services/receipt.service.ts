import { Injectable } from '@angular/core';
import { SaleResponseDto } from './sale.service';

@Injectable({ providedIn: 'root' })
export class ReceiptService {
    /** Opens a thermal-slip-sized print window for a sale and triggers the browser print dialog. */
    printSale(sale: SaleResponseDto): void {
        const money = (n: number) => (n ?? 0).toFixed(2);
        const esc = (s?: string) => (s ?? '').replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] as string));
        const date = new Date(sale.saleDate).toLocaleString();

        const rows = sale.lines.map(l => `
            <tr>
                <td class="l">${esc(l.itemName)}<div class="muted">${l.quantity} ${esc(l.sellAs)} x ${money(l.unitPrice)}</div></td>
                <td class="r">${money(l.lineTotal)}</td>
            </tr>`).join('');

        const abs = (u: string) => /^(https?:|data:)/.test(u) ? u : location.origin + (u.startsWith('/') ? u : '/' + u);
        const logo = sale.companyLogo ? `<img src="${abs(sale.companyLogo)}" class="logo" />` : '';
        const payLine = sale.paymentMode === 'Dues' ? 'Added to dues' : `Paid (${esc(sale.method || 'Cash')})`;

        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(sale.saleNo)}</title>
        <style>
            * { box-sizing: border-box; }
            body { width: 80mm; margin: 0 auto; padding: 4mm; font-family: 'Courier New', monospace; font-size: 12px; color: #000; }
            .center { text-align: center; }
            .logo { max-width: 48mm; max-height: 22mm; object-fit: contain; margin-bottom: 4px; }
            .name { font-size: 15px; font-weight: bold; }
            .muted { color: #444; font-size: 10px; }
            hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 2px 0; vertical-align: top; }
            td.r { text-align: right; white-space: nowrap; padding-left: 6px; }
            td.l { text-align: left; }
            .tot td { padding: 1px 0; }
            .grand { font-size: 14px; font-weight: bold; }
            .foot { margin-top: 8px; }
            @media print { @page { margin: 0; } }
        </style></head><body>
            <div class="center">
                ${logo}
                <div class="name">${esc(sale.companyName || 'Receipt')}</div>
                ${sale.companyAddress ? `<div class="muted">${esc(sale.companyAddress)}</div>` : ''}
                ${sale.companyPhone ? `<div class="muted">${esc(sale.companyPhone)}</div>` : ''}
            </div>
            <hr/>
            <div>Receipt: <b>${esc(sale.saleNo)}</b></div>
            <div class="muted">${date}</div>
            <div class="muted">Customer: ${esc(sale.customerLabel || sale.customerType)}</div>
            <hr/>
            <table>${rows}</table>
            <hr/>
            <table class="tot">
                <tr><td class="l">Subtotal</td><td class="r">${money(sale.subTotal)}</td></tr>
                <tr><td class="l">Tax</td><td class="r">${money(sale.taxAmount)}</td></tr>
                <tr class="grand"><td class="l">TOTAL</td><td class="r">${money(sale.totalAmount)}</td></tr>
            </table>
            <hr/>
            <div class="center">${payLine}</div>
            <div class="center foot muted">Thank you for your visit!</div>
            <script>window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 300); };</script>
        </body></html>`;

        const w = window.open('', '_blank', 'width=380,height=600');
        if (!w) return;
        w.document.open();
        w.document.write(html);
        w.document.close();
    }
}
