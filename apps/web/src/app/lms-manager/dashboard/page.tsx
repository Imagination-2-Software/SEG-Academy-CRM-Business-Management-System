'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { apiClient } from '@/lib/api/client';
import {
  BookOpen,
  Users,
  GraduationCap,
  Layers,
  FileText,
  Video,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';

interface LmsManagerDashboardData {
  totalCourses: number;
  activeBatches: number;
  assignedFaculty: number;
  enrolledStudents: number;
  totalLmsModules: number;
  publishedMaterials: number;
  recordedLectures: number;
  pendingAssessments: number;
  completedStudentsCount: number;
  incompleteProgressStudentsCount: number;
  recentActivities: Array<{
    id: string;
    title: string;
    type: string;
    moduleTitle: string;
    chapterTitle: string;
    createdAt: string;
  }>;
}

interface BatchProgressSummary {
  batchId: string;
  batchCode: string;
  batchName: string;
  courseTitle: string;
  courseCode: string;
  totalStudents: number;
  averageProgressPercentage: number;
  completedStudents: number;
}

export default function LmsManagerDashboardPage() {
  const [data, setData] = useState<LmsManagerDashboardData | null>(null);
  const [progress, setProgress] = useState<BatchProgressSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [dashRes, progRes] = await Promise.all([
          apiClient.get<LmsManagerDashboardData>('/lms/manager/dashboard'),
          apiClient.get<BatchProgressSummary[]>('/lms/manager/progress'),
        ]);
        if (!active) return;
        setData(dashRes.data ?? null);
        setProgress(Array.isArray(progRes.data) ? progRes.data : []);
      } catch (err: any) {
        if (!active) return;
        setError(err?.message || 'Failed to load LMS Manager dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <ProtectedRoute allowedRoles={['LMS_MANAGER', 'ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#55225c]">
                LMS Manager Dashboard
              </h1>
              <p className="text-sm text-muted-foreground">
                Centralized academic operations, curriculum delivery, and student progress monitoring.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/academics/lms"
                className="inline-flex items-center gap-2 rounded-md bg-[#55225c] px-4 py-2 text-sm font-medium text-white hover:bg-[#441b4a]"
              >
                Manage LMS Curriculum
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Courses & Batches
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-[#55225c]" />
              <span className="ml-2 text-sm text-muted-foreground">Loading LMS metrics...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard icon={BookOpen} label="Active Courses" value={data?.totalCourses ?? 0} accent="#55225c" />
                <StatCard icon={Layers} label="Active Batches" value={data?.activeBatches ?? 0} accent="#f37032" />
                <StatCard icon={Users} label="Assigned Faculty" value={data?.assignedFaculty ?? 0} accent="#55225c" />
                <StatCard icon={GraduationCap} label="Enrolled Students" value={data?.enrolledStudents ?? 0} accent="#fbb019" />
                <StatCard icon={Layers} label="LMS Modules" value={data?.totalLmsModules ?? 0} accent="#55225c" />
                <StatCard icon={FileText} label="Published Materials" value={data?.publishedMaterials ?? 0} accent="#55225c" />
                <StatCard icon={Video} label="Recorded Lectures" value={data?.recordedLectures ?? 0} accent="#f37032" />
                <StatCard icon={ClipboardCheck} label="Draft Module Tests" value={data?.pendingAssessments ?? 0} accent="#fbb019" />
                <StatCard icon={CheckCircle2} label="Completed Modules" value={data?.completedStudentsCount ?? 0} accent="#16a34a" />
                <StatCard icon={AlertCircle} label="In-Progress Modules" value={data?.incompleteProgressStudentsCount ?? 0} accent="#f37032" />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-lg border bg-card p-5">
                  <h2 className="mb-4 text-base font-semibold text-[#55225c]">
                    Batch-Wise Learning Progress
                  </h2>
                  {progress.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No active batch progress records yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {progress.slice(0, 6).map((b) => (
                        <div key={b.batchId} className="rounded-md border p-3">
                          <div className="flex items-center justify-between text-sm font-medium">
                            <span>{b.batchName} ({b.batchCode})</span>
                            <span className="text-[#55225c]">{b.averageProgressPercentage}% avg</span>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {b.courseTitle} • {b.completedStudents}/{b.totalStudents} students completed
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-[#f37032] transition-all"
                              style={{ width: `${b.averageProgressPercentage}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border bg-card p-5">
                  <h2 className="mb-4 text-base font-semibold text-[#55225c]">
                    Recent LMS Content Activity
                  </h2>
                  {!data?.recentActivities?.length ? (
                    <p className="text-sm text-muted-foreground">No recent LMS uploads.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.recentActivities.map((act) => (
                        <div key={act.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                          <div>
                            <div className="font-medium">{act.title}</div>
                            <div className="text-xs text-muted-foreground">
                              {act.moduleTitle} / {act.chapterTitle}
                            </div>
                          </div>
                          <span className="rounded bg-[#55225c]/10 px-2 py-0.5 text-xs font-medium text-[#55225c]">
                            {act.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: any;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4" style={{ color: accent }} />
      </div>
      <div className="mt-2 text-2xl font-bold text-foreground">{value}</div>
    </div>
  );
}
