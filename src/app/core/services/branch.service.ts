import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface BranchCreateDto {
    companyId: number;
    branchName: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    managerName?: string;
    openingTime?: string | null;   // 'HH:mm:ss'
    closingTime?: string | null;   // 'HH:mm:ss'
    isActive: boolean;
}

export interface BranchUpdateDto extends BranchCreateDto {
    branchId: number;
}

export interface BranchResponseDto {
    branchId: number;
    companyId: number;
    companyName: string;
    branchCode: string;
    branchName: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    managerName?: string;
    openingTime?: string | null;
    closingTime?: string | null;
    isActive: boolean;
    createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class BranchService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/branch`;

    /** Server-side paginated list — only the requested page is fetched. */
    getPaged(req: PagedRequest, companyId?: number | null): Observable<PagedResult<BranchResponseDto>> {
        let params = new HttpParams()
            .set('page', req.page)
            .set('pageSize', req.pageSize);

        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        if (companyId != null) params = params.set('companyId', companyId);

        return this.http.get<PagedResult<BranchResponseDto>>(`${this.base}/paged`, { params });
    }

    /** All branches (optionally for one company) — for dropdowns/multi-selects. */
    getAll(companyId?: number | null): Observable<BranchResponseDto[]> {
        let params = new HttpParams();
        if (companyId != null) params = params.set('companyId', companyId);
        return this.http.get<BranchResponseDto[]>(this.base, { params });
    }

    getById(id: number): Observable<BranchResponseDto> {
        return this.http.get<BranchResponseDto>(`${this.base}/${id}`);
    }

    create(dto: BranchCreateDto): Observable<BranchResponseDto> {
        return this.http.post<BranchResponseDto>(this.base, dto);
    }

    update(dto: BranchUpdateDto): Observable<BranchResponseDto> {
        return this.http.put<BranchResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}
