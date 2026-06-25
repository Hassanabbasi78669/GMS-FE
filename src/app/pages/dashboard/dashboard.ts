import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ChartModule } from 'primeng/chart';
import { TagModule } from 'primeng/tag';
import { TranslatePipe } from '@ngx-translate/core';

import { DashboardService, DashboardDto } from '@/app/core/services/dashboard.service';
import { ContextService } from '@/app/core/services/context.service';
import { MoneyPipe } from '@/app/shared/money.pipe';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, RouterModule, ChartModule, TagModule, TranslatePipe, MoneyPipe],
    templateUrl: './dashboard.html',
    styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {
    private readonly svc = inject(DashboardService);
    readonly ctx = inject(ContextService);

    data = signal<DashboardDto | null>(null);
    loading = signal(false);
    revenueChart = signal<any>(null);
    methodChart = signal<any>(null);
    chartOptions = signal<any>(null);
    doughnutOptions = signal<any>(null);

    constructor() {
        // Reload when the active company/branch changes.
        effect(() => { this.ctx.activeCompanyId(); this.ctx.activeBranchId(); this.load(); });
    }

    ngOnInit() {
        this.ctx.init();
        this.buildChartOptions();
    }

    load() {
        this.loading.set(true);
        this.svc.get().subscribe({
            next: (d) => { this.data.set(d); this.buildCharts(d); this.loading.set(false); },
            error: () => this.loading.set(false)
        });
    }

    private cssVar(name: string, fallback: string): string {
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    }

    private buildCharts(d: DashboardDto) {
        const primary = this.cssVar('--p-primary-color', '#10b981');
        const palette = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];

        this.revenueChart.set({
            labels: d.revenueTrend.map(t => t.label),
            datasets: [{ label: 'Revenue', data: d.revenueTrend.map(t => t.amount), backgroundColor: primary, borderRadius: 6 }]
        });

        this.methodChart.set({
            labels: d.paymentsByMethod.map(m => m.method),
            datasets: [{ data: d.paymentsByMethod.map(m => m.amount), backgroundColor: palette }]
        });
    }

    private buildChartOptions() {
        const text = this.cssVar('--p-text-muted-color', '#888');
        const border = this.cssVar('--p-content-border-color', '#e5e7eb');
        this.chartOptions.set({
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { color: text }, grid: { display: false } },
                y: { ticks: { color: text }, grid: { color: border }, beginAtZero: true }
            }
        });
        this.doughnutOptions.set({
            plugins: { legend: { position: 'bottom', labels: { color: text } } },
            cutout: '60%'
        });
    }
}
