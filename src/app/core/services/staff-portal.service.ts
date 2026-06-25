import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedResult } from '@/app/core/models/paged-result';
import { StaffResponseDto } from '@/app/core/services/staff.service';
import { AttendanceResponseDto } from '@/app/core/services/attendance.service';
import { LeaveResponseDto, LeaveCreateDto } from '@/app/core/services/leave.service';
import { PayrollResponseDto } from '@/app/core/services/payroll.service';
import { RosterEntryDto } from '@/app/core/services/roster.service';
import { DietPlanResponseDto } from '@/app/core/services/dietplan.service';
import { SaleListDto } from '@/app/core/services/sale.service';

@Injectable({ providedIn: 'root' })
export class StaffPortalService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/staffportal`;

    getProfile(): Observable<StaffResponseDto> { return this.http.get<StaffResponseDto>(`${this.base}/profile`); }
    getAttendance(): Observable<AttendanceResponseDto[]> { return this.http.get<AttendanceResponseDto[]>(`${this.base}/attendance`); }
    getLeaves(): Observable<LeaveResponseDto[]> { return this.http.get<LeaveResponseDto[]>(`${this.base}/leaves`); }
    applyLeave(dto: LeaveCreateDto): Observable<LeaveResponseDto> { return this.http.post<LeaveResponseDto>(`${this.base}/leaves`, dto); }
    getPayroll(): Observable<PayrollResponseDto[]> { return this.http.get<PayrollResponseDto[]>(`${this.base}/payroll`); }

    getRoster(start: string, end: string): Observable<RosterEntryDto[]> {
        const params = new HttpParams().set('start', start).set('end', end);
        return this.http.get<RosterEntryDto[]>(`${this.base}/roster`, { params });
    }

    getDietPlans(): Observable<PagedResult<DietPlanResponseDto>> {
        const params = new HttpParams().set('page', 1).set('pageSize', 100);
        return this.http.get<PagedResult<DietPlanResponseDto>>(`${this.base}/diet-plans`, { params });
    }

    getDietPlan(id: number): Observable<DietPlanResponseDto> {
        return this.http.get<DietPlanResponseDto>(`${this.base}/diet-plans/${id}`);
    }

    getPurchases(): Observable<SaleListDto[]> {
        return this.http.get<SaleListDto[]>(`${this.base}/purchases`);
    }
}
