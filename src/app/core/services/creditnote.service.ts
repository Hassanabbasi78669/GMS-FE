import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface CreditNoteResponseDto {
    creditNoteId: number; memberId: number; memberName?: string; memberCode?: string;
    noteNo: string; amount: number; balance: number; reason?: string; sourceType: string; status: string; createdDate: string;
}
export interface CreditNoteIssueDto { companyId: number; branchId?: number | null; memberId: number; amount: number; reason?: string; sourceType?: string; }
export interface ApplyCreditDto { memberId: number; targetType: string; targetId: number; amount: number; }
export interface MembershipRefundDto { membershipId: number; amount: number; method: string; reason?: string; depositAccountId?: number | null; incomeAccountId?: number | null; }

@Injectable({ providedIn: 'root' })
export class CreditNoteService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/creditnote`;

    getPaged(req: PagedRequest): Observable<PagedResult<CreditNoteResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<CreditNoteResponseDto>>(`${this.base}/paged`, { params });
    }
    byMember(memberId: number): Observable<CreditNoteResponseDto[]> { return this.http.get<CreditNoteResponseDto[]>(`${this.base}/member/${memberId}`); }
    balance(memberId: number): Observable<{ balance: number }> { return this.http.get<{ balance: number }>(`${this.base}/member/${memberId}/balance`); }
    issue(dto: CreditNoteIssueDto): Observable<CreditNoteResponseDto> { return this.http.post<CreditNoteResponseDto>(`${this.base}/issue`, dto); }
    apply(dto: ApplyCreditDto): Observable<any> { return this.http.post(`${this.base}/apply`, dto); }
    refund(dto: MembershipRefundDto): Observable<any> { return this.http.post(`${this.base}/refund`, dto); }
    void(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/void`, {}); }
}
