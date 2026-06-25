import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface MethodTotalDto { method: string; amount: number; }

export interface SaleReportDto {
    saleId: number; saleNo: string; saleDate: string; customerType: string; customerLabel?: string;
    itemCount: number; subTotal: number; taxAmount: number; totalAmount: number; paymentMode: string; method?: string; status: string;
}

export interface PaymentReportDto {
    paymentId: number; receiptNo: string; paymentDate: string; memberName?: string; memberCode?: string;
    planName?: string; paymentType: string; method: string; amount: number; discount: number;
}

export interface InventoryReportDto {
    itemCode: string; itemName: string; itemType: string; category?: string; unit?: string;
    quantityOnHand: number; reorderLevel: number; costPrice: number; salePrice: number; stockValue: number; lowStock: boolean;
}

export interface ReportSummaryDto {
    totalMembers: number;
    activeMembers: number;
    newMembers: number;
    activeMemberships: number;
    revenueCollected: number;
    refunds: number;
    netRevenue: number;
    outstandingDues: number;
    posSalesCount: number;
    posSalesTotal: number;
    paymentsByMethod: MethodTotalDto[];
}

@Injectable({ providedIn: 'root' })
export class ReportService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/report`;

    getSummary(from?: string, to?: string): Observable<ReportSummaryDto> {
        let params = new HttpParams();
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get<ReportSummaryDto>(`${this.base}/summary`, { params });
    }

    private paged(req: PagedRequest, extra: Record<string, string | undefined>): HttpParams {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        for (const [k, v] of Object.entries(extra)) if (v) params = params.set(k, v);
        return params;
    }

    getSales(req: PagedRequest, f: { from?: string; to?: string; customerType?: string; paymentMode?: string }): Observable<PagedResult<SaleReportDto>> {
        return this.http.get<PagedResult<SaleReportDto>>(`${this.base}/sales`, { params: this.paged(req, f) });
    }

    getPayments(req: PagedRequest, f: { from?: string; to?: string; paymentType?: string; method?: string }): Observable<PagedResult<PaymentReportDto>> {
        return this.http.get<PagedResult<PaymentReportDto>>(`${this.base}/payments`, { params: this.paged(req, f) });
    }

    getInventory(req: PagedRequest, f: { itemType?: string; category?: string; lowStockOnly?: string }): Observable<PagedResult<InventoryReportDto>> {
        return this.http.get<PagedResult<InventoryReportDto>>(`${this.base}/inventory`, { params: this.paged(req, f) });
    }
}
