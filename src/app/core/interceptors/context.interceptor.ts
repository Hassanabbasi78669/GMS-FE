import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ContextService } from '@/app/core/services/context.service';

// Attaches the active company/branch as headers so the API can scope each request.
// Omitted when "all" is selected (global view, within the user's access).
export const contextInterceptor: HttpInterceptorFn = (req, next) => {
    const ctx = inject(ContextService);
    const headers: Record<string, string> = {};

    const companyId = ctx.activeCompanyId();
    const branchId = ctx.activeBranchId();
    if (companyId !== null) headers['X-Company-Id'] = String(companyId);
    if (branchId !== null) headers['X-Branch-Id'] = String(branchId);

    return Object.keys(headers).length ? next(req.clone({ setHeaders: headers })) : next(req);
};
