import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { RosterService, RosterEntryDto } from '@/app/core/services/roster.service';
import { ShiftService, ShiftLookupDto } from '@/app/core/services/shift.service';
import { StaffService, StaffLookupDto } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';

interface DayCol { date: Date; dateStr: string; label: string; dow: string; isToday: boolean; }

@Component({
    selector: 'app-roster',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DialogModule, SelectModule, TagModule, ToastModule, TooltipModule, TranslatePipe],
    providers: [MessageService],
    templateUrl: './roster.html',
    styleUrl: './roster.scss'
})
export class RosterPage implements OnInit {
    private readonly svc = inject(RosterService);
    private readonly shiftSvc = inject(ShiftService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    staff = signal<StaffLookupDto[]>([]);
    shifts = signal<ShiftLookupDto[]>([]);
    private entries = signal<Record<string, RosterEntryDto>>({});
    loading = signal(false);

    weekStart = signal<Date>(this.mondayOf(new Date()));
    readonly days = computed<DayCol[]>(() => {
        const start = this.weekStart();
        const today = this.fmt(new Date());
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            const ds = this.fmt(d);
            return { date: d, dateStr: ds, dow: d.toLocaleDateString(undefined, { weekday: 'short' }), label: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), isToday: ds === today };
        });
    });
    readonly weekLabel = computed(() => {
        const d = this.days();
        return `${d[0].label} – ${d[6].label}, ${d[6].date.getFullYear()}`;
    });

    // Assign dialog
    dialogVisible = false;
    dlgStaff: StaffLookupDto | null = null;
    dlgDay: DayCol | null = null;
    dlgShiftId: number | null = null;
    saving = signal(false);

    ngOnInit() {
        this.ctx.init();
        this.shiftSvc.getLookup().subscribe({ next: (s) => this.shifts.set(s), error: () => { } });
        this.staffSvc.getLookup(false).subscribe({ next: (s) => this.staff.set(s), error: () => { } });
        this.loadWeek();
    }

    get ready(): boolean { return this.ctx.activeCompanyId() != null; }

    loadWeek() {
        if (!this.ready) return;
        this.loading.set(true);
        const d = this.days();
        this.svc.getRange(d[0].dateStr, d[6].dateStr).subscribe({
            next: (list) => {
                const map: Record<string, RosterEntryDto> = {};
                for (const e of list) map[this.key(e.staffId, (e.rosterDate || '').slice(0, 10))] = e;
                this.entries.set(map);
                this.loading.set(false);
            },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('roster.toast.error'), detail: this.t.instant('roster.toast.failedLoad') }); }
        });
    }

    prevWeek() { this.shiftWeek(-7); }
    nextWeek() { this.shiftWeek(7); }
    today() { this.weekStart.set(this.mondayOf(new Date())); this.loadWeek(); }
    private shiftWeek(delta: number) {
        const d = new Date(this.weekStart());
        d.setDate(d.getDate() + delta);
        this.weekStart.set(d);
        this.loadWeek();
    }

    cell(staffId: number, dateStr: string): RosterEntryDto | undefined {
        return this.entries()[this.key(staffId, dateStr)];
    }

    openCell(s: StaffLookupDto, day: DayCol) {
        this.dlgStaff = s;
        this.dlgDay = day;
        this.dlgShiftId = this.cell(s.staffId, day.dateStr)?.shiftId ?? null;
        this.dialogVisible = true;
    }

    assign() {
        if (!this.dlgShiftId || !this.dlgStaff || !this.dlgDay) return;
        this.saving.set(true);
        this.svc.assign({
            companyId: this.ctx.activeCompanyId()!,
            branchId: this.ctx.activeBranchId(),
            staffId: this.dlgStaff.staffId,
            shiftId: this.dlgShiftId,
            rosterDate: this.dlgDay.dateStr
        }).subscribe({
            next: (entry) => {
                const map = { ...this.entries() };
                map[this.key(entry.staffId, this.dlgDay!.dateStr)] = entry;
                this.entries.set(map);
                this.saving.set(false);
                this.dialogVisible = false;
            },
            error: () => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('roster.toast.error'), detail: this.t.instant('roster.toast.failedAssign') }); }
        });
    }

    clear() {
        if (!this.dlgStaff || !this.dlgDay) return;
        this.saving.set(true);
        this.svc.clear(this.dlgStaff.staffId, this.dlgDay.dateStr).subscribe({
            next: () => {
                const map = { ...this.entries() };
                delete map[this.key(this.dlgStaff!.staffId, this.dlgDay!.dateStr)];
                this.entries.set(map);
                this.saving.set(false);
                this.dialogVisible = false;
            },
            error: () => { this.saving.set(false); this.dialogVisible = false; }
        });
    }

    shiftOptions() { return this.shifts().map(s => ({ label: `${s.shiftName} (${(s.startTime || '').slice(0, 5)}-${(s.endTime || '').slice(0, 5)})`, value: s.shiftId })); }

    private key(staffId: number, dateStr: string) { return `${staffId}|${dateStr}`; }
    private fmt(d: Date): string {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    private mondayOf(d: Date): Date {
        const x = new Date(d);
        const day = (x.getDay() + 6) % 7; // 0 = Monday
        x.setDate(x.getDate() - day);
        x.setHours(0, 0, 0, 0);
        return x;
    }
}
