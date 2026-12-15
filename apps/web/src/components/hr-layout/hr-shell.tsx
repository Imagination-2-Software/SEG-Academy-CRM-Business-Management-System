'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { HrSidebar } from './hr-sidebar';
import { useAuth } from '@/lib/auth';
import { Menu, Bell, User, LogOut, ChevronDown } from 'lucide-react';
import { SegLogo } from '@/components/ui/seg-logo';

interface HrShellProps {
  children: React.ReactNode;
}

export function HrShell({ children }: HrShellProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!isHeaderMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHeaderMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHeaderMenuOpen]);

  return (
    <ProtectedRoute allowedRoles={['HR_MANAGER', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <div className="flex min-h-screen bg-background">
        {/* Desktop & Mobile Responsive Sidebar */}
        <HrSidebar isMobileOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />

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
          <header className="sticky top-0 z-30 grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border/70 bg-background/95 px-4 backdrop-blur-sm md:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setIsMobileOpen(true)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 md:hidden truncate">
                <SegLogo size={24} />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center text-center leading-tight">
              <span className="text-xs sm:text-sm font-bold tracking-tight text-foreground whitespace-nowrap">
                HR MANAGEMENT
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-seg-plum whitespace-nowrap">
                SEG ACADEMY
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 min-w-0">
              <Link
                href="/hr/notifications"
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted transition-colors"
                title="Staff Notifications"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <div ref={headerMenuRef} className="relative border-l border-border/60 pl-3">
                <button
                  type="button"
                  onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-lg p-1 hover:bg-muted/70 transition-colors text-left"
                  aria-expanded={isHeaderMenuOpen}
                  aria-label="Open header profile menu"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                    {user?.fullName?.charAt(0) || 'H'}
                  </div>
                  <div className="hidden md:flex flex-col text-left">
                    <span className="text-xs font-medium text-foreground leading-tight">{user?.fullName}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {user?.role?.name || 'HR Management'}
                    </span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden sm:block" />
                </button>

                {isHeaderMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-card p-1.5 shadow-md text-xs z-50">
                    <div className="border-b border-border/60 px-2.5 py-2 mb-1">
                      <p className="font-semibold text-foreground truncate">{user?.fullName || 'User'}</p>
                      {user?.email && (
                        <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                      )}
                      <p className="text-[10px] text-seg-plum font-medium mt-0.5 truncate">
                        {user?.role?.name || 'HR Management'}
                      </p>
                    </div>
                    <Link
                      href="/profile"
                      onClick={() => setIsHeaderMenuOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-foreground hover:bg-accent transition-colors"
                    >
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>My Profile</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 p-4 md:p-8 max-w-7xl mx-auto w-full">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
