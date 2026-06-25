import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { Table, TableModule, TableLazyLoadEvent } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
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
import { DietPlanService, DietPlanResponseDto, DietPlanCreateDto, DietPlanUpdateDto, DietMealDto } from '@/app/core/services/dietplan.service';
import { MemberService } from '@/app/core/services/member.service';
import { StaffService } from '@/app/core/services/staff.service';
import { ContextService } from '@/app/core/services/context.service';

interface Option { label: string; value: number; }

@Component({
    selector: 'app-diet',
    standalone: true,
    imports: [
        CommonModule, FormsModule, ButtonModule, TableModule, DialogModule, InputTextModule, TextareaModule,
        InputNumberModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule, IconFieldModule, InputIconModule, TooltipModule, TranslatePipe
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './diet.html',
    styleUrl: './diet.scss'
})
export class DietPage implements OnInit {
    private readonly svc = inject(DietPlanService);
    private readonly memberSvc = inject(MemberService);
    private readonly staffSvc = inject(StaffService);
    readonly ctx = inject(ContextService);
    private readonly msg = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    private readonly t = inject(TranslateService);

    private readonly dt = viewChild.required<Table>('dt');

    plans = signal<DietPlanResponseDto[]>([]);
    total = signal(0);
    loading = signal(false);
    saving = signal(false);
    memberOptions = signal<Option[]>([]);
    trainerOptions = signal<Option[]>([]);

    readonly rows = 10;
    private readonly mealTypeKeys = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Pre-Workout', 'Post-Workout'];
    private readonly statusKeys = ['Active', 'Completed', 'Cancelled'];
    mealTypes() { return this.mealTypeKeys.map(m => ({ label: this.t.instant('diet.mealType.' + m), value: m })); }
    statuses() { return this.statusKeys.map(s => ({ label: this.t.instant('diet.status.' + s), value: s })); }
    statusFilters() { return [{ label: this.t.instant('common.all'), value: '' }, ...this.statusKeys.map(s => ({ label: this.t.instant('diet.status.' + s), value: s }))]; }

    statusFilter = '';
    searchValue = '';

    dialogVisible = false;
    isEditing = false;
    selectedId = 0;
    form: DietPlanCreateDto = this.emptyForm();
    startStr = '';
    endStr = '';

    viewVisible = false;
    viewing: DietPlanResponseDto | null = null;

    private readonly search$ = new Subject<void>();

    ngOnInit() {
        this.ctx.init();
        this.memberSvc.getLookup().subscribe({ next: (l) => this.memberOptions.set(l.map(m => ({ label: `${m.fullName} (${m.memberCode})`, value: m.memberId }))), error: () => { } });
        this.staffSvc.getLookup(true).subscribe({ next: (l) => this.trainerOptions.set(l.map(s => ({ label: s.fullName, value: s.staffId }))), error: () => { } });
        this.search$.pipe(debounceTime(400)).subscribe(() => this.dt().reset());
    }

    load(e: TableLazyLoadEvent) {
        this.loading.set(true);
        const pageSize = e.rows ?? this.rows;
        const page = Math.floor((e.first ?? 0) / pageSize) + 1;
        const req: PagedRequest = { page, pageSize, search: this.searchValue?.trim() || undefined };
        this.svc.getPaged(req, { status: this.statusFilter || undefined }).subscribe({
            next: (res) => { this.plans.set(res.data); this.total.set(res.totalRecords); this.loading.set(false); },
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('diet.loadError') }); }
        });
    }

    onSearch(_: string) { this.search$.next(); }
    onFilter() { this.dt().reset(); }

    openNew() {
        if (!this.ctx.isSingleContext()) { this.msg.add({ severity: 'warn', summary: this.t.instant('diet.selectContext'), detail: this.t.instant('diet.selectContextDetail') }); return; }
        this.form = this.emptyForm();
        this.form.companyId = this.ctx.activeCompanyId()!;
        this.form.branchId = this.ctx.activeBranchId();
        this.startStr = new Date().toISOString().slice(0, 10);
        this.endStr = '';
        this.isEditing = false;
        this.dialogVisible = true;
    }

    editPlan(p: DietPlanResponseDto) {
        this.svc.getById(p.dietPlanId).subscribe({
            next: (full) => {
                this.selectedId = full.dietPlanId;
                this.form = {
                    companyId: full.companyId, branchId: full.branchId ?? null, memberId: full.memberId, trainerId: full.trainerId ?? null,
                    title: full.title, goal: full.goal, startDate: full.startDate, endDate: full.endDate, status: full.status, notes: full.notes,
                    meals: full.meals.map(m => ({ ...m }))
                };
                this.startStr = (full.startDate ?? '').slice(0, 10);
                this.endStr = (full.endDate ?? '').slice(0, 10);
                this.isEditing = true;
                this.dialogVisible = true;
            },
            error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('diet.loadPlanError') })
        });
    }

    viewPlan(p: DietPlanResponseDto) {
        this.svc.getById(p.dietPlanId).subscribe({ next: (full) => { this.viewing = full; this.viewVisible = true; }, error: () => { } });
    }

    addMeal() { this.form.meals = [...this.form.meals, { mealType: this.mealTypeKeys[0], timeOfDay: '', description: '', calories: null, sortOrder: this.form.meals.length }]; }
    removeMeal(i: number) { this.form.meals = this.form.meals.filter((_, x) => x !== i); }

    canSave(): boolean { return !!(this.form.memberId && this.form.title); }

    save() {
        if (!this.canSave()) return;
        this.saving.set(true);
        this.form.startDate = this.startStr || null;
        this.form.endDate = this.endStr || null;
        this.form.meals.forEach((m, i) => m.sortOrder = i);
        const done = () => { this.saving.set(false); this.dialogVisible = false; this.msg.add({ severity: 'success', summary: this.t.instant('common.success'), detail: this.t.instant(this.isEditing ? 'diet.updated' : 'diet.created') }); this.dt().reset(); };
        const fail = (err: any) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('common.operationFailed') }); };
        if (this.isEditing) this.svc.update({ ...this.form, dietPlanId: this.selectedId } as DietPlanUpdateDto).subscribe({ next: done, error: fail });
        else this.svc.create(this.form).subscribe({ next: done, error: fail });
    }

    confirmDelete(p: DietPlanResponseDto) {
        this.confirm.confirm({
            message: this.t.instant('diet.deleteConfirm', { title: p.title, member: p.memberName }),
            header: this.t.instant('common.confirmDelete'), icon: 'pi pi-trash', acceptButtonStyleClass: 'p-button-danger',
            accept: () => this.svc.delete(p.dietPlanId).subscribe({
                next: () => { this.msg.add({ severity: 'success', summary: this.t.instant('common.deleted'), detail: this.t.instant('diet.deletedDetail') }); this.dt().reset(); },
                error: () => this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('common.deleteFailed') })
            })
        });
    }

    statusSeverity(s: string): 'success' | 'secondary' | 'danger' {
        switch (s) { case 'Active': return 'success'; case 'Cancelled': return 'danger'; default: return 'secondary'; }
    }

    private emptyForm(): DietPlanCreateDto {
        return { companyId: 0, branchId: null, memberId: 0, trainerId: null, title: '', goal: '', startDate: null, endDate: null, status: 'Active', notes: '', meals: [] };
    }
}
