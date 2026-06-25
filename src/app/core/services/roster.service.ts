import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface RosterAssignDto {
    companyId: number;
    branchId?: number | null;
    staffId: number;
    shiftId: number;
    rosterDate: string;   // 'YYYY-MM-DD'
    notes?: string;
}

export interface RosterEntryDto {
    rosterId: number;
    staffId: number;
    staffName?: string;
    staffCode?: string;
    shiftId: number;
    shiftName?: string;
    shiftCode?: string;
    startTime: string;
    endTime: string;
    color?: string;
    rosterDate: string;
}

@Injectable({ providedIn: 'root' })
export class RosterService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/roster`;

    getRange(start: string, end: string): Observable<RosterEntryDto[]> {
        const params = new HttpParams().set('start', start).set('end', end);
        return this.http.get<RosterEntryDto[]>(this.base, { params });
    }

    assign(dto: RosterAssignDto): Observable<RosterEntryDto> {
        return this.http.post<RosterEntryDto>(`${this.base}/assign`, dto);
    }

    clear(staffId: number, date: string): Observable<any> {
        const params = new HttpParams().set('staffId', staffId).set('date', date);
        return this.http.delete(this.base, { params });
    }
}
