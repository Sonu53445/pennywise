'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { MobileNav } from '@/components/layout/MobileNav';
import { QuickAddModal } from '@/components/transactions/QuickAddModal';
import { DataProvider } from '@/components/providers/DataProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased">
            {/* Desktop Sidebar */}
            <Sidebar onOpenQuickAdd={() => setIsQuickAddOpen(true)} />

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0">
              <Header onOpenQuickAdd={() => setIsQuickAddOpen(true)} />
              <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 md:pb-8 max-w-7xl w-full mx-auto">
                {children}
              </main>
            </div>

            {/* Mobile Bottom Navigation */}
            <MobileNav onOpenQuickAdd={() => setIsQuickAddOpen(true)} />

            {/* Global Quick Add / Transaction Modal */}
            <QuickAddModal
              isOpen={isQuickAddOpen}
              onClose={() => setIsQuickAddOpen(false)}
            />
          </div>
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
