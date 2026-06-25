import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface BillingRunDto {
    runId: number;
    companyId: number;
    branchId?: number | null;
    runDate: string;
    trigger: string;
    processedCount: number;
    succeededCount: number;
    failedCount: number;
    notes?: string;
}

export interface BillingRunResultDto {
    message: string;
    processedCount: number;
    succeededCount: number;
    failedCount: number;
}

@Injectable({ providedIn: 'root' })
export class BillingService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/billing`;

    getRuns(): Observable<BillingRunDto[]> {
        return this.http.get<BillingRunDto[]>(`${this.base}/runs`);
    }

    runNow(): Observable<BillingRunResultDto> {
        return this.http.post<BillingRunResultDto>(`${this.base}/run-now`, {});
    }
}
