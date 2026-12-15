'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { ApiClientError } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  BookOpen,
} from 'lucide-react';

interface ExamItem {
  id: string;
  title: string;
  examCode: string;
  examDate: string;
  startTime: string;
  durationMinutes: number;
  maxMarks: number;
  passingMarks: number;
  roomNumber: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  course?: { id: string; code: string; title: string } | null;
  batch?: { id: string; batchCode: string; name: string } | null;
}

interface ExamResultItem {
  id: string;
  examId: string;
  marksObtained: number;
  percentage: number;
  letterGrade: string;
  status: 'PASSED' | 'FAILED' | 'ABSENT';
  remarks?: string | null;
  evaluatedAt: string;
  exam?: {
    id: string;
    title: string;
    examCode: string;
    examDate: string;
    maxMarks: number;
    passingMarks: number;
    course?: { code: string; title: string } | null;
    batch?: { batchCode: string; name: string } | null;
  } | null;
}

interface ExamsResponse {
  status: string;
  summary?: {
    totalExams: number;
    upcomingExams: number;
    completedExams: number;
    resultsPublished: number;
  };
  exams: ExamItem[];
  results: ExamResultItem[];
}

export default function StudentExamsPage() {
  const [data, setData] = useState<ExamsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadExams = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await studentApiService.getExams();
      setData(res);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to load examination schedules and results. Please try again.');
      }
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const summary = data?.summary;
  const exams = data?.exams || [];
  const results = data?.results || [];
  const upcomingExams = exams.filter((e) => e.status === 'SCHEDULED' || e.status === 'IN_PROGRESS');
  const completedExams = exams.filter((e) => e.status === 'COMPLETED');

  const getExamStatusBadge = (status: ExamItem['status']) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge variant="success">Completed</Badge>;
      case 'IN_PROGRESS':
        return <Badge variant="warning">In Progress</Badge>;
      default:
        return <Badge variant="secondary">Scheduled</Badge>;
    }
  };

  const getResultStatusBadge = (status: ExamResultItem['status']) => {
    switch (status) {
      case 'PASSED':
        return <Badge variant="success">Passed</Badge>;
      case 'FAILED':
        return <Badge variant="destructive">Failed</Badge>;
      case 'ABSENT':
        return <Badge variant="warning">Absent</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Exams &amp; Results
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            View scheduled assessments, exam timings, and your published grades.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Exams</CardTitle>
              <BookOpen className="h-4 w-4 text-seg-plum" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : summary?.totalExams ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Upcoming</CardTitle>
              <Calendar className="h-4 w-4 text-seg-orange" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : summary?.upcomingExams ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Completed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {isLoading ? '...' : summary?.completedExams ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Results Published</CardTitle>
              <Award className="h-4 w-4 text-seg-plum" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : summary?.resultsPublished ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadExams}>
              Retry
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-border/60 bg-card p-8 text-xs text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-seg-plum" />
            Loading examination schedules and results...
          </div>
        ) : (
          <>
            {/* Upcoming Exams */}
            <Card className="border-border/70">
              <CardHeader className="border-b border-border/60 bg-muted/20 py-3.5">
                <CardTitle className="text-sm font-semibold">
                  Upcoming Exams ({upcomingExams.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {upcomingExams.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    No upcoming examinations scheduled for your enrolled cohorts.
                  </div>
                ) : (
                  <div className="divide-y divide-border/60">
                    {upcomingExams.map((exam) => (
                      <div key={exam.id} className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-seg-plum">
                              {exam.examCode}
                            </span>
                            <span className="text-xs font-bold text-foreground">{exam.title}</span>
                            {getExamStatusBadge(exam.status)}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {exam.course ? `${exam.course.code} — ${exam.course.title}` : ''}
                            {exam.batch ? ` • ${exam.batch.name} (${exam.batch.batchCode})` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {new Date(exam.examDate).toLocaleDateString()} at {exam.startTime}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {exam.durationMinutes} mins
                          </span>
                          <span>Max: {exam.maxMarks}</span>
                          <span>Room: {exam.roomNumber}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Completed Exams */}
            {completedExams.length > 0 && (
              <Card className="border-border/70">
                <CardHeader className="border-b border-border/60 bg-muted/20 py-3.5">
                  <CardTitle className="text-sm font-semibold">
                    Completed Exams ({completedExams.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0 divide-y divide-border/60">
                  {completedExams.map((exam) => (
                    <div key={exam.id} className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                            {exam.examCode}
                          </span>
                          <span className="text-xs font-bold text-foreground">{exam.title}</span>
                          {getExamStatusBadge(exam.status)}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {exam.course ? `${exam.course.code} — ${exam.course.title}` : ''}
                          {exam.batch ? ` • ${exam.batch.name}` : ''}
                        </p>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(exam.examDate).toLocaleDateString()} • Max Marks: {exam.maxMarks}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Published Results */}
            <Card className="border-border/70 overflow-hidden">
              <CardHeader className="border-b border-border/60 bg-muted/20 py-3.5">
                <CardTitle className="text-sm font-semibold">
                  Published Results ({results.length})
                </CardTitle>
              </CardHeader>
              {results.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  No examination results published yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/70 bg-muted/30 uppercase text-[11px] font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3">Exam</th>
                        <th className="px-5 py-3">Marks</th>
                        <th className="px-5 py-3">Percentage</th>
                        <th className="px-5 py-3">Grade</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {results.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/20">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-foreground">
                              {r.exam?.title || 'Assessment'}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {r.exam?.examCode}
                              {r.exam?.course ? ` • ${r.exam.course.code}` : ''}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-medium">
                            {r.marksObtained} / {r.exam?.maxMarks ?? '—'}
                          </td>
                          <td className="px-5 py-3.5">{r.percentage}%</td>
                          <td className="px-5 py-3.5 font-bold text-seg-plum">{r.letterGrade}</td>
                          <td className="px-5 py-3.5">{getResultStatusBadge(r.status)}</td>
                          <td className="px-5 py-3.5 text-muted-foreground">{r.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </StudentShell>
  );
}
