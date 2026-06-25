import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedResult } from '@/app/core/models/paged-result';
import { MemberResponseDto, MemberChargeDto, MemberTrainersDto } from '@/app/core/services/member.service';
import { MembershipResponseDto } from '@/app/core/services/membership.service';
import { PaymentResponseDto } from '@/app/core/services/payment.service';
import { DietPlanResponseDto } from '@/app/core/services/dietplan.service';
import { SaleListDto } from '@/app/core/services/sale.service';
import { ClassSessionResponseDto } from '@/app/core/services/class.service';

export interface PaymentIntentCreateDto {
    amount: number;
    method: string;          // EasyPaisa/Bank
    targetType: string;      // Membership/Charge
    targetId?: number | null;
    bankRef?: string;
    proofUrl?: string;
}

export interface PaymentIntentResponseDto {
    intentId: number;
    memberId: number;
    memberName?: string;
    memberCode?: string;
    amount: number;
    method: string;
    targetType: string;
    targetId?: number | null;
    status: string;
    gatewayRef: string;
    providerTxnId?: string;
    bankRef?: string;
    proofUrl?: string;
    checkoutUrl?: string;
    createdDate: string;
    confirmedDate?: string;
}

@Injectable({ providedIn: 'root' })
export class MemberPortalService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/memberportal`;

    getProfile(): Observable<MemberResponseDto> { return this.http.get<MemberResponseDto>(`${this.base}/profile`); }
    getMemberships(): Observable<MembershipResponseDto[]> { return this.http.get<MembershipResponseDto[]>(`${this.base}/memberships`); }
    getPayments(): Observable<PaymentResponseDto[]> { return this.http.get<PaymentResponseDto[]>(`${this.base}/payments`); }
    getCharges(outstandingOnly = false): Observable<MemberChargeDto[]> {
        const params = new HttpParams().set('outstandingOnly', outstandingOnly);
        return this.http.get<MemberChargeDto[]>(`${this.base}/charges`, { params });
    }
    getTrainers(): Observable<MemberTrainersDto> { return this.http.get<MemberTrainersDto>(`${this.base}/trainers`); }
    getDietPlans(): Observable<PagedResult<DietPlanResponseDto>> {
        const params = new HttpParams().set('page', 1).set('pageSize', 100);
        return this.http.get<PagedResult<DietPlanResponseDto>>(`${this.base}/diet-plans`, { params });
    }
    getDietPlan(id: number): Observable<DietPlanResponseDto> { return this.http.get<DietPlanResponseDto>(`${this.base}/diet-plans/${id}`); }

    pay(dto: PaymentIntentCreateDto): Observable<PaymentIntentResponseDto> { return this.http.post<PaymentIntentResponseDto>(`${this.base}/pay`, dto); }
    getMyIntents(): Observable<PaymentIntentResponseDto[]> { return this.http.get<PaymentIntentResponseDto[]>(`${this.base}/payment-intents`); }
    getPurchases(): Observable<SaleListDto[]> { return this.http.get<SaleListDto[]>(`${this.base}/purchases`); }

    getClasses(): Observable<ClassSessionResponseDto[]> { return this.http.get<ClassSessionResponseDto[]>(`${this.base}/classes`); }
    getMyClasses(): Observable<ClassSessionResponseDto[]> { return this.http.get<ClassSessionResponseDto[]>(`${this.base}/my-classes`); }
    bookClass(sessionId: number): Observable<any> { return this.http.post(`${this.base}/classes/${sessionId}/book`, {}); }
    cancelClass(sessionId: number): Observable<any> { return this.http.post(`${this.base}/classes/${sessionId}/cancel`, {}); }
}
