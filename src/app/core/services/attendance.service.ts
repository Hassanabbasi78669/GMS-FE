import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface AttendanceMarkDto {
    companyId: number;
    branchId?: number | null;
    staffId: number;
    attendanceDate: string;
    checkIn?: string | null;   // 'HH:mm:ss'
    checkOut?: string | null;
    status?: string | null;
    notes?: string;
}

export interface AttendanceResponseDto {
    attendanceId: number;
    staffId: number;
    staffName?: string;
    staffCode?: string;
    attendanceDate: string;
    shiftId?: number | null;
    shiftName?: string;
    checkIn?: string | null;
    checkOut?: string | null;
    status: string;
    hoursWorked: number;
    lateMinutes: number;
    earlyOutMinutes: number;
    overtimeMinutes: number;
    source: string;
    notes?: string;
}

@Injectable({ providedIn: 'root' })
export class AttendanceService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/attendance`;

    getPaged(req: PagedRequest, from: string, to: string): Observable<PagedResult<AttendanceResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize).set('from', from).set('to', to);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<AttendanceResponseDto>>(`${this.base}/paged`, { params });
    }

    getByStaff(staffId: number): Observable<AttendanceResponseDto[]> {
        return this.http.get<AttendanceResponseDto[]>(`${this.base}/staff/${staffId}`);
    }

    mark(dto: AttendanceMarkDto): Observable<AttendanceResponseDto> {
        return this.http.post<AttendanceResponseDto>(`${this.base}/mark`, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    processBiometric(date: string): Observable<{ processed: number }> {
        const params = new HttpParams().set('date', date);
        return this.http.post<{ processed: number }>(`${this.base}/biometric/process`, {}, { params });
    }
}
