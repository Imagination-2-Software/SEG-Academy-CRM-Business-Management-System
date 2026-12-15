import {
  LayoutDashboard,
  User,
  Clock,
  CalendarCheck2,
  CheckSquare,
  BookOpen,
  Users2,
  Receipt,
  FileText,
  Bell,
} from 'lucide-react';

export interface EmployeeNavigationItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
  facultyOnly?: boolean;
}

export const EMPLOYEE_NAVIGATION_ITEMS: EmployeeNavigationItem[] = [
  {
    name: 'Dashboard',
    href: '/employee/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'My Profile',
    href: '/employee/profile',
    icon: User,
  },
  {
    name: 'Attendance',
    href: '/employee/attendance',
    icon: Clock,
    badge: 'Pending',
  },
  {
    name: 'Leave Management',
    href: '/employee/leaves',
    icon: CalendarCheck2,
  },
  {
    name: 'My Tasks',
    href: '/employee/tasks',
    icon: CheckSquare,
  },
  {
    name: 'My Batches & Timetable',
    href: '/employee/batches',
    icon: BookOpen,
    facultyOnly: true,
  },
  {
    name: 'Assigned Students',
    href: '/employee/students',
    icon: Users2,
    facultyOnly: true,
  },
  {
    name: 'Salary & Payslips',
    href: '/employee/payroll',
    icon: Receipt,
    badge: 'Notice',
  },
  {
    name: 'Staff Documents',
    href: '/employee/documents',
    icon: FileText,
  },
  {
    name: 'Notifications',
    href: '/employee/notifications',
    icon: Bell,
  },
];
