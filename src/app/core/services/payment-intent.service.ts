import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';
import { PagedRequest, PagedResult } from '@/app/core/models/paged-result';
import { PaymentIntentResponseDto } from '@/app/core/services/member-portal.service';

@Injectable({ providedIn: 'root' })
export class PaymentIntentService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/paymentintent`;

    getPending(req: PagedRequest): Observable<PagedResult<PaymentIntentResponseDto>> {
        let params = new HttpParams().set('page', req.page).set('pageSize', req.pageSize);
        if (req.search) params = params.set('search', req.search);
        return this.http.get<PagedResult<PaymentIntentResponseDto>>(`${this.base}/pending`, { params });
    }

    confirm(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/confirm`, {}); }
    reject(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/reject`, {}); }
}
