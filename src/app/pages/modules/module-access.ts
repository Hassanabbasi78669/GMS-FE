import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { ModuleService, ModuleResponseDto } from '@/app/core/services/module.service';
import { CompanyService } from '@/app/core/services/company.service';
import { BranchService, BranchResponseDto } from '@/app/core/services/branch.service';

interface Option { label: string; value: number; }
type Mode = 'company' | 'branch';

@Component({
    selector: 'app-module-access',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, SelectModule, CheckboxModule, TagModule, ToastModule, TranslatePipe],
    providers: [MessageService],
    templateUrl: './module-access.html',
    styleUrl: './module-access.scss'
})
export class ModuleAccessPage implements OnInit {
    private readonly svc = inject(ModuleService);
    private readonly companySvc = inject(CompanyService);
    private readonly branchSvc = inject(BranchService);
    private readonly msg = inject(MessageService);
    private readonly t = inject(TranslateService);

    mode = signal<Mode>('company');
    companyOptions = signal<Option[]>([]);
    branchOptions = signal<Option[]>([]);
    modules = signal<ModuleResponseDto[]>([]);
    selectedIds = signal<Set<number>>(new Set<number>());

    selectedCompanyId: number | null = null;
    selectedBranchId: number | null = null;
    loading = signal(false);
    saving = signal(false);

    private allBranches: BranchResponseDto[] = [];

    ngOnInit() {
        this.companySvc.getAll().subscribe({
            next: (data) => this.companyOptions.set(data.map(c => ({ label: c.companyName, value: c.companyId }))),
            error: () => { }
        });
        this.branchSvc.getAll().subscribe({
            next: (data) => this.allBranches = data,
            error: () => { }
        });
    }

    setMode(m: Mode) {
        if (this.mode() === m) return;
        this.mode.set(m);
        this.modules.set([]);
        this.selectedBranchId = null;
        if (m === 'company' && this.selectedCompanyId) this.loadCompanyModules();
    }

    onCompanyChange() {
        this.branchOptions.set(
            this.allBranches.filter(b => b.companyId === this.selectedCompanyId).map(b => ({ label: b.branchName, value: b.branchId }))
        );
        this.selectedBranchId = null;
        this.modules.set([]);
        if (this.mode() === 'company' && this.selectedCompanyId) this.loadCompanyModules();
    }

    onBranchChange() {
        if (this.selectedBranchId) this.loadBranchModules();
        else this.modules.set([]);
    }

    private loadCompanyModules() {
        this.loading.set(true);
        this.svc.getForCompany(this.selectedCompanyId!).subscribe({
            next: (data) => this.applyModules(data),
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('modules.loadFailed') }); }
        });
    }

    private loadBranchModules() {
        this.loading.set(true);
        this.svc.getForBranch(this.selectedBranchId!).subscribe({
            next: (data) => this.applyModules(data),
            error: () => { this.loading.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: this.t.instant('modules.loadFailed') }); }
        });
    }

    private applyModules(data: ModuleResponseDto[]) {
        this.modules.set(data);
        this.selectedIds.set(new Set(data.filter(m => m.isAssigned).map(m => m.moduleId)));
        this.loading.set(false);
    }

    get ready(): boolean {
        return this.mode() === 'company' ? !!this.selectedCompanyId : !!this.selectedBranchId;
    }
    get assignedCount(): number { return this.selectedIds().size; }

    isSelected(id: number): boolean { return this.selectedIds().has(id); }
    toggle(id: number, checked: boolean) {
        const set = new Set(this.selectedIds());
        checked ? set.add(id) : set.delete(id);
        this.selectedIds.set(set);
    }
    selectAll() { this.selectedIds.set(new Set(this.modules().map(m => m.moduleId))); }
    clearAll() { this.selectedIds.set(new Set<number>()); }

    save() {
        if (!this.ready) return;
        this.saving.set(true);
        const ids = [...this.selectedIds()];
        const obs = this.mode() === 'company'
            ? this.svc.assignToCompany(this.selectedCompanyId!, ids)
            : this.svc.assignToBranch(this.selectedBranchId!, ids);

        obs.subscribe({
            next: () => { this.saving.set(false); this.msg.add({ severity: 'success', summary: this.t.instant('modules.saved'), detail: this.t.instant('modules.accessUpdated') }); },
            error: (err) => { this.saving.set(false); this.msg.add({ severity: 'error', summary: this.t.instant('common.error'), detail: err?.error?.message || this.t.instant('modules.saveFailed') }); }
        });
    }
}
