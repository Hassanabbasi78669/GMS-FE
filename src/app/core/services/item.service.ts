import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface ItemCreateDto {
    companyId: number;
    branchId?: number | null;
    itemName: string;
    itemType: string;        // Sellable/Asset
    imageUrl?: string | null;
    category?: string;
    unit?: string;
    packSize: number;
    salePrice: number;
    costPrice: number;
    taxPercent: number;
    reorderLevel: number;
    isActive: boolean;
}

export interface ItemUpdateDto extends ItemCreateDto {
    itemId: number;
}

export interface ItemResponseDto extends ItemCreateDto {
    itemId: number;
    itemCode: string;
    companyName?: string;
    branchName?: string;
    quantityOnHand: number;
    createdDate: string;
}

export interface ItemLookupDto {
    itemId: number;
    itemCode: string;
    itemName: string;
    itemType: string;
    imageUrl?: string | null;
    category?: string;
    unit?: string;
    packSize: number;
    salePrice: number;
    taxPercent: number;
    quantityOnHand: number;
}

@Injectable({ providedIn: 'root' })
export class ItemService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/item`;

    getPaged(req: PagedRequest): Observable<PagedResult<ItemResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<ItemResponseDto>>(`${this.base}/paged`, { params });
    }

    getLookup(itemType?: string): Observable<ItemLookupDto[]> {
        let params = new HttpParams();
        if (itemType) params = params.set('itemType', itemType);
        return this.http.get<ItemLookupDto[]>(`${this.base}/lookup`, { params });
    }

    getById(id: number): Observable<ItemResponseDto> {
        return this.http.get<ItemResponseDto>(`${this.base}/${id}`);
    }

    create(dto: ItemCreateDto): Observable<ItemResponseDto> {
        return this.http.post<ItemResponseDto>(this.base, dto);
    }

    update(dto: ItemUpdateDto): Observable<ItemResponseDto> {
        return this.http.put<ItemResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}
