import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface PaymentGatewayResponseDto {
    gatewayId: number; companyId: number; branchId?: number | null;
    provider: string; displayName: string; mode: string; currency: string;
    publicKey?: string; hasSecretKey: boolean; hasWebhookSecret: boolean;
    isEnabled: boolean; isDefault: boolean;
}
export interface PaymentGatewayUpsertDto {
    gatewayId: number; companyId: number; branchId?: number | null;
    provider: string; displayName: string; mode: string; currency: string;
    publicKey?: string; secretKey?: string; webhookSecret?: string;
    isEnabled: boolean; isDefault: boolean;
}
export interface PaymentGatewayOptionDto {
    gatewayId: number; provider: string; displayName: string; currency: string; isDefault: boolean;
}

@Injectable({ providedIn: 'root' })
export class PaymentGatewayService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/paymentgateway`;

    getAll(): Observable<PaymentGatewayResponseDto[]> { return this.http.get<PaymentGatewayResponseDto[]>(this.base); }
    upsert(dto: PaymentGatewayUpsertDto): Observable<PaymentGatewayResponseDto> { return this.http.post<PaymentGatewayResponseDto>(this.base, dto); }
    delete(id: number): Observable<any> { return this.http.delete(`${this.base}/${id}`); }
    options(companyId: number, branchId?: number | null): Observable<PaymentGatewayOptionDto[]> {
        let params = new HttpParams().set('companyId', companyId);
        if (branchId) params = params.set('branchId', branchId);
        return this.http.get<PaymentGatewayOptionDto[]>(`${this.base}/options`, { params });
    }
}
