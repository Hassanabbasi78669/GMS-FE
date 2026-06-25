import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface ModuleResponseDto {
    moduleId: number;
    moduleCode: string;
    moduleName: string;
    moduleIcon?: string;
    parentModuleId?: number;
    orderIndex: number;
    isActive: boolean;
    isAssigned: boolean;
}

@Injectable({ providedIn: 'root' })
export class ModuleService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/module`;

    /** All active modules (SuperAdmin). Used to build the role permission matrix. */
    getAll(): Observable<ModuleResponseDto[]> {
        return this.http.get<ModuleResponseDto[]>(this.base);
    }

    /** All modules with an isAssigned flag for the given company. */
    getForCompany(companyId: number): Observable<ModuleResponseDto[]> {
        return this.http.get<ModuleResponseDto[]>(`${this.base}/company/${companyId}`);
    }

    /** Company-enabled modules with an isAssigned flag for the given branch. */
    getForBranch(branchId: number): Observable<ModuleResponseDto[]> {
        return this.http.get<ModuleResponseDto[]>(`${this.base}/branch/${branchId}`);
    }

    assignToCompany(companyId: number, moduleIds: number[]): Observable<any> {
        return this.http.post(`${this.base}/assign-company`, { companyId, moduleIds });
    }

    assignToBranch(branchId: number, moduleIds: number[]): Observable<any> {
        return this.http.post(`${this.base}/assign-branch`, { branchId, moduleIds });
    }
}
