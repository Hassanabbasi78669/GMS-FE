import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { StorageService } from '@/app/core/services/storage.service';

const AUTH_PATHS = ['/auth/login', '/auth/refresh-token'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const storage = inject(StorageService);
    const isAuthRequest = AUTH_PATHS.some((path) => req.url.includes(path));
    const token = storage.getToken();

    if (!token || isAuthRequest) {
        return next(req);
    }

    return next(
        req.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        })
    );
};
