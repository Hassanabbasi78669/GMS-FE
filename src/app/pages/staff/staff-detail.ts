import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { StaffService, StaffResponseDto, StaffUpdateDto, StaffDocumentDto } from '@/app/core/services/staff.service';
import { LeaveService, LeaveResponseDto } from '@/app/core/services/leave.service';
import { AttendanceService, AttendanceResponseDto } from '@/app/core/services/attendance.service';
import { PayrollService, PayrollResponseDto } from '@/app/core/services/payroll.service';
import { UploadService } from '@/app/core/services/upload.service';
import { ImageUpload } from '@/app/shared/image-upload';
import { MoneyPipe } from '@/app/shared/money.pipe';

interface TabDef { key: string; labelKey: string; icon: string; }

@Component({
    selector: 'app-staff-detail',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule,
        TextareaModule, InputNumberModule, SelectModule, ToggleSwitchModule, TagModule, ToastModule,
        ConfirmDialogModule, TooltipModule, ImageUpload, TranslatePipe, MoneyPipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './staff-detail.html',
    styleUrl: './staff-detail.scss'
})
export class StaffDetailPage implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly svc = inject(StaffService);
    private readonly leaveSvc = inject(LeaveService);
    private readonly attendanceSvc = inject(AttendanceService);
    private readonly payrollSvc = inject(PayrollService);
    private readonly uploadSvc = inject(UploadService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    staff = signal<StaffResponseDto | null>(null);
    documents = signal<StaffDocumentDto[]>([]);
    leaves = signal<LeaveResponseDto[]>([]);
    attendance = signal<AttendanceResponseDto[]>([]);
    payslips = signal<PayrollResponseDto[]>([]);
    private loaded = new Set<string>();
    loading = signal(false);
    saving = signal(false);

    readonly tabs: TabDef[] = [
        { key: 'personal', labelKey: 'staff.stepPersonal', icon: 'pi pi-user' },
        { key: 'contract', labelKey: 'staff.detail.jobContract', icon: 'pi pi-file-edit' },
        { key: 'emergency', labelKey: 'staff.detail.emergency', icon: 'pi pi-phone' },
        { key: 'documents', labelKey: 'staff.detail.documents', icon: 'pi pi-folder' },
        { key: 'attendance', labelKey: 'staff.detail.attendance', icon: 'pi pi-calendar-clock' },
        { key: 'leaves', labelKey: 'staff.detail.leaves', icon: 'pi pi-calendar-minus' },
        { key: 'payroll', labelKey: 'staff.detail.payroll', icon: 'pi pi-wallet' },
        { key: 'offboarding', labelKey: 'staff.detail.offboarding', icon: 'pi pi-sign-out' }
    ];
    activeTab = signal('personal');

    onTab(key: string) {
        this.activeTab.set(key);
        const id = this.staff()?.staffId;
        if (!id || this.loaded.has(key)) return;
        if (key === 'leaves') { this.loaded.add(key); this.leaveSvc.getByStaff(id).subscribe({ next: (d) => this.leaves.set(d), error: () => { } }); }
        if (key === 'attendance') { this.loaded.add(key); this.attendanceSvc.getByStaff(id).subscribe({ next: (d) => this.attendance.set(d), error: () => { } }); }
        if (key === 'payroll') { this.loaded.add(key); this.payrollSvc.getByStaff(id).subscribe({ next: (d) => this.payslips.set(d), error: () => { } }); }
    }

    statusSev(s?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (s) {
            case 'Approved': case 'Present': case 'Paid': return 'success';
            case 'Pending': case 'Late': return 'warn';
            case 'Rejected': case 'Absent': return 'danger';
            default: return 'secondary';
        }
    }

    genders() {
        return [
            { label: this.t.instant('staff.genderMale'), value: 'Male' },
            { label: this.t.instant('staff.genderFemale'), value: 'Female' },
            { label: this.t.instant('staff.genderOther'), value: 'Other' }
        ];
    }
    statuses() {
        return [
            { label: this.t.instant('staff.statusActive'), value: 'Active' },
            { label: this.t.instant('staff.statusOnLeave'), value: 'On Leave' },
            { label: this.t.instant('staff.statusInactive'), value: 'Inactive' },
            { label: this.t.instant('staff.detail.statusResigned'), value: 'Resigned' },
            { label: this.t.instant('staff.detail.statusTerminated'), value: 'Terminated' }
        ];
    }
    contractTypes() {
        return [
            { label: this.t.instant('staff.detail.contractPermanent'), value: 'Permanent' },
            { label: this.t.instant('staff.detail.contractContract'), value: 'Contract' },
            { label: this.t.instant('staff.detail.contractProbation'), value: 'Probation' },
            { label: this.t.instant('staff.detail.contractPartTime'), value: 'Part-time' },
            { label: this.t.instant('staff.detail.contractInternship'), value: 'Internship' }
        ];
    }
    employmentTypes() {
        return [
            { label: this.t.instant('staff.detail.empFullTime'), value: 'Full-time' },
            { label: this.t.instant('staff.detail.empPartTime'), value: 'Part-time' }
        ];
    }
    docTypes() {
        return [
            { label: this.t.instant('staff.detail.docTypeCnic'), value: 'CNIC' },
            { label: this.t.instant('staff.detail.docTypeContract'), value: 'Contract' },
            { label: this.t.instant('staff.detail.docTypeCertificate'), value: 'Certificate' },
            { label: this.t.instant('staff.detail.docTypeResume'), value: 'Resume' },
            { label: this.t.instant('staff.detail.docTypeOther'), value: 'Other' }
        ];
    }

    form: StaffUpdateDto = {} as StaffUpdateDto;
    dobStr = ''; joinStr = ''; contractStartStr = ''; contractEndStr = ''; exitStr = '';

    // Add-document dialog
    docDialogVisible = false;
    docForm = { title: '', docType: 'Other', fileUrl: '' };
    docUploading = signal(false);

    ngOnInit() {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (id) this.load(id);
    }

    private load(id: number) {
        this.loading.set(true);
        this.svc.getById(id).subscribe({
            next: (s) => {
                this.staff.set(s);
                this.form = { ...s } as StaffUpdateDto;
                this.dobStr = (s.dateOfBirth ?? '').slice(0, 10);
                this.joinStr = (s.joinDate ?? '').slice(0, 10);
                this.contractStartStr = (s.contractStartDate ?? '').slice(0, 10);
                this.contractEndStr = (s.contractEndDate ?? '').slice(0, 10);
                this.exitStr = (s.exitDate ?? '').slice(0, 10);
                this.loading.set(false);
            },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('staff.detail.toast.error'), detail: this.t.instant('staff.detail.toast.failedLoadStaff') }); }
        });
        this.svc.getDocuments(id).subscribe({ next: (d) => this.documents.set(d), error: () => { } });
    }

    back() { this.router.navigate(['/staff']); }

    save() {
        this.saving.set(true);
        this.form.dateOfBirth = this.dobStr || null;
        this.form.joinDate = this.joinStr || null;
        this.form.contractStartDate = this.contractStartStr || null;
        this.form.contractEndDate = this.contractEndStr || null;
        this.form.exitDate = this.exitStr || null;

        this.svc.update(this.form).subscribe({
            next: (s) => { this.saving.set(false); this.staff.set(s); this.msg.add({ severity: 'success', summary: this.t.instant('staff.detail.toast.saved'), detail: this.t.instant('staff.detail.toast.profileUpdated') }); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('staff.detail.toast.error'), detail: err?.error?.message || this.t.instant('staff.detail.toast.saveFailed') }); }
        });
    }

    offboard(status: string) {
        this.form.status = status;
        if (!this.exitStr) this.exitStr = new Date().toISOString().slice(0, 10);
        this.form.isActive = false;
        this.activeTab.set('offboarding');
        this.save();
    }

    // --- Documents ---
    openAddDoc() {
        this.docForm = { title: '', docType: 'Other', fileUrl: '' };
        this.docDialogVisible = true;
    }

    onDocFile(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        this.docUploading.set(true);
        if (!this.docForm.title) this.docForm.title = file.name;
        this.uploadSvc.upload(file).subscribe({
            next: (res) => { this.docForm.fileUrl = res.url; this.docUploading.set(false); },
            error: (e) => { this.docUploading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('staff.detail.toast.uploadFailed'), detail: e?.error?.message || this.t.instant('staff.detail.toast.couldNotUpload') }); }
        });
        input.value = '';
    }

    saveDoc() {
        if (!this.docForm.title || !this.docForm.fileUrl) return;
        this.svc.addDocument({ staffId: this.staff()!.staffId, ...this.docForm }).subscribe({
            next: (d) => { this.documents.update(list => [d, ...list]); this.docDialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('staff.detail.toast.added'), detail: this.t.instant('staff.detail.toast.documentAdded') }); },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('staff.detail.toast.error'), detail: this.t.instant('staff.detail.toast.failedAddDocument') })
        });
    }

    deleteDoc(d: StaffDocumentDto) {
        this.confirm.confirm({
            message: this.t.instant('staff.detail.confirm.deleteDocMessage', { title: d.title }),
            header: this.t.instant('staff.detail.confirm.deleteHeader'),
            icon: 'pi pi-trash',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.svc.deleteDocument(d.documentId).subscribe({
                    next: () => { this.documents.update(list => list.filter(x => x.documentId !== d.documentId)); this.msg.add({ severity: 'success', summary: this.t.instant('staff.detail.toast.deleted'), detail: this.t.instant('staff.detail.toast.documentDeleted') }); },
                    error: () => this.msg.add({ severity: 'error', summary: this.t.instant('staff.detail.toast.error'), detail: this.t.instant('staff.detail.toast.deleteFailed') })
                });
            }
        });
    }

    initials(s: StaffResponseDto): string {
        return ((s.firstName?.[0] ?? '') + (s.lastName?.[0] ?? '')).toUpperCase() || '?';
    }
    statusSeverity(st?: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
        switch (st) {
            case 'Active': return 'success';
            case 'On Leave': return 'warn';
            case 'Resigned': case 'Terminated': return 'danger';
            default: return 'secondary';
        }
    }
}
