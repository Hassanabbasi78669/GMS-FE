import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface ShiftCreateDto {
    companyId: number;
    branchId?: number | null;
    shiftName: string;
    shiftType: string;
    startTime: string;   // 'HH:mm:ss'
    endTime: string;
    gracePeriodMinutes: number;
    breakMinutes: number;
    color?: string;
    notes?: string;
    isActive: boolean;
}

export interface ShiftUpdateDto extends ShiftCreateDto {
    shiftId: number;
}

export interface ShiftResponseDto extends ShiftCreateDto {
    shiftId: number;
    shiftCode: string;
    companyName?: string;
    createdDate: string;
}

export interface ShiftLookupDto {
    shiftId: number;
    shiftName: string;
    shiftCode: string;
    startTime: string;
    endTime: string;
    color?: string;
}

@Injectable({ providedIn: 'root' })
export class ShiftService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/shift`;

    getPaged(req: PagedRequest): Observable<PagedResult<ShiftResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<ShiftResponseDto>>(`${this.base}/paged`, { params });
    }

    getLookup(): Observable<ShiftLookupDto[]> {
        return this.http.get<ShiftLookupDto[]>(`${this.base}/lookup`);
    }

    create(dto: ShiftCreateDto): Observable<ShiftResponseDto> { return this.http.post<ShiftResponseDto>(this.base, dto); }
    update(dto: ShiftUpdateDto): Observable<ShiftResponseDto> { return this.http.put<ShiftResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
    toggle(id: number): Observable<any> { return this.http.patch(`${this.base}/${id}/toggle`, {}); }
}
