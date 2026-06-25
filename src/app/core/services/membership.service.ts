import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface ExpiringMembershipRowDto {
    membershipId: number;
    memberId: number;
    memberName?: string;
    memberCode?: string;
    phone?: string;
    planName?: string;
    endDate: string;
    daysRemaining: number;
    dueAmount: number;
}

export interface MembershipCreateDto {
    memberId: number;
    planId: number;
    branchId?: number | null;
    startDate: string;
    endDate?: string | null;
    price: number;
    discount: number;
    paidAmount: number;
    promotionId?: number | null;
    notes?: string;
}

export interface MembershipResponseDto {
    membershipId: number;
    memberId: number;
    planId: number;
    planName?: string;
    branchId?: number | null;
    branchName?: string;
    startDate: string;
    endDate: string;
    price: number;
    discount: number;
    finalAmount: number;
    paidAmount: number;
    dueAmount: number;
    status: string;
    freezeDays: number;
    autoRenew?: boolean;
    maxFreezeDays?: number;
    notes?: string;
    createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class MembershipService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/membership`;

    getByMember(memberId: number): Observable<MembershipResponseDto[]> {
        return this.http.get<MembershipResponseDto[]>(`${this.base}/member/${memberId}`);
    }

    create(dto: MembershipCreateDto): Observable<MembershipResponseDto> {
        return this.http.post<MembershipResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    freeze(dto: { membershipId: number; startDate?: string | null; days: number; reason?: string }): Observable<any> {
        return this.http.post(`${this.base}/freeze`, dto);
    }
    resume(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/resume`, {}); }
    changePlan(membershipId: number, newPlanId: number): Observable<MembershipResponseDto> {
        return this.http.post<MembershipResponseDto>(`${this.base}/change-plan`, { membershipId, newPlanId });
    }
    setAutoRenew(id: number, value: boolean): Observable<any> {
        return this.http.patch(`${this.base}/${id}/auto-renew?value=${value}`, {});
    }

    getExpiring(req: PagedRequest, days: number): Observable<PagedResult<ExpiringMembershipRowDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize).set('days', days);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<ExpiringMembershipRowDto>>(`${this.base}/expiring`, { params });
    }
}
