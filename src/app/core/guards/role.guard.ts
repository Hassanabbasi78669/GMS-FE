import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@/app/core/services/auth.service';

export const roleGuard: CanActivateFn = (route) => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const expectedRoles = (route.data['roles'] as string[] | undefined) ?? [];

    if (!authService.isAuthenticated()) {
        return router.createUrlTree(['/auth/login']);
    }

    if (authService.hasAnyRole(expectedRoles)) {
        return true;
    }

    return router.createUrlTree(['/auth/access']);
};

// Admin area: portal (STAFF/MEMBER) users are bounced to their own portal.
export const adminGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/auth/login']);
    if (auth.isPortalUser()) return router.parseUrl(auth.homeRoute());
    return true;
};

// Platform super-admin only (e.g. the Tenants console). Others bounce to the dashboard.
export const superAdminGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/auth/login']);
    if (!auth.isSuperAdmin()) return router.createUrlTree(['/']);
    return true;
};

// Portal area: only STAFF/MEMBER; admins go to the admin dashboard.
export const portalGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/auth/login']);
    if (!auth.isPortalUser()) return router.createUrlTree(['/']);
    return true;
};

