'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService, FacultyDashboardData } from '@/lib/api/faculty';
import { useAuth } from '@/lib/auth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Layers,
  Users,
  Calendar,
  ClipboardList,
  AlertCircle,
  ArrowRight,
  Clock,
  BookOpen,
  FileText,
} from 'lucide-react';

export default function FacultyDashboardPage() {
  const { user } = useAuth();
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [data, setData] = useState<FacultyDashboardData | null>(null);
  const [isBatchesLoading, setIsBatchesLoading] = useState(true);
  const [isMetricsLoading, setIsMetricsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    facultyApiService
      .getMyBatches()
      .then((res) => setBatches(res || []))
      .catch((err: any) => setError(err?.message || 'Failed to load assigned batches.'))
      .finally(() => setIsBatchesLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedBatchId) {
      setData(null);
      return;
    }
    setData(null);
    setIsMetricsLoading(true);
    setError(null);
    facultyApiService
      .getDashboard(selectedBatchId)
      .then(setData)
      .catch((err: any) => setError(err?.message || 'Failed to load batch dashboard.'))
      .finally(() => setIsMetricsLoading(false));
  }, [selectedBatchId]);

  return (
    <FacultyShell>
      <div className="space-y-5">
        {/* Welcome & Compact Batch Selector */}
        <div className="rounded-xl border border-seg-plum/20 bg-gradient-to-r from-seg-plum/10 via-card to-seg-orange/10 p-5 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Welcome back, {user?.fullName || 'Faculty'}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {batches.length} assigned {batches.length === 1 ? 'batch' : 'batches'} • Select a batch to inspect attendance, course progress, and activities.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                disabled={isBatchesLoading}
                className="h-9 w-full sm:w-64 rounded-lg border border-seg-plum/30 bg-background px-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-seg-plum/30"
              >
                <option value="">
                  {isBatchesLoading
                    ? 'Loading assigned batches...'
                    : batches.length === 0
                      ? 'No batches assigned'
                      : 'Select Assigned Batch...'}
                </option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.batchCode})
                  </option>
                ))}
              </select>
              <Link href="/faculty/attendance">
                <Button size="sm" className="w-full sm:w-auto h-9 bg-seg-plum hover:bg-seg-plum/90 text-white text-xs">
                  Mark Attendance <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Assigned Batches Cards */}
        {!isBatchesLoading && batches.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your Assigned Batches
              </h2>
              <Link href="/faculty/batches" className="text-xs font-medium text-seg-plum hover:underline">
                View All
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {batches.map((b) => {
                const isSelected = selectedBatchId === b.id;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBatchId(b.id)}
                    className={`rounded-xl border p-4 shadow-xs transition-all cursor-pointer ${
                      isSelected
                        ? 'border-seg-plum bg-seg-plum/5 ring-1 ring-seg-plum/30'
                        : 'border-border/80 bg-card hover:border-seg-plum/40 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{b.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {b.course?.title || 'Course'} • <span className="font-mono">{b.batchCode}</span>
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">{b.status}</Badge>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-seg-plum" />
                        {b.enrolments?.length ?? b._count?.enrolments ?? 0} Students
                      </span>
                      <div className="flex items-center gap-2">
                        <Link href="/faculty/lectures" onClick={(e) => e.stopPropagation()} className="hover:text-seg-plum">
                          Lectures
                        </Link>
                        <span>•</span>
                        <Link href="/faculty/materials" onClick={(e) => e.stopPropagation()} className="hover:text-seg-plum">
                          Materials
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!selectedBatchId ? (
          <Card className="border border-dashed border-border/90 bg-card/60 shadow-none">
            <CardContent className="p-6 text-center space-y-1">
              <Layers className="h-6 w-6 text-seg-plum/60 mx-auto" />
              <p className="text-xs font-medium text-foreground">No batch selected</p>
              <p className="text-[11px] text-muted-foreground">
                Click any assigned batch card above or use the dropdown to view attendance, course progress, and activities.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Link href="/faculty/batches" className="block cursor-pointer">
                <Card className="border border-border/80 shadow-xs transition-all hover:border-seg-plum/50 hover:shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-4 px-4">
                    <CardTitle className="text-[11px] font-medium text-muted-foreground">Selected Batch</CardTitle>
                    <Layers className="h-4 w-4 text-seg-plum" />
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="text-sm font-bold truncate">
                      {isMetricsLoading ? '...' : data?.selectedBatch ? `${data.selectedBatch.name} (${data.selectedBatch.batchCode})` : '—'}
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/faculty/batches" className="block cursor-pointer">
                <Card className="border border-border/80 shadow-xs transition-all hover:border-seg-plum/50 hover:shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-4 px-4">
                    <CardTitle className="text-[11px] font-medium text-muted-foreground">Enrolled Students</CardTitle>
                    <Users className="h-4 w-4 text-seg-plum" />
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="text-xl font-bold">{isMetricsLoading ? '...' : data?.totalStudents ?? 0}</div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/faculty/attendance" className="block cursor-pointer">
                <Card className="border border-border/80 shadow-xs transition-all hover:border-seg-orange/50 hover:shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-4 px-4">
                    <CardTitle className="text-[11px] font-medium text-muted-foreground">Today&apos;s Classes</CardTitle>
                    <Calendar className="h-4 w-4 text-seg-orange" />
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="text-xl font-bold">{isMetricsLoading ? '...' : data?.todaysClasses?.length ?? 0}</div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/faculty/assignments" className="block cursor-pointer">
                <Card className="border border-border/80 shadow-xs transition-all hover:border-seg-orange/50 hover:shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-4 px-4">
                    <CardTitle className="text-[11px] font-medium text-muted-foreground">Pending Reviews</CardTitle>
                    <ClipboardList className="h-4 w-4 text-seg-orange" />
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="text-xl font-bold">{isMetricsLoading ? '...' : data?.pendingReviewsCount ?? 0}</div>
                  </CardContent>
                </Card>
              </Link>
            </div>

            {/* Course Plan Progress */}
            <Card className="border border-border/80 shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold">Course Plan Progress</CardTitle>
                <span className="text-xs font-bold text-seg-plum">
                  {isMetricsLoading ? '...' : `${data?.coursePlanProgress?.progressPercentage ?? 0}%`}
                </span>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-seg-plum transition-all"
                    style={{ width: `${data?.coursePlanProgress?.progressPercentage ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {data?.coursePlanProgress?.completedDays ?? 0} of {data?.coursePlanProgress?.totalDays ?? 0} planned days completed for this batch.
                </p>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Clock className="h-4 w-4 text-seg-plum" /> Today&apos;s Classes &amp; Attendance
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-4 text-xs bg-muted/40 p-2.5 rounded-lg">
                    <span>Present: <strong className="text-emerald-600">{data?.todaysAttendanceSummary?.PRESENT ?? 0}</strong></span>
                    <span>Late: <strong className="text-amber-600">{data?.todaysAttendanceSummary?.LATE ?? 0}</strong></span>
                    <span>Absent: <strong className="text-destructive">{data?.todaysAttendanceSummary?.ABSENT ?? 0}</strong></span>
                  </div>
                  {isMetricsLoading ? (
                    <p className="text-xs text-muted-foreground">Loading classes...</p>
                  ) : !data?.todaysClasses?.length ? (
                    <p className="text-xs text-muted-foreground">No classes scheduled for today in this batch.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.todaysClasses.map((cls: any) => (
                        <Link
                          key={cls.id}
                          href="/faculty/attendance"
                          className="flex items-center justify-between rounded-lg border p-2.5 text-xs transition-colors hover:border-seg-plum/50 hover:bg-muted/40 cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold">{cls.batch?.name} ({cls.batch?.batchCode})</p>
                            <p className="text-muted-foreground">{cls.course?.title} • {cls.roomNumber || 'Online'}</p>
                          </div>
                          <span className="font-mono font-medium text-seg-plum">{cls.startTime} – {cls.endTime}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-seg-plum" /> Recent Academic Activities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {isMetricsLoading ? (
                    <p className="text-xs text-muted-foreground">Loading activities...</p>
                  ) : !data?.recentActivities?.length ? (
                    <p className="text-xs text-muted-foreground">No recent lecture records logged for this batch.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.recentActivities.map((act: any) => (
                        <Link
                          key={act.id}
                          href="/faculty/lectures"
                          className="flex items-center justify-between rounded-lg border p-2.5 text-xs transition-colors hover:border-seg-plum/50 hover:bg-muted/40 cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold">{act.topic}</p>
                            <p className="text-muted-foreground">{act.batch?.name} • {act.moduleName || 'General'}</p>
                          </div>
                          <span className="text-muted-foreground">{new Date(act.date).toLocaleDateString()}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </FacultyShell>
  );
}
