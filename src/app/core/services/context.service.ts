import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from '@/app/core/services/auth.service';
import { CompanyService } from '@/app/core/services/company.service';
import { BranchService } from '@/app/core/services/branch.service';

const CTX_KEY = 'gms_context';

export interface ScopeOption { label: string; value: number; }
interface BranchOption extends ScopeOption { companyId: number; }

/**
 * Active company/branch context. `null` = "all" (global, within the user's access).
 * This is a VIEW filter only — the JWT access claims remain the security gate.
 */
@Injectable({ providedIn: 'root' })
export class ContextService {
    private readonly auth = inject(AuthService);
    private readonly companySvc = inject(CompanyService);
    private readonly branchSvc = inject(BranchService);

    readonly companies = signal<ScopeOption[]>([]);
    private readonly branches = signal<BranchOption[]>([]);

    readonly activeCompanyId = signal<number | null>(null);
    readonly activeBranchId = signal<number | null>(null);

    private loaded = false;

    /** True only when exactly one company AND one branch are selected (required to add transactional data). */
    readonly isSingleContext = computed(() => this.activeCompanyId() !== null && this.activeBranchId() !== null);

    readonly activeCompanyName = computed(() =>
        this.activeCompanyId() === null
            ? 'All Companies'
            : this.companies().find(c => c.value === this.activeCompanyId())?.label ?? 'All Companies');

    readonly activeBranchName = computed(() =>
        this.activeBranchId() === null
            ? 'All Branches'
            : this.branches().find(b => b.value === this.activeBranchId())?.label ?? 'All Branches');

    readonly label = computed(() => `${this.activeCompanyName()} • ${this.activeBranchName()}`);

    /** Load the user's accessible companies/branches and restore any saved selection. */
    init(): void {
        if (this.loaded) return;
        this.loaded = true;

        const user = this.auth.currentUser();
        const accessCompanies = user?.companyIds ?? [];
        const accessBranches = user?.branchIds ?? [];

        this.companySvc.getAll().subscribe({
            next: (list) => {
                const filtered = accessCompanies.length ? list.filter(c => accessCompanies.includes(c.companyId)) : list;
                this.companies.set(filtered.map(c => ({ label: c.companyName, value: c.companyId })));
            },
            error: () => { }
        });

        this.branchSvc.getAll().subscribe({
            next: (list) => {
                const filtered = accessBranches.length ? list.filter(b => accessBranches.includes(b.branchId)) : list;
                this.branches.set(filtered.map(b => ({ label: b.branchName, value: b.branchId, companyId: b.companyId })));
            },
            error: () => { }
        });

        const raw = localStorage.getItem(CTX_KEY);
        if (raw) {
            try {
                const c = JSON.parse(raw);
                this.activeCompanyId.set(c.companyId ?? null);
                this.activeBranchId.set(c.branchId ?? null);
            } catch { /* ignore */ }
        }
    }

    branchesForCompany(companyId: number): ScopeOption[] {
        return this.branches()
            .filter(b => b.companyId === companyId)
            .map(b => ({ label: b.label, value: b.value }));
    }

    setContext(companyId: number | null, branchId: number | null): void {
        this.activeCompanyId.set(companyId);
        this.activeBranchId.set(branchId);
        localStorage.setItem(CTX_KEY, JSON.stringify({ companyId, branchId }));
    }

    clear(): void {
        this.setContext(null, null);
    }
}
