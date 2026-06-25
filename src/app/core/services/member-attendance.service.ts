import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface MemberAttendanceCreateDto {
    companyId: number;
    branchId?: number | null;
    memberId: number;
    checkInTime?: string | null;
    section?: string;
    notes?: string;
    asGrace?: boolean;
}

export interface MemberCheckInResultDto {
    needsGrace: boolean;
    message?: string;
    attendance?: MemberAttendanceResponseDto;
}

export interface MemberAttendanceCalendarDto {
    attendanceId: number;
    date: string;
    checkInTime: string;
    checkOutTime?: string | null;
    isGrace: boolean;
    section?: string;
}

export interface MemberAttendanceResponseDto {
    attendanceId: number;
    companyId: number;
    branchId?: number | null;
    branchName?: string;
    memberId: number;
    memberName?: string;
    memberCode?: string;
    date: string;
    checkInTime: string;
    checkOutTime?: string | null;
    section?: string;
    source: string;
    notes?: string;
}

export interface MemberAttendanceSummaryDto {
    presentToday: number;
    currentlyIn: number;
}

@Injectable({ providedIn: 'root' })
export class MemberAttendanceService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/memberattendance`;

    getPaged(req: PagedRequest): Observable<PagedResult<MemberAttendanceResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<MemberAttendanceResponseDto>>(`${this.base}/paged`, { params });
    }

    getSummary(): Observable<MemberAttendanceSummaryDto> {
        return this.http.get<MemberAttendanceSummaryDto>(`${this.base}/summary`);
    }

    checkIn(dto: MemberAttendanceCreateDto): Observable<MemberCheckInResultDto> {
        return this.http.post<MemberCheckInResultDto>(`${this.base}/checkin`, dto);
    }

    checkOut(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/checkout`, {});
    }

    getCalendar(memberId: number, year: number, month: number): Observable<MemberAttendanceCalendarDto[]> {
        const params = new HttpParams().set('memberId', memberId).set('year', year).set('month', month);
        return this.http.get<MemberAttendanceCalendarDto[]>(`${this.base}/calendar`, { params });
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
