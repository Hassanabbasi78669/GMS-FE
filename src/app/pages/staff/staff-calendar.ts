import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import Swal from 'sweetalert2';

import { StaffCheckinService, StaffCheckinCalendarDto } from '@/app/core/services/staff-checkin.service';
import { StaffService } from '@/app/core/services/staff.service';

interface Option { label: string; value: number; }
interface DayCell { day: number; iso: string; entries: StaffCheckinCalendarDto[]; hours: number; }

@Component({
    selector: 'app-staff-calendar',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, SelectModule, ToastModule, TooltipModule, TranslatePipe],
    providers: [MessageService],
    templateUrl: './staff-calendar.html'
})
export class StaffCalendarPage implements OnInit {
    private readonly svc = inject(StaffCheckinService);
    private readonly staffSvc = inject(StaffService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    private companyId = 0;
    private branchId: number | null = null;
    saving = false;

    staffOptions = signal<Option[]>([]);
    staffId: number | null = null;
    entries = signal<StaffCheckinCalendarDto[]>([]);
    year = signal(new Date().getFullYear());
    month = signal(new Date().getMonth() + 1);

    private readonly weekdayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    weekdays() { return this.weekdayKeys.map(k => this.t.instant(`memberAttendance.calendar.${k}`)); }
    private readonly monthKeys = ['monthJanuary', 'monthFebruary', 'monthMarch', 'monthApril', 'monthMay', 'monthJune', 'monthJuly', 'monthAugust', 'monthSeptember', 'monthOctober', 'monthNovember', 'monthDecember'];
    monthLabel = computed(() => `${this.t.instant('payroll.' + this.monthKeys[this.month() - 1])} ${this.year()}`);

    weeks = computed<(DayCell | null)[][]>(() => {
        const y = this.year(), m = this.month();
        const byDay = new Map<number, StaffCheckinCalendarDto[]>();
        for (const e of this.entries()) {
            const d = new Date(e.date).getDate();
            (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(e);
        }
        const firstWeekday = new Date(y, m - 1, 1).getDay();
        const daysInMonth = new Date(y, m, 0).getDate();
        const cells: (DayCell | null)[] = [];
        for (let i = 0; i < firstWeekday; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) {
            const entries = byDay.get(d) ?? [];
            cells.push({ day: d, iso: `${y}-${this.pad(m)}-${this.pad(d)}`, entries, hours: entries.reduce((s, e) => s + (e.hours || 0), 0) });
        }
        while (cells.length % 7 !== 0) cells.push(null);
        const rows: (DayCell | null)[][] = [];
        for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
        return rows;
    });

    monthHours = computed(() => Math.round(this.entries().reduce((s, e) => s + (e.hours || 0), 0) * 100) / 100);
    punchCount = computed(() => this.entries().length);

    ngOnInit() {
        this.staffSvc.getLookup().subscribe({
            next: (l) => this.staffOptions.set(l.map(s => ({ label: `${s.fullName} (${s.staffCode})`, value: s.staffId }))),
            error: () => { }
        });
    }

    onStaff() {
        if (!this.staffId) { this.entries.set([]); return; }
        this.staffSvc.getById(this.staffId).subscribe({ next: (s) => { this.companyId = s.companyId; this.branchId = s.branchId ?? null; }, error: () => { } });
        this.load();
    }

    load() {
        if (!this.staffId) { this.entries.set([]); return; }
        this.svc.getCalendar(this.staffId, this.year(), this.month()).subscribe({
            next: (e) => this.entries.set(e),
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('staff.calendar.error'), detail: this.t.instant('staff.calendar.failedLoadCalendar') })
        });
    }

    private pad(n: number) { return String(n).padStart(2, '0'); }
    private todayIso(): string { const d = new Date(); return `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())}`; }
    isFuture(iso: string): boolean { return iso > this.todayIso(); }
    isToday(iso: string): boolean { return iso === this.todayIso(); }
    time(t?: string | null): string { return t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''; }

    prevMonth() { if (this.month() === 1) { this.month.set(12); this.year.update(y => y - 1); } else this.month.update(m => m - 1); this.load(); }
    nextMonth() { if (this.month() === 12) { this.month.set(1); this.year.update(y => y + 1); } else this.month.update(m => m + 1); this.load(); }

    onDayClick(cell: DayCell) {
        if (this.saving || !this.staffId || this.isFuture(cell.iso)) return;
        const open = cell.entries.find(e => !e.checkOutTime);
        const action = this.t.instant(open ? 'staff.calendar.actionCheckOut' : 'staff.calendar.actionCheckIn');
        Swal.fire({ title: this.t.instant('staff.calendar.confirmTitle', { action }), text: this.t.instant('staff.calendar.confirmText', { action }), icon: 'question', showCancelButton: true, confirmButtonText: this.t.instant('staff.calendar.confirmButton', { action }), cancelButtonText: this.t.instant('staff.calendar.cancel') })
            .then(r => { if (!r.isConfirmed) return; if (open) this.doCheckOut(open.checkinId); else this.doCheckIn(cell); });
    }

    private swal(title: string, text: string, icon: 'success' | 'error') {
        Swal.fire({ title, text, icon, timer: icon === 'success' ? 1800 : undefined, showConfirmButton: icon !== 'success', timerProgressBar: true });
    }

    private doCheckOut(id: number) {
        this.saving = true;
        this.svc.checkOut(id).subscribe({
            next: () => { this.saving = false; this.swal(this.t.instant('staff.calendar.checkedOut'), this.t.instant('staff.calendar.checkedOutDetail'), 'success'); this.load(); },
            error: () => { this.saving = false; this.swal(this.t.instant('staff.calendar.error'), this.t.instant('staff.calendar.checkOutFailed'), 'error'); }
        });
    }

    private doCheckIn(cell: DayCell) {
        const now = new Date();
        const checkInTime = `${cell.iso}T${this.pad(now.getHours())}:${this.pad(now.getMinutes())}:00`;
        this.saving = true;
        this.svc.checkIn({ companyId: this.companyId, branchId: this.branchId, staffId: this.staffId!, checkInTime }).subscribe({
            next: () => { this.saving = false; this.swal(this.t.instant('staff.calendar.checkedIn'), this.t.instant('staff.calendar.checkedInDetail'), 'success'); this.load(); },
            error: (err) => { this.saving = false; this.swal(this.t.instant('staff.calendar.error'), err?.error?.message || this.t.instant('staff.calendar.checkInFailed'), 'error'); }
        });
    }
}
