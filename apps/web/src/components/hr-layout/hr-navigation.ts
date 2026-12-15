import {
  LayoutDashboard,
  Users,
  UserPlus,
  Clock,
  CalendarCheck2,
  DollarSign,
  Building2,
  TrendingUp,
  BarChart3,
  Bell,
} from 'lucide-react';

export interface HrNavigationItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
}

export const HR_NAVIGATION_ITEMS: HrNavigationItem[] = [
  {
    name: 'HR Dashboard',
    href: '/hr/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Employee Directory',
    href: '/hr/employees',
    icon: Users,
  },
  {
    name: 'Onboarding & KYC',
    href: '/hr/onboarding',
    icon: UserPlus,
  },
  {
    name: 'Attendance Tracking',
    href: '/hr/attendance',
    icon: Clock,
    badge: 'Notice',
  },
  {
    name: 'Leave Management',
    href: '/hr/leaves',
    icon: CalendarCheck2,
    badge: 'Notice',
  },
  {
    name: 'Payroll Ledger',
    href: '/hr/payroll',
    icon: DollarSign,
    badge: 'Notice',
  },
  {
    name: 'Departments & Teams',
    href: '/departments',
    icon: Building2,
  },
  {
    name: 'Performance Reviews',
    href: '/hr/performance',
    icon: TrendingUp,
  },
  {
    name: 'HR Reports & Analytics',
    href: '/hr/reports',
    icon: BarChart3,
  },
  {
    name: 'Staff Announcements',
    href: '/hr/notifications',
    icon: Bell,
  },
];
