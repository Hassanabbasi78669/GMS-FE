import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface RolePermissionDto {
    moduleId: number;
    moduleCode?: string;
    moduleName?: string;
    canView: boolean;
    canAdd: boolean;
    canEdit: boolean;
    canDelete: boolean;
    canExport: boolean;
    canApprove: boolean;
}

export interface RoleCreateDto {
    companyId?: number | null;
    roleName: string;
    roleCode: string;
    description?: string;
    isSystemRole: boolean;
    isActive: boolean;
    permissions: RolePermissionDto[];
}

export interface RoleUpdateDto extends RoleCreateDto {
    roleId: number;
}

export interface RoleResponseDto {
    roleId: number;
    companyId?: number | null;
    companyName?: string;
    roleName: string;
    roleCode: string;
    description?: string;
    isSystemRole: boolean;
    isActive: boolean;
    createdDate: string;
    userCount: number;
    permissions: RolePermissionDto[];
}

@Injectable({ providedIn: 'root' })
export class RoleService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/role`;

    getPaged(req: PagedRequest): Observable<PagedResult<RoleResponseDto>> {
        let params = new HttpParams()
            .set('page', req.page)
            .set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<RoleResponseDto>>(`${this.base}/paged`, { params });
    }

    /** All roles (scoped by the caller's access) — for the user role assignment. */
    getAll(): Observable<RoleResponseDto[]> {
        return this.http.get<RoleResponseDto[]>(this.base);
    }

    getById(id: number): Observable<RoleResponseDto> {
        return this.http.get<RoleResponseDto>(`${this.base}/${id}`);
    }

    create(dto: RoleCreateDto): Observable<RoleResponseDto> {
        return this.http.post<RoleResponseDto>(this.base, dto);
    }

    update(dto: RoleUpdateDto): Observable<RoleResponseDto> {
        return this.http.put<RoleResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }

    /** Replaces the role's full permission set (handles add, edit, and clear-all). */
    savePermissions(roleId: number, permissions: RolePermissionDto[]): Observable<any> {
        return this.http.post(`${this.base}/${roleId}/permissions`, permissions);
    }
}
