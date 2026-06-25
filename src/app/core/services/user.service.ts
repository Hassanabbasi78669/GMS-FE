import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface UserCreateDto {
    companyId?: number | null;
    branchId?: number | null;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    userType: string;
    profileImage?: string | null;
    isActive: boolean;
    roleIds: number[];
    companyIds: number[];
    branchIds: number[];
}

export interface UserUpdateDto {
    userId: number;
    companyId?: number | null;
    branchId?: number | null;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    userType: string;
    profileImage?: string | null;
    isActive: boolean;
    roleIds: number[];
    companyIds: number[];
    branchIds: number[];
}

export interface UserResponseDto {
    userId: number;
    companyId?: number | null;
    branchId?: number | null;
    companyName?: string;
    branchName?: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    phone?: string;
    userType: string;
    profileImage?: string | null;
    isActive: boolean;
    lastLogin?: string | null;
    createdDate: string;
    roles: string[];
    companyIds: number[];
    branchIds: number[];
    companyNames: string[];
    branchNames: string[];
}

export interface ChangePasswordDto {
    userId: number;
    currentPassword: string;
    newPassword: string;
}

@Injectable({ providedIn: 'root' })
export class UserService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/user`;

    getPaged(req: PagedRequest): Observable<PagedResult<UserResponseDto>> {
        let params = new HttpParams()
            .set('page', req.page)
            .set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<UserResponseDto>>(`${this.base}/paged`, { params });
    }

    /** All users in scope — for the optional staff↔user link picker. */
    getAll(): Observable<UserResponseDto[]> {
        return this.http.get<UserResponseDto[]>(this.base);
    }

    getById(id: number): Observable<UserResponseDto> {
        return this.http.get<UserResponseDto>(`${this.base}/${id}`);
    }

    create(dto: UserCreateDto): Observable<UserResponseDto> {
        return this.http.post<UserResponseDto>(this.base, dto);
    }

    update(dto: UserUpdateDto): Observable<UserResponseDto> {
        return this.http.put<UserResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }

    changePassword(dto: ChangePasswordDto): Observable<any> {
        return this.http.patch(`${this.base}/change-password`, dto);
    }
}
