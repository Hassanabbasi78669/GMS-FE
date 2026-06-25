import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface MemberCreateDto {
    companyId: number;
    branchId?: number | null;
    firstName: string;
    lastName: string;
    gender?: string;
    dateOfBirth?: string | null;
    cnic?: string;
    biometricId?: string;
    profileImage?: string | null;
    email?: string;
    phone?: string;
    alternatePhone?: string;
    address?: string;
    city?: string;
    country?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyRelation?: string;
    bloodGroup?: string;
    height?: number | null;
    weight?: number | null;
    medicalConditions?: string;
    goal?: string;
    occupation?: string;
    source?: string;
    referredBy?: string;
    joinDate?: string | null;
    status: string;
    notes?: string;
    isActive: boolean;
    trainerIds: number[];
}

export interface MemberUpdateDto extends MemberCreateDto {
    memberId: number;
}

export interface MemberLookupDto {
    memberId: number;
    memberCode: string;
    fullName: string;
    branchId?: number | null;
    totalDue: number;
}

export interface MemberResponseDto extends MemberCreateDto {
    memberId: number;
    memberCode: string;
    companyName?: string;
    branchName?: string;
    createdDate: string;
    currentPlanName?: string;
    membershipStatus?: string;
    membershipEndDate?: string | null;
    daysRemaining?: number | null;
    totalDue: number;
    trainerNames: string[];
}

export interface MemberTrainerCreateDto {
    memberId: number;
    trainerId: number;
    fee: number;
    feeType?: string;       // Monthly/OneTime
    startDate?: string | null;
    focus?: string;
}

export interface MemberTrainerResponseDto {
    memberTrainerId: number;
    trainerId: number;
    trainerName?: string;
    fee: number;
    feeType?: string;
    startDate?: string | null;
    endDate?: string | null;
    isActive: boolean;
    focus?: string;
    chargeDue: number;
}

export interface MemberTrainersDto {
    includedTrainerId?: number | null;
    includedTrainerName?: string;
    personal: MemberTrainerResponseDto[];
}

export interface MemberChargeDto {
    chargeId: number;
    memberId: number;
    chargeType: string;
    description?: string;
    feeType?: string;
    amount: number;
    paidAmount: number;
    dueAmount: number;
    status: string;
    chargeDate: string;
}

@Injectable({ providedIn: 'root' })
export class MemberService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/member`;

    getPaged(req: PagedRequest): Observable<PagedResult<MemberResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<MemberResponseDto>>(`${this.base}/paged`, { params });
    }

    /** Lightweight member list (scoped) for pickers. */
    getLookup(): Observable<MemberLookupDto[]> {
        return this.http.get<MemberLookupDto[]>(`${this.base}/lookup`);
    }

    getById(id: number): Observable<MemberResponseDto> {
        return this.http.get<MemberResponseDto>(`${this.base}/${id}`);
    }

    create(dto: MemberCreateDto): Observable<MemberResponseDto> {
        return this.http.post<MemberResponseDto>(this.base, dto);
    }

    update(dto: MemberUpdateDto): Observable<MemberResponseDto> {
        return this.http.put<MemberResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }

    // ---- Two-tier trainers + ad-hoc charges ----

    getTrainers(memberId: number): Observable<MemberTrainersDto> {
        return this.http.get<MemberTrainersDto>(`${this.base}/${memberId}/trainers`);
    }

    addTrainer(dto: MemberTrainerCreateDto): Observable<MemberTrainerResponseDto> {
        return this.http.post<MemberTrainerResponseDto>(`${this.base}/trainers`, dto);
    }

    removeTrainer(memberTrainerId: number): Observable<any> {
        return this.http.delete(`${this.base}/trainers/${memberTrainerId}`);
    }

    getCharges(memberId: number, outstandingOnly = false): Observable<MemberChargeDto[]> {
        const params = new HttpParams().set('outstandingOnly', outstandingOnly);
        return this.http.get<MemberChargeDto[]>(`${this.base}/${memberId}/charges`, { params });
    }
}
