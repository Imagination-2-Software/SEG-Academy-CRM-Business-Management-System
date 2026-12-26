'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout';
import { HrAccountRequestsPanel } from '@/components/admin/hr-account-requests-panel';
import { useAuth } from '@/lib/auth';
import { apiClient } from '@/lib/api';
import {
  GraduationCap,
  Users,
  Receipt,
  BookOpen,
  TrendingUp,
  AlertCircle,
  FileCheck2,
  CalendarCheck,
  ChevronRight,
} from 'lucide-react';

interface DashboardStats {
  activeEnrolments: number;
  activeBatches: number;
  reconciledRevenue: number;
  totalEmployees: number;
  pendingInvoices: number;
  upcomingCohorts: number;
  pendingKyc: number;
  capacityAvg: number;
}

export default function DashboardPage() {
  const { user, hasRole, hasPermission } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    activeEnrolments: 0,
    activeBatches: 0,
    reconciledRevenue: 0,
    totalEmployees: 0,
    pendingInvoices: 0,
    upcomingCohorts: 0,
    pendingKyc: 0,
    capacityAvg: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadOperationalMetrics() {
      try {
        const res: any = await apiClient.get('/dashboard/overview');
        if (res?.data) {
          const d = res.data;
          setStats({
            activeEnrolments: Number(d.activeEnrolments) || 0,
            activeBatches: Number(d.activeBatches) || 0,
            reconciledRevenue: Number(d.reconciledRevenue) || 0,
            totalEmployees: Number(d.totalEmployees) || 0,
            pendingInvoices: Number(d.pendingInvoices) || 0,
            upcomingCohorts: Number(d.upcomingCohorts) || 0,
            pendingKyc: Number(d.pendingKyc) || 0,
            capacityAvg: Number(d.capacityAvg) || 0,
          });
        }
      } catch (err) {
        // Fallback to verified 0 counts on initial blank production database or network failure
        console.error('Failed to load operational overview metrics:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadOperationalMetrics();
  }, []);

  const formatCurrency = (val: number) => {
    if (val === 0) return '₹0';
    if (val >= 100000) {
      return `₹${(val / 100000).toFixed(1)}L`;
    }
    return `₹${val.toLocaleString('en-IN')}`;
  };

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']}>
      <div className="space-y-5 max-w-7xl mx-auto">
        {/* Institutional Header Bar */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-border">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              Operational Overview
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {user?.fullName || 'Administrator'}
              {user?.role?.name ? ` · ${user.role.name}` : user?.role?.code ? ` · ${user.role.code}` : ' · Staff'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Live Operations
            </span>
          </div>
        </div>

        {/* Unified 4-Column ERP KPI Strip */}
        <section aria-label="Key Performance Indicators" className="rounded-md border border-border bg-card">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
            <Link
              href="/students"
              className="group block p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Active Enrolments</span>
                <GraduationCap className="h-4 w-4 text-[#55225c]" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-tabular tracking-tight text-foreground">
                {isLoading ? '—' : stats.activeEnrolments}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Total registered students
              </div>
            </Link>

            <Link
              href="/batches"
              className="group block p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Active Batches</span>
                <BookOpen className="h-4 w-4 text-[#f37032]" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-tabular tracking-tight text-foreground">
                {isLoading ? '—' : stats.activeBatches}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {isLoading ? 'Loading capacity...' : stats.activeBatches > 0 ? `Avg capacity ${stats.capacityAvg}%` : 'Active cohort sessions'}
              </div>
            </Link>

            <Link
              href="/invoices"
              className="group block p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Reconciled Revenue</span>
                <Receipt className="h-4 w-4 text-[#fbb019]" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-tabular tracking-tight text-foreground">
                {isLoading ? '—' : formatCurrency(stats.reconciledRevenue)}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Settled tax payments
              </div>
            </Link>

            <Link
              href="/employees"
              className="group block p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Staff & Faculty</span>
                <Users className="h-4 w-4 text-[#55225c]" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-tabular tracking-tight text-foreground">
                {isLoading ? '—' : stats.totalEmployees}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Internal staff members
              </div>
            </Link>
          </div>
        </section>

        {/* Operational Split: Workflows & Approvals (Left 2 cols) + Action Queue & Alerts (Right 1 col) */}
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-5">
            {/* Structured Operational Workflows */}
            <section className="rounded-md border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Operational Workflows
                </h2>
                <span className="text-[11px] text-muted-foreground">Direct module actions</span>
              </div>

              <div className="divide-y divide-border">
                {(hasPermission('students:create') || hasPermission('students:write')) && (
                  <Link
                    href="/students/register"
                    className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GraduationCap className="h-4 w-4 text-[#55225c] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground group-hover:text-[#55225c]">
                          Register New Student
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          Onboard applicant, generate student code, and collect KYC documents
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground" />
                  </Link>
                )}

                {(hasPermission('invoices:create') || hasPermission('invoices:write')) && (
                  <Link
                    href="/invoices/create"
                    className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Receipt className="h-4 w-4 text-[#fbb019] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground group-hover:text-[#55225c]">
                          Generate Invoice
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          Bill enrolled students with course line-items and tax calculation
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground" />
                  </Link>
                )}

                {(hasPermission('batches:create') || hasPermission('batches:write')) && (
                  <Link
                    href="/batches/create"
                    className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BookOpen className="h-4 w-4 text-[#f37032] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground group-hover:text-[#55225c]">
                          Schedule Batch Cohort
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          Configure capacity limits, curriculum, and semester intake dates
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground" />
                  </Link>
                )}

                {(hasRole(['FOUNDER_SUPER_ADMIN', 'ADMIN']) || hasPermission('users:create')) && (
                  <Link
                    href="/employees/create"
                    className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Users className="h-4 w-4 text-[#55225c] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground group-hover:text-[#55225c]">
                          Onboard Staff / Faculty
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          Create employee record and assign to departmental team
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground" />
                  </Link>
                )}

                <Link
                  href="/tasks"
                  className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCheck2 className="h-4 w-4 text-[#55225c] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground group-hover:text-[#55225c]">
                        Operational Tasks & Reviews
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        View assigned duties, track deliverables, and manage curriculum reviews
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground" />
                </Link>
              </div>
            </section>

            {/* Admin-only HR Account Requests Panel */}
            <HrAccountRequestsPanel />
          </div>

          {/* Action Queue & Schedules (Right 1 col) */}
          <div className="space-y-5">
            <section className="rounded-md border border-border bg-card">
              <div className="border-b border-border px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Action Queue & Alerts
                </h2>
              </div>

              <div className="divide-y divide-border">
                <Link
                  href="/invoices"
                  className="group flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted/40"
                >
                  <span className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground">
                    <AlertCircle className="h-3.5 w-3.5 text-[#f37032] shrink-0" />
                    Pending Invoices
                  </span>
                  <span className="font-semibold font-tabular text-foreground flex items-center gap-1">
                    {isLoading ? '—' : `${stats.pendingInvoices} Due`}
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                </Link>

                <Link
                  href="/students"
                  className="group flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted/40"
                >
                  <span className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#55225c] shrink-0" />
                    Pending KYC Reviews
                  </span>
                  <span className="font-semibold font-tabular text-foreground flex items-center gap-1">
                    {isLoading ? '—' : `${stats.pendingKyc} Verifications`}
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                </Link>

                <Link
                  href="/batches"
                  className="group flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted/40"
                >
                  <span className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground">
                    <CalendarCheck className="h-3.5 w-3.5 text-[#55225c] shrink-0" />
                    Upcoming Cohort Starts
                  </span>
                  <span className="font-semibold font-tabular text-foreground flex items-center gap-1">
                    {isLoading ? '—' : `${stats.upcomingCohorts} upcoming`}
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                </Link>

                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <TrendingUp className="h-3.5 w-3.5 text-[#fbb019] shrink-0" />
                    Batch Capacity Avg
                  </span>
                  <span className="font-semibold font-tabular text-foreground">
                    {isLoading ? '—' : stats.activeBatches > 0 ? `${stats.capacityAvg}%` : 'N/A'}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
