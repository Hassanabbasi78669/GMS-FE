import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface RetentionScore {
    memberId: number;
    memberName: string;
    memberCode: string;
    phone?: string;
    score: number;
    band: string;
    reasons: string[];
    lastVisitDate?: string;
    daysSinceVisit?: number;
    visits30: number;
    dueAmount: number;
    membershipEndDate?: string;
    planName?: string;
    revenueAtRisk: number;
    computedDate: string;
}

export interface RetentionAction {
    actionId: number;
    memberId: number;
    actionType: string;
    outcome: string;
    notes?: string;
    followUpDate?: string;
    createdDate: string;
}

export interface RetentionSummary {
    totalMembers: number;
    atRisk: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    revenueAtRisk: number;
    lastComputed?: string;
}

export interface RetentionMemberDetail {
    score: RetentionScore;
    actions: RetentionAction[];
}

export interface RetentionActionCreateDto {
    memberId: number;
    actionType: string;
    outcome: string;
    notes?: string;
    followUpDate?: string | null;
}

export interface RetentionRecomputeResult {
    processed: number;
    computedDate: string;
}

@Injectable({ providedIn: 'root' })
export class RetentionService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/retention`;

    summary(): Observable<RetentionSummary> {
        return this.http.get<RetentionSummary>(`${this.base}/summary`);
    }

    atRisk(req: PagedRequest, band?: string): Observable<PagedResult<RetentionScore>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (band) params = params.set('band', band);
        return this.http.get<PagedResult<RetentionScore>>(`${this.base}/at-risk`, { params });
    }

    member(memberId: number): Observable<RetentionMemberDetail> {
        return this.http.get<RetentionMemberDetail>(`${this.base}/member/${memberId}`);
    }

    logAction(dto: RetentionActionCreateDto): Observable<RetentionAction> {
        return this.http.post<RetentionAction>(`${this.base}/actions`, dto);
    }

    recompute(): Observable<RetentionRecomputeResult> {
        return this.http.post<RetentionRecomputeResult>(`${this.base}/recompute`, {});
    }
}
