import {
  LayoutDashboard,
  User,
  GraduationCap,
  Calendar,
  ClipboardCheck,
  FileText,
  FolderArchive,
  Award,
  CreditCard,
  Bell,
  HelpCircle,
  BookOpen,
} from 'lucide-react';

export interface StudentNavigationItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
  status?: 'ACTIVE' | 'PENDING';
}

export const STUDENT_NAVIGATION_ITEMS: StudentNavigationItem[] = [
  {
    name: 'Dashboard',
    href: '/student/dashboard',
    icon: LayoutDashboard,
    status: 'ACTIVE',
  },
  {
    name: 'My Profile',
    href: '/student/profile',
    icon: User,
    status: 'ACTIVE',
  },
  {
    name: 'My Courses & Batches',
    href: '/student/courses',
    icon: GraduationCap,
    status: 'ACTIVE',
  },
  {
    name: 'Class Timetable',
    href: '/student/timetable',
    icon: Calendar,
    badge: 'Notice',
    status: 'ACTIVE',
  },
  {
    name: 'Attendance',
    href: '/student/attendance',
    icon: ClipboardCheck,
    status: 'ACTIVE',
  },
  {
    name: 'Assignments',
    href: '/student/assignments',
    icon: FileText,
    status: 'ACTIVE',
  },
  {
    name: 'Study Materials',
    href: '/student/materials',
    icon: BookOpen,
    status: 'ACTIVE',
  },
  {
    name: 'Documents & KYC',
    href: '/student/documents',
    icon: FolderArchive,
    status: 'ACTIVE',
  },
  {
    name: 'Exams & Results',
    href: '/student/exams',
    icon: Award,
    status: 'ACTIVE',
  },
  {
    name: 'Fees & Invoices',
    href: '/student/finances',
    icon: CreditCard,
    status: 'ACTIVE',
  },
  {
    name: 'Notifications & Support',
    href: '/student/notifications',
    icon: Bell,
    status: 'ACTIVE',
  },
];
