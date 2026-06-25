export interface User {
    userId: number;
    email: string;
    firstName?: string;
    lastName?: string;
    fullName?: string;
    userType?: string;
    staffId?: number | null;
    memberId?: number | null;
    roleName?: string;
    companyId?: number | null;   // null for SUPERADMIN
    branchId?: number | null;    // null for SUPERADMIN
    companyName?: string | null;
    branchName?: string | null;
    companyIds?: number[];   // all accessible companies
    branchIds?: number[];    // all accessible branches
    permissions?: string[];
    roles?: string[];
}

export interface JwtPayload {
    sub?: string;
    email?: string;
    role?: string | string[];
    exp?: number;
    [key: string]: unknown;
}
