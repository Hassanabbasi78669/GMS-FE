import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface DietMealDto {
    mealType: string;
    timeOfDay?: string;
    description?: string;
    calories?: number | null;
    sortOrder: number;
}

export interface DietPlanCreateDto {
    companyId: number;
    branchId?: number | null;
    memberId: number;
    trainerId?: number | null;
    title: string;
    goal?: string;
    startDate?: string | null;
    endDate?: string | null;
    status: string;
    notes?: string;
    meals: DietMealDto[];
}

export interface DietPlanUpdateDto extends DietPlanCreateDto {
    dietPlanId: number;
}

export interface DietPlanResponseDto extends DietPlanCreateDto {
    dietPlanId: number;
    memberName?: string;
    trainerName?: string;
    totalCalories: number;
    createdDate: string;
}

@Injectable({ providedIn: 'root' })
export class DietPlanService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/dietplan`;

    getPaged(req: PagedRequest, f: { memberId?: number; trainerId?: number; status?: string }): Observable<PagedResult<DietPlanResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (f.memberId) params = params.set('memberId', f.memberId);
        if (f.trainerId) params = params.set('trainerId', f.trainerId);
        if (f.status) params = params.set('status', f.status);
        return this.http.get<PagedResult<DietPlanResponseDto>>(`${this.base}/paged`, { params });
    }

    getById(id: number): Observable<DietPlanResponseDto> {
        return this.http.get<DietPlanResponseDto>(`${this.base}/${id}`);
    }

    create(dto: DietPlanCreateDto): Observable<DietPlanResponseDto> {
        return this.http.post<DietPlanResponseDto>(this.base, dto);
    }

    update(dto: DietPlanUpdateDto): Observable<DietPlanResponseDto> {
        return this.http.put<DietPlanResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
