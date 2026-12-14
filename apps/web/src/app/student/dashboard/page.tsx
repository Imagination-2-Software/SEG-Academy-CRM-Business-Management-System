'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService, StudentDashboardData } from '@/lib/api/student-portal';
import { apiClient } from '@/lib/api/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  GraduationCap,
  CreditCard,
  FileText,
  Calendar,
  AlertCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Play,
  Video,
  X,
} from 'lucide-react';

export default function StudentDashboardPage() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [videos, setVideos] = useState<Array<{ id: string; title: string; publishedAt: string; thumbnailUrl: string }>>([]);
  const [showAllVideos, setShowAllVideos] = useState(false);
  const [activeVideo, setActiveVideo] = useState<{ id: string; title: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [result, videosRes] = await Promise.allSettled([
          studentApiService.getDashboard(),
          apiClient.get<{ videos: any[] }>('/student-portal/youtube-videos?page=1&limit=15'),
        ]);
        if (result.status === 'fulfilled') setData(result.value);
        if (videosRes.status === 'fulfilled' && videosRes.value?.data?.videos) {
          setVideos(videosRes.value.data.videos);
        }
      } catch (err: any) {
        setError(err?.message || 'Unable to load dashboard records.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-xl border border-seg-plum/20 bg-gradient-to-r from-seg-plum/10 via-background to-seg-orange/10 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Welcome back, {data?.student.fullName || 'Student'}!
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Student ID: <span className="font-mono font-semibold text-foreground">{data?.student.studentCode || '...'}</span> • Enrolled in {data?.academicSummary.activeBatchesCount || 0} active cohort(s)
              </p>
            </div>
            <Link href="/student/assignments">
              <Button size="sm" className="bg-seg-plum hover:bg-seg-plum/90 text-white">
                View Assignments <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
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

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Enrolled Batches</CardTitle>
              <GraduationCap className="h-4 w-4 text-seg-plum" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : data?.academicSummary.activeBatchesCount ?? 0}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">Active academic cohorts</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Pending Assignments</CardTitle>
              <FileText className="h-4 w-4 text-seg-orange" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : data?.academicSummary.pendingAssignmentsCount ?? 0}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">Awaiting solution submission</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Fee Balance</CardTitle>
              <CreditCard className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : `₹${(data?.financialSummary.outstandingBalance ?? 0).toLocaleString('en-IN')}`}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                {data?.financialSummary.pendingInvoicesCount ?? 0} pending invoice(s)
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Attendance Status</CardTitle>
              <Clock className="h-4 w-4 text-sky-600" />
            </CardHeader>
            <CardContent>
              <div className="text-sm font-semibold text-foreground flex items-center gap-1.5 mt-1">
                <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
                <span>Configuring Cohort</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">Official tracking pending schema setup</p>
            </CardContent>
          </Card>
        </div>

        {/* Enrolled Courses & Batches Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">Active Courses & Cohorts</h2>
              <Link href="/student/courses" className="text-xs text-seg-plum hover:underline">
                View all
              </Link>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground">Loading your courses...</div>
            ) : data?.enrolments && data.enrolments.length > 0 ? (
              <div className="space-y-3">
                {data.enrolments.map((enr) => (
                  <Card key={enr.id} className="border border-border/70 p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-seg-orange">
                          {enr.batch.course.code}
                        </span>
                        <h3 className="text-sm font-bold text-foreground">{enr.batch.course.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          Batch: <span className="font-medium text-foreground">{enr.batch.name}</span> ({enr.batch.batchCode})
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground pt-1">
                          <span>Start: {new Date(enr.batch.startDate).toLocaleDateString()}</span>
                          {enr.batch.instructorName && (
                            <span>Trainer: {enr.batch.instructorName}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-xs font-medium">
                          {enr.status}
                        </span>
                        <Link href="/student/courses">
                          <Button variant="outline" size="sm" className="text-xs">
                            Details
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border border-dashed border-border/80 p-8 text-center">
                <GraduationCap className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
                <p className="text-xs text-muted-foreground">No active course enrolments found for this account.</p>
              </Card>
            )}
          </div>

          {/* Quick Notice / Informational Sidebar */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-foreground">Academy Announcements</h2>
            <Card className="border border-border/70 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h4 className="text-xs font-semibold text-foreground">Student Portal Activated</h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    You have secure single-sign-on access to your learning materials, invoices, and deliverables.
                  </p>
                </div>
              </div>
              <div className="border-t border-border/60 pt-3 flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h4 className="text-xs font-semibold text-foreground">Weekly Schedules</h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Batch schedules and timetable links are published directly in your cohort timetable tab.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Latest Videos Section */}
      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
            <Video className="h-4 w-4 text-seg-plum" /> Latest Videos
          </h2>
          <Link href="/student/videos">
            <Button size="sm" variant="outline" className="text-xs h-8">
              View More
            </Button>
          </Link>
        </div>

        {activeVideo && (
          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between py-3">
              <CardTitle className="text-sm truncate">{activeVideo.title}</CardTitle>
              <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setActiveVideo(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${activeVideo.id}?autoplay=1`}
                  title={activeVideo.title}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </CardContent>
          </Card>
        )}

        {videos.length === 0 ? (
          <Card><CardContent className="p-4 text-xs text-muted-foreground">No videos available right now.</CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(showAllVideos ? videos : videos.slice(0, 3)).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveVideo({ id: v.id, title: v.title })}
                className="group text-left rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs hover:border-seg-plum/50 transition-all cursor-pointer"
              >
                <div className="relative aspect-video bg-muted overflow-hidden">
                  <img src={v.thumbnailUrl} alt={v.title} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-80 group-hover:opacity-100 transition-opacity">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-seg-plum text-white shadow">
                      <Play className="h-4 w-4 ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-3">
                  <p className="text-xs font-semibold line-clamp-2">{v.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {new Date(v.publishedAt).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
