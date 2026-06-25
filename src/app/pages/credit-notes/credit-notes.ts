import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import { CreditNoteService, CreditNoteResponseDto } from '@/app/core/services/creditnote.service';
import { MemberService } from '@/app/core/services/member.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-credit-notes',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, InputNumberModule, SelectModule,
        TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './credit-notes.html'
})
export class CreditNotesPage implements OnInit {
    private readonly svc = inject(CreditNoteService);
    private readonly memberSvc = inject(MemberService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    notes = signal<CreditNoteResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);
    memberOptions = signal<Option[]>([]);

    readonly rows = 10;
    searchValue = '';

    dialogVisible = false;
    form = { memberId: 0, amount: 0, reason: '' };

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req).subscribe({
            next: (res) => { this.notes.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('creditNotes.error'), detail: this.t.instant('creditNotes.loadError') }); }
        });
    }
    onSearch() { this.search$.next(); }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('creditNotes.selectContext'), detail: this.t.instant('creditNotes.selectContextDetail') }); return; }
        this.form = { memberId: 0, amount: 0, reason: '' };
        this.dialogVisible = true;
    }
    canSave(): boolean { return !!(this.form.memberId && this.form.amount > 0); }
    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.svc.issue({ companyId: this.ctx.activeCompanyId()!, branchId: this.ctx.activeBranchId(), memberId: this.form.memberId, amount: this.form.amount, reason: this.form.reason, sourceType: 'Manual' }).subscribe({
            next: () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('creditNotes.issuedToast'), detail: this.t.instant('creditNotes.creditIssued') }); this.dt().reset(); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('creditNotes.error'), detail: err?.error?.message || this.t.instant('creditNotes.failed') }); }
        });
    }
    voidNote(n: CreditNoteResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('creditNotes.voidConfirm', { note: n.noteNo, balance: n.balance }), header: this.t.instant('creditNotes.voidHeader'), icon: 'pi pi-ban', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.void(n.creditNoteId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('creditNotes.voidedToast'), detail: this.t.instant('creditNotes.creditVoided') }); this.dt().reset(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('creditNotes.error'), detail: this.t.instant('creditNotes.failed') })
            })
        });
    }
    statusSeverity(s: string): 'success' | 'warn' | 'secondary' | 'danger' {
        switch (s) { case 'Open': return 'success'; case 'Applied': return 'secondary'; case 'Void': return 'danger'; default: return 'warn'; }
    }
}
