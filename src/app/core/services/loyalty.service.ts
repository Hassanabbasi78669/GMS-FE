import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface LoyaltyBalanceDto { memberId: number; points: number; updatedDate?: string | null; }

export interface LoyaltyTransactionDto {
    txnId: number; memberId: number; points: number; type: string;
    reason?: string; refType?: string; refId?: number | null; createdDate: string;
}

export interface LoyaltyEarnDto { memberId: number; points: number; reason?: string; refType?: string; refId?: number | null; }
export interface LoyaltyRedeemDto { memberId: number; points: number; reason?: string; }
export interface LoyaltyAdjustDto { memberId: number; points: number; reason?: string; } // signed: +add / -remove

export interface ReferralResponseDto {
    referralId: number; referrerMemberId: number; referrerName?: string; referrerCode?: string;
    referredMemberId?: number | null; referredName?: string; referredPhone?: string;
    status: string; rewardPoints: number; createdDate: string; rewardedDate?: string | null;
}
export interface ReferralCreateDto { companyId: number; referrerMemberId: number; referredName?: string; referredPhone?: string; rewardPoints: number; }
export interface ReferralMarkJoinedDto { referralId: number; referredMemberId: number; }

@Injectable({ providedIn: 'root' })
export class LoyaltyService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/loyalty`;

    // ----- Points -----
    balance(memberId: number): Observable<LoyaltyBalanceDto> { return this.http.get<LoyaltyBalanceDto>(`${this.base}/member/${memberId}/balance`); }
    history(memberId: number): Observable<LoyaltyTransactionDto[]> { return this.http.get<LoyaltyTransactionDto[]>(`${this.base}/member/${memberId}/history`); }
    earn(dto: LoyaltyEarnDto): Observable<any> { return this.http.post(`${this.base}/earn`, dto); }
    redeem(dto: LoyaltyRedeemDto): Observable<any> { return this.http.post(`${this.base}/redeem`, dto); }
    adjust(dto: LoyaltyAdjustDto): Observable<any> { return this.http.post(`${this.base}/adjust`, dto); }

    // ----- Referrals -----
    getReferralsPaged(req: PagedRequest): Observable<PagedResult<ReferralResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<ReferralResponseDto>>(`${this.base}/referrals/paged`, { params });
    }
    createReferral(dto: ReferralCreateDto): Observable<ReferralResponseDto> { return this.http.post<ReferralResponseDto>(`${this.base}/referrals`, dto); }
    markReferralJoined(dto: ReferralMarkJoinedDto): Observable<any> { return this.http.post(`${this.base}/referrals/mark-joined`, dto); }
    rewardReferral(referralId: number): Observable<any> { return this.http.post(`${this.base}/referrals/${referralId}/reward`, {}); }
}
