import React from 'react';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 antialiased selection:bg-emerald-500 selection:text-white">
          <div className="w-full max-w-md">
            {children}
          </div>
        </div>
      </AuthProvider>
    </ThemeProvider>
  );
}
