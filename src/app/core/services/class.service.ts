import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface ClassCreateDto {
    companyId: number; branchId?: number | null;
    name: string; category?: string; description?: string;
    defaultTrainerId?: number | null; capacity: number; durationMins: number;
    color?: string; fee: number; isActive: boolean;
}
export interface ClassUpdateDto extends ClassCreateDto { classId: number; }
export interface ClassResponseDto extends ClassCreateDto { classId: number; defaultTrainerName?: string; createdDate: string; }
export interface ClassLookupDto { classId: number; name: string; capacity: number; durationMins: number; defaultTrainerId?: number | null; fee: number; }

export interface ClassSessionCreateDto {
    companyId: number; branchId?: number | null; classId: number; trainerId?: number | null;
    startTime: string; capacity?: number | null; room?: string; notes?: string;
}
export interface ClassSessionUpdateDto extends ClassSessionCreateDto { sessionId: number; }
export interface ClassSessionResponseDto {
    sessionId: number; companyId: number; branchId?: number | null; classId: number;
    className?: string; category?: string; color?: string; trainerId?: number | null; trainerName?: string;
    startTime: string; endTime: string; capacity: number; bookedCount: number; waitlistCount: number;
    availableSpots: number; room?: string; status: string; fee: number; isBooked: boolean;
}
export interface ClassBookingResponseDto {
    bookingId: number; memberId: number; memberName?: string; memberCode?: string;
    status: string; waitlistPosition?: number; bookedDate: string;
}

@Injectable({ providedIn: 'root' })
export class ClassService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/class`;

    getPaged(req: PagedRequest): Observable<PagedResult<ClassResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<ClassResponseDto>>(`${this.base}/paged`, { params });
    }
    getLookup(): Observable<ClassLookupDto[]> { return this.http.get<ClassLookupDto[]>(`${this.base}/lookup`); }
    create(dto: ClassCreateDto): Observable<ClassResponseDto> { return this.http.post<ClassResponseDto>(this.base, dto); }
    update(dto: ClassUpdateDto): Observable<ClassResponseDto> { return this.http.put<ClassResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
}

@Injectable({ providedIn: 'root' })
export class ClassSessionService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/classsession`;

    range(from: string, to: string, classId?: number): Observable<ClassSessionResponseDto[]> {
        let params = new HttpParams().set('from', from).set('to', to);
        if (classId) params = params.set('classId', classId);
        return this.http.get<ClassSessionResponseDto[]>(`${this.base}/range`, { params });
    }
    create(dto: ClassSessionCreateDto): Observable<ClassSessionResponseDto> { return this.http.post<ClassSessionResponseDto>(this.base, dto); }
    update(dto: ClassSessionUpdateDto): Observable<ClassSessionResponseDto> { return this.http.put<ClassSessionResponseDto>(this.base, dto); }
    cancel(id: number): Observable<any> { return this.http.patch(`${this.base}/${id}/cancel`, {}); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
    bookings(id: number): Observable<ClassBookingResponseDto[]> { return this.http.get<ClassBookingResponseDto[]>(`${this.base}/${id}/bookings`); }
    book(id: number, memberId: number): Observable<any> { return this.http.post(`${this.base}/${id}/book/${memberId}`, {}); }
    cancelBooking(bookingId: number): Observable<any> { return this.http.post(`${this.base}/booking/${bookingId}/cancel`, {}); }
    mark(bookingId: number, status: string): Observable<any> { return this.http.post(`${this.base}/booking/${bookingId}/mark?status=${status}`, {}); }
}
