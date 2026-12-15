'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrReportsResponse } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  BarChart3,
  Users,
  Building2,
  Briefcase,
  GraduationCap,
  ArrowRight,
  AlertCircle,
  PieChart,
} from 'lucide-react';

export default function HrReportsPage() {
  const [data, setData] = useState<HrReportsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await hrApiService.getReports();
        setData(res);
      } catch (err: any) {
        setError(err.message || 'Failed to load HR reports and analytics.');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <HrShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              HR Reports & Workforce Analytics
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Real-time headcount ratios, department staffing distribution, and employment classification metrics.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/hr/dashboard">
              <Button size="sm" variant="outline" className="text-xs h-8">
                <BarChart3 className="h-3.5 w-3.5 mr-1.5" />
                HR Dashboard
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

        {/* Headcount Breakdown Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Total Workforce</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.headcount.total ?? 0}
                </h3>
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">
                  {data?.headcount.active ?? 0} Active Staff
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
                  {isLoading ? '...' : data?.headcount.fullTime ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Permanent payroll</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-seg-orange/10 text-seg-orange flex items-center justify-center">
                <Briefcase className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Interns / Trainees</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.headcount.intern ?? 0}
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
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Contract / Part-Time</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : (data?.headcount.contract ?? 0) + (data?.headcount.partTime ?? 0)}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Visiting faculty & contractors</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Building2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Analytics Distribution Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Departmental Allocation */}
          <Card className="border border-border/80">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-bold text-foreground">Departmental Headcount Allocation</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {isLoading ? (
                <div className="p-8 text-center text-xs text-muted-foreground">Loading department data...</div>
              ) : data?.departmentBreakdown && data.departmentBreakdown.length > 0 ? (
                <div className="space-y-3">
                  {data.departmentBreakdown.map((dept) => {
                    const total = data.headcount.total > 0 ? data.headcount.total : 1;
                    const pct = Math.round((dept.headcount / total) * 100);

                    return (
                      <div key={dept.departmentId} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">{dept.departmentName} ({dept.departmentCode})</span>
                          <span className="text-muted-foreground font-mono">{dept.headcount} Staff ({pct}%)</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-seg-plum rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-muted-foreground">No departments registered.</div>
              )}
            </CardContent>
          </Card>

          {/* Employment Type Distribution */}
          <Card className="border border-border/80">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-bold text-foreground">Employment Classification Ratios</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {isLoading ? (
                <div className="p-8 text-center text-xs text-muted-foreground">Loading classification data...</div>
              ) : data?.employmentTypeBreakdown && data.employmentTypeBreakdown.length > 0 ? (
                <div className="space-y-4">
                  {data.employmentTypeBreakdown.map((item) => (
                    <div key={item.type} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{item.type} Staff</span>
                        <span className="text-muted-foreground font-mono">
                          {item.count} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            item.type === 'Full-Time'
                              ? 'bg-seg-orange'
                              : item.type === 'Intern'
                              ? 'bg-blue-600'
                              : 'bg-emerald-600'
                          }`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-muted-foreground">No classification data recorded.</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </HrShell>
  );
}
