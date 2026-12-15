'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FACULTY_NAVIGATION_ITEMS } from './faculty-navigation';
import { cn } from '@/lib/utils';
import { SegLogo } from '@/components/ui/seg-logo';
import { Button } from '@/components/ui/button';
import { X, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface FacultySidebarProps {
  isMobileOpen?: boolean;
  onClose?: () => void;
}

export function FacultySidebar({ isMobileOpen = false, onClose }: FacultySidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-border/70 bg-card shadow-xs transition-transform duration-200 ease-in-out md:translate-x-0 md:z-40',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border/70 px-4">
          <Link href="/faculty/dashboard" className="flex items-center" onClick={onClose}>
            <SegLogo size={32} />
          </Link>
          {isMobileOpen && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Academic Workspace
          </div>
          {FACULTY_NAVIGATION_ITEMS.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-seg-plum text-white shadow-xs'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-seg-orange' : 'text-muted-foreground')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        <div className="border-t border-border/70 p-3">
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border bg-card p-5 shadow-lg space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-foreground">
                Are you sure you want to log out?
              </h3>
              <p className="text-xs text-muted-foreground">
                You will need to log in again to access your account.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
              >
                Yes, Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
