'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { MobileNav } from '@/components/layout/MobileNav';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { QuickAddModal } from '@/components/transactions/QuickAddModal';
import { DataProvider, useData } from '@/components/providers/DataProvider';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';

function DashboardShell({ children }: { children: React.ReactNode }) {
  const { isQuickAddOpen, openQuickAdd, closeQuickAdd } = useData();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100/90 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased">
      <div className="flex min-h-screen max-w-[1520px] mx-auto">
        {/* Desktop Sidebar */}
        <Sidebar onOpenQuickAdd={openQuickAdd} />

        {/* Mobile Drawer */}
        <MobileDrawer
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          onOpenQuickAdd={openQuickAdd}
        />

        {/* Curved Floating Inner Canvas (matches reference SaaS shell) */}
        <div className="flex-1 flex flex-col min-w-0 md:my-3 md:mr-3 md:rounded-[30px] bg-white dark:bg-slate-900 md:shadow-sm md:border md:border-slate-200/80 dark:md:border-slate-800/90 overflow-x-hidden">
          <Header
            onOpenQuickAdd={openQuickAdd}
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          />
          <main className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-24 md:pb-6 w-full overflow-x-hidden">
            {children}
          </main>
        </div>

        {/* Mobile Bottom Navigation */}
        <MobileNav
          onOpenQuickAdd={openQuickAdd}
          onOpenMenu={() => setIsMobileMenuOpen(true)}
        />

        {/* Global Quick Add / Transaction Modal */}
        <QuickAddModal
          isOpen={isQuickAddOpen}
          onClose={closeQuickAdd}
        />
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <DashboardShell>{children}</DashboardShell>
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
