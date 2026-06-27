import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '@/app/core/services/auth.service';

let refreshInProgress = false;

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return next(req).pipe(
        catchError((error: HttpErrorResponse) => {
            if (error.status === 401 && !req.url.includes('/auth/login') && !req.url.includes('/auth/refresh-token') && !req.url.includes('/auth/revoke-token')) {
                if (!refreshInProgress) {
                    refreshInProgress = true;
                    return authService.refreshToken().pipe(
                        switchMap((refreshed) => {
                            refreshInProgress = false;
                            if (refreshed) {
                                return next(req);
                            }

                            authService.logout(false);
                            router.navigate(['/auth/login']);
                            return throwError(() => error);
                        }),
                        catchError((refreshError) => {
                            refreshInProgress = false;
                            authService.logout(false);
                            router.navigate(['/auth/login']);
                            return throwError(() => refreshError);
                        })
                    );
                }
            }

            if (error.status === 403) {
                router.navigate(['/auth/access']);
            }

            // Subscription expired / past-due — the API gates access with 402.
            if (error.status === 402 && error.error?.code === 'subscription_expired') {
                router.navigate(['/subscription']);
                return throwError(() => error);
            }

            const message = extractErrorMessage(error);
            if (message && !req.url.includes('/auth/login')) {
                Swal.fire({
                    icon: 'error',
                    title: 'Request failed',
                    text: message,
                    confirmButtonColor: 'var(--primary-color)'
                });
            }

            return throwError(() => error);
        })
    );
};

function extractErrorMessage(error: HttpErrorResponse): string {
    if (typeof error.error === 'string') {
        return error.error;
    }

    if (error.error?.message) {
        return error.error.message;
    }

    if (error.error?.title) {
        return error.error.title;
    }

    return error.message;
}
