import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface CompanyCreateDto {
    companyName: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    country?: string;
    logo?: string;
    image?: string;
    website?: string;
    taxNumber?: string;
    currency?: string;
    isActive: boolean;
}

export interface CompanyUpdateDto extends CompanyCreateDto {
    companyId: number;
}

export interface CompanyResponseDto {
    companyId: number;
    companyCode: string;
    companyName: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    country?: string;
    logo?: string;
    image?: string;
    website?: string;
    taxNumber?: string;
    currency?: string;
    isActive: boolean;
    createdDate: string;
    branchCount: number;
}

@Injectable({ providedIn: 'root' })
export class CompanyService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/company`;

    getAll(): Observable<CompanyResponseDto[]> {
        return this.http.get<CompanyResponseDto[]>(this.base);
    }

    getById(id: number): Observable<CompanyResponseDto> {
        return this.http.get<CompanyResponseDto>(`${this.base}/${id}`);
    }

    create(dto: CompanyCreateDto): Observable<CompanyResponseDto> {
        return this.http.post<CompanyResponseDto>(this.base, dto);
    }

    update(dto: CompanyUpdateDto): Observable<CompanyResponseDto> {
        return this.http.put<CompanyResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }
}