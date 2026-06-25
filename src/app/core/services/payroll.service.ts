import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface PayrollCreateDto {
    companyId: number;
    branchId?: number | null;
    staffId: number;
    periodMonth: number;
    periodYear: number;
    basicSalary: number;
    allowances: number;
    deductions: number;
    bonus: number;
    notes?: string;
}

export interface PayrollResponseDto {
    payrollId: number;
    companyId: number;
    branchId?: number | null;
    staffId: number;
    staffName?: string;
    staffCode?: string;
    designation?: string;
    periodMonth: number;
    periodYear: number;
    basicSalary: number;
    allowances: number;
    deductions: number;
    bonus: number;
    netSalary: number;
    status: string;
    paidDate?: string | null;
    paymentMethod?: string;
    notes?: string;
    createdDate: string;
}

export interface PayrollSuggestDto {
    absentDays: number;
    shortMinutes: number;
    overtimeMinutes: number;
    dayRate: number;
    suggestedDeduction: number;
    suggestedOvertimePay: number;
    workedHours: number;
}

@Injectable({ providedIn: 'root' })
export class PayrollService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/payroll`;

    suggest(staffId: number, year: number, month: number): Observable<PayrollSuggestDto> {
        const params = new HttpParams().set('staffId', staffId).set('year', year).set('month', month);
        return this.http.get<PayrollSuggestDto>(`${this.base}/suggest`, { params });
    }

    getPaged(req: PagedRequest): Observable<PagedResult<PayrollResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<PayrollResponseDto>>(`${this.base}/paged`, { params });
    }

    getByStaff(staffId: number): Observable<PayrollResponseDto[]> {
        return this.http.get<PayrollResponseDto[]>(`${this.base}/staff/${staffId}`);
    }

    create(dto: PayrollCreateDto): Observable<PayrollResponseDto> {
        return this.http.post<PayrollResponseDto>(this.base, dto);
    }

    pay(id: number, paymentMethod?: string, expenseAccountId?: number | null, paymentAccountId?: number | null): Observable<any> {
        return this.http.patch(`${this.base}/${id}/pay`, { paymentMethod, expenseAccountId, paymentAccountId });
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
