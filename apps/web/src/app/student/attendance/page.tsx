'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { ApiClientError } from '@/lib/api/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  Calendar,
} from 'lucide-react';

interface AttendanceRecord {
  id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  remarks?: string | null;
  batch?: {
    id: string;
    batchCode: string;
    name: string;
    course?: {
      id: string;
      code: string;
      title: string;
    } | null;
  } | null;
}

interface AttendanceResponse {
  status: string;
  summary?: {
    totalClasses: number;
    presentClasses: number;
    absentClasses: number;
    lateClasses: number;
    excusedClasses: number;
    attendancePercentage: number | null;
  };
  attendancePercentage: number | null;
  records: AttendanceRecord[];
}

export default function StudentAttendancePage() {
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAttendance = useCallback(async (start = startDate, end = endDate) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await studentApiService.getAttendance({
        startDate: start || undefined,
        endDate: end || undefined,
      });
      setData(res);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to load attendance records. Please try again.');
      }
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAttendance('', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadAttendance(startDate, endDate);
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    loadAttendance('', '');
  };

  const summary = data?.summary;
  const records = data?.records || [];

  const getStatusBadge = (status: AttendanceRecord['status']) => {
    switch (status) {
      case 'PRESENT':
        return <Badge variant="success">Present</Badge>;
      case 'ABSENT':
        return <Badge variant="destructive">Absent</Badge>;
      case 'LATE':
        return <Badge variant="warning">Late</Badge>;
      case 'EXCUSED':
        return <Badge variant="secondary">Excused</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Attendance Records
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Session attendance logs and attendance percentage across your enrolled cohorts.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Classes</CardTitle>
              <ClipboardCheck className="h-4 w-4 text-seg-plum" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? '...' : summary?.totalClasses ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Present</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {isLoading ? '...' : summary?.presentClasses ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Absent</CardTitle>
              <XCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                {isLoading ? '...' : summary?.absentClasses ?? 0}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader className="pb-1.5 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">Attendance %</CardTitle>
              <Clock className="h-4 w-4 text-seg-orange" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {isLoading
                  ? '...'
                  : summary?.attendancePercentage !== null && summary?.attendancePercentage !== undefined
                    ? `${summary.attendancePercentage}%`
                    : '—'}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Date Filter */}
        <form
          onSubmit={handleFilterSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-end rounded-xl border border-border/70 bg-card p-4"
        >
          <div className="space-y-1 flex-1">
            <label htmlFor="att-start" className="text-[11px] font-semibold text-muted-foreground uppercase">
              From Date
            </label>
            <Input
              id="att-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1 flex-1">
            <label htmlFor="att-end" className="text-[11px] font-semibold text-muted-foreground uppercase">
              To Date
            </label>
            <Input
              id="att-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" className="bg-seg-plum text-white hover:bg-seg-plum/90 h-9 text-xs">
              Apply
            </Button>
            {(startDate || endDate) && (
              <Button type="button" size="sm" variant="outline" onClick={handleClearFilters} className="h-9 text-xs">
                Clear
              </Button>
            )}
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => loadAttendance(startDate, endDate)}>
              Retry
            </Button>
          </div>
        )}

        {/* Attendance Table */}
        <Card className="border-border/70 overflow-hidden">
          {isLoading ? (
            <div className="flex min-h-[200px] items-center justify-center p-8 text-xs text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-seg-plum" />
              Loading attendance records...
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center space-y-2">
              <Calendar className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">No attendance records found</p>
              <p className="text-xs text-muted-foreground max-w-sm">
                Attendance records will appear here once your faculty marks session attendance.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/70 bg-muted/30 uppercase text-[11px] font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Course &amp; Batch</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-muted/20">
                      <td className="px-5 py-3.5 font-medium text-foreground whitespace-nowrap">
                        {new Date(rec.date).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-foreground">
                          {rec.batch?.course ? `${rec.batch.course.code} — ${rec.batch.course.title}` : '—'}
                        </div>
                        {rec.batch && (
                          <div className="text-[11px] text-muted-foreground">
                            {rec.batch.name} ({rec.batch.batchCode})
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">{getStatusBadge(rec.status)}</td>
                      <td className="px-5 py-3.5 text-muted-foreground">{rec.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </StudentShell>
  );
}
