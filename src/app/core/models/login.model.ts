export interface LoginRequest {
    email: string;
    password: string;
}

// The actual payload the backend returns inside the { success, data } envelope.
export interface LoginData {
    accessToken: string;
    refreshToken: string;
    userType: string;
    staffId?: number | null;
    memberId?: number | null;
    fullName: string;
    email: string;
    userId: number;
    companyId?: number | null;   // null for SUPERADMIN — expected
    branchId?: number | null;    // null for SUPERADMIN — expected
    companyName?: string | null;
    branchName?: string | null;
    companyIds?: number[];   // all accessible companies
    branchIds?: number[];    // all accessible branches
    permissions: string[];
}

// Backend wraps every auth result as { success, message?, data }.
export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data: T;
}

export type LoginResponse = ApiResponse<LoginData>;

export interface RefreshTokenRequest {
    refreshToken: string;
}
