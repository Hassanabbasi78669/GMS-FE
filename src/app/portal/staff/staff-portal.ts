import { Component, OnInit, computed, inject, signal } from '@angular/core';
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
import { DrawerModule } from 'primeng/drawer';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { StaffPortalService } from '@/app/core/services/staff-portal.service';
import { StaffResponseDto } from '@/app/core/services/staff.service';
import { AttendanceResponseDto } from '@/app/core/services/attendance.service';
import { LeaveResponseDto, LeaveCreateDto } from '@/app/core/services/leave.service';
import { PayrollResponseDto } from '@/app/core/services/payroll.service';
import { RosterEntryDto } from '@/app/core/services/roster.service';
import { DietPlanResponseDto } from '@/app/core/services/dietplan.service';
import { SaleListDto } from '@/app/core/services/sale.service';

interface TabDef { key: string; label: string; icon: string; }

@Component({
    selector: 'app-staff-portal',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, TagModule, ToastModule, DrawerModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService],
    templateUrl: './staff-portal.html'
})
export class StaffPortal implements OnInit {
    private readonly svc = inject(StaffPortalService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    profile = signal<StaffResponseDto | null>(null);
    attendance = signal<AttendanceResponseDto[]>([]);
    leaves = signal<LeaveResponseDto[]>([]);
    payroll = signal<PayrollResponseDto[]>([]);
    roster = signal<RosterEntryDto[]>([]);
    dietPlans = signal<DietPlanResponseDto[]>([]);
    purchases = signal<SaleListDto[]>([]);

    activeTab = signal('profile');
    drawerOpen = false;

    selectSection(key: string) { this.activeTab.set(key); this.drawerOpen = false; }
    currentLabel = computed(() => this.tabs().find(t => t.key === this.activeTab())?.label ?? '');

    tabs = computed<TabDef[]>(() => {
        const base: TabDef[] = [
            { key: 'profile', label: 'staffPortal.tabProfile', icon: 'pi pi-user' },
            { key: 'attendance', label: 'staffPortal.tabAttendance', icon: 'pi pi-calendar-clock' },
            { key: 'leaves', label: 'staffPortal.tabLeaves', icon: 'pi pi-calendar-minus' },
            { key: 'shifts', label: 'staffPortal.tabShifts', icon: 'pi pi-clock' },
            { key: 'payroll', label: 'staffPortal.tabPayroll', icon: 'pi pi-wallet' },
            { key: 'purchases', label: 'staffPortal.tabStorePurchases', icon: 'pi pi-shopping-bag' }
        ];
        if (this.profile()?.isTrainer) base.push({ key: 'diet', label: 'staffPortal.tabMembersDiet', icon: 'pi pi-heart' });
        return base;
    });

    // Apply-leave dialog
    leaveVisible = false;
    saving = signal(false);
    leaveForm: LeaveCreateDto = this.emptyLeave();
    readonly leaveTypes = ['Casual', 'Sick', 'Annual', 'Unpaid', 'Other'].map(v => ({ label: this.t.instant('staffPortal.leaveType' + v), value: v }));

    // Diet view dialog
    dietVisible = false;
    viewingDiet = signal<DietPlanResponseDto | null>(null);

    private readonly months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    ngOnInit() {
        this.svc.getProfile().subscribe({ next: (p) => this.profile.set(p), error: () => { } });
        this.svc.getAttendance().subscribe({ next: (a) => this.attendance.set(a), error: () => { } });
        this.svc.getLeaves().subscribe({ next: (l) => this.leaves.set(l), error: () => { } });
        this.svc.getPayroll().subscribe({ next: (p) => this.payroll.set(p), error: () => { } });
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
        this.svc.getRoster(start, end).subscribe({ next: (r) => this.roster.set(r), error: () => { } });
        this.svc.getDietPlans().subscribe({ next: (r) => this.dietPlans.set(r.data), error: () => { } });
        this.svc.getPurchases().subscribe({ next: (p) => this.purchases.set(p), error: () => { } });
    }

    openLeave() { this.leaveForm = this.emptyLeave(); this.leaveVisible = true; }
    onLeaveDates() {
        if (this.leaveForm.startDate && this.leaveForm.endDate) {
            const d = (new Date(this.leaveForm.endDate).getTime() - new Date(this.leaveForm.startDate).getTime()) / 86400000 + 1;
            if (d > 0) this.leaveForm.days = d;
        }
    }
    canApply(): boolean { return !!(this.leaveForm.leaveType && this.leaveForm.startDate && this.leaveForm.endDate && this.leaveForm.days > 0); }
    applyLeave() {
        if (!this.canApply()) return;
        this.saving.set(true);
        this.svc.applyLeave(this.leaveForm).subscribe({
            next: () => { this.saving.set(false); this.leaveVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('staffPortal.submitted'), detail: this.t.instant('staffPortal.leaveSubmitted') }); this.svc.getLeaves().subscribe({ next: (l) => this.leaves.set(l) }); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('portal.error'), detail: err?.error?.message || this.t.instant('staffPortal.failedToSubmit') }); }
        });
    }

    viewDiet(p: DietPlanResponseDto) {
        this.svc.getDietPlan(p.dietPlanId).subscribe({ next: (full) => { this.viewingDiet.set(full); this.dietVisible = true; }, error: () => { } });
    }

    periodLabel(p: PayrollResponseDto): string { return `${this.months[p.periodMonth - 1] ?? p.periodMonth} ${p.periodYear}`; }

    printSlip(p: PayrollResponseDto) {
        const prof = this.profile();
        const win = window.open('', '_blank', 'width=420,height=640');
        if (!win) return;
        const row = (l: string, v: number, neg = false) => `<tr><td>${l}</td><td style="text-align:right">${neg ? '-' : ''}${v.toFixed(2)}</td></tr>`;
        const T = (k: string) => this.t.instant(k);
        win.document.write(`
            <html><head><title>${T('staffPortal.salarySlip')} ${p.staffCode ?? ''}</title>
            <style>body{font-family:Arial,sans-serif;padding:18px;color:#222} h2{margin:0} .muted{color:#777;font-size:12px}
            table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px} td{padding:6px 0;border-bottom:1px solid #eee}
            .total{font-weight:bold;font-size:16px;border-top:2px solid #333}</style></head><body>
            <h2>${prof?.companyName ?? T('staffPortal.salarySlip')}</h2>
            <div class="muted">${T('staffPortal.salarySlip')} — ${this.periodLabel(p)}</div>
            <table>
              <tr><td>${T('staffPortal.slipEmployee')}</td><td style="text-align:right">${p.staffName ?? ''}</td></tr>
              <tr><td>${T('staffPortal.slipCodeDesignation')}</td><td style="text-align:right">${p.staffCode ?? ''} · ${p.designation ?? ''}</td></tr>
              <tr><td>${T('common.status')}</td><td style="text-align:right">${p.status}${p.paidDate ? ' (' + new Date(p.paidDate).toLocaleDateString() + ')' : ''}</td></tr>
            </table>
            <table>
              ${row(T('staffPortal.slipBasicSalary'), p.basicSalary)}
              ${row(T('staffPortal.slipAllowances'), p.allowances)}
              ${row(T('staffPortal.slipBonus'), p.bonus)}
              ${row(T('staffPortal.slipDeductions'), p.deductions, true)}
              <tr class="total"><td>${T('staffPortal.slipNetSalary')}</td><td style="text-align:right">${p.netSalary.toFixed(2)}</td></tr>
            </table>
            <p class="muted" style="margin-top:20px">${T('staffPortal.slipGenerated')} ${new Date().toLocaleString()}</p>
            <script>window.onload=function(){window.print();}</script>
            </body></html>`);
        win.document.close();
    }

    statusSeverity(s: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Approved': case 'Present': case 'Paid': case 'Active': return 'success';
            case 'Pending': case 'Late': return 'warn';
            case 'Rejected': case 'Absent': return 'danger';
            default: return 'secondary';
        }
    }

    private emptyLeave(): LeaveCreateDto {
        return { companyId: 0, branchId: null, staffId: 0, leaveType: 'Casual', startDate: '', endDate: '', days: 1, reason: '' };
    }
}
