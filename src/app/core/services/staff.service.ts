import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface StaffCreateDto {
    companyId: number;
    branchId?: number | null;
    userId?: number | null;
    firstName: string;
    lastName: string;
    gender?: string;
    dateOfBirth?: string | null;
    cnic?: string;
    biometricId?: string;
    profileImage?: string | null;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    designation?: string;
    department?: string;
    joinDate?: string | null;
    salary: number;
    isTrainer: boolean;
    specialization?: string;
    certifications?: string;
    trainerFee: number;
    trainerFeeType?: string;   // Monthly/OneTime
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyRelation?: string;
    contractType?: string;
    employmentType?: string;
    contractStartDate?: string | null;
    contractEndDate?: string | null;
    exitDate?: string | null;
    exitReason?: string;
    status: string;
    notes?: string;
    isActive: boolean;
}

export interface StaffDocumentDto {
    documentId: number;
    staffId: number;
    docType?: string;
    title: string;
    fileUrl: string;
    uploadedDate: string;
}

export interface StaffUpdateDto extends StaffCreateDto {
    staffId: number;
}

export interface StaffResponseDto extends StaffCreateDto {
    staffId: number;
    staffCode: string;
    companyName?: string;
    branchName?: string;
    createdDate: string;
    memberCount: number;
}

export interface StaffLookupDto {
    staffId: number;
    staffCode: string;
    fullName: string;
    designation?: string;
    isTrainer: boolean;
    salary: number;
    trainerFee: number;
    trainerFeeType?: string;
}

@Injectable({ providedIn: 'root' })
export class StaffService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/staff`;

    getPaged(req: PagedRequest, trainersOnly = false): Observable<PagedResult<StaffResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize).set('trainersOnly', trainersOnly);
        if (req.search) params = params.set('search', req.search);
        if (req.sortField) params = params.set('sortField', req.sortField);
        if (req.sortOrder) params = params.set('sortOrder', req.sortOrder);
        return this.http.get<PagedResult<StaffResponseDto>>(`${this.base}/paged`, { params });
    }

    getLookup(trainersOnly = false): Observable<StaffLookupDto[]> {
        const params = new HttpParams().set('trainersOnly', trainersOnly);
        return this.http.get<StaffLookupDto[]>(`${this.base}/lookup`, { params });
    }

    getById(id: number): Observable<StaffResponseDto> {
        return this.http.get<StaffResponseDto>(`${this.base}/${id}`);
    }

    create(dto: StaffCreateDto): Observable<StaffResponseDto> {
        return this.http.post<StaffResponseDto>(this.base, dto);
    }

    update(dto: StaffUpdateDto): Observable<StaffResponseDto> {
        return this.http.put<StaffResponseDto>(this.base, dto);
    }

    delete(id: number): Observable<any> {
        return this.http.delete(`${this.base}/${id}`);
    }

    toggle(id: number): Observable<any> {
        return this.http.patch(`${this.base}/${id}/toggle`, {});
    }

    getDocuments(staffId: number): Observable<StaffDocumentDto[]> {
        return this.http.get<StaffDocumentDto[]>(`${this.base}/${staffId}/documents`);
    }

    addDocument(dto: { staffId: number; docType?: string; title: string; fileUrl: string }): Observable<StaffDocumentDto> {
        return this.http.post<StaffDocumentDto>(`${this.base}/documents`, dto);
    }

    deleteDocument(documentId: number): Observable<any> {
        return this.http.delete(`${this.base}/documents/${documentId}`);
    }
}
