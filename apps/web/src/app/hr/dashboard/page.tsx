'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrDashboardMetrics } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Users,
  Briefcase,
  GraduationCap,
  Building2,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  Clock,
  CalendarCheck2,
  AlertCircle,
  FileText,
} from 'lucide-react';

export default function HrDashboardPage() {
  const [data, setData] = useState<HrDashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const res = await hrApiService.getDashboard();
        setData(res);
      } catch (err: any) {
        setError(err.message || 'Failed to load HR dashboard overview data.');
      } finally {
        setIsLoading(false);
      }
    }
    loadMetrics();
  }, []);

  return (
    <HrShell>
      <div className="space-y-6">
        {/* Header with Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              HR Operations & People Management
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Workforce distribution, headcount statistics, recruitment overview, and pending personnel actions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/employees/create">
              <Button size="sm" className="bg-seg-plum hover:bg-seg-plum-hover text-white text-xs h-8">
                <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                Add Employee
              </Button>
            </Link>
            <Link href="/employees">
              <Button size="sm" variant="outline" className="text-xs h-8">
                <Users className="h-3.5 w-3.5 mr-1.5" />
                Staff Directory
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Core Headcount Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Total Headcount</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.headcount?.total ?? 0}
                </h3>
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">
                  {data?.headcount?.active ?? 0} Active Staff
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-seg-plum/10 text-seg-plum flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Full-Time Staff</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.headcount?.fullTime ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Regular payroll</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-seg-orange/10 text-seg-orange flex items-center justify-center">
                <Briefcase className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Interns & Trainees</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.headcount?.intern ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Mentored cohorts</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <GraduationCap className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Departments</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.departments?.length ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Active operational units</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Building2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 2. Department Breakdown & Employment Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Department Staffing */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="border border-border/80">
              <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold text-foreground">Departmental Staffing Overview</CardTitle>
                <Link href="/departments" className="text-xs text-seg-plum hover:underline flex items-center gap-1">
                  Manage Departments <ArrowRight className="h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent className="pt-4">
                {isLoading ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">Loading departments...</div>
                ) : data?.departments && data.departments.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.departments.map((dept) => (
                      <div
                        key={dept.id}
                        className="rounded-lg border border-border/60 bg-muted/20 p-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{dept.name}</p>
                          <span className="text-[10px] font-mono text-muted-foreground">{dept.code}</span>
                        </div>
                        <span className="rounded-full bg-seg-plum/10 text-seg-plum px-2.5 py-0.5 text-xs font-bold">
                          {dept.employeeCount} Staff
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-muted-foreground">No departments registered.</div>
                )}
              </CardContent>
            </Card>

            {/* Recent Onboarding & Joiners */}
            <Card className="border border-border/80">
              <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold text-foreground">Recent Staff Onboarding</CardTitle>
                <Link href="/employees" className="text-xs text-seg-plum hover:underline flex items-center gap-1">
                  View Full Directory <ArrowRight className="h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent className="pt-4">
                {isLoading ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">Loading recent joiners...</div>
                ) : data?.recentJoiners && data.recentJoiners.length > 0 ? (
                  <div className="divide-y divide-border/60">
                    {data.recentJoiners.map((emp) => (
                      <div key={emp.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                            {emp.fullName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">{emp.fullName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {emp.jobTitle} • {emp.department || 'General'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="rounded-full bg-muted text-muted-foreground px-2 py-0.5 text-[10px] font-mono">
                            {emp.employeeCode}
                          </span>
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            Joined {new Date(emp.joinDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-muted-foreground">No staff joiners recorded.</div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Module Status & Quick Actions */}
          <div className="space-y-4">
            <Card className="border border-border/80">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-sm font-bold text-foreground">HR Infrastructure Status</CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Employee Directory</span>
                  <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" /> Live
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Department Structures</span>
                  <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" /> Live
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Staff Attendance Tracking</span>
                  <span className="rounded-full bg-amber-500/10 text-amber-600 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Notice
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Leave Approval Workflows</span>
                  <span className="rounded-full bg-amber-500/10 text-amber-600 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <CalendarCheck2 className="h-3 w-3" /> Notice
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Payroll & Disbursement</span>
                  <span className="rounded-full bg-amber-500/10 text-amber-600 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Notice
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Operational Guide Card */}
            <Card className="border border-border/80 bg-seg-plum/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold text-foreground">HR Management Policy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-[11px] text-muted-foreground leading-relaxed">
                <p>
                  All faculty, general staff, and interns are governed under unified organizational policies.
                </p>
                <p>
                  New staff profiles must be assigned an official department, job designation, and employment classification upon onboarding.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </HrShell>
  );
}
