import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

// Platform (SaaS) plans the gym subscribes to — distinct from membership plans.
export interface TenantPlan {
    code: string;        // Starter / Growth / Pro / Enterprise
    name: string;
    monthly: number;     // display price (USD)
    highlighted?: boolean;
    blurb?: string;
    features?: string[];
}
export interface TenantSignupDto {
    companyName: string;
    ownerName: string;
    email: string;
    password: string;
    planCode?: string;   // optional preferred plan; trial works regardless
}
export interface TenantSignupResult {
    token: string;
    companyId: number;
    trialEndsAt: string;
}
export interface SubscriptionStatus {
    companyId: number;
    companyName?: string;
    planCode: string;
    status: string;          // Trialing / Active / PastDue / Canceled / Expired
    trialEndsAt?: string;
    currentPeriodEnd?: string;
    daysLeft: number;        // days left in trial (0 if not trialing)
    active: boolean;         // true if access should be allowed
}

@Injectable({ providedIn: 'root' })
export class TenantService {
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/tenant`;

    /** Public — the 4 platform plans (for the signup + paywall pages). */
    plans(): Observable<TenantPlan[]> { return this.http.get<TenantPlan[]>(`${this.base}/plans`); }

    /** Public — create company + owner + 7-day trial; returns a JWT to log straight in. */
    signup(dto: TenantSignupDto): Observable<TenantSignupResult> { return this.http.post<TenantSignupResult>(`${this.base}/signup`, dto); }

    /** Current company's subscription status (trial days left, active, etc.). */
    subscription(): Observable<SubscriptionStatus> { return this.http.get<SubscriptionStatus>(`${this.base}/subscription`); }

    /** Start a Stripe subscription checkout for the chosen plan; returns the redirect URL. */
    checkout(planCode: string): Observable<{ checkoutUrl: string }> { return this.http.post<{ checkoutUrl: string }>(`${this.base}/checkout`, { planCode }); }

    /** Super-admin — all tenants with their subscription status. */
    allTenants(): Observable<SubscriptionStatus[]> { return this.http.get<SubscriptionStatus[]>(`${this.base}/all`); }
}
