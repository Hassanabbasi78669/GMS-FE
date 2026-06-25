import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import Swal from 'sweetalert2';

import { MemberAttendanceService, MemberAttendanceCalendarDto } from '@/app/core/services/member-attendance.service';
import { MemberService } from '@/app/core/services/member.service';

interface Option { label: string; value: number; }
interface DayCell { day: number; iso: string; entries: MemberAttendanceCalendarDto[]; }

@Component({
    selector: 'app-member-calendar',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, TranslatePipe],
    providers: [MessageService, ConfirmationService],
    templateUrl: './member-calendar.html'
})
export class MemberCalendarPage implements OnInit {
    private readonly svc = inject(MemberAttendanceService);
    private readonly memberSvc = inject(MemberService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private memberCompanyId = 0;
    private memberBranchId: number | null = null;
    saving = false;

    memberOptions = signal<Option[]>([]);
    memberId: number | null = null;
    entries = signal<MemberAttendanceCalendarDto[]>([]);
    year = signal(new Date().getFullYear());
    month = signal(new Date().getMonth() + 1); // 1-12

    readonly weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    private readonly monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    monthLabel = computed(() => `${this.monthNames[this.month() - 1]} ${this.year()}`);

    weeks = computed<(DayCell | null)[][]>(() => {
        const y = this.year(), m = this.month();
        const byDay = new Map<number, MemberAttendanceCalendarDto[]>();
        for (const e of this.entries()) {
            const d = new Date(e.date).getDate();
            (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(e);
        }
        const firstWeekday = new Date(y, m - 1, 1).getDay();
        const daysInMonth = new Date(y, m, 0).getDate();
        const cells: (DayCell | null)[] = [];
        for (let i = 0; i < firstWeekday; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) {
            cells.push({ day: d, iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, entries: byDay.get(d) ?? [] });
        }
        while (cells.length % 7 !== 0) cells.push(null);
        const rows: (DayCell | null)[][] = [];
        for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
        return rows;
    });

    totalVisits = computed(() => this.entries().length);
    graceVisits = computed(() => this.entries().filter(e => e.isGrace).length);

    ngOnInit() {
        this.memberSvc.getLookup().subscribe({
            next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))),
            error: () => { }
        });
    }

    onMember() {
        if (!this.memberId) { this.entries.set([]); return; }
        this.memberSvc.getById(this.memberId).subscribe({
            next: (m) => { this.memberCompanyId = m.companyId; this.memberBranchId = m.branchId ?? null; },
            error: () => { }
        });
        this.load();
    }

    load() {
        if (!this.memberId) { this.entries.set([]); return; }
        this.svc.getCalendar(this.memberId, this.year(), this.month()).subscribe({
            next: (e) => this.entries.set(e),
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('memberAttendance.calendar.errorTitle'), detail: this.t.instant('memberAttendance.calendar.loadError') })
        });
    }

    private pad(n: number) { return String(n).padStart(2, '0'); }
    private todayIso(): string { const d = new Date(); return `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())}`; }
    isFuture(iso: string): boolean { return iso > this.todayIso(); }

    onDayClick(cell: DayCell) {
        if (this.saving || !this.memberId || this.isFuture(cell.iso)) return;
        const open = cell.entries.find(e => !e.checkOutTime);
        Swal.fire({
            title: this.t.instant(open ? 'memberAttendance.calendar.confirmCheckOut' : 'memberAttendance.calendar.confirmCheckIn'),
            text: this.t.instant(open ? 'memberAttendance.calendar.confirmCheckOutText' : 'memberAttendance.calendar.confirmCheckInText'),
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: this.t.instant(open ? 'memberAttendance.calendar.yesCheckOut' : 'memberAttendance.calendar.yesCheckIn'),
            cancelButtonText: this.t.instant('common.cancel')
        }).then(r => {
            if (!r.isConfirmed) return;
            if (open) this.doCheckOut(open.attendanceId, cell);
            else this.doCheckIn(cell, false);
        });
    }

    private doCheckOut(id: number, cell: DayCell) {
        this.saving = true;
        this.svc.checkOut(id).subscribe({
            next: () => { this.saving = false; this.swal(this.t.instant('memberAttendance.calendar.checkedOutTitle'), this.t.instant('memberAttendance.calendar.checkedOutText'), 'success'); this.load(); },
            error: () => { this.saving = false; this.swal(this.t.instant('memberAttendance.calendar.errorTitle'), this.t.instant('memberAttendance.calendar.checkOutFailedText'), 'error'); }
        });
    }

    private swal(title: string, text: string, icon: 'success' | 'error') {
        Swal.fire({ title, text, icon, timer: icon === 'success' ? 1800 : undefined, showConfirmButton: icon !== 'success', timerProgressBar: true });
    }

    private doCheckIn(cell: DayCell, asGrace: boolean) {
        const now = new Date();
        const checkInTime = `${cell.iso}T${this.pad(now.getHours())}:${this.pad(now.getMinutes())}:00`;
        this.saving = true;
        this.svc.checkIn({ companyId: this.memberCompanyId, branchId: this.memberBranchId, memberId: this.memberId!, checkInTime, asGrace }).subscribe({
            next: (res) => {
                this.saving = false;
                if (res.needsGrace) {
                    Swal.fire({
                        title: this.t.instant('memberAttendance.calendar.alreadyCheckedInTitle'),
                        text: res.message || this.t.instant('memberAttendance.calendar.alreadyCheckedInText'),
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: this.t.instant('memberAttendance.calendar.addGraceEntry'),
                        cancelButtonText: this.t.instant('common.cancel')
                    }).then(r => { if (r.isConfirmed) this.doCheckIn(cell, true); });
                    return;
                }
                this.swal(this.t.instant(asGrace ? 'memberAttendance.calendar.graceCheckIn' : 'memberAttendance.calendar.checkedInTitle'), this.t.instant('memberAttendance.calendar.checkedInText'), 'success');
                this.load();
            },
            error: (err) => { this.saving = false; this.swal(this.t.instant('memberAttendance.calendar.errorTitle'), err?.error?.message || this.t.instant('memberAttendance.calendar.checkInFailedText'), 'error'); }
        });
    }

    prevMonth() {
        if (this.month() === 1) { this.month.set(12); this.year.update(y => y - 1); }
        else this.month.update(m => m - 1);
        this.load();
    }
    nextMonth() {
        if (this.month() === 12) { this.month.set(1); this.year.update(y => y + 1); }
        else this.month.update(m => m + 1);
        this.load();
    }

    time(t?: string | null): string { return t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''; }
    isToday(iso: string): boolean { return iso === this.todayIso(); }
}
