'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { HR_NAVIGATION_ITEMS } from './hr-navigation';
import { SegLogo } from '@/components/ui/seg-logo';
import { useAuth } from '@/lib/auth';
import { LogOut, X, ShieldCheck, User, ChevronUp } from 'lucide-react';

interface HrSidebarProps {
  isMobileOpen?: boolean;
  onClose?: () => void;
}

export function HrSidebar({ isMobileOpen = false, onClose }: HrSidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border/70 bg-card shadow-xs transition-transform duration-200 ease-in-out md:translate-x-0 md:z-40',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-5">
        <Link href="/hr/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
          <SegLogo size={30} />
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

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          HR Workstation Navigation
        </div>
        {HR_NAVIGATION_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                isActive
                  ? 'bg-seg-plum text-white shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-seg-orange' : 'text-muted-foreground')} />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[9px] font-semibold',
                    isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* HR Manager Profile & Clickable Menu Footer */}
      <div ref={profileMenuRef} className="relative border-t border-border/70 p-3">
        {isProfileMenuOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 rounded-lg border border-border bg-card p-1.5 shadow-md text-xs z-50">
            <Link
              href="/profile"
              onClick={() => {
                setIsProfileMenuOpen(false);
                onClose?.();
              }}
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-foreground hover:bg-accent transition-colors"
            >
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>My Profile</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setIsProfileMenuOpen(false);
                logout();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setIsProfileMenuOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg bg-accent/40 p-2 text-xs hover:bg-accent/70 transition-colors text-left"
          aria-expanded={isProfileMenuOpen}
          aria-label="Open profile menu"
        >
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
              {user?.fullName?.charAt(0) || 'H'}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{user?.fullName || 'HR Manager'}</p>
              <p className="truncate text-[10px] text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 shrink-0 text-seg-plum" />
                {user?.role?.name || 'HR Management'}
              </p>
            </div>
          </div>
          <ChevronUp
            className={cn(
              'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
              isProfileMenuOpen ? 'rotate-180' : '',
            )}
          />
        </button>
      </div>
    </aside>
  );
}
