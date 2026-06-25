import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface AccountCreateDto {
    companyId: number;
    accountCode: string;
    accountName: string;
    accountType: string;
    normalBalance: string;
    parentAccountId?: number | null;
    description?: string;
    isActive: boolean;
}

export interface AccountUpdateDto extends AccountCreateDto {
    accountId: number;
}

export interface AccountResponseDto extends AccountCreateDto {
    accountId: number;
    companyName?: string;
    balance: number;
    createdDate: string;
}

export interface AccountLookupDto {
    accountId: number;
    accountCode: string;
    accountName: string;
    accountType: string;
    normalBalance: string;
}

@Injectable({ providedIn: 'root' })
export class AccountService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/account`;

    getPaged(req: PagedRequest): Observable<PagedResult<AccountResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<AccountResponseDto>>(`${this.base}/paged`, { params });
    }

    getLookup(): Observable<AccountLookupDto[]> { return this.http.get<AccountLookupDto[]>(`${this.base}/lookup`); }
    create(dto: AccountCreateDto): Observable<AccountResponseDto> { return this.http.post<AccountResponseDto>(this.base, dto); }
    update(dto: AccountUpdateDto): Observable<AccountResponseDto> { return this.http.put<AccountResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
}
