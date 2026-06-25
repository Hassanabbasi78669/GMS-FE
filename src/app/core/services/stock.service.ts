import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface StockItemDto {
    itemId: number;
    itemCode: string;
    itemName: string;
    category?: string;
    unit?: string;
    packSize: number;
    quantityOnHand: number;
    reorderLevel: number;
    costPrice: number;
    salePrice: number;
    lowStock: boolean;
}

export interface StockMovementResponseDto {
    movementId: number;
    itemId: number;
    itemName?: string;
    itemCode?: string;
    movementType: string;
    quantity: number;
    unitCost: number;
    totalCost: number;
    reference?: string;
    notes?: string;
    movementDate: string;
}

export interface StockReplenishDto {
    companyId: number;
    branchId?: number | null;
    itemId: number;
    quantity: number;
    unitCost: number;
    reference?: string;
    notes?: string;
    inventoryAccountId?: number | null;
    creditAccountId?: number | null;
}

export interface StockWriteOffDto {
    companyId: number;
    branchId?: number | null;
    itemId: number;
    quantity: number;
    notes?: string;
    lossAccountId?: number | null;
    inventoryAccountId?: number | null;
}

export interface StockAdjustDto {
    companyId: number;
    branchId?: number | null;
    itemId: number;
    countedQuantity: number;
    notes?: string;
}

@Injectable({ providedIn: 'root' })
export class StockService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/stock`;

    getItems(req: PagedRequest): Observable<PagedResult<StockItemDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<StockItemDto>>(`${this.base}/items`, { params });
    }

    getMovements(itemId: number, page = 1, pageSize = 20): Observable<PagedResult<StockMovementResponseDto>> {
        const params = new HttpParams().set('page', page).set('pageSize', pageSize).set('itemId', itemId);
        return this.http.get<PagedResult<StockMovementResponseDto>>(`${this.base}/movements`, { params });
    }

    replenish(dto: StockReplenishDto): Observable<any> {
        return this.http.post(`${this.base}/replenish`, dto);
    }

    writeOff(dto: StockWriteOffDto): Observable<any> {
        return this.http.post(`${this.base}/writeoff`, dto);
    }

    adjust(dto: StockAdjustDto): Observable<any> {
        return this.http.post(`${this.base}/adjust`, dto);
    }
}
