import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { ClassSessionService, ClassSessionResponseDto, ClassSessionCreateDto, ClassBookingResponseDto } from '@/app/core/services/class.service';
import { ClassService, ClassLookupDto } from '@/app/core/services/class.service';
import { StaffService } from '@/app/core/services/staff.service';
import { MemberService } from '@/app/core/services/member.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-schedule',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, TextareaModule,
        InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './schedule.html'
})
export class SchedulePage implements OnInit {
    private readonly svc = inject(ClassSessionService);
    private readonly classSvc = inject(ClassService);
    private readonly staffSvc = inject(StaffService);
    private readonly memberSvc = inject(MemberService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    sessions = signal<ClassSessionResponseDto[]>([]);
    loading = signal(false);
    saving = signal(false);
    classOptions = signal<ClassLookupDto[]>([]);
    trainerOptions = signal<Option[]>([]);
    memberOptions = signal<Option[]>([]);

    fromStr = ''; toStr = '';

    // create/edit session
    dialogVisible = false;
    form: ClassSessionCreateDto = this.emptyForm();
    startStr = '';

    // bookings
    bookingsVisible = false;
    selected: ClassSessionResponseDto | null = null;
    bookings = signal<ClassBookingResponseDto[]>([]);
    addMemberId: number | null = null;

    ngOnInit() {
        this.ctx.init();
        this.classSvc.getLookup().subscribe({ next: (l) => this.classOptions.set(l), error: () => { } });
        this.staffSvc.getLookup(true).subscribe({ next: (l) => this.trainerOptions.set(l.map(s => ({ label: s.fullName, value: s.staffId }))), error: () => { } });
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        const now = new Date();
        this.fromStr = now.toISOString().slice(0, 10);
        this.toStr = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
        this.load();
    }

    load() {
        if (!this.fromStr || !this.toStr) return;
        this.loading.set(true);
        this.svc.range(this.fromStr, this.toStr + 'T23:59:59').subscribe({
            next: (s) => { this.sessions.set(s); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('classes.schedule.error'), detail: this.t.instant('classes.schedule.loadError') }); }
        });
    }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('classes.selectContext'), detail: this.t.instant('classes.selectContextDetail') }); return; }
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        const d = new Date(); d.setMinutes(0);
        this.startStr = d.toISOString().slice(0, 16);
        this.dialogVisible = true;
    }
    onClassPick() {
        const c = this.classOptions().find(x => x.classId === this.form.classId);
        if (c) { this.form.capacity = c.capacity; this.form.trainerId = c.defaultTrainerId ?? null; }
    }
    canSave(): boolean { return !!(this.form.classId && this.startStr); }
    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.startTime = this.startStr;
        this.svc.create(this.form).subscribe({
            next: () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('classes.schedule.scheduled'), detail: this.t.instant('classes.schedule.createdDetail') }); this.load(); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('classes.schedule.error'), detail: err?.error?.message || this.t.instant('classes.schedule.failed') }); }
        });
    }

    cancelSession(s: ClassSessionResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('classes.schedule.cancelConfirm', { name: s.className, when: new Date(s.startTime).toLocaleString() }),
            header: this.t.instant('classes.schedule.cancelHeader'), icon: 'pi pi-times-circle', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.cancel(s.sessionId).subscribe({
                next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('classes.schedule.cancelled'), detail: this.t.instant('classes.schedule.sessionCancelled') }); this.load(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('classes.schedule.error'), detail: this.t.instant('classes.schedule.failed') })
            })
        });
    }

    openBookings(s: ClassSessionResponseDto) {
        this.selected = s; this.addMemberId = null; this.bookings.set([]); this.bookingsVisible = true;
        this.loadBookings(s.sessionId);
    }
    private loadBookings(id: number) { this.svc.bookings(id).subscribe({ next: (b) => this.bookings.set(b), error: () => { } }); }
    addBooking() {
        if (!this.selected || !this.addMemberId) return;
        this.svc.book(this.selected.sessionId, this.addMemberId).subscribe({
            next: (r) => { this.msg.add({ severity: 'success', summary: this.t.instant('classes.schedule.bookedToast'), detail: r.message }); this.addMemberId = null; this.loadBookings(this.selected!.sessionId); this.load(); },
            error: (err) => this.msg.add({ severity: 'error', summary: this.t.instant('classes.schedule.error'), detail: err?.error?.message || this.t.instant('classes.schedule.failed') })
        });
    }
    markBooking(b: ClassBookingResponseDto, status: string) {
        this.svc.mark(b.bookingId, status).subscribe({ next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('classes.schedule.updatedToast'), detail: status }); this.loadBookings(this.selected!.sessionId); }, error: () => { } });
    }
    cancelBooking(b: ClassBookingResponseDto) {
        this.svc.cancelBooking(b.bookingId).subscribe({ next: () => { this.msg.add({ severity: 'info', summary: this.t.instant('classes.schedule.cancelled'), detail: this.t.instant('classes.schedule.bookingCancelled') }); this.loadBookings(this.selected!.sessionId); this.load(); }, error: () => { } });
    }

    statusSeverity(s: string): 'success' | 'warn' | 'danger' | 'secondary' {
        switch (s) { case 'Scheduled': case 'Booked': case 'Attended': return 'success'; case 'Waitlisted': return 'warn'; case 'Cancelled': case 'NoShow': return 'danger'; default: return 'secondary'; }
    }

    private emptyForm(): ClassSessionCreateDto {
        return { companyId: 0, branchId: null, classId: 0, trainerId: null, startTime: '', capacity: null, room: '', notes: '' };
    }
}
