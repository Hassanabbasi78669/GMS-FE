import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { ItemService, ItemLookupDto } from '@/app/core/services/item.service';
import { MemberService } from '@/app/core/services/member.service';
import { StaffService } from '@/app/core/services/staff.service';
import { AccountService } from '@/app/core/services/account.service';
import { SaleService, SaleCreateDto } from '@/app/core/services/sale.service';
import { ReceiptService } from '@/app/core/services/receipt.service';
import { ContextService } from '@/app/core/services/context.service';
import { CheckboxModule } from 'primeng/checkbox';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }
interface CartLine { item: ItemLookupDto; sellAs: 'Unit' | 'Pack'; quantity: number; }

@Component({
    selector: 'app-pos',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, InputTextModule, InputNumberModule, SelectModule,
        IconFieldModule, InputIconModule, TagModule, ToastModule, TooltipModule, CheckboxModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService],
    templateUrl: './pos.html',
    styleUrl: './pos.scss'
})
export class PosPage implements OnInit {
    private readonly itemSvc = inject(ItemService);
    private readonly memberSvc = inject(MemberService);
    private readonly staffSvc = inject(StaffService);
    private readonly accountSvc = inject(AccountService);
    private readonly saleSvc = inject(SaleService);
    private readonly receiptSvc = inject(ReceiptService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    allItems = signal<ItemLookupDto[]>([]);
    search = signal('');
    activeCategory = signal('All');
    cart = signal<CartLine[]>([]);
    saving = signal(false);

    memberOptions = signal<Option[]>([]);
    staffOptions = signal<Option[]>([]);
    accounts = signal<{ label: string; value: number; type: string }[]>([]);

    // checkout state
    customerType: 'Member' | 'Staff' | 'WalkIn' = 'WalkIn';
    memberId: number | null = null;
    staffId: number | null = null;
    customerName = '';
    customerPhone = '';
    paymentMode: 'Immediate' | 'Dues' = 'Immediate';
    method = 'Cash';
    printSlip = true;
    showAccounting = false;
    acc = { incomeAccountId: null as number | null, depositAccountId: null as number | null, receivableAccountId: null as number | null, taxAccountId: null as number | null, cogsAccountId: null as number | null, inventoryAccountId: null as number | null };

    private readonly methodKeys = ['Cash', 'Card', 'Bank', 'Online', 'Other'];
    customerTypes() { return [{ label: this.t.instant('pos.custWalkIn'), value: 'WalkIn' }, { label: this.t.instant('pos.custMember'), value: 'Member' }, { label: this.t.instant('pos.custStaff'), value: 'Staff' }]; }
    methods() { return this.methodKeys.map(m => ({ label: this.t.instant('pos.method.' + m), value: m })); }
    paymentModeOptions() { return [{ label: this.t.instant('pos.payNow'), value: 'Immediate' }, { label: this.t.instant('pos.addToDues'), value: 'Dues' }]; }

    categories = computed(() => {
        const cats = new Set<string>();
        this.allItems().forEach(i => cats.add(i.category?.trim() || 'Uncategorized'));
        return ['All', ...Array.from(cats).sort()];
    });

    filteredItems = computed(() => {
        const cat = this.activeCategory();
        const s = this.search().trim().toLowerCase();
        return this.allItems().filter(i => {
            const c = i.category?.trim() || 'Uncategorized';
            const catOk = cat === 'All' || c === cat;
            const searchOk = !s || i.itemName.toLowerCase().includes(s) || i.itemCode.toLowerCase().includes(s);
            return catOk && searchOk;
        });
    });

    categoryLabel(c: string): string {
        if (c === 'All') return this.t.instant('common.all');
        if (c === 'Uncategorized') return this.t.instant('pos.uncategorized');
        return c;
    }

    incomeAccounts = computed(() => this.accounts().filter(a => a.type === 'Income'));
    assetAccounts = computed(() => this.accounts().filter(a => a.type === 'Asset'));
    expenseAccounts = computed(() => this.accounts().filter(a => a.type === 'Expense'));
    liabilityAccounts = computed(() => this.accounts().filter(a => a.type === 'Liability'));

    subTotal = computed(() => this.cart().reduce((s, l) => s + this.lineTotal(l), 0));
    // Tax is auto-calculated per line from each item's own tax rate.
    taxAmount = computed(() => this.cart().reduce((s, l) => s + this.lineTax(l), 0));
    grandTotal = computed(() => this.subTotal() + this.taxAmount());

    ngOnInit() {
        this.ctx.init();
        this.itemSvc.getLookup('Sellable').subscribe({ next: (list) => this.allItems.set(list), error: () => { } });
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.staffSvc.getLookup().subscribe({ next: (l) => this.staffOptions.set(l.map(s => ({ label: s.fullName, value: s.staffId }))), error: () => { } });
        this.accountSvc.getLookup().subscribe({ next: (a) => this.accounts.set(a.map(x => ({ label: `${x.accountCode} — ${x.accountName}`, value: x.accountId, type: x.accountType }))), error: () => { } });
    }

    unitPrice(l: CartLine): number {
        const pack = l.item.packSize > 0 ? l.item.packSize : 1;
        return l.sellAs === 'Pack' ? l.item.salePrice * pack : l.item.salePrice;
    }
    lineTotal(l: CartLine): number { return this.unitPrice(l) * l.quantity; }
    lineTax(l: CartLine): number { return Math.round(this.lineTotal(l) * (l.item.taxPercent || 0) / 100 * 100) / 100; }

    sellAsOptions(l: CartLine) {
        const opts = [{ label: l.item.unit || this.t.instant('pos.unit'), value: 'Unit' }];
        if (l.item.packSize > 1) opts.push({ label: this.t.instant('pos.packLabel', { size: l.item.packSize }), value: 'Pack' });
        return opts;
    }

    addToCart(i: ItemLookupDto) {
        const cart = [...this.cart()];
        const existing = cart.find(l => l.item.itemId === i.itemId && l.sellAs === 'Unit');
        if (existing) existing.quantity += 1;
        else cart.push({ item: i, sellAs: 'Unit', quantity: 1 });
        this.cart.set(cart);
    }
    inc(l: CartLine) { l.quantity += 1; this.cart.set([...this.cart()]); }
    dec(l: CartLine) { l.quantity = Math.max(1, l.quantity - 1); this.cart.set([...this.cart()]); }
    remove(l: CartLine) { this.cart.set(this.cart().filter(x => x !== l)); }
    clearCart() { this.cart.set([]); }

    onCustomerTypeChange() {
        this.memberId = null; this.staffId = null; this.customerName = ''; this.customerPhone = '';
        if (this.customerType !== 'Member') this.paymentMode = 'Immediate';
    }

    canComplete(): boolean {
        if (!this.ctx.isSingleContext() || this.cart().length === 0) return false;
        if (this.customerType === 'Member') return !!this.memberId;
        if (this.customerType === 'Staff') return !!this.staffId;
        return true; // walk-in
    }

    complete() {
        if (!this.canComplete()) {
            if (!this.ctx.isSingleContext()) this.msg.add({ severity: 'warn', summary: this.t.instant('pos.selectContext'), detail: this.t.instant('pos.selectContextDetail') });
            return;
        }
        this.saving.set(true);
        const dto: SaleCreateDto = {
            companyId: this.ctx.activeCompanyId()!,
            branchId: this.ctx.activeBranchId(),
            customerType: this.customerType,
            memberId: this.customerType === 'Member' ? this.memberId : null,
            staffId: this.customerType === 'Staff' ? this.staffId : null,
            customerName: this.customerType === 'WalkIn' ? this.customerName : undefined,
            customerPhone: this.customerType === 'WalkIn' ? this.customerPhone : undefined,
            taxPercent: 0, // tax is computed per item on the server
            paymentMode: this.paymentMode,
            method: this.method,
            lines: this.cart().map(l => ({ itemId: l.item.itemId, sellAs: l.sellAs, quantity: l.quantity })),
            ...this.acc
        };
        this.saleSvc.create(dto).subscribe({
            next: (res) => {
                this.saving.set(false);
                this.msg.add({ severity: 'success', summary: this.t.instant('pos.saleComplete'), detail: `${res.saleNo} • ${res.totalAmount.toFixed(2)} (${this.t.instant(res.paymentMode === 'Dues' ? 'pos.addedToDues' : 'pos.paid')})` });
                if (this.printSlip) this.receiptSvc.printSale(res);
                this.clearCart();
                this.customerName = ''; this.customerPhone = ''; this.memberId = null; this.staffId = null;
                this.itemSvc.getLookup('Sellable').subscribe({ next: (list) => this.allItems.set(list), error: () => { } });
            },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('pos.saleFailed') }); }
        });
    }
}
