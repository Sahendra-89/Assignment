/**
 * src/lib/api.ts
 * ─────────────────────────────────────────────────────────────
 * Centralised API client for the Course Compass backend.
 *
 * Uses fetch with consistent error handling, auth header injection,
 * and typed responses. All requests go to NEXT_PUBLIC_API_URL.
 *
 * FRONTEND CACHING STRATEGY
 * ──────────────────────────
 * • Course list  → cached in localStorage (stale-while-revalidate)
 * • Auth token   → stored in localStorage (persisted sessions)
 * • For production use React Query instead of manual localStorage.
 * ─────────────────────────────────────────────────────────────
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// ── Local cache helpers ───────────────────────────────────────
const CACHE_KEYS = {
  COURSES: 'cc:courses_cache',
  COURSES_TS: 'cc:courses_cache_ts',
  TOKEN: 'cc:auth_token',
  ADMIN: 'cc:admin_user',
};

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (frontend cache)

const isCacheValid = (timestampKey: string): boolean => {
  if (typeof window === 'undefined') return false;
  const ts = localStorage.getItem(timestampKey);
  if (!ts) return false;
  return Date.now() - parseInt(ts, 10) < CACHE_TTL_MS;
};

// ── Auth token helpers ────────────────────────────────────────

export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(CACHE_KEYS.TOKEN);
};

export const setStoredToken = (token: string): void => {
  localStorage.setItem(CACHE_KEYS.TOKEN, token);
};

export const clearStoredAuth = (): void => {
  localStorage.removeItem(CACHE_KEYS.TOKEN);
  localStorage.removeItem(CACHE_KEYS.ADMIN);
};

// ── Core fetch wrapper ────────────────────────────────────────

interface FetchOptions extends RequestInit {
  authenticated?: boolean;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

async function apiFetch<T = unknown>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { authenticated = false, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  };

  // Don't set Content-Type for FormData (browser sets it with boundary)
  if (!(fetchOptions.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  // Inject JWT token if this is an authenticated request
  if (authenticated) {
    const token = getStoredToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  const json = await res.json();

  if (!res.ok) {
    const errMsg = json?.message || `HTTP ${res.status}: ${res.statusText}`;
    throw new Error(errMsg);
  }

  return json as T;
}

// ─────────────────────────────────────────────────────────────
// AUTH API
// ─────────────────────────────────────────────────────────────

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'superadmin';
}

export interface AuthResponse {
  success: boolean;
  token: string;
  admin: AdminUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials extends LoginCredentials {
  name: string;
  role?: 'admin' | 'superadmin';
}

export const authApi = {
  /**
   * Login admin and store token in localStorage
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const data = await apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    // Persist token for subsequent requests
    setStoredToken(data.token);
    localStorage.setItem(CACHE_KEYS.ADMIN, JSON.stringify(data.admin));

    return data;
  },

  /**
   * Create new admin account
   */
  async signup(credentials: SignupCredentials): Promise<AuthResponse> {
    const data = await apiFetch<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    setStoredToken(data.token);
    localStorage.setItem(CACHE_KEYS.ADMIN, JSON.stringify(data.admin));

    return data;
  },

  /**
   * Get current admin profile (validates stored token)
   */
  async getMe(): Promise<{ success: boolean; admin: AdminUser }> {
    return apiFetch('/auth/me', { authenticated: true });
  },

  /**
   * Clear token (logout)
   */
  logout(): void {
    clearStoredAuth();
  },

  /**
   * Get stored admin from localStorage (synchronous)
   */
  getStoredAdmin(): AdminUser | null {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem(CACHE_KEYS.ADMIN);
    return stored ? JSON.parse(stored) : null;
  },
};

// ─────────────────────────────────────────────────────────────
// COURSES API
// ─────────────────────────────────────────────────────────────

