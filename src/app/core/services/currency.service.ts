import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface CurrencyDto {
    code: string;
    name: string;
    symbol: string;
    decimals: number;
}

@Injectable({ providedIn: 'root' })
export class CurrencyService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/currency`;

    getAll(): Observable<CurrencyDto[]> {
        return this.http.get<CurrencyDto[]>(this.base);
    }
}
