import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface FeatureCreateDto {
    companyId: number;
    featureName: string;
    description?: string;
    icon?: string;
    isActive: boolean;
}

export interface FeatureUpdateDto extends FeatureCreateDto {
    featureId: number;
}

export interface FeatureResponseDto {
    featureId: number;
    companyId: number;
    companyName?: string;
    featureName: string;
    description?: string;
    icon?: string;
    isActive: boolean;
    createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class FeatureService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/feature`;

    getPaged(req: PagedRequest): Observable<PagedResult<FeatureResponseDto>> {
        let params = new HttpParams()
            .set('page', req.page)
            .set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<FeatureResponseDto>>(`${this.base}/paged`, { params });
    }

    /** Active features (optionally for one company) — for the plan checkbox list. */
    getAll(companyId?: number | null): Observable<FeatureResponseDto[]> {
        let params = new HttpParams();
        if (companyId != null) params = params.set('companyId', companyId);
        return this.http.get<FeatureResponseDto[]>(this.base, { params });
    }

    getById(id: number): Observable<FeatureResponseDto> {
        return this.http.get<FeatureResponseDto>(`${this.base}/${id}`);
    }

    create(dto: FeatureCreateDto): Observable<FeatureResponseDto> {
        return this.http.post<FeatureResponseDto>(this.base, dto);
    }

    update(dto: FeatureUpdateDto): Observable<FeatureResponseDto> {
        return this.http.put<FeatureResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}
