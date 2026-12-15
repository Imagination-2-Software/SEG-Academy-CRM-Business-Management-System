'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { FacultySidebar } from './faculty-sidebar';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { Menu, ChevronDown, User as UserIcon, LayoutDashboard, Layers, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface FacultyShellProps {
  children: React.ReactNode;
}

export function FacultyShell({ children }: FacultyShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <ProtectedRoute allowedRoles={['TRAINER_FACULTY', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950">
        <FacultySidebar
          isMobileOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
        />

        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        <div className="flex flex-col md:pl-60">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/70 bg-card/85 px-4 backdrop-blur-md sm:px-6">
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
                  Faculty Academic Portal
                </span>
                <span className="text-[11px] text-muted-foreground">
                  SEG Academy Teaching & Batch Operations
                </span>
              </div>
            </div>

            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-muted/70 transition-colors cursor-pointer"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                  {user?.fullName?.charAt(0) || 'F'}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-medium text-foreground leading-tight">
                    {user?.fullName || 'Faculty'}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {user?.role?.name || 'Faculty'}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden md:block" />
              </button>

              {isProfileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-xl border border-border/80 bg-card p-2 shadow-lg z-50"
                >
                  <div className="border-b border-border/60 px-3 py-2 mb-1">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {user?.fullName || 'Faculty Member'}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user?.email || ''}
                    </p>
                    <p className="text-[10px] font-medium text-seg-plum mt-0.5">
                      {user?.role?.name || 'Trainer / Faculty'}
                    </p>
                  </div>
                  <Link
                    href="/faculty/dashboard"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted transition-colors"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-seg-plum" />
                    Faculty Dashboard
                  </Link>
                  <Link
                    href="/faculty/batches"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted transition-colors"
                  >
                    <Layers className="h-3.5 w-3.5 text-seg-plum" />
                    My Assigned Batches
                  </Link>
                  <Link
                    href="/faculty/progress"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted transition-colors"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-seg-plum" />
                    Student Progress
                  </Link>
                  <div className="my-1 border-t border-border/60" />
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1 min-w-0 p-4 md:p-8 max-w-7xl mx-auto w-full">
            {children}
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
