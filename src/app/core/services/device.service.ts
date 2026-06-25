import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface DeviceCreateDto {
    companyId: number;
    branchId?: number | null;
    deviceCode: string;
    name: string;
    section?: string;
    deviceType: string;
    location?: string;
    isActive: boolean;
}
export interface DeviceUpdateDto extends DeviceCreateDto { deviceId: number; }
export interface DeviceResponseDto extends DeviceCreateDto {
    deviceId: number;
    branchName?: string;
    apiKey: string;
    lastSeen?: string | null;
    createdDate: string;
}

export interface DevicePunchResponseDto {
    punchId: number;
    deviceCode: string;
    biometricId: string;
    punchTime: string;
    direction?: string;
    section?: string;
    personType?: string;
    personId?: number;
    personName?: string;
    status: string;
    errorMessage?: string;
    createdDate: string;
}
export interface ProcessPunchesResultDto { processed: number; unmatched: number; total: number; }

@Injectable({ providedIn: 'root' })
export class DeviceService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/device`;

    getPaged(req: PagedRequest): Observable<PagedResult<DeviceResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<DeviceResponseDto>>(`${this.base}/paged`, { params });
    }
    create(dto: DeviceCreateDto): Observable<DeviceResponseDto> { return this.http.post<DeviceResponseDto>(this.base, dto); }
    update(dto: DeviceUpdateDto): Observable<DeviceResponseDto> { return this.http.put<DeviceResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
}

@Injectable({ providedIn: 'root' })
export class DevicePunchService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/devicepunch`;

    getPaged(req: PagedRequest, status?: string): Observable<PagedResult<DevicePunchResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (status) params = params.set('status', status);
        return this.http.get<PagedResult<DevicePunchResponseDto>>(`${this.base}/paged`, { params });
    }
    pendingCount(): Observable<{ count: number }> { return this.http.get<{ count: number }>(`${this.base}/pending-count`); }
    process(): Observable<ProcessPunchesResultDto> { return this.http.post<ProcessPunchesResultDto>(`${this.base}/process`, {}); }
}
