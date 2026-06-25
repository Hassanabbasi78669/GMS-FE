import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';

export interface AuditLogResponseDto {
    auditId: number;
    userId?: number | null;
    userName?: string;
    action: string;
    entityName: string;
    entityId?: string;
    changes?: string;
    ipAddress?: string;
    timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class AuditService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/audit`;

    getPaged(req: PagedRequest, opts: { action?: string; entityName?: string; from?: string; to?: string }): Observable<PagedResult<AuditLogResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        if (opts.action) params = params.set('action', opts.action);
        if (opts.entityName) params = params.set('entityName', opts.entityName);
        if (opts.from) params = params.set('from', opts.from);
        if (opts.to) params = params.set('to', opts.to);
        return this.http.get<PagedResult<AuditLogResponseDto>>(`${this.base}/paged`, { params });
    }

    getEntities(): Observable<string[]> {
        return this.http.get<string[]>(`${this.base}/entities`);
    }
}
