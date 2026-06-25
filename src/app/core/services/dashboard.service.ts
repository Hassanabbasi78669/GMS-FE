import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface TrendPointDto { label: string; amount: number; }
export interface MethodTotalDto { method: string; amount: number; }
export interface RecentPaymentDto { receiptNo: string; memberName?: string; amount: number; date: string; }
export interface ExpiringMembershipDto { memberName?: string; planName?: string; endDate: string; daysLeft: number; }
export interface LowStockItemDto { itemName: string; onHand: number; reorderLevel: number; }

export interface DashboardDto {
    todayRevenue: number;
    monthRevenue: number;
    outstandingDues: number;
    activeMembers: number;
    newMembersMonth: number;
    todayCheckIns: number;
    todaySalesTotal: number;
    lowStockCount: number;
    revenueTrend: TrendPointDto[];
    paymentsByMethod: MethodTotalDto[];
    recentPayments: RecentPaymentDto[];
    expiringMemberships: ExpiringMembershipDto[];
    lowStock: LowStockItemDto[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/dashboard`;

    get(): Observable<DashboardDto> {
        return this.http.get<DashboardDto>(this.base);
    }
}
