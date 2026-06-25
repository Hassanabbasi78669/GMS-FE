import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { ContextService, ScopeOption } from '@/app/core/services/context.service';

// Topbar control: shows the active company/branch and opens a dialog to change it.
@Component({
    selector: 'app-context-switcher',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DialogModule, SelectModule],
    template: `
        <button type="button"
            class="flex items-center gap-2 px-3 h-10 rounded-xl border border-surface-200 dark:border-surface-700 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
            (click)="open()">
            <i class="pi pi-building text-primary"></i>
            <span class="hidden md:inline text-sm font-medium max-w-56 truncate">{{ ctx.label() }}</span>
            <i class="pi pi-angle-down text-xs text-muted-color"></i>
        </button>

        <p-dialog [(visible)]="visible" header="Select Context" [modal]="true" [style]="{width: '420px'}" [draggable]="false">
            <div class="flex flex-col gap-4 mt-2">
                <div>
                    <label class="block font-medium mb-2">Company</label>
                    <p-select [options]="ctx.companies()" [(ngModel)]="selCompany" (onChange)="onCompanyChange()"
                        optionLabel="label" optionValue="value" placeholder="All Companies"
                        [showClear]="true" [filter]="true" styleClass="w-full" appendTo="body" />
                </div>
                <div>
                    <label class="block font-medium mb-2">Branch</label>
                    <p-select [options]="branchOptions()" [(ngModel)]="selBranch"
                        optionLabel="label" optionValue="value" placeholder="All Branches"
                        [showClear]="true" [filter]="true" [disabled]="selCompany == null"
                        styleClass="w-full" appendTo="body" />
                    @if (selCompany == null) {
                        <small class="text-muted-color">Pick a company first to choose a specific branch.</small>
                    }
                </div>
            </div>

            <ng-template #footer>
                <p-button label="All Companies" icon="pi pi-globe" [text]="true" (onClick)="reset()" />
                <p-button label="Apply" icon="pi pi-check" (onClick)="apply()" />
            </ng-template>
        </p-dialog>
    `
})
export class ContextSwitcher implements OnInit {
    readonly ctx = inject(ContextService);

    visible = false;
    selCompany: number | null = null;
    selBranch: number | null = null;
    branchOptions = signal<ScopeOption[]>([]);

    ngOnInit() { this.ctx.init(); }

    open() {
        this.selCompany = this.ctx.activeCompanyId();
        this.selBranch = this.ctx.activeBranchId();
        this.refreshBranches();
        this.visible = true;
    }

    onCompanyChange() {
        this.selBranch = null;
        this.refreshBranches();
    }

    private refreshBranches() {
        this.branchOptions.set(this.selCompany == null ? [] : this.ctx.branchesForCompany(this.selCompany));
    }

    apply() {
        this.ctx.setContext(this.selCompany, this.selBranch);
        this.visible = false;
    }

    reset() {
        this.selCompany = null;
        this.selBranch = null;
        this.ctx.clear();
        this.visible = false;
    }
}
