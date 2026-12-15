'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService, EmployeeDashboardData } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  CheckSquare,
  BookOpen,
  Users2,
  CalendarCheck2,
  Clock,
  ArrowRight,
  Briefcase,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';

export default function EmployeeDashboardPage() {
  const [data, setData] = useState<EmployeeDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const result = await employeeApiService.getDashboard();
        setData(result);
      } catch (err: any) {
        setError(err?.message || 'Failed to load employee metrics.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const isFaculty =
    data?.employee.employmentType === 'FACULTY_TRAINER' ||
    data?.academicSummary.instructedBatchesCount! > 0;

  return (
    <EmployeeShell>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-xl border border-seg-plum/20 bg-gradient-to-r from-seg-plum/10 via-background to-seg-orange/10 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Staff Workstation: {data?.employee.jobTitle || 'Employee'}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Employee Code: <span className="font-mono font-semibold text-foreground">{data?.employee.employeeCode || '...'}</span> •{' '}
                {data?.employee.department ? `${data.employee.department} • ` : ''}
                {data?.employee.employmentType}
              </p>
            </div>
            <Link href="/employee/tasks">
              <Button size="sm" className="bg-seg-plum hover:bg-seg-plum/90 text-white">
                View Assigned Tasks <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* KPI Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Assigned Tasks</CardTitle>
              <CheckSquare className="h-4 w-4 text-seg-plum" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : data?.tasksSummary.totalAssigned ?? 0}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                {data?.tasksSummary.inProgressCount ?? 0} in progress, {data?.tasksSummary.pendingCount ?? 0} todo
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Completed Tasks</CardTitle>
              <CalendarCheck2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : data?.tasksSummary.completedCount ?? 0}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">Deliverables completed</p>
            </CardContent>
          </Card>

          {isFaculty ? (
            <>
              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">Instructed Batches</CardTitle>
                  <BookOpen className="h-4 w-4 text-seg-orange" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-foreground">
                    {isLoading ? '...' : data?.academicSummary.instructedBatchesCount ?? 0}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Active assigned cohorts</p>
                </CardContent>
              </Card>

              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">Assigned Students</CardTitle>
                  <Users2 className="h-4 w-4 text-sky-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-foreground">
                    {isLoading ? '...' : data?.academicSummary.assignedStudentsCount ?? 0}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Students enrolled in your batches</p>
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">Leave Balances</CardTitle>
                  <Clock className="h-4 w-4 text-seg-orange" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-foreground">25 Days</div>
                  <p className="text-[11px] text-muted-foreground mt-1">Casual, sick, and academic allowances</p>
                </CardContent>
              </Card>

              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">Reporting Manager</CardTitle>
                  <Briefcase className="h-4 w-4 text-sky-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-sm font-semibold text-foreground truncate mt-1">
                    {data?.employee.managerName || 'Direct Department Head'}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1.5">Operational supervisor</p>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Intern Details Card (if user is an Intern) */}
        {data?.internDetails && (
          <Card className="border border-sky-500/30 bg-sky-500/5 p-4">
            <div className="flex items-start gap-3">
              <GraduationCap className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <h4 className="font-bold text-foreground">Internship Program Details</h4>
                <p className="text-muted-foreground">
                  Institution: <strong className="text-foreground">{data.internDetails.collegeName || 'Affiliated College'}</strong> • Degree: {data.internDetails.academicDegree || 'Undergraduate/Graduate'}
                </p>
                <p className="text-muted-foreground">
                  Mentor: <strong className="text-foreground">{data.internDetails.mentorName || 'Assigned Staff Mentor'}</strong> • Status: {data.internDetails.status}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Quick Operations Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/employee/tasks" className="block">
            <Card className="border border-border/80 p-4 hover:border-seg-plum/50 transition-colors">
              <CheckSquare className="h-5 w-5 text-seg-plum mb-2" />
              <h3 className="text-xs font-bold text-foreground">Personal Task Board</h3>
              <p className="text-[11px] text-muted-foreground mt-1">Review deadlines, deliverable priorities, and advance workflow stages.</p>
            </Card>
          </Link>

          <Link href="/employee/leaves" className="block">
            <Card className="border border-border/80 p-4 hover:border-seg-plum/50 transition-colors">
              <CalendarCheck2 className="h-5 w-5 text-emerald-600 mb-2" />
              <h3 className="text-xs font-bold text-foreground">Apply for Leave</h3>
              <p className="text-[11px] text-muted-foreground mt-1">Submit casual, medical, or academic leave requests for department approval.</p>
            </Card>
          </Link>

          <Link href="/employee/profile" className="block">
            <Card className="border border-border/80 p-4 hover:border-seg-plum/50 transition-colors">
              <Briefcase className="h-5 w-5 text-seg-orange mb-2" />
              <h3 className="text-xs font-bold text-foreground">My Staff Profile</h3>
              <p className="text-[11px] text-muted-foreground mt-1">View organizational hierarchy, department designation, and staff paperwork.</p>
            </Card>
          </Link>
        </div>
      </div>
    </EmployeeShell>
  );
}
