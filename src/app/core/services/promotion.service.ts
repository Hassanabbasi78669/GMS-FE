import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface PromotionCreateDto {
    companyId: number;
    promoName: string;
    promoCode?: string;
    description?: string;
    discountType: string;     // Percentage | Fixed
    discountValue: number;
    maxDiscount?: number | null;
    appliesTo: string;        // Membership | MonthlyFee | Both
    startDate?: string | null;
    endDate?: string | null;
    isActive: boolean;
}

export interface PromotionUpdateDto extends PromotionCreateDto {
    promotionId: number;
}

export interface PromotionResponseDto extends PromotionCreateDto {
    promotionId: number;
    companyName?: string;
    createdDate: string;
    isCurrentlyValid: boolean;
}

@Injectable({ providedIn: 'root' })
export class PromotionService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/promotion`;

    getPaged(req: PagedRequest): Observable<PagedResult<PromotionResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<PromotionResponseDto>>(`${this.base}/paged`, { params });
    }

    /** Currently-valid promotions (optionally for one company) — for the membership dialog. */
    getActive(companyId?: number | null): Observable<PromotionResponseDto[]> {
        let params = new HttpParams();
        if (companyId != null) params = params.set('companyId', companyId);
        return this.http.get<PromotionResponseDto[]>(`${this.base}/active`, { params });
    }

    create(dto: PromotionCreateDto): Observable<PromotionResponseDto> {
        return this.http.post<PromotionResponseDto>(this.base, dto);
    }

    update(dto: PromotionUpdateDto): Observable<PromotionResponseDto> {
        return this.http.put<PromotionResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}

/** Computes the discount a promotion yields on a given price. */
export function promoDiscount(promo: PromotionResponseDto, price: number): number {
    let d = promo.discountType === 'Percentage' ? (price * promo.discountValue) / 100 : promo.discountValue;
    if (promo.maxDiscount != null && promo.maxDiscount > 0) d = Math.min(d, promo.maxDiscount);
    return Math.min(d, price);
}
