'use client';

/**
 * src/app/providers.tsx
 * ─────────────────────────────────────────────────────────────
 * Client-side provider wrapper.
 * 
 * Next.js App Router requires a 'use client' boundary for context
 * providers. This file acts as that boundary so the root layout
 * (which is a Server Component) can still import it.
 * ─────────────────────────────────────────────────────────────
 */

import { AuthProvider } from '@/context/AuthContext';
import { CourseProvider } from '@/context/CourseContext';
import type { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <CourseProvider>
        {children}
      </CourseProvider>
    </AuthProvider>
  );
}
