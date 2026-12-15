'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Calendar,
  Clock,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Video,
  MapPin,
} from 'lucide-react';

const DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

function getWeekStart(offsetWeeks: number) {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + offsetWeeks * 7);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export default function StudentTimetablePage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  const loadTimetable = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await studentApiService.getTimetable();
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load class timetable.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const weekDates = useMemo(() => {
    const start = getWeekStart(weekOffset);
    return DAYS.map((day, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      return { day, dateLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) };
    });
  }, [weekOffset]);

  const weeklySchedule: Record<string, any[]> = data?.weeklySchedule || {};
  const totalSessions = useMemo(
    () => DAYS.reduce((sum, d) => sum + (weeklySchedule[d]?.length || 0), 0),
    [weeklySchedule],
  );

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Class Timetable & Schedule
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Weekly Monday–Sunday class timings, classrooms, and live session links.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setWeekOffset((w) => w - 1)}>
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Prev Week
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
              This Week
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWeekOffset((w) => w + 1)}>
              Next Week
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
            <Button size="sm" variant="outline" onClick={loadTimetable} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <Card>
            <CardContent className="py-10 text-center text-xs text-muted-foreground">
              Loading your weekly timetable...
            </CardContent>
          </Card>
        ) : totalSessions === 0 ? (
          <Card>
            <CardContent className="py-10 text-center space-y-2">
              <Calendar className="h-8 w-8 mx-auto text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">No Weekly Timetable Configured</p>
              <p className="text-xs text-muted-foreground">
                Your enrolled batches do not have any scheduled weekly classes yet.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {weekDates.map(({ day, dateLabel }) => {
              const items = weeklySchedule[day] || [];
              return (
                <Card key={day} className="border border-border/80">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold flex items-center justify-between">
                      <span>{day}</span>
                      <span className="text-[11px] font-normal text-muted-foreground">{dateLabel}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {items.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground py-3 text-center">No classes</p>
                    ) : (
                      items.map((s: any) => (
                        <div key={s.id} className="rounded-lg border border-border/70 p-3 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground truncate">
                              {s.course?.name || 'Course'}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {s.sessionType}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Batch: {s.batch?.name} ({s.batch?.code})
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-foreground">
                            <Clock className="h-3 w-3 text-seg-plum" />
                            <span>
                              {s.startTime} – {s.endTime}
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Instructor: {s.instructor?.user?.fullName || 'TBA'}
                          </div>
                          {s.deliveryMode === 'ONLINE' && s.meetingUrl ? (
                            <a
                              href={s.meetingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-seg-plum hover:underline pt-1"
                            >
                              <Video className="h-3 w-3" />
                              Join Online Class
                            </a>
                          ) : (
                            <div className="flex items-center gap-1 text-[11px] text-muted-foreground pt-1">
                              <MapPin className="h-3 w-3" />
                              <span>
                                {s.roomNumber}
                                {s.building ? `, ${s.building}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
