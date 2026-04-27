'use client';

/**
 * src/context/CourseContext.tsx
 * ─────────────────────────────────────────────────────────────
 * Global course state using React Context API.
 *
 * Provides:
 *  • courses      – BackendCourse[] fetched from backend
 *  • isLoading    – fetch in progress
 *  • error        – fetch error message
 *  • searchParams – current search/filter state
 *  • fetchCourses – trigger a (re)fetch with optional params
 *  • setSearch    – update search params
 *  • totalCourses – total matched count from backend
 *
 * CACHING
 * ───────
 * The underlying coursesApi.search() automatically reads/writes
 * localStorage for the default (no-filter) query. Filtered queries
 * hit the backend (which uses Redis server-side).
 * ─────────────────────────────────────────────────────────────
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import { coursesApi, type BackendCourse, type CourseSearchParams } from '@/lib/api';

// ── Context shape ─────────────────────────────────────────────

interface CourseContextValue {
  courses: BackendCourse[];
  isLoading: boolean;
  error: string | null;
  total: number;
  page: number;
  totalPages: number;
  searchParams: CourseSearchParams;
  fetchCourses: (params?: CourseSearchParams) => Promise<void>;
  setSearch: (params: Partial<CourseSearchParams>) => void;
}

const CourseContext = createContext<CourseContextValue | null>(null);

// ── Provider ──────────────────────────────────────────────────

interface CourseProviderProps {
  children: ReactNode;
}

export function CourseProvider({ children }: CourseProviderProps) {
  const [courses, setCourses]       = useState<BackendCourse[]>([]);
  const [isLoading, setIsLoading]   = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchParams, setSearchParamsState] = useState<CourseSearchParams>({});

  // ── Fetch courses from backend ────────────────────────────────
  const fetchCourses = useCallback(async (params: CourseSearchParams = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await coursesApi.search(params);
      setCourses(data.courses);
      setTotal(data.total);
      setPage(data.page);
      setTotalPages(data.totalPages);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch courses';
      setError(msg);
      // Don't clear existing courses on error – keep stale data visible
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Update search params and re-fetch ─────────────────────────
  const setSearch = useCallback(
    (params: Partial<CourseSearchParams>) => {
      const merged = { ...searchParams, ...params, page: 1 }; // reset to page 1 on new search
      setSearchParamsState(merged);
      fetchCourses(merged);
    },
    [searchParams, fetchCourses]
  );

  // ── Initial load – try backend, no params ─────────────────────
  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  return (
    <CourseContext.Provider
      value={{
        courses,
        isLoading,
        error,
        total,
        page,
        totalPages,
        searchParams,
        fetchCourses,
        setSearch,
      }}
    >
      {children}
    </CourseContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────

export function useCourses(): CourseContextValue {
  const ctx = useContext(CourseContext);
  if (!ctx) {
    throw new Error('useCourses must be used within a <CourseProvider>');
  }
  return ctx;
}
