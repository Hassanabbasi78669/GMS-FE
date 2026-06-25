import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface MembershipPlanCreateDto {
    companyId: number;
    planName: string;
    description?: string;
    planType: string;
    durationDays: number;
    price: number;
    registrationFee: number;
    maxFreezeDays: number;
    features?: string;
    includedTrainerId?: number | null;
    allowMultipleEntry?: boolean;
    isActive: boolean;
    featureIds: number[];
}

export interface MembershipPlanUpdateDto extends MembershipPlanCreateDto {
    planId: number;
}

export interface MembershipPlanResponseDto {
    planId: number;
    companyId: number;
    companyName?: string;
    planName: string;
    planCode: string;
    description?: string;
    planType: string;
    durationDays: number;
    price: number;
    registrationFee: number;
    maxFreezeDays: number;
    features?: string;
    isActive: boolean;
    createdDate: string;
    activeMemberships: number;
    includedTrainerId?: number | null;
    allowMultipleEntry?: boolean;
    includedTrainerName?: string;
    featureIds: number[];
    featureNames: string[];
}

@Injectable({ providedIn: 'root' })
export class MembershipPlanService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/membershipplan`;

    getPaged(req: PagedRequest): Observable<PagedResult<MembershipPlanResponseDto>> {
        let params = new HttpParams()
            .set('page', req.page)
            .set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<MembershipPlanResponseDto>>(`${this.base}/paged`, { params });
    }

    /** Active plans (optionally for one company) — for membership dropdowns. */
    getAll(companyId?: number | null): Observable<MembershipPlanResponseDto[]> {
        let params = new HttpParams();
        if (companyId != null) params = params.set('companyId', companyId);
        return this.http.get<MembershipPlanResponseDto[]>(this.base, { params });
    }

    getById(id: number): Observable<MembershipPlanResponseDto> {
        return this.http.get<MembershipPlanResponseDto>(`${this.base}/${id}`);
    }

    create(dto: MembershipPlanCreateDto): Observable<MembershipPlanResponseDto> {
        return this.http.post<MembershipPlanResponseDto>(this.base, dto);
    }

    update(dto: MembershipPlanUpdateDto): Observable<MembershipPlanResponseDto> {
        return this.http.put<MembershipPlanResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}
