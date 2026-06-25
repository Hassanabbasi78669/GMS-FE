import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface PaymentCreateDto {
    companyId: number;
    branchId?: number | null;
    memberId: number;
    membershipId?: number | null;
    chargeId?: number | null;
    paymentType: string;
    amount: number;
    discount?: number;
    method: string;
    paymentDate: string;
    notes?: string;
    depositAccountId?: number | null;
    incomeAccountId?: number | null;
}

export interface PaymentResponseDto {
    paymentId: number;
    companyId: number;
    branchId?: number | null;
    branchName?: string;
    memberId: number;
    memberName?: string;
    memberCode?: string;
    membershipId?: number | null;
    planName?: string;
    receiptNo: string;
    paymentType: string;
    amount: number;
    discount?: number;
    method: string;
    paymentDate: string;
    notes?: string;
    createdDate: string;
}

export interface PaymentSummaryDto {
    totalCollected: number;
    totalDues: number;
    todayCollected: number;
    paymentCount: number;
}

@Injectable({ providedIn: 'root' })
export class PaymentService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/payment`;

    getPaged(req: PagedRequest): Observable<PagedResult<PaymentResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<PaymentResponseDto>>(`${this.base}/paged`, { params });
    }

    getSummary(): Observable<PaymentSummaryDto> {
        return this.http.get<PaymentSummaryDto>(`${this.base}/summary`);
    }

    getByMember(memberId: number): Observable<PaymentResponseDto[]> {
        return this.http.get<PaymentResponseDto[]>(`${this.base}/member/${memberId}`);
    }

    create(dto: PaymentCreateDto): Observable<PaymentResponseDto> {
        return this.http.post<PaymentResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
