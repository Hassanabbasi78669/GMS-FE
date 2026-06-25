import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface GiftCardResponseDto {
    giftCardId: number; companyId: number; code: string; initialAmount: number; balance: number;
    status: string; issuedToMemberId?: number | null; issuedToMemberName?: string; expiryDate?: string | null; createdDate: string;
}
export interface GiftCardIssueDto { companyId: number; initialAmount: number; issuedToMemberId?: number | null; expiryDate?: string | null; }
export interface GiftCardRedeemDto { code: string; amount: number; refType?: string; refId?: number | null; }

export interface GiftCardTransactionDto {
    txnId: number; giftCardId: number; amount: number; type: string; refType?: string; refId?: number | null; createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class GiftCardService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/giftcard`;

    getPaged(req: PagedRequest): Observable<PagedResult<GiftCardResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<GiftCardResponseDto>>(`${this.base}/paged`, { params });
    }
    byCode(code: string): Observable<GiftCardResponseDto> { return this.http.get<GiftCardResponseDto>(`${this.base}/code/${code}`); }
    history(giftCardId: number): Observable<GiftCardTransactionDto[]> { return this.http.get<GiftCardTransactionDto[]>(`${this.base}/${giftCardId}/history`); }
    issue(dto: GiftCardIssueDto): Observable<GiftCardResponseDto> { return this.http.post<GiftCardResponseDto>(`${this.base}/issue`, dto); }
    redeem(dto: GiftCardRedeemDto): Observable<any> { return this.http.post(`${this.base}/redeem`, dto); }
    void(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/void`, {}); }
}
