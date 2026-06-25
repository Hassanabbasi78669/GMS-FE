import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

@Injectable({ providedIn: 'root' })
export class UploadService {
    private readonly http = inject(HttpClient);

    /** Uploads an image and returns its absolute URL. */
    upload(file: File): Observable<{ url: string }> {
        const form = new FormData();
        form.append('file', file);
        return this.http.post<{ url: string }>(`${environment.apiUrl}/upload`, form);
    }
}
