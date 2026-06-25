import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface SaleLineCreateDto {
    itemId: number;
    sellAs: string;        // Unit/Pack
    quantity: number;
}

export interface SaleCreateDto {
    companyId: number;
    branchId?: number | null;
    customerType: string;  // Member/Staff/WalkIn
    memberId?: number | null;
    staffId?: number | null;
    customerName?: string;
    customerPhone?: string;
    taxPercent: number;
    paymentMode: string;   // Immediate/Dues
    method?: string;
    notes?: string;
    lines: SaleLineCreateDto[];
    incomeAccountId?: number | null;
    depositAccountId?: number | null;
    receivableAccountId?: number | null;
    taxAccountId?: number | null;
    cogsAccountId?: number | null;
    inventoryAccountId?: number | null;
}

export interface SaleListDto {
    saleId: number;
    saleNo: string;
    customerType: string;
    customerLabel?: string;
    saleDate: string;
    totalAmount: number;
    paymentMode: string;
    method?: string;
    status: string;
    itemCount: number;
}

export interface SaleResponseDto {
    saleId: number;
    saleNo: string;
    companyName?: string;
    companyLogo?: string;
    companyPhone?: string;
    companyAddress?: string;
    customerType: string;
    customerLabel?: string;
    saleDate: string;
    subTotal: number;
    taxPercent: number;
    taxAmount: number;
    totalAmount: number;
    paymentMode: string;
    method?: string;
    status: string;
    lines: { itemName?: string; sellAs: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

@Injectable({ providedIn: 'root' })
export class SaleService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/sale`;

    create(dto: SaleCreateDto): Observable<SaleResponseDto> {
        return this.http.post<SaleResponseDto>(this.base, dto);
    }

    getPaged(req: PagedRequest): Observable<PagedResult<SaleListDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<SaleListDto>>(`${this.base}/paged`, { params });
    }

    getById(id: number): Observable<SaleResponseDto> {
        return this.http.get<SaleResponseDto>(`${this.base}/${id}`);
    }
}
