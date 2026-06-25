import { Injectable } from '@angular/core';

const TOKEN_KEY = 'gms_token';
const REFRESH_TOKEN_KEY = 'gms_refresh_token';
const USER_KEY = 'gms_user';
const CONTEXT_KEY = 'gms_context';

@Injectable({ providedIn: 'root' })
export class StorageService {
    getToken(): string | null {
        return localStorage.getItem(TOKEN_KEY);
    }

    setToken(token: string): void {
        localStorage.setItem(TOKEN_KEY, token);
    }

    getRefreshToken(): string | null {
        return localStorage.getItem(REFRESH_TOKEN_KEY);
    }

    setRefreshToken(refreshToken: string): void {
        localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }

    getUser<T>(): T | null {
        const raw = localStorage.getItem(USER_KEY);
        if (!raw) {
            return null;
        }

        try {
            return JSON.parse(raw) as T;
        } catch {
            return null;
        }
    }

    setUser<T>(user: T): void {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    }

    clearAuth(): void {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(CONTEXT_KEY);
    }
}
