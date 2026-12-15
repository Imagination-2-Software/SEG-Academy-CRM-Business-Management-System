import {
  LayoutDashboard,
  Receipt,
  CreditCard,
  RotateCcw,
  FileDown,
  BarChart3,
  ArrowLeftRight,
} from 'lucide-react';

export interface FinanceNavigationItem {
  name: string;
  href: string;
  icon: any;
  badge?: string;
}

export const FINANCE_NAVIGATION_ITEMS: FinanceNavigationItem[] = [
  {
    name: 'Finance Dashboard',
    href: '/finance/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Invoices & Billing',
    href: '/finance/invoices',
    icon: Receipt,
  },
  {
    name: 'Payment Receipts',
    href: '/finance/payments',
    icon: CreditCard,
  },
  {
    name: 'Tuition Refunds',
    href: '/finance/refunds',
    icon: RotateCcw,
  },
  {
    name: 'Credit & Debit Notes',
    href: '/finance/credit-notes',
    icon: FileDown,
  },
  {
    name: 'Payroll Disbursements',
    href: '/finance/payroll',
    icon: ArrowLeftRight,
  },
  {
    name: 'Financial Reports',
    href: '/finance/reports',
    icon: BarChart3,
  },
];
