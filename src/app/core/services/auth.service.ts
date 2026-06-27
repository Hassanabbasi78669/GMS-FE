import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { environment } from '@/environments/environment';
import { LoginRequest, LoginResponse, RefreshTokenRequest } from '@/app/core/models/login.model';
import { JwtPayload, User } from '@/app/core/models/user.model';
import { StorageService } from '@/app/core/services/storage.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly storage = inject(StorageService);

    readonly currentUser = signal<User | null>(this.storage.getUser<User>());

    login(request: LoginRequest): Observable<User> {
        return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, request).pipe(
            tap((response) => this.persistSession(response)),
            map(() => this.currentUser()!)
        );
    }

    refreshToken(): Observable<boolean> {
        const refreshToken = this.storage.getRefreshToken();
        if (!refreshToken) {
            return of(false);
        }

        // Backend binds [FromBody] string — send the token as a raw JSON string.
        return this.http.post<LoginResponse>(
            `${environment.apiUrl}/auth/refresh-token`,
            JSON.stringify(refreshToken),
            { headers: { 'Content-Type': 'application/json' } }
        ).pipe(
            tap((response) => this.persistSession(response)),
            map(() => true),
            catchError(() => {
                this.clearSession(false);
                return of(false);
            })
        );
    }

    revokeToken(): Observable<void> {
        const refreshToken = this.storage.getRefreshToken();
        if (!refreshToken) {
            this.clearSession(false);
            return of(undefined);
        }

        // Backend binds [FromBody] string — send the token as a raw JSON string (same as refresh-token).
        return this.http.post<void>(
            `${environment.apiUrl}/auth/revoke-token`,
            JSON.stringify(refreshToken),
            { headers: { 'Content-Type': 'application/json' } }
        ).pipe(
            tap(() => this.clearSession(false)),
            catchError(() => {
                this.clearSession(false);
                return of(undefined);
            })
        );
    }

    loadCurrentUser(): Observable<User> {
        return this.http.get<User>(`${environment.apiUrl}/auth/me`).pipe(
            tap((user) => {
                this.currentUser.set(this.normalizeUser(user));
                this.storage.setUser(this.currentUser()!);
            }),
            catchError((error) => {
                this.clearSession(false);
                return throwError(() => error);
            })
        );
    }

    logout(navigate = true): void {
        this.revokeToken().subscribe(() => {
            if (navigate) {
                this.router.navigate(['/auth/login']);
            }
        });
    }

    isAuthenticated(): boolean {
        const token = this.storage.getToken();
        if (!token) {
            return false;
        }

        try {
            const payload = jwtDecode<JwtPayload>(token);
            if (!payload.exp) {
                return true;
            }

            return payload.exp * 1000 > Date.now();
        } catch {
            return false;
        }
    }

    getRoles(): string[] {
        const user = this.currentUser();
        if (user?.roles?.length) {
            return user.roles;
        }

        if (user?.roleName) {
            return [user.roleName];
        }

        const token = this.storage.getToken();
        if (!token) {
            return [];
        }

        try {
            const payload = jwtDecode<JwtPayload>(token);
            const roleClaim =
                payload.role ??
                payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
                payload['Role'];

            if (Array.isArray(roleClaim)) {
                return roleClaim.map(String);
            }

            return roleClaim ? [String(roleClaim)] : [];
        } catch {
            return [];
        }
    }

    /** Where this user should land based on their account type. */
    homeRoute(): string {
        const t = (this.currentUser()?.userType ?? '').toUpperCase();
        if (t === 'STAFF') return '/portal/staff';
        if (t === 'MEMBER') return '/portal/member';
        return '/';
    }

    isPortalUser(): boolean {
        const t = (this.currentUser()?.userType ?? '').toUpperCase();
        return t === 'STAFF' || t === 'MEMBER';
    }

    /** Platform super-admin (the owner of the GMS SaaS) — not a regular gym admin. */
    isSuperAdmin(): boolean {
        return (this.currentUser()?.userType ?? '').toUpperCase() === 'SUPERADMIN';
    }

    hasAnyRole(roles: string[]): boolean {
        if (!roles.length) {
            return true;
        }

        const userRoles = this.getRoles().map((role) => role.toLowerCase());
        return roles.some((role) => userRoles.includes(role.toLowerCase()));
    }

    private persistSession(response: LoginResponse): void {
        const data = response?.data;
        if (!data?.accessToken) {
            this.currentUser.set(null);
            return;
        }

        this.storage.setToken(data.accessToken);
        if (data.refreshToken) {
            this.storage.setRefreshToken(data.refreshToken);
        }

        // Build the user straight from the login payload — null company/branch is fine.
        const user: User = {
            userId: data.userId,
            email: data.email,
            fullName: data.fullName,
            userType: data.userType,
            staffId: data.staffId ?? null,
            memberId: data.memberId ?? null,
            companyId: data.companyId ?? null,
            branchId: data.branchId ?? null,
            companyName: data.companyName ?? null,
            branchName: data.branchName ?? null,
            companyIds: data.companyIds ?? [],
            branchIds: data.branchIds ?? [],
            permissions: data.permissions ?? [],
            // Backend puts the role in the `userType` claim, not a standard role claim.
            roles: data.userType ? [data.userType] : []
        };
        this.currentUser.set(user);
        this.storage.setUser(user);
    }

    private clearSession(navigate: boolean): void {
        this.storage.clearAuth();
        this.currentUser.set(null);

        if (navigate) {
            this.router.navigate(['/auth/login']);
        }
    }

    private normalizeUser(user: User): User {
        const joinedName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
        return {
            ...user,
            fullName: user.fullName ?? (joinedName || user.email),
            roles: user.roles?.length ? user.roles : user.roleName ? [user.roleName] : []
        };
    }

    private getRolesFromPayload(payload: JwtPayload): string[] {
        const roleClaim =
            payload.role ??
            payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
            payload['Role'];

        if (Array.isArray(roleClaim)) {
            return roleClaim.map(String);
        }

        return roleClaim ? [String(roleClaim)] : [];
    }
}
