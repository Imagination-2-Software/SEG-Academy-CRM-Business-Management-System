import {
  LayoutDashboard,
  Layers,
  CalendarCheck2,
  BookOpen,
  FileText,
  ClipboardList,
  TrendingUp,
  Megaphone,
  Award,
} from 'lucide-react';

export const FACULTY_NAVIGATION_ITEMS = [
  { name: 'Dashboard', href: '/faculty/dashboard', icon: LayoutDashboard },
  { name: 'My Batches', href: '/faculty/batches', icon: Layers },
  { name: 'Attendance', href: '/faculty/attendance', icon: CalendarCheck2 },
  { name: 'Lecture Records', href: '/faculty/lectures', icon: BookOpen },
  { name: 'Study Materials', href: '/faculty/materials', icon: FileText },
  { name: 'Assignments', href: '/faculty/assignments', icon: ClipboardList },
  { name: 'Exams', href: '/faculty/exams', icon: Award },
  { name: 'Student Progress', href: '/faculty/progress', icon: TrendingUp },
  { name: 'Announcements', href: '/faculty/announcements', icon: Megaphone },
];
