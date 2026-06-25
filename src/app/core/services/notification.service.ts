import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface NotificationDto {
    notificationId: number;
    type: string;
    title: string;
    message?: string;
    linkRoute?: string;
    linkId?: number;
    isRead: boolean;
    createdDate: string;
}

export interface NotificationListDto {
    unreadCount: number;
    items: NotificationDto[];
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/notification`;

    get(take = 20): Observable<NotificationListDto> {
        const params = new HttpParams().set('take', take);
        return this.http.get<NotificationListDto>(this.base, { params });
    }
    markRead(id: number): Observable<any> { return this.http.post(`${this.base}/${id}/read`, {}); }
    markAllRead(): Observable<any> { return this.http.post(`${this.base}/read-all`, {}); }
}
