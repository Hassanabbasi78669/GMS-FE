import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface WaiverResponseDto {
    waiverId: number; companyId: number; branchId?: number | null;
    title: string; body: string; version: number; isActive: boolean; signatureCount: number;
}
export interface WaiverUpsertDto {
    waiverId: number; companyId: number; branchId?: number | null;
    title: string; body: string; version: number; isActive: boolean;
}
export interface WaiverSignatureDto {
    signatureId: number; memberName?: string; memberCode?: string;
    signedName: string; signedDate: string; ipAddress?: string; agreed: boolean;
}

// Member-facing: the active waiter the signed-in member needs to sign.
export interface ActiveWaiverDto { waiverId: number; title: string; body: string; version: number; }
export interface WaiverSignRequestDto { waiverId: number; signedName: string; signatureUrl?: string; agreed: boolean; }

@Injectable({ providedIn: 'root' })
export class WaiverService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/waiver`;

    getPaged(req: PagedRequest): Observable<PagedResult<WaiverResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<WaiverResponseDto>>(`${this.base}/paged`, { params });
    }
    upsert(dto: WaiverUpsertDto): Observable<WaiverResponseDto> { return this.http.post<WaiverResponseDto>(`${this.base}/upsert`, dto); }
    setActive(id: number, active: boolean): Observable<any> { return this.http.post(`${this.base}/${id}/setactive?active=${active}`, {}); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
    signatures(id: number): Observable<WaiverSignatureDto[]> { return this.http.get<WaiverSignatureDto[]>(`${this.base}/${id}/signatures`); }

    // ----- Member self-service -----
    // 204 => no active waiver (HttpClient yields null body).
    activeForMember(): Observable<ActiveWaiverDto | null> { return this.http.get<ActiveWaiverDto | null>(`${this.base}/active`); }
    sign(dto: WaiverSignRequestDto): Observable<any> { return this.http.post(`${this.base}/sign`, dto); }
}