export interface BackendCourse {
  _id: string;
  course_id: string;
  title: string;
  category?: string;
  description?: string;
  courseLevel: string;
  instructor?: string;
  duration?: number;
  universityName?: string;
  universityCode?: string;
  firstYearTuitionFee?: number;
  tuitionFeeCurrency?: string;
  courseUrl?: string;
  keywords?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CoursesResponse {
  success: boolean;
  total: number;
  page: number;
  totalPages: number;
  count: number;
  courses: BackendCourse[];
  cached: boolean;
}

export interface CourseSearchParams {
  search?: string;
  category?: string;
  level?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'asc' | 'desc';
}

export const coursesApi = {
  /**
   * Search and list courses from the backend.
   * Uses localStorage caching for the default (no-filter) response.
   */
  async search(params: CourseSearchParams = {}): Promise<CoursesResponse> {
    const isDefaultSearch = !params.search && !params.category && !params.level && !params.page;

    // ── Check localStorage cache for default list ─────────────
    if (isDefaultSearch && isCacheValid(CACHE_KEYS.COURSES_TS)) {
      const cached = localStorage.getItem(CACHE_KEYS.COURSES);
      if (cached) {
        console.debug('[Frontend Cache HIT] courses');
        return { ...JSON.parse(cached), cached: true };
      }
    }

    const qs = new URLSearchParams();
    if (params.search)   qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    if (params.level)    qs.set('level', params.level);
    if (params.page)     qs.set('page', String(params.page));
    if (params.limit)    qs.set('limit', String(params.limit));
    if (params.sortBy)   qs.set('sortBy', params.sortBy);
    if (params.order)    qs.set('order', params.order);

    const data = await apiFetch<CoursesResponse>(`/courses?${qs.toString()}`);

    // ── Cache default list in localStorage ────────────────────
    if (isDefaultSearch) {
      localStorage.setItem(CACHE_KEYS.COURSES, JSON.stringify(data));
      localStorage.setItem(CACHE_KEYS.COURSES_TS, String(Date.now()));
    }

    return data;
  },

  /**
   * Get a single course by its MongoDB ID
   */
  async getById(id: string): Promise<{ success: boolean; course: BackendCourse; cached: boolean }> {
    return apiFetch(`/courses/${id}`);
  },

  /**
   * Upload a CSV file (admin only).
   * Returns upload stats.
   */
  async uploadCSV(file: File): Promise<{
    success: boolean;
    message: string;
    stats: { totalRows: number; inserted: number; updated: number; parseErrors: number };
  }> {
    const formData = new FormData();
    formData.append('file', file);

    return apiFetch('/courses/upload', {
      method: 'POST',
      body: formData,
      authenticated: true,
    });
  },
};

// ─────────────────────────────────────────────────────────────
// RECOMMENDATIONS API
// ─────────────────────────────────────────────────────────────

export interface RecommendedCourse {
  title: string;
  provider: string;
  duration: string;
  level: string;
  matchScore: number;
  rationale: string;
}

export interface RecommendationsResponse {
  success: boolean;
  topic: string;
  skillLevel: string;
  totalRecommendations: number;
  recommendations: RecommendedCourse[];
  source: string;
  generatedAt: string;
  cached: boolean;
}

export const recommendationsApi = {
  /**
   * Get AI-powered course recommendations
   */
  async get(topic: string, skillLevel: string): Promise<RecommendationsResponse> {
    return apiFetch('/recommendations', {
      method: 'POST',
      body: JSON.stringify({ topic, skillLevel }),
    });
  },
};

// ─────────────────────────────────────────────────────────────
// ADMIN API
// ─────────────────────────────────────────────────────────────

export interface DashboardData {
  totalCourses: number;
  totalAdmins: number;
  coursesByLevel: { level: string; count: number }[];
  topCategories: { category: string; count: number }[];
  loggedInAdmin: { name: string; email: string; role: string; lastLogin: string };
  generatedAt: string;
}

export const adminApi = {
  /**
   * Get dashboard statistics (admin only)
   */
  async getDashboard(): Promise<{ success: boolean; data: DashboardData; cached: boolean }> {
    return apiFetch('/admin/dashboard', { authenticated: true });
  },
};
