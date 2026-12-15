'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { STUDENT_NAVIGATION_ITEMS } from './student-navigation';
import { cn } from '@/lib/utils';
import { SegLogo } from '@/components/ui/seg-logo';
import { X } from 'lucide-react';

interface StudentSidebarProps {
  isMobileOpen?: boolean;
  onClose?: () => void;
}

export function StudentSidebar({ isMobileOpen = false, onClose }: StudentSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border/70 bg-card shadow-xs transition-transform duration-200 ease-in-out md:translate-x-0 md:z-40',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-5">
        <Link href="/student/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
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

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Academic Portal
        </div>
        {STUDENT_NAVIGATION_ITEMS.map((item) => {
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
    </aside>
  );
}
