import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface JournalLineDto {
    accountId: number;
    debit: number;
    credit: number;
    lineDescription?: string;
}

export interface JournalCreateDto {
    companyId: number;
    branchId?: number | null;
    entryDate: string;
    reference?: string;
    description?: string;
    source: string;
    lines: JournalLineDto[];
}

export interface JournalLineResponseDto {
    lineId: number;
    accountId: number;
    accountCode?: string;
    accountName?: string;
    debit: number;
    credit: number;
    lineDescription?: string;
}

export interface JournalResponseDto {
    journalId: number;
    companyId: number;
    branchId?: number | null;
    entryDate: string;
    reference?: string;
    description?: string;
    source: string;
    status: string;
    totalDebit: number;
    totalCredit: number;
    createdDate: string;
    lines: JournalLineResponseDto[];
}

export interface LedgerEntryDto {
    journalId: number;
    entryDate: string;
    reference?: string;
    description?: string;
    debit: number;
    credit: number;
    balance: number;
}

@Injectable({ providedIn: 'root' })
export class JournalService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/journal`;

    getPaged(req: PagedRequest): Observable<PagedResult<JournalResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<JournalResponseDto>>(`${this.base}/paged`, { params });
    }

    getById(id: number): Observable<JournalResponseDto> { return this.http.get<JournalResponseDto>(`${this.base}/${id}`); }
    create(dto: JournalCreateDto): Observable<JournalResponseDto> { return this.http.post<JournalResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }

    getLedger(accountId: number, from?: string, to?: string): Observable<LedgerEntryDto[]> {
        let params = new HttpParams();
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get<LedgerEntryDto[]>(`${this.base}/ledger/${accountId}`, { params });
    }
}
