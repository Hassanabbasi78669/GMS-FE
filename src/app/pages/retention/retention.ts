import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PagedRequest } from '@/app/core/models/paged-result';
import {
    RetentionService, RetentionScore, RetentionAction, RetentionSummary, RetentionMemberDetail
} from '@/app/core/services/retention.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface Option { label: string; value: string; }

const EMPTY_SUMMARY: RetentionSummary = {
    totalMembers: 0, atRisk: 0, critical: 0, high: 0, medium: 0, low: 0, revenueAtRisk: 0
};

@Component({
    selector: 'app-retention',
    standalone: true,
    imports: [
        CommonModule, FormsModule, RouterModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, SelectModule, DatePickerModule, TagModule, ToastModule, IconFieldModule, InputIconModule,
        TooltipModule, ProgressSpinnerModule, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService],
    templateUrl: './retention.html'
})
export class RetentionPage implements OnInit {
    private readonly svc = inject(RetentionService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);
    private readonly dt = viewChild.required<Table>('dt');

    scores = signal<RetentionScore[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);
    recomputing = signal(false);
    summary = signal<RetentionSummary>(EMPTY_SUMMARY);

    readonly rows = 10;
    searchValue = '';
    band = signal<string | null>(null);

    /** Band filter buttons (null = All). */
    readonly bands: Array<string | null> = [null, 'Critical', 'High', 'Medium', 'Low'];

    // ---- Log outreach dialog ----
    dialogVisible = false;
    dialogMember = signal<RetentionScore | null>(null);
    form: { actionType: string; outcome: string; notes: string; followUpDate: Date | null } =
        { actionType: 'Call', outcome: 'Pending', notes: '', followUpDate: null };

    // ---- Member risk detail dialog ----
    detailVisible = false;
    detailLoading = signal(false);
    detail = signal<RetentionMemberDetail | null>(null);

    private readonly search$ = new Subject<void>();

    readonly actionTypes = ['Call', 'WhatsApp', 'SMS', 'Email', 'Visit', 'Note'];
    readonly outcomes = ['Reached', 'NoAnswer', 'Promised', 'Recovered', 'Lost', 'Pending'];

    actionTypeOptions(): Option[] {
        return this.actionTypes.map(v => ({ label: this.t.instant(`retention.actionType.${v}`), value: v }));
    }
    outcomeOptions(): Option[] {
        return this.outcomes.map(v => ({ label: this.t.instant(`retention.outcome.${v}`), value: v }));
    }

    ngOnInit() {
        this.ctx.init();
        this.loadSummary();
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    loadSummary() {
        this.svc.summary().subscribe({
            next: (s) => this.summary.set(s ?? EMPTY_SUMMARY),
            error: () => { }
        });
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.atRisk(req, this.band() ?? undefined).subscribe({
            next: (res) => { this.scores.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('retention.loadFailed') }); }
        });
    }

    onSearch() { this.search$.next(); }

    setBand(b: string | null) {
        if (this.band() === b) return;
        this.band.set(b);
        this.dt().reset();
    }

    bandLabel(b: string | null): string {
        return b === null ? this.t.instant('common.all') : this.t.instant(`retention.band.${b}`);
    }

    recompute() {
        this.recomputing.set(true);
        this.svc.recompute().subscribe({
            next: (r) => {
                this.recomputing.set(false);
                this.msg.add({ severity: 'success', summary: this.t.instant('retention.recomputed'), detail: this.t.instant('retention.recomputedDetail', { count: r?.processed ?? 0 }) });
                this.loadSummary();
                this.dt().reset();
            },
            error: (err) => {
                this.recomputing.set(false);
                this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') });
            }
        });
    }

    // ---- Outreach ----
    openLog(r: RetentionScore, event?: Event) {
        event?.stopPropagation();
        this.dialogMember.set(r);
        this.form = { actionType: 'Call', outcome: 'Pending', notes: '', followUpDate: null };
        this.dialogVisible = true;
    }

    canSave(): boolean {
        return !!(this.dialogMember() && this.form.actionType && this.form.outcome);
    }

    save() {
        if (!this.canSave()) return;
        const m = this.dialogMember()!;
        this.saving.set(true);
        this.svc.logAction({
            memberId: m.memberId,
            actionType: this.form.actionType,
            outcome: this.form.outcome,
            notes: this.form.notes?.trim() || undefined,
            followUpDate: this.form.followUpDate ? this.form.followUpDate.toISOString() : null
        }).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogVisible = false;
                this.msg.add({ severity: 'success', summary: this.t.instant('retention.logged'), detail: this.t.instant('retention.loggedDetail', { name: m.memberName }) });
                if (this.detailVisible && this.detail()?.score?.memberId === m.memberId) this.loadDetail(m.memberId);
                this.dt().reset();
            },
            error: (err) => {
                this.saving.set(false);
                this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.failed') });
            }
        });
    }

    // ---- Detail ----
    openDetail(r: RetentionScore) {
        this.detail.set({ score: r, actions: [] });
        this.detailVisible = true;
        this.loadDetail(r.memberId);
    }

    private loadDetail(memberId: number) {
        this.detailLoading.set(true);
        this.svc.member(memberId).subscribe({
            next: (d) => { this.detail.set(d); this.detailLoading.set(false); },
            error: () => { this.detailLoading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('retention.loadFailed') }); }
        });
    }

    logFromDetail() {
        const s = this.detail()?.score;
        if (s) this.openLog(s);
    }

    // ---- Display helpers ----
    bandSeverity(band: string): 'danger' | 'warn' | 'info' | 'success' | 'secondary' {
        switch (band) {
            case 'Critical': return 'danger';
            case 'High': return 'warn';
            case 'Medium': return 'info';
            case 'Low': return 'success';
            default: return 'secondary';
        }
    }

    /** Tailwind text colour for the raw score number, mirroring the band. */
    scoreClass(band: string): string {
        switch (band) {
            case 'Critical': return 'text-red-600';
            case 'High': return 'text-orange-500';
            case 'Medium': return 'text-blue-500';
            case 'Low': return 'text-green-600';
            default: return '';
        }
    }

    outcomeSeverity(outcome: string): 'success' | 'danger' | 'warn' | 'info' | 'secondary' {
        switch (outcome) {
            case 'Recovered': return 'success';
            case 'Reached': return 'info';
            case 'Promised': return 'warn';
            case 'Lost': return 'danger';
            case 'NoAnswer': return 'secondary';
            default: return 'secondary';
        }
    }

    lastVisitLabel(r: RetentionScore | RetentionMemberDetail['score']): string {
        if (r.daysSinceVisit === null || r.daysSinceVisit === undefined) return this.t.instant('retention.neverVisited');
        if (r.daysSinceVisit === 0) return this.t.instant('retention.today');
        return this.t.instant('retention.daysAgo', { days: r.daysSinceVisit });
    }
}
