import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface AssetCreateDto {
    companyId: number;
    branchId?: number | null;
    itemId: number;
    assetTag?: string;
    purchaseDate?: string | null;
    purchaseCost: number;
    section?: string;
    notes?: string;
    equipmentAccountId?: number | null;
    creditAccountId?: number | null;
}

export interface AssetResponseDto {
    assetId: number;
    companyId: number;
    branchId?: number | null;
    branchName?: string;
    itemId: number;
    itemName?: string;
    assetTag?: string;
    purchaseDate?: string | null;
    purchaseCost: number;
    status: string;          // Usable/Unusable/UnderRepair
    statusReason?: string;
    section?: string;
    notes?: string;
    totalMaintenance: number;
    createdDate: string;
}

export interface AssetMaintenanceCreateDto {
    assetId: number;
    maintenanceType?: string;
    cost: number;
    notes?: string;
    repairsAccountId?: number | null;
    creditAccountId?: number | null;
}

export interface AssetMaintenanceResponseDto {
    maintenanceId: number;
    assetId: number;
    maintenanceType: string;
    cost: number;
    startDate: string;
    endDate?: string | null;
    status: string;
    notes?: string;
}

@Injectable({ providedIn: 'root' })
export class AssetService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/asset`;

    getPaged(req: PagedRequest, status?: string): Observable<PagedResult<AssetResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (status) params = params.set('status', status);
        return this.http.get<PagedResult<AssetResponseDto>>(`${this.base}/paged`, { params });
    }

    create(dto: AssetCreateDto): Observable<AssetResponseDto> {
        return this.http.post<AssetResponseDto>(this.base, dto);
    }

    markUnusable(id: number, reason?: string): Observable<any> {
        return this.http.patch(`${this.base}/${id}/unusable`, { reason });
    }

    markUsable(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/usable`, {});
    }

    getMaintenance(assetId: number): Observable<AssetMaintenanceResponseDto[]> {
        return this.http.get<AssetMaintenanceResponseDto[]>(`${this.base}/${assetId}/maintenance`);
    }

    addMaintenance(dto: AssetMaintenanceCreateDto): Observable<any> {
        return this.http.post(`${this.base}/maintenance`, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }
}
