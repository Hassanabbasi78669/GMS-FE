import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface LeaveCreateDto {
    companyId: number;
    branchId?: number | null;
    staffId: number;
    leaveType: string;
    startDate: string;
    endDate: string;
    days: number;
    reason?: string;
}

export interface LeaveResponseDto {
    leaveId: number;
    companyId: number;
    branchId?: number | null;
    staffId: number;
    staffName?: string;
    staffCode?: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    days: number;
    reason?: string;
    status: string;
    approvedDate?: string | null;
    remarks?: string;
    createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class LeaveService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/leave`;

    getPaged(req: PagedRequest): Observable<PagedResult<LeaveResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<LeaveResponseDto>>(`${this.base}/paged`, { params });
    }

    getByStaff(staffId: number): Observable<LeaveResponseDto[]> {
        return this.http.get<LeaveResponseDto[]>(`${this.base}/staff/${staffId}`);
    }

    create(dto: LeaveCreateDto): Observable<LeaveResponseDto> {
        return this.http.post<LeaveResponseDto>(this.base, dto);
    }

    approve(id: number, remarks?: string): Observable<any> {
        return this.http.patch(`${this.base}/${id}/approve`, { remarks });
    }

    reject(id: number, remarks?: string): Observable<any> {
        return this.http.patch(`${this.base}/${id}/reject`, { remarks });
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
