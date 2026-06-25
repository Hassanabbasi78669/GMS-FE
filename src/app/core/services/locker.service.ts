import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface LockerCreateDto {
    companyId: number;
    branchId?: number | null;
    lockerNumber: string;
    section?: string;
    size?: string;
    rentFee: number;
    notes?: string;
    isActive: boolean;
}

export interface LockerUpdateDto extends LockerCreateDto {
    lockerId: number;
}

export interface LockerResponseDto extends LockerCreateDto {
    lockerId: number;
    companyName?: string;
    branchName?: string;
    status: string;          // Available/Occupied/Maintenance
    assignedMemberId?: number | null;
    assignedMemberName?: string;
    assignedDate?: string | null;
    expiryDate?: string | null;
    createdDate: string;
}

export interface LockerAssignDto {
    lockerId: number;
    memberId: number;
    startDate?: string | null;
    months: number;
    fee: number;
    addCharge: boolean;
}

@Injectable({ providedIn: 'root' })
export class LockerService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/locker`;

    getPaged(req: PagedRequest, status?: string): Observable<PagedResult<LockerResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (status) params = params.set('status', status);
        return this.http.get<PagedResult<LockerResponseDto>>(`${this.base}/paged`, { params });
    }

    create(dto: LockerCreateDto): Observable<LockerResponseDto> {
        return this.http.post<LockerResponseDto>(this.base, dto);
    }

    update(dto: LockerUpdateDto): Observable<LockerResponseDto> {
        return this.http.put<LockerResponseDto>(this.base, dto);
    }

    assign(dto: LockerAssignDto): Observable<any> {
        return this.http.post(`${this.base}/assign`, dto);
    }

    release(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/release`, {});
    }

    toggleMaintenance(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/maintenance`, {});
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
