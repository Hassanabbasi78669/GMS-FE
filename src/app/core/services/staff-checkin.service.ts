import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface StaffCheckinCreateDto {
    companyId: number;
    branchId?: number | null;
    staffId: number;
    checkInTime?: string | null;
    notes?: string;
}

export interface StaffCheckinCalendarDto {
    checkinId: number;
    date: string;
    checkInTime: string;
    checkOutTime?: string | null;
    hours: number;
}

@Injectable({ providedIn: 'root' })
export class StaffCheckinService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/staffcheckin`;

    checkIn(dto: StaffCheckinCreateDto): Observable<StaffCheckinCalendarDto> {
        return this.http.post<StaffCheckinCalendarDto>(`${this.base}/checkin`, dto);
    }
    checkOut(id: number): Observable<any> { return this.http.patch(`${this.base}/${id}/checkout`, {}); }
    getCalendar(staffId: number, year: number, month: number): Observable<StaffCheckinCalendarDto[]> {
        const params = new HttpParams().set('staffId', staffId).set('year', year).set('month', month);
        return this.http.get<StaffCheckinCalendarDto[]>(`${this.base}/calendar`, { params });
    }
}
