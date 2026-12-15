'use client';

import React, { useState } from 'react';
import { EmployeeSidebar } from './employee-sidebar';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { Menu, Bell, Briefcase } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';

interface EmployeeShellProps {
  children: React.ReactNode;
}

export function EmployeeShell({ children }: EmployeeShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  return (
    <ProtectedRoute allowedRoles={['EMPLOYEE', 'EMPLOYEE_INTERN', 'TEAM_LEADER']}>
      <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950">
        <EmployeeSidebar
          isMobileOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
        />

        {/* Mobile Sidebar Overlay */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Main Content Area */}
        <div className="flex flex-col md:pl-64">
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-card/80 px-4 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden"
                aria-label="Toggle navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="hidden sm:flex flex-col">
                <span className="text-xs font-semibold text-seg-plum dark:text-white">
                  Staff & Faculty Workstation
                </span>
                <span className="text-[11px] text-muted-foreground">
                  SEG Academy Enterprise Operations
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/employee/notifications"
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted transition-colors"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <div className="flex items-center gap-2 border-l border-border/60 pl-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                  {user?.fullName?.charAt(0) || 'E'}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-medium text-foreground leading-tight">{user?.fullName}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {user?.role?.name || 'Staff Member'}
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
