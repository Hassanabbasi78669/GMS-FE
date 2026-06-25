import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

@Injectable({ providedIn: 'root' })
export class PortalAccountService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/portalaccount`;

    createStaff(dto: { staffId: number; email: string; password: string }): Observable<any> {
        return this.http.post(`${this.base}/staff`, dto);
    }

    createMember(dto: { memberId: number; email: string; password: string }): Observable<any> {
        return this.http.post(`${this.base}/member`, dto);
    }
}
