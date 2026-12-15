'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { FinanceSidebar } from './finance-sidebar';
import { useAuth } from '@/lib/auth';
import { Menu, ReceiptText, ShieldCheck } from 'lucide-react';
import { SegLogo } from '@/components/ui/seg-logo';

interface FinanceShellProps {
  children: React.ReactNode;
}

export function FinanceShell({ children }: FinanceShellProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { user } = useAuth();

  return (
    <ProtectedRoute allowedRoles={['FINANCE_MANAGER', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <div className="flex min-h-screen bg-background">
        {/* Desktop & Mobile Responsive Sidebar */}
        <FinanceSidebar isMobileOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />

        {/* Backdrop for mobile */}
        {isMobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
            onClick={() => setIsMobileOpen(false)}
          />
        )}

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col md:pl-64">
          {/* Top Operational Header */}
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border/70 bg-background/95 px-4 backdrop-blur-sm md:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileOpen(true)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 md:hidden">
                <SegLogo size={24} />
                <span className="text-xs font-bold tracking-tight text-foreground">FINANCE PORTAL</span>
              </div>
              <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Audit Ledger Active
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/finance/invoices"
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted transition-colors"
                title="Invoices Ledger"
              >
                <ReceiptText className="h-4 w-4" />
              </Link>
              <div className="flex items-center gap-2 border-l border-border/60 pl-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                  {user?.fullName?.charAt(0) || 'F'}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-medium text-foreground leading-tight">{user?.fullName}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {user?.role?.name || 'Finance Manager'}
                  </span>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 p-4 md:p-8 max-w-7xl mx-auto w-full">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
