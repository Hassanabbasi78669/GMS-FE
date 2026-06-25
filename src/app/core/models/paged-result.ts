// Shared server-side pagination contract. Mirrors GMS.Models.Common.PagedRequest / PagedResult<T>.
// Reuse this for every lazy-loaded (server-paginated) table across the app.
export interface PagedRequest {
    page: number;          // 1-based
    pageSize: number;
    search?: string;
    sortField?: string;
    sortOrder?: string;    // 'asc' | 'desc'
}

export interface PagedResult<T> {
    data: T[];
    totalRecords: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
