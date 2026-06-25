import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface PublicCompanyInfo {
    companyId: number;
    name: string;
    currency?: string;
    logo?: string;
}

export interface PublicPlan {
    planId: number;
    planName: string;
    description?: string;
    planType?: string;
    durationDays: number;
    price: number;
    registrationFee: number;
}

export interface PublicSignupDto {
    companyId: number;
    branchId?: number | null;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    gender?: string | null;
    planId: number;
    paymentMethod: string;
}

export interface PublicSignupResult {
    memberId: number;
    membershipId: number;
    memberCode: string;
    checkoutUrl?: string;
    message?: string;
}

@Injectable({ providedIn: 'root' })
export class PublicSignupService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/public`;

    getInfo(companyId: number): Observable<PublicCompanyInfo> {
        return this.http.get<PublicCompanyInfo>(`${this.base}/companies/${companyId}/info`);
    }

    getPlans(companyId: number): Observable<PublicPlan[]> {
        return this.http.get<PublicPlan[]>(`${this.base}/companies/${companyId}/plans`);
    }

    signup(dto: PublicSignupDto): Observable<PublicSignupResult> {
        return this.http.post<PublicSignupResult>(`${this.base}/signup`, dto);
    }
}
